// Shared defaults (loaded by content script, background and pages).
var LABELVEIL_DEFAULTS = {
  enabled: true,
  mode: "blur",            // "blur" (click to reveal) or "hide"
  scope: "all",            // "all" = every site except allowDomains; "listed" = only onlySites
  rules: {
    aiOverviews: true,     // Google / Bing / DDG AI answer boxes, AI Mode, PAA AI answers (free)
    platformLabels: true,  // posts the platform itself labels as AI       (free)
    domainList: true,      // your own blocked domains                     (free)
    leakPhrases: false,    // "As an AI language model..." leaks           (free, opt-in)
    contentCredentials: false, // C2PA / IPTC "AI-generated" image metadata (Pro)
    communityList: false   // shared, auto-updating AI-farm list            (Pro)
  },
  userDomains: [],
  onlySites: [],
  // Sites where AI output is expected: never filtered.
  allowDomains: ["chatgpt.com", "claude.ai", "gemini.google.com", "copilot.microsoft.com", "perplexity.ai"],
  // Channels / accounts you've marked "Not AI, always show" (e.g. "youtube.com/@somechannel").
  trustedSources: []
};

// Built-in rules. A hosted rules.json (see background.js) can extend these without a store update,
// so fixes for Google/YouTube/Meta layout changes ship the same day.
var LABELVEIL_RULES = {
  version: 1,
  // Labels platforms themselves attach to AI content (exact text match only, never keywords).
  platformLabels: [
    "ai info", "made with ai", "ai-generated", "ai generated",
    "altered or synthetic content", "creator labeled as ai-generated",
    "generated with ai", "imagined with ai", "ai-generated content"
  ],
  // Headings of search-engine AI boxes.
  overviewHeadings: [
    "ai overview", "ai overviews", "ai mode", "researched with ai",
    "copilot answer", "copilot search", "search assist", "ai-powered overview"
  ],
  // Text that only shows up when AI output was pasted without editing.
  leakPhrases: [
    "as an ai language model", "as of my last knowledge update", "as of my knowledge cutoff",
    "i don't have access to real-time", "regenerate response", "i cannot fulfill this request",
    "certainly! here is", "certainly! here's"
  ],
  // Containers we hide/blur as a unit, most specific first.
  containers: [
    "ytd-rich-item-renderer", "ytd-video-renderer", "ytd-reel-item-renderer",
    "ytd-compact-video-renderer", "ytm-shorts-lockup-view-model", "ytm-video-with-context-renderer",
    "shreddit-post", "[data-testid='tweet']", "article",
    "[role='article']", "div[data-pagelet^='FeedUnit']",
    "li", "div.g", "div[data-hveid]"
  ],
  // Search page anchors: an AI box is hidden up to the child of one of these (never the whole page).
  searchRoots: ["#rso", "#center_col", "#b_results", "main", "[data-testid='mainline']"],
  // "People also ask" answers containing an AI box: hide just that answer.
  paaContainers: ["[jsname='yEVEwb']", "div.related-question-pair", "[data-initq]"]
};
