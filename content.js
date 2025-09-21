// Runs in the context of every page to extract readable text for the popup.

function extractPageText() {
  // Collect readable elements; avoid nav/footers by focusing on article/main/headers/lists/paras
  const selectors = "main, article, section, p, h1, h2, h3, li";
  const nodes = Array.from(document.querySelectorAll(selectors));

  const chunks = [];
  const seen = new WeakSet();

  for (const el of nodes) {
    if (seen.has(el)) continue;
    seen.add(el);

    const txt = (el.innerText || "").trim();
    // Skip tiny fragments and navigation crumbs
    if (!txt || txt.split(/\s+/).length < 5) continue;

    // Avoid duplicate text blocks
    if (!chunks.length || chunks[chunks.length - 1] !== txt) {
      chunks.push(txt);
    }
  }

  // Keep it under ~20k chars to avoid huge payloads
  return chunks.join("\n\n").slice(0, 20000);
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === "GET_PAGE_TEXT") {
    try {
      const text = extractPageText();
      sendResponse({ ok: true, text });
    } catch (e) {
      sendResponse({ ok: false, error: e?.message || String(e) });
    }
  }
  // Return true only if you plan to respond asynchronously (we respond sync here)
});