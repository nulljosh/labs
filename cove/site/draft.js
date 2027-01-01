// A post you started and didn't send is kept on this device only, so a stray tap doesn't lose it.
// It never goes to the server, and signing out clears it.
const PRE = "coveDraft:";
export const draftKey = (handle, group) => `${PRE}${handle}:${group ? `g${group}` : "home"}`;
export const chatDraftKey = (handle, other) => `${PRE}${handle}:c-${other}`; // a message you started to one friend
export function readDraft(store, key) { try { return store.getItem(key) || ""; } catch { return ""; } }
export function saveDraft(store, key, text) {
  try { if (String(text).trim()) store.setItem(key, String(text).slice(0, 2000)); else store.removeItem(key); } catch { /* storage is full or off: carry on without a draft */ }
}
export function clearDrafts(store) {
  try { for (const k of Array.from({ length: store.length }, (_, i) => store.key(i))) if (k?.startsWith(PRE)) store.removeItem(k); } catch { /* nothing to clear */ }
}
