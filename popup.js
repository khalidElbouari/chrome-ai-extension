// popup.js (drop-in replacement)
import { aiReady, summarize, rewrite, translate } from "./ai.js";

const out = document.getElementById("out");
const status = document.getElementById("aiStatus");

// Badge
(function setStatus() {
  if (aiReady()) {
    status.textContent = "AI: ready";
    status.classList.remove("warn"); status.classList.add("ok");
  } else {
    status.textContent = "AI: not available";
    status.classList.remove("ok"); status.classList.add("warn");
  }
})();

// 1) Try messaging the content script; 2) fallback: inject extractor function
async function getPageText() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  // Skip restricted schemes
  const url = tab.url || "";
  if (!/^https?:\/\//i.test(url) && !/^file:\/\//i.test(url)) {
    return "";
  }

  // Try sendMessage to content.js (if it’s running)
  try {
    const resp = await new Promise((resolve, reject) => {
      chrome.tabs.sendMessage(tab.id, { type: "GET_PAGE_TEXT" }, (r) => {
        const err = chrome.runtime.lastError;
        if (err) return reject(err);
        resolve(r);
      });
    });
    if (resp?.text) return resp.text;
  } catch {
    // fall through to injection
  }

  // Fallback: inject extractor directly
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const selectors = "main, article, section, p, h1, h2, h3, li";
      const nodes = Array.from(document.querySelectorAll(selectors));
      const chunks = [];
      for (const el of nodes) {
        const txt = (el.innerText || "").trim();
        if (txt && txt.split(/\s+/).length >= 5) chunks.push(txt);
      }
      return chunks.join("\n\n").slice(0, 20000);
    },
  });
  return result || "";
}

function loading(msg) { out.value = msg; }

document.getElementById("btnSummarize").onclick = async () => {
  loading("Summarizing…");
  const text = await getPageText();
  out.value = text ? await summarize(text) : "No page text found (restricted page or empty).";
};

document.getElementById("btnRewrite").onclick = async () => {
  loading("Rewriting…");
  const text = await getPageText();
  out.value = text ? await rewrite(text, "beginner") : "No page text found (restricted page or empty).";
};

document.getElementById("btnTranslate").onclick = async () => {
  loading("Translating to French…");
  const text = await getPageText();
  out.value = text ? await translate(text, "fr") : "No page text found (restricted page or empty).";
};
