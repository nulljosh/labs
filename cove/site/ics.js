// One event as a calendar file, made on the device. Title, time, place and note only: no guest names leave Cove.
const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const esc = (t) => String(t ?? "").replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
// a line may be 75 bytes at most; longer ones carry on after a line break and a space
function fold(line) {
  const out = []; let cur = "", size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) { out.push(cur); cur = ""; size = 0; }
    cur += ch; size += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}
export function ics(e, now = Date.now()) {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Cove//Event//EN", "BEGIN:VEVENT",
    `UID:cove-event-${e.id}@cove`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(e.at)}`, `DTEND:${stamp(e.at + 2 * 3600000)}`,
    `SUMMARY:${esc(e.title)}`, e.place && `LOCATION:${esc(e.place)}`, e.note && `DESCRIPTION:${esc(e.note)}`,
    "END:VEVENT", "END:VCALENDAR"].filter(Boolean).map(fold).join("\r\n") + "\r\n";
}
