const $ = id => document.getElementById(id);
let settings, pro = false;

const cleanDomains = txt => [...new Set(txt.split(/[\s,]+/)
  .map(s => s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0])
  .filter(s => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(s)))];
const cleanSources = txt => [...new Set(txt.split(/\s+/)
  .map(s => s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^(www|m)\./, ""))
  .filter(s => /^[a-z0-9.-]+\.[a-z]{2,}\/.+/.test(s)))];

if (new URLSearchParams(location.search).get("welcome")) $("welcome").hidden = false;

async function render() {
  const r = await chrome.storage.local.get(["settings", "pro"]);
  settings = Object.assign({}, LABELVEIL_DEFAULTS, r.settings);
  settings.rules = Object.assign({}, LABELVEIL_DEFAULTS.rules, settings.rules);
  pro = !!r.pro;
  $("plan").textContent = pro ? "Pro" : "Free";
  $("plan").classList.toggle("pro", pro);
  document.querySelectorAll("[data-rule]").forEach(cb => {
    const locked = cb.closest(".pro-only") && !pro;
    cb.checked = !!settings.rules[cb.dataset.rule] && !locked;
    cb.disabled = locked;
    cb.onchange = () => { settings.rules[cb.dataset.rule] = cb.checked; chrome.storage.local.set({ settings }); };
  });
  document.querySelectorAll("input[name=scope]").forEach(r => {
    r.checked = r.value === settings.scope;
    r.onchange = () => { settings.scope = r.value; $("onlyWrap").hidden = r.value !== "listed"; chrome.storage.local.set({ settings }); };
  });
  $("onlyWrap").hidden = settings.scope !== "listed";
  for (const k of ["userDomains", "allowDomains", "onlySites", "trustedSources"]) $(k).value = settings[k].join("\n");
}

$("saveLists").onclick = async () => {
  for (const k of ["userDomains", "allowDomains", "onlySites"]) settings[k] = cleanDomains($(k).value);
  settings.trustedSources = cleanSources($("trustedSources").value);
  await chrome.storage.local.set({ settings });
  render();
  $("saved").textContent = "Saved.";
  setTimeout(() => ($("saved").textContent = ""), 1500);
};
const fmtDate = t => t ? new Date(t).toLocaleDateString() : "";
async function renderLicense() {
  const st = await chrome.runtime.sendMessage({ type: "licenseStatus" }).catch(() => null);
  if (!st) return;
  $("deactivate").hidden = !st.hasKey;
  $("proStatus").textContent = st.pro
    ? (st.status === "grace"
        ? "Pro is active (offline grace until " + fmtDate(st.graceUntil) + ")."
        : "Pro is active on this device." + (st.expiresAt ? " Renews/expires " + fmtDate(st.expiresAt) + "." : ""))
    : st.hasKey
      ? "Pro is not active (" + st.status + "). Re-activate below or manage your subscription."
      : st.checkoutReady ? "" : "Pro checkout opens at launch — join the waitlist at labelveil.app.";
}
$("buyLifetime").onclick = () => chrome.runtime.sendMessage({ type: "upgrade", plan: "lifetime" });
$("buyAnnual").onclick = () => chrome.runtime.sendMessage({ type: "upgrade", plan: "annual" });
$("manageSub").onclick = e => { e.preventDefault(); chrome.runtime.sendMessage({ type: "manageSubscription" }); };
$("activate").onclick = async () => {
  $("licenseMsg").textContent = "Activating…";
  const r = await chrome.runtime.sendMessage({ type: "activateLicense", key: $("licenseKey").value });
  $("licenseMsg").textContent = r && r.ok
    ? "Pro activated. Enjoy!" : (r && r.message) || "Activation failed. Please try again.";
  if (r && r.ok) $("licenseKey").value = "";
  render(); renderLicense();
};
$("licenseKey").addEventListener("paste", () =>
  setTimeout(() => { if ($("licenseKey").value.trim()) $("activate").click(); }, 50));
$("deactivate").onclick = async e => {
  e.preventDefault();
  const r = await chrome.runtime.sendMessage({ type: "deactivateLicense" });
  $("licenseMsg").textContent = r && r.ok
    ? "This device is deactivated; the slot is free for another device."
    : (r && r.message) || "Deactivation failed. Please try again.";
  render(); renderLicense();
};
chrome.storage.onChanged.addListener(ch => { if (ch.pro || ch.settings) { render(); renderLicense(); } });
render(); renderLicense();
