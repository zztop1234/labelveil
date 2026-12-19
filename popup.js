const $ = id => document.getElementById(id);
const REPORT_URL = "https://labelveil.app/report/"; // TODO: point at a real form (Tally/Google Form) when one exists; page currently offers email
let settings, host = "";

const matches = (list) => list.some(d => host === d || host.endsWith("." + d));
function siteIsOn() {
  return settings.scope === "listed" ? matches(settings.onlySites) : !matches(settings.allowDomains);
}

chrome.tabs.query({ active: true, currentWindow: true }, async ([tab]) => {
  try { const u = new URL(tab.url); if (/^https?:$/.test(u.protocol)) host = u.hostname.replace(/^www\./, ""); } catch (_) {}
  const r = await chrome.storage.local.get(["settings", "pro", "blockedCount"]);
  settings = Object.assign({}, LABELVEIL_DEFAULTS, r.settings);
  $("enabled").checked = settings.enabled;
  $("mode").value = settings.mode;
  $("host").textContent = host || "this page";
  $("siteOn").checked = host ? siteIsOn() : false;
  $("siteOn").disabled = !host;
  $("count").textContent = (r.blockedCount || 0).toLocaleString();
  if (r.pro) { $("plan").textContent = "Pro"; $("plan").classList.add("pro"); $("pro").textContent = "Manage Pro"; }
});

const save = () => chrome.storage.local.set({ settings });
$("enabled").onchange = e => { settings.enabled = e.target.checked; save(); };
$("mode").onchange = e => { settings.mode = e.target.value; save(); };
$("siteOn").onchange = e => {
  const on = e.target.checked;
  if (settings.scope === "listed") {
    settings.onlySites = settings.onlySites.filter(d => d !== host);
    if (on) settings.onlySites.push(host);
  } else {
    settings.allowDomains = settings.allowDomains.filter(d => d !== host);
    if (!on) settings.allowDomains.push(host);
  }
  save();
};
$("pro").onclick = e => { e.preventDefault(); chrome.tabs.create({ url: chrome.runtime.getURL("options.html#pro") }); };
$("report").onclick = e => {
  e.preventDefault();
  chrome.tabs.create({ url: REPORT_URL + "?site=" + encodeURIComponent(host) });
};
