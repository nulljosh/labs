// Old names and where they live now. To retire a name: add it here and to
// routes in wrangler.toml, deploy, then delete its DNS record. The * record
// in DNS keeps it resolving.
//
// Not here on purpose, because shipped apps, logins or other Workers still use
// them: melete, hagaki, siftbox, machaon, vancouvervice, tripwire, quotestreak,
// wordroot, bookrank, lexly, hikko.
const MOVED = {
  mixtape: "studio", matinee: "studio",
  brick: "atlin", roost: "atlin",
  bible: "elah",
  madobe: "blackcomb",
  inkpress: "bugle",
  clock: "tocks", horula: "tocks",
  quotable: "coda",
  intake: "comfrey",
  curbfind: "scrounger", scrounge: "scrounger",
  curvely: "pan", grapher: "pan",
  icelus: "davey",
  surf: "duke",
  notate: "echo", voxprint: "echo",
  f4lc0n: "grouse",
  fengshui: "homeqi",
  pare: "mailbag", sieve: "mailbag",
  hamurabi: "hamurapi",
  homeward: "sighting", pets: "sighting",
  tonchi: "patois",
  themis: "temida", litigate: "temida",
  rainjack: "crimecouver",
  windgate: "airwell",
  weather: "stormy",
  carton: "cartons",
  dusk: "lanternjack",
  evidna: "ergot", noema: "ergot",
  thinkpond: "flint",
  plaintxt: "plain",
  shale: "yoho",
  toroid: "sockeye",
  mirage: "dowser",
};

export default {
  fetch(request) {
    const url = new URL(request.url);
    const old = url.hostname.split(".")[0];
    if (!Object.hasOwn(MOVED, old)) return new Response("Not found", { status: 404 });
    if (old === "evidna" && !url.pathname.startsWith("/biology")) url.pathname = "/biology" + url.pathname;
    if (old === "matinee") url.pathname = "/making" + url.pathname;
    url.protocol = "https:";
    url.hostname = MOVED[old] + ".jaybulb.com";
    // 308 keeps the method and body.
    return Response.redirect(url.toString(), 308);
  },
};
