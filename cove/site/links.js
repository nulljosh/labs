// Split text into plain pieces and web addresses, so the page can make the addresses into links.
// Only http and https count. Nothing is fetched or previewed: a link is just a link.
const URL_RE = /https?:\/\/[^\s<>"']+/gi;
export function parts(text) {
  const out = [];
  let at = 0;
  for (const m of String(text ?? "").matchAll(URL_RE)) {
    let url = m[0].replace(/[.,!?;:]+$/, "");
    while (url.endsWith(")") && url.split("(").length <= url.split(")").length - 1) url = url.slice(0, -1); // a closing bracket that belongs to the sentence
    try { if (!new URL(url).hostname.includes(".")) continue; } catch { continue; }
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push({ url });
    at = m.index + url.length;
  }
  if (at < String(text ?? "").length) out.push(String(text).slice(at));
  return out;
}
