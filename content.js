// LabelVeil content script: finds AI-labeled content and hides or blurs it.
(() => {
  "use strict";
  const D = LABELVEIL_DEFAULTS;
  let cfg = null, R = null, isPro = false, active = false;
  const host = location.hostname.replace(/^www\./, "");
  const checkedImgs = new WeakSet();
  let pending = [], scheduled = false, observer = null;

  const isGoogle = /(^|\.)google\.[a-z.]+$/.test(host);
  const isSearch = isGoogle || host === "bing.com" || host === "duckduckgo.com" || host === "search.yahoo.com";

  const domainMatches = (h, list) => {
    h = (h || "").replace(/^www\./, "");
    return list.some(d => h === d || h.endsWith("." + d));
  };
  const union = (a, b) => [...new Set([...(a || []), ...(b || [])])];

  function load() {
    chrome.storage.local.get(["settings", "pro", "communityDomains", "remoteRules"], r => {
      const s = r.settings || {};
      cfg = Object.assign({}, D, s);
      cfg.rules = Object.assign({}, D.rules, s.rules);
      isPro = !!r.pro;
      cfg._community = (isPro && cfg.rules.communityList) ? (r.communityDomains || []) : [];
      const rr = r.remoteRules || {};
      R = {};
      for (const k of Object.keys(LABELVEIL_RULES)) {
        R[k] = Array.isArray(LABELVEIL_RULES[k]) ? union(LABELVEIL_RULES[k], rr[k]) : LABELVEIL_RULES[k];
      }
      start();
    });
  }

  const blockedDomains = () => (cfg.rules.domainList ? cfg.userDomains : []).concat(cfg._community);

  // ---------- trusted sources (fixes "blocked a real channel and I couldn't allowlist it") ----------
  const PROFILE = /^\/(@[^/?#]+|channel\/[^/?#]+|c\/[^/?#]+|user\/[^/?#]+|u\/[^/?#]+|r\/[^/?#]+)/i;
  function sourceKey(el) {
    for (const a of el.querySelectorAll("a[href]")) {
      let u; try { u = new URL(a.href, location.href); } catch (_) { continue; }
      const m = u.pathname.match(PROFILE);
      if (m) return u.hostname.replace(/^(www|m)\./, "") + "/" + m[1].toLowerCase();
    }
    return null;
  }
  const isTrusted = el => { const k = sourceKey(el); return k && cfg.trustedSources.includes(k); };

  function saveSettings(patch) {
    chrome.storage.local.get("settings", ({ settings }) =>
      chrome.storage.local.set({ settings: Object.assign({}, D, settings, patch) }));
  }

  // ---------- marking ----------
  function reveal(el, veil) {
    el.classList.remove("labelveil-blur", "labelveil-hidden");
    el.classList.add("labelveil-shown");
    if (veil) veil.remove();
  }

  function mark(el, reason, opts = {}) {
    if (!el || el === document.body || el === document.documentElement) return;
    if (el.matches(".labelveil-blur,.labelveil-hidden") || el.closest(".labelveil-shown")) return;
    if (el.querySelector(".labelveil-blur,.labelveil-hidden")) return;   // don't double-wrap
    if (isTrusted(el)) return;
    chrome.runtime.sendMessage({ type: "count" }).catch(() => {});
    if (cfg.mode === "hide") { el.classList.add("labelveil-hidden"); return; }

    el.classList.add("labelveil-blur");
    const veil = document.createElement("div");
    veil.className = "labelveil-veil";
    const label = document.createElement("span");
    label.textContent = "LabelVeil: " + reason;
    const show = document.createElement("button");
    show.textContent = "Show";
    show.onclick = e => { e.preventDefault(); e.stopPropagation(); reveal(el, veil); };
    veil.append(label, show);

    const key = sourceKey(el);
    if (key && !opts.noTrust) {
      const trust = document.createElement("button");
      trust.textContent = "Not AI, always show " + key.split("/").pop();
      trust.onclick = e => {
        e.preventDefault(); e.stopPropagation();
        reveal(el, veil);
        saveSettings({ trustedSources: union(cfg.trustedSources, [key]) });
      };
      veil.append(trust);
    }
    if (opts.domain) {
      const rm = document.createElement("button");
      rm.textContent = "Remove " + opts.domain + " from my list";
      rm.onclick = e => {
        e.preventDefault(); e.stopPropagation();
        reveal(el, veil);
        saveSettings({ userDomains: cfg.userDomains.filter(d => d !== opts.domain) });
      };
      veil.append(rm);
    }
    el.appendChild(veil);
  }

  function unmarkAll() {
    document.querySelectorAll(".labelveil-veil, .labelveil-banner").forEach(n => n.remove());
    document.querySelectorAll(".labelveil-blur, .labelveil-hidden").forEach(n =>
      n.classList.remove("labelveil-blur", "labelveil-hidden"));
  }

  function containerFor(node) {
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return null;
    for (const sel of R.containers) {
      const c = el.closest(sel);
      if (c && c !== document.body && (c.innerText || "").length < 6000) return c;
    }
    return null;
  }

  // AI boxes anywhere on the results page (top, below result #1, inside "People also ask").
  function aiBoxFor(el) {
    for (const sel of R.paaContainers) {
      const paa = el.closest(sel);
      if (paa) return paa;
    }
    let cur = el;
    for (let i = 0; i < 30 && cur && cur.parentElement; i++) {
      const p = cur.parentElement;
      if (R.searchRoots.some(sel => { try { return p.matches(sel); } catch (_) { return false; } })) return cur;
      if (p.id === "rhs") return null; // knowledge panel column: leave alone
      cur = p;
    }
    return null;
  }

  // ---------- scanning ----------
  function scanText(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => {
        const p = n.parentElement;
        if (!p || p.closest("script,style,noscript,textarea,input,[contenteditable='true'],.labelveil-veil,.labelveil-shown,.labelveil-blur,.labelveil-hidden"))
          return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const hits = [];
    let n;
    while ((n = walker.nextNode())) {
      const raw = n.nodeValue;
      if (!raw || raw.length < 5) continue;
      const t = raw.trim().toLowerCase();
      if (t.length <= 40) {
        if (cfg.rules.aiOverviews && isSearch && R.overviewHeadings.includes(t)) { hits.push([n, "box"]); continue; }
        if (cfg.rules.platformLabels && R.platformLabels.includes(t)) { hits.push([n, "label"]); continue; }
      }
      if (cfg.rules.leakPhrases && t.length > 20 && R.leakPhrases.some(p => t.includes(p))) hits.push([n, "leak"]);
    }
    for (const [node, kind] of hits) {
      if (!node.isConnected) continue;
      if (kind === "box") { const b = aiBoxFor(node.parentElement); if (b) mark(b, "AI answer box", { noTrust: true }); }
      else if (kind === "label") { const c = containerFor(node); if (c) mark(c, "labeled AI by the platform"); }
      else { const c = containerFor(node); if (c) mark(c, "contains pasted AI text"); }
    }
  }

  function scanLinks(root) {
    const list = blockedDomains();
    if (!isSearch || !list.length || !root.querySelectorAll) return;
    root.querySelectorAll("a[href^='http']").forEach(a => {
      let h; try { h = new URL(a.href).hostname.replace(/^www\./, ""); } catch (_) { return; }
      if (isGoogle && /google\./.test(h)) return;
      if (domainMatches(h, list)) {
        const c = containerFor(a);
        const mine = cfg.userDomains.find(d => h === d || h.endsWith("." + d));
        if (c) mark(c, h + " is on your AI list", { noTrust: true, domain: mine });
      }
    });
  }

  function scanImages(root) {
    if (!isPro || !cfg.rules.contentCredentials || !root.querySelectorAll) return;
    const imgs = root.tagName === "IMG" ? [root] : root.querySelectorAll("img");
    imgs.forEach(img => {
      if (checkedImgs.has(img)) return;
      const src = img.currentSrc || img.src;
      if (!src || !/^https?:/.test(src) || (img.naturalWidth || img.width) < 200) return;
      checkedImgs.add(img);
      chrome.runtime.sendMessage({ type: "checkImage", url: src }).then(res => {
        if (res && res.ai) mark(containerFor(img) || img.parentElement, "image metadata says AI-generated");
      }).catch(() => {});
    });
  }

  function scan(root) {
    if (!active || !root.isConnected) return;
    scanText(root); scanLinks(root); scanImages(root);
  }

  function flush() {
    scheduled = false;
    const batch = pending; pending = [];
    // skip nodes whose ancestor is also queued
    batch.filter(n => !batch.some(o => o !== n && o.contains(n))).forEach(scan);
  }

  function siteBanner() {
    const list = blockedDomains();
    if (!list.length || !domainMatches(host, list) || sessionStorage.getItem("labelveil-allow")) return;
    const b = document.createElement("div");
    b.className = "labelveil-banner";
    b.textContent = "LabelVeil: " + host + " is on your AI-content list.";
    const back = document.createElement("button");
    back.textContent = "Go back"; back.onclick = () => history.back();
    const stay = document.createElement("button");
    stay.textContent = "Stay this visit";
    stay.onclick = () => { sessionStorage.setItem("labelveil-allow", "1"); b.remove(); };
    b.append(back, stay);
    document.documentElement.appendChild(b);
  }

  function start() {
    unmarkAll();
    if (observer) { observer.disconnect(); observer = null; }
    // Per-site control works in both scopes (fixes "disable globally, enable per site breaks it").
    active = cfg.enabled && (cfg.scope === "listed"
      ? domainMatches(host, cfg.onlySites)
      : !domainMatches(host, cfg.allowDomains));
    if (!active || !document.body) return;
    siteBanner();
    scan(document.body);
    observer = new MutationObserver(muts => {
      for (const m of muts) m.addedNodes.forEach(n => { if (n.nodeType === 1) pending.push(n); });
      if (!scheduled && pending.length) { scheduled = true; setTimeout(flush, 200); }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  chrome.storage.onChanged.addListener(ch => {
    if (ch.settings || ch.pro || ch.communityDomains || ch.remoteRules) load();
  });
  load();
})();
