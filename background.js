// LabelVeil background service worker.
// Chrome loads helpers here; Firefox lists them in manifest "scripts".
if (typeof importScripts === "function") importScripts("defaults.js", "license.js");

// ---- CONFIG ----
const COMMUNITY_LIST_URL = "https://labelveil.app/ai-domains.json"; // Pro list you host
const RULES_URL = "https://labelveil.app/rules.json"; // free rule updates for everyone (data only, no code)
// Polar checkout/license config lives in license.js (LABELVEIL_POLAR).
// -------------------------------------------------

// When Pro first activates, turn its features on so buyers see what they paid for.
// A one-time flag means a user who later toggles them off is respected.
async function activatePro() {
  const { settings, proFeaturesEnabled } = await chrome.storage.local.get(["settings", "proFeaturesEnabled"]);
  const updates = { pro: true };
  if (!proFeaturesEnabled) {
    const merged = Object.assign({}, LABELVEIL_DEFAULTS, settings);
    merged.rules = Object.assign({}, LABELVEIL_DEFAULTS.rules, merged.rules,
      { contentCredentials: true, communityList: true });
    updates.settings = merged;
    updates.proFeaturesEnabled = true;
  }
  await chrome.storage.local.set(updates);
  refreshCommunityList();
}

async function setProFromLicense(license) {
  const ev = LabelVeilLicense.evaluate(license, Date.now(), LABELVEIL_POLAR.offlineGraceDays);
  if (ev.pro) await activatePro();
  else await chrome.storage.local.set({ pro: false });
  return ev;
}

async function refreshPro() {
  const { license } = await chrome.storage.local.get("license");
  if (!license || !license.key) { await chrome.storage.local.set({ pro: false }); return; }
  // Apply cached state first (offline grace), then revalidate if stale (>1 day)
  // or never validated. Definitive revocation (404) turns Pro off at once.
  await setProFromLicense(license);
  if (Date.now() - (license.lastValidatedAt || 0) < 86400000) return;
  const r = await LabelVeilLicense.validate(LABELVEIL_POLAR, license);
  if (r.license && r.license !== license)
    await chrome.storage.local.set({ license: r.license });
  if (r.ok || r.kind === "invalid") await setProFromLicense(r.license);
  // network failure: keep cached state; grace window in evaluate() bounds it.
}

async function refreshCommunityList() {
  const { pro } = await chrome.storage.local.get("pro");
  if (!pro) return;
  try {
    const res = await fetch(COMMUNITY_LIST_URL, { cache: "no-cache" });
    if (!res.ok) return; // keep cached list on HTTP errors
    const data = await res.json();
    if (Array.isArray(data.domains)) {
      // Sanitize: bare lowercase hostnames only, deduped, size-capped.
      const clean = [...new Set(data.domains.map(d => String(d).trim().toLowerCase().replace(/^www\./, ""))
        .filter(d => /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(d)))].slice(0, 50000);
      await chrome.storage.local.set({ communityDomains: clean,
        communityListUpdated: typeof data.updated === "string" ? data.updated : null });
    }
  } catch (e) { /* keep the cached list */ }
}

// Remote rule updates: when Google/YouTube/Meta change their pages, publish a new rules.json and
// every user gets the fix within hours, without waiting for store review.
async function refreshRules() {
  // data-only: whitelisted keys, size caps below
  try {
    const res = await fetch(RULES_URL, { cache: "no-cache" });
    const data = await res.json();
    const clean = {};
    for (const k of ["platformLabels", "overviewHeadings", "leakPhrases", "containers", "searchRoots", "paaContainers"]) {
      if (Array.isArray(data[k])) clean[k] = data[k].filter(x => typeof x === "string" && x.length < 200).slice(0, 500);
    }
    await chrome.storage.local.set({ remoteRules: clean });
  } catch (e) { /* keep last good rules */ }
}

const refreshAll = () => { refreshPro(); refreshRules(); refreshCommunityList(); };
chrome.alarms.create("labelveil-refresh", { periodInMinutes: 360 });
chrome.alarms.onAlarm.addListener(a => { if (a.name === "labelveil-refresh") refreshAll(); });

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  const { settings } = await chrome.storage.local.get("settings");
  if (!settings) await chrome.storage.local.set({ settings: LABELVEIL_DEFAULTS });
  if (chrome.contextMenus) {
    // removeAll first: onInstalled also fires on update, and re-creating a fixed ID errors.
    chrome.contextMenus.removeAll(() => {
      void chrome.runtime.lastError;
      chrome.contextMenus.create({ id: "labelveil-block-site", title: "LabelVeil: add this site to my AI list", contexts: ["page", "link"] },
        () => void chrome.runtime.lastError);
    });
  }
  // Welcome page explains what LabelVeil can and can't catch. No upgrade prompt, ever, unless the user clicks it.
  if (reason === "install") chrome.tabs.create({ url: chrome.runtime.getURL("options.html?welcome=1") });
  refreshAll();
});

chrome.runtime.onStartup.addListener(refreshAll);

if (chrome.contextMenus) chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const url = info.linkUrl || info.pageUrl || (tab && tab.url);
  let h; try { h = new URL(url).hostname.replace(/^www\./, ""); } catch (_) { return; }
  const { settings } = await chrome.storage.local.get("settings");
  const s = Object.assign({}, LABELVEIL_DEFAULTS, settings);
  s.allowDomains = s.allowDomains.filter(d => d !== h);
  if (!s.userDomains.includes(h)) s.userDomains = s.userDomains.concat(h);
  await chrome.storage.local.set({ settings: s });
});

// ---- Content Credentials (C2PA / IPTC) check for images — Pro ----
// Flags an image only when its embedded metadata declares it AI-generated
// (IPTC digital source type "trainedAlgorithmicMedia"). Many sites strip metadata,
// so a missing marker means "unknown", never "human-made".
const imgCache = new Map();
const AI_MARKERS = ["trainedAlgorithmicMedia", "compositeWithTrainedAlgorithmicMedia"];

async function checkImage(url) {
  if (imgCache.has(url)) return imgCache.get(url);
  let ai = false;
  try {
    const res = await fetch(url, { headers: { Range: "bytes=0-262143" }, credentials: "omit" });
    const buf = new Uint8Array(await res.arrayBuffer()).slice(0, 262144);
    let text = "";
    for (let i = 0; i < buf.length; i++) text += String.fromCharCode(buf[i]);
    ai = AI_MARKERS.some(m => text.includes(m));
  } catch (e) { ai = false; }
  if (imgCache.size > 2000) imgCache.clear();
  imgCache.set(url, { ai });
  return { ai };
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type === "checkImage") {
    chrome.storage.local.get("pro").then(({ pro }) => {
      if (!pro) return reply({ ai: false });
      checkImage(msg.url).then(reply);
    });
    return true;
  }
  if (msg.type === "count") {
    // Kept in its own key so counting never re-triggers a settings reload in tabs.
    chrome.storage.local.get("blockedCount").then(({ blockedCount }) =>
      chrome.storage.local.set({ blockedCount: (blockedCount || 0) + 1 }));
    return false;
  }
  if (msg.type === "upgrade") {
    const plan = msg.plan === "annual" ? "annual" : "lifetime";
    if (LabelVeilLicense.checkoutConfigured(LABELVEIL_POLAR, plan))
      chrome.tabs.create({ url: plan === "annual"
        ? LABELVEIL_POLAR.checkoutAnnualUrl : LABELVEIL_POLAR.checkoutLifetimeUrl });
    else chrome.tabs.create({ url: chrome.runtime.getURL("options.html#pro") });
    return false;
  }
  if (msg.type === "manageSubscription") {
    if (!/^REPLACE_/.test(LABELVEIL_POLAR.customerPortalUrl))
      chrome.tabs.create({ url: LABELVEIL_POLAR.customerPortalUrl });
    else chrome.tabs.create({ url: chrome.runtime.getURL("options.html#pro") });
    return false;
  }
  if (msg.type === "activateLicense") {
    LabelVeilLicense.activate(LABELVEIL_POLAR, msg.key).then(async r => {
      if (r.ok) {
        await chrome.storage.local.set({ license: r.license });
        await setProFromLicense(r.license);
        refreshCommunityList();
        reply({ ok: true });
      } else reply({ ok: false, kind: r.kind, message: r.message });
    });
    return true;
  }
  if (msg.type === "deactivateLicense") {
    chrome.storage.local.get("license").then(async ({ license }) => {
      const r = await LabelVeilLicense.deactivate(LABELVEIL_POLAR, license);
      if (r.ok) await chrome.storage.local.set({ license: null, pro: false });
      reply(r.ok ? { ok: true } : { ok: false, kind: r.kind, message: r.message });
    });
    return true;
  }
  if (msg.type === "licenseStatus") {
    chrome.storage.local.get(["license", "pro"]).then(({ license, pro }) => {
      const ev = LabelVeilLicense.evaluate(license, Date.now(), LABELVEIL_POLAR.offlineGraceDays);
      reply({ pro: !!pro, status: ev.status, graceUntil: ev.graceUntil || null,
        hasKey: !!(license && license.key),
        expiresAt: license ? license.expiresAt : null,
        checkoutReady: LabelVeilLicense.checkoutConfigured(LABELVEIL_POLAR, "lifetime"),
        portalReady: !/^REPLACE_/.test(LABELVEIL_POLAR.customerPortalUrl) });
    });
    return true;
  }
  if (msg.type === "refreshPro") { refreshPro().then(() => reply(true)); return true; }
});
