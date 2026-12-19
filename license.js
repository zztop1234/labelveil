// LabelVeil Pro licensing via Polar (merchant of record).
// Public-client endpoints only: NO secret/access token ever ships in the extension.
// Docs: https://polar.sh/docs/features/benefits/validate-license-keys
var LABELVEIL_POLAR = {
  // ===== FILL AFTER POLAR ACCOUNT CREATION (see ACCOUNT-SETUP.md) =====
  organizationId: "REPLACE_WITH_POLAR_ORGANIZATION_ID", // Polar Settings > Identifiers
  benefitId: "REPLACE_WITH_POLAR_LICENSE_BENEFIT_ID",   // License Keys benefit ID
  checkoutLifetimeUrl: "REPLACE_WITH_POLAR_CHECKOUT_LINK_LIFETIME_39",
  checkoutAnnualUrl: "REPLACE_WITH_POLAR_CHECKOUT_LINK_ANNUAL_24",
  customerPortalUrl: "REPLACE_WITH_POLAR_CUSTOMER_PORTAL_URL",
  // =====================================================================
  apiBase: "https://api.polar.sh/v1/customer-portal/license-keys",
  offlineGraceDays: 30,
  maxDevices: 3
};

var LabelVeilLicense = (function () {
  const DAY = 86400000;
  const configured = (cfg) =>
    !!cfg && !/^REPLACE_/.test(cfg.organizationId || "") &&
    !/^REPLACE_/.test(cfg.benefitId || "");
  const checkoutConfigured = (cfg, plan) =>
    !!cfg && !/^REPLACE_/.test((plan === "annual" ? cfg.checkoutAnnualUrl : cfg.checkoutLifetimeUrl) || "");

  // Pure state evaluation (unit-tested): is Pro on, given cached license state?
  // Definitive revocation/expiry turns Pro off immediately; network failure
  // keeps Pro for offlineGraceDays from last successful validation.
  function evaluate(license, now, graceDays) {
    if (!license || !license.key) return { pro: false, status: "none" };
    if (license.status === "revoked" || license.status === "expired" ||
        license.status === "invalid") return { pro: false, status: license.status };
    if (license.expiresAt && now > Date.parse(license.expiresAt))
      return { pro: false, status: "expired" };
    const last = license.lastValidatedAt || 0;
    if (license.status === "granted" && now - last <= graceDays * DAY)
      return { pro: true, status: now - last > DAY ? "grace" : "granted",
               graceUntil: last + graceDays * DAY };
    if (license.status === "granted")
      return { pro: false, status: "grace-expired", graceUntil: last + graceDays * DAY };
    return { pro: false, status: license.status || "unknown" };
  }

  async function call(cfg, action, body, fetchImpl) {
    const f = fetchImpl || fetch;
    let res;
    try {
      res = await f(cfg.apiBase + "/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
    } catch (e) {
      return { ok: false, kind: "network", message: "Couldn't reach Polar. Check your connection and try again." };
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* 204 etc. */ }
    if (res.ok) return { ok: true, status: res.status, data };
    const detail = (data && (data.detail || data.message)) || "";
    if (res.status >= 500)
      return { ok: false, kind: "network", status: res.status,
               message: "Polar is having trouble right now. Pro stays on during the offline grace period." };
    if (action === "activate" && res.status === 403) {
      const limit = /limit|activation/i.test(String(detail));
      return { ok: false, kind: limit ? "device-limit" : "invalid", status: 403, detail,
        message: limit
          ? "This license is already active on " + cfg.maxDevices + " devices. Deactivate one in the Polar customer portal, then try again."
          : "This license key can't be activated (it may be revoked, disabled, or expired). Check your purchase email or the customer portal." };
    }
    if (res.status === 404)
      return { ok: false, kind: "invalid", status: 404, detail,
        message: "That license key wasn't recognized. It may be mistyped, revoked, refunded, or from an ended subscription." };
    return { ok: false, kind: "error", status: res.status, detail,
             message: "Something went wrong talking to Polar (" + res.status + "). Please try again." };
  }

  const base = (cfg, key) => ({ key: String(key || "").trim(),
    organization_id: cfg.organizationId, benefit_id: cfg.benefitId });

  async function activate(cfg, key, fetchImpl, now) {
    if (!configured(cfg)) return { ok: false, kind: "not-configured",
      message: "Pro checkout isn't live yet. Join the waitlist at labelveil.app and we'll email you at launch." };
    if (!String(key || "").trim()) return { ok: false, kind: "invalid", message: "Paste your license key first." };
    const r = await call(cfg, "activate",
      Object.assign(base(cfg, key), { label: "LabelVeil extension" }), fetchImpl);
    if (!r.ok) return r;
    const d = r.data || {};
    return { ok: true, license: {
      key: String(key).trim(),
      activationId: d.id || d.activation_id || null,
      benefitId: d.benefit_id || cfg.benefitId,
      status: "granted",
      expiresAt: d.expires_at || null,
      lastValidatedAt: now || Date.now()
    } };
  }

  async function validate(cfg, license, fetchImpl, now) {
    if (!license || !license.key) return { ok: false, kind: "none" };
    if (!configured(cfg)) return { ok: false, kind: "not-configured" };
    const body = base(cfg, license.key);
    if (license.activationId) body.activation_id = license.activationId;
    const r = await call(cfg, "validate", body, fetchImpl);
    const t = now || Date.now();
    if (r.ok) {
      const d = r.data || {};
      return { ok: true, license: Object.assign({}, license, {
        status: "granted", expiresAt: d.expires_at || license.expiresAt || null,
        benefitId: d.benefit_id || license.benefitId, lastValidatedAt: t }) };
    }
    if (r.kind === "invalid") // 404: revoked/disabled/expired/refunded/subscription ended
      return { ok: false, kind: "invalid", message: r.message,
               license: Object.assign({}, license, { status: "revoked" }) };
    return { ok: false, kind: r.kind, message: r.message, license }; // network: keep cache, grace applies
  }

  async function deactivate(cfg, license, fetchImpl) {
    if (!license || !license.key || !license.activationId)
      return { ok: true, localOnly: true };
    if (!configured(cfg)) return { ok: true, localOnly: true };
    const r = await call(cfg, "deactivate",
      Object.assign(base(cfg, license.key), { activation_id: license.activationId }), fetchImpl);
    // 404 = already gone; treat as success so the user is never stuck.
    if (r.ok || r.kind === "invalid") return { ok: true };
    return r;
  }

  return { configured, checkoutConfigured, evaluate, activate, validate, deactivate };
})();

if (typeof module !== "undefined" && module.exports)
  module.exports = { LABELVEIL_POLAR, LabelVeilLicense };
