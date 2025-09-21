import { aiReady, summarize, rewrite, translate, diagReport  } from "./ai.js";

const out = document.getElementById("out");
const status = document.getElementById("aiStatus");
status.textContent = aiReady() ? "AI ready" : "AI not available";

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function getPageText() {
  const tab = await getActiveTab();
  const url = tab?.url || "";
  if (!/^https?:\/\//i.test(url) && !/^file:\/\//i.test(url)) return "";

  // Try messaging content script first
  try {
    const resp = await chrome.tabs.sendMessage(tab.id, { type: "GET_PAGE_TEXT" });
    if (resp?.text) return resp.text;
  } catch { /* ignore */ }

  // Fallback: inject extractor
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const nodes = [...document.querySelectorAll("main,article,section,p,h1,h2,h3,li")];
      const parts = nodes.map(e => (e.innerText||"").trim()).filter(t => t.split(/\s+/).length >= 5);
      return parts.join("\n\n").slice(0, 20000);
    }
  });
  return result || "";
}

const set = (t) => (out.value = t);

document.getElementById("sum").onclick = async () => {
  set("Summarizing…");
  const text = await getPageText();
  set(text ? await summarize(text) : "No readable text on this page.");
};

document.getElementById("rew").onclick = async () => {
  set("Rewriting…");
  const text = await getPageText();
  set(text ? await rewrite(text, "beginner") : "No readable text on this page.");
};

document.getElementById("tr").onclick = async () => {
  set("Translating to French…");
  const text = await getPageText();
  set(text ? await translate(text, "fr") : "No readable text on this page.");
};
(async function renderDiagnostics() {
  const d = await diagReport();
  const el = document.getElementById("diag");
  el.innerHTML = [
    `chrome.ai: <b>${d.ai}</b>`,
    `summarizer: <b>${d.summarizer}</b>`,
    `rewriter: <b>${d.rewriter}</b>`,
    `translator: <b>${d.translator}</b>`,
    `chrome: <b>${d.chromeVersion}</b>`,
    `url ok: <b>${d.urlOk}</b>`
  ].join("<br/>");
})();


// Save key into localStorage so ai.js can read it
document.getElementById("saveKey").onclick = async () => {
  const key = document.getElementById("gkey").value.trim();
  if (!key) { alert("Enter a key first"); return; }
  localStorage.setItem("GEMINI_API_KEY", key);
  alert("Saved locally. Try Summarize again — it will use cloud fallback until chrome.ai is ready.");
};
