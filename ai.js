// ai.js (ES module)

/* ---------- feature detection helpers ---------- */
function get(path, root = globalThis) {
  return path.split(".").reduce((o, k) => (o ? o[k] : undefined), root);
}
export function aiReady()          { return !!get("chrome.ai"); }
export function hasSummarizer()    { return !!get("chrome.ai.summarizer"); }
export function hasTranslator()    { return !!get("chrome.ai.translator"); }
export function hasRewriter()      { return !!get("chrome.ai.rewriter"); }

/* ---------- mock helpers (fallbacks if APIs not available) ---------- */
function mockPrefix(name, text, take = 200) {
  return `[${name} (mock output)]\n\n` + (text || "").slice(0, take);
}

/* ---------- real API calls with graceful fallback ---------- */
// --- Configure your cloud fallback (dev only; don't commit secrets) ---
const USE_CLOUD_FALLBACK = true; // set false to force local-only
const GEMINI_API_KEY = localStorage.getItem("GEMINI_API_KEY") || ""; // <-- set at runtime from sidebar if you want
const GEMINI_MODEL = "gemini-1.5-flash"; // pick a fast model for UX
async function callGemini(prompt) {
  if (!USE_CLOUD_FALLBACK || !GEMINI_API_KEY) throw new Error("Cloud fallback disabled or missing key");
  const resp = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent?key=" + GEMINI_API_KEY, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }]}] })
  });
  const data = await resp.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || JSON.stringify(data);
  return text;
}

export async function summarize(text) {
  if (!text) return "No page text found.";
  // Try local on-device first
  if (hasSummarizer()) {
    try {
      const res = await chrome.ai.summarizer.summarize({ text, options: { maxOutputTokens: 300, format: "bullets" } });
      return typeof res === "string" ? res : (res?.text ?? String(res));
    } catch {}
  }
  // Fallback to cloud
  try {
    return await callGemini("Summarize in concise bullet points:\n\n" + text.slice(0, 6000));
  } catch {
    // Final fallback: mock
    return "[Summarizer (mock output)]\n\n" + text.slice(0, 200);
  }
}

export async function rewrite(text, style="beginner") {
  if (!text) return "No page text found.";
  if (hasRewriter()) {
    try {
      const res = await chrome.ai.rewriter.rewrite({ text, style });
      return typeof res === "string" ? res : (res?.text ?? String(res));
    } catch {}
  }
  try {
    return await callGemini(`Rewrite this text in ${style} tone, clearer and shorter:\n\n` + text.slice(0, 6000));
  } catch {
    return `[Rewriter:${style} (mock output)]\n\n` + text.slice(0, 200);
  }
}

export async function translate(text, target="fr") {
  if (!text) return "No page text found.";
  if (hasTranslator()) {
    try {
      const res = await chrome.ai.translator.translate({ text, target });
      return typeof res === "string" ? res : (res?.text ?? String(res));
    } catch {}
  }
  try {
    return await callGemini(`Translate to ${target} (preserve meaning, natural style):\n\n` + text.slice(0, 6000));
  } catch {
    return `[Translator→${target} (mock output)]\n\n` + text.slice(0, 200);
  }
}


export async function diagReport() {
  const has = (p, r=globalThis) => p.split(".").reduce((o,k)=>o?.[k], r) !== undefined;
  const cv = navigator.userAgent.match(/Chrome\/(\d+\.\d+\.\d+\.\d+)/)?.[1] || "unknown";
  let urlOk = false;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    urlOk = /^https?:\/\//i.test(tab?.url || "") || /^file:\/\//i.test(tab?.url || "");
  } catch {}
  return {
    ai: has("chrome.ai"),
    summarizer: has("chrome.ai.summarizer"),
    rewriter: has("chrome.ai.rewriter"),
    translator: has("chrome.ai.translator"),
    chromeVersion: cv,
    urlOk
  };
}
