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
  $("upsell").hidden = pro;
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
$("upgrade").onclick = () => chrome.runtime.sendMessage({ type: "upgrade" });
chrome.storage.onChanged.addListener(ch => { if (ch.pro || ch.settings) render(); });
render();
