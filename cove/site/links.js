// Split text into plain pieces and web addresses, so the page can make the addresses into links.
// Only http and https count. Nothing is fetched or previewed: a link is just a link.
const URL_RE = /https?:\/\/[^\s<>"']+/gi;
// "@ana" becomes a link to that person's page. It opens nothing a friend couldn't already open. A friend named in a post sees it in News.
const AT_RE = /(^|[^\w@./])@([a-z0-9_]{3,20})(?![\w@])/gi;
function names(piece) {
  const out = [];
  let at = 0;
  for (const m of piece.matchAll(AT_RE)) {
    const start = m.index + m[1].length;
    if (start > at) out.push(piece.slice(at, start));
    out.push({ handle: m[2].toLowerCase() });
    at = start + m[2].length + 1;
  }
  if (at < piece.length) out.push(piece.slice(at));
  return out;
}
export function parts(text) { return links(text).flatMap((x) => (typeof x === "string" ? names(x) : [x])); }
function links(text) {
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
