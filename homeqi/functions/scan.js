// POST a JSON list of up to 12 small JPEG data URLs of one room, get back a rough layout.
// Models are poor at coordinates but fair at "which wall, how far along", so ask that and do the sums here.
const MODEL = "@cf/deepseek-ai/deepseek-v4.1-flash-1214";
const WALLS = ["far", "right", "near", "left"];
const ASK = `These are stills of ONE room, in order as the camera turns to the right. Some stills may look through a doorway into a closet or bathroom: do not list what is inside those.
Work out the four walls. "far" is the wall the bed's headboard is on (or the main wall if there is no bed). Standing with your back to the near wall and facing far, "right" is on your right hand, "left" on your left, "near" is behind you.
List each real thing ONCE, under the wall it stands against or hangs on. Things seen next to each other in a still are next to each other on the wall. As the camera turns right, walls pass in the order far, right, near, left.
Reply with JSON only, no other words:
{"w":width in feet,"d":length in feet,"wall":"#rrggbb paint colour","floor":"carpet|cream|wood|tile","items":[{"t":type,"wall":"far|right|near|left","along":0.0 to 1.0,"c":"#rrggbb"}]}
c is the main colour of that thing (bedding for a bed, fabric for a sofa), judged as it would look in daylight. floor: carpet is grey or dark carpet, cream is light carpet.
along is how far along that wall, 0 at its left end and 1 at its right end as you face it.
Types: bed, desk, ldesk (corner or L-shaped desk), couch, chair (armchair), office (desk chair on wheels), dresser, shelf, stand (nightstand), tv, plant, lamp, door (the way into the room, usually closed), closet (closet doorway), bath (bathroom doorway), window, smallwin (small high window), niche (large framed opening or deep ledge), picture (upright), still (wide picture), guitar, mirror. Also fan (tower fan).
A desk already comes with its chair, so list office only if that chair stands somewhere else. Two doorways side by side are two items.
A bedroom is usually 10 to 16 feet a side. Leave out anything you cannot see.`;

export function layout(s) {
  const size = v => Number.isFinite(+v) ? Math.min(40, Math.max(6, +v)) : 12;
  const w = size(s.w), d = size(s.d);
  const items = (Array.isArray(s.items) ? s.items : []).flatMap(i => {
    const r = WALLS.indexOf(i?.wall), a = Math.min(1, Math.max(0, +i?.along || 0));
    if (r < 0) return [];
    const [x, y] = [[a * w, 0], [w, a * d], [(1 - a) * w, d], [0, (1 - a) * d]][r];
    // you sit at a desk facing the wall it is against, so its back is the other way
    return [{ t: i.t, x, y, r: i.t === "desk" || i.t === "ldesk" ? (r + 2) % 4 : r, ...i.c && { c: i.c } }];
  });
  return { w, d, items, ...s.wall && { wall: s.wall }, ...s.floor && { floor: s.floor } };
}

const UPRIGHT = `Each picture may have been taken with the phone turned. For every picture, in order, say which edge of the picture the real floor is nearest to: "bottom" if it is already upright, or "left", "right", "top".
Look at beds, doors, desks and lamps to tell. Reply with a JSON list only, one word per picture, like ["bottom","left"].`;

async function ask(env, text, shots, max_tokens) {
  const out = await env.AI.run(MODEL, {
    messages: [{ role: "user", content: [{ type: "text", text }, ...shots.map(url => ({ type: "image_url", image_url: { url } }))] }],
    // thinking eats the whole answer and takes a minute; without it this is two seconds
    max_tokens, temperature: 0.1, reasoning_effort: "low", chat_template_kwargs: { enable_thinking: false, thinking: false },
  });
  const said = out.response ?? out.choices?.[0]?.message?.content;
  return typeof said === "string" ? said : JSON.stringify(said);
}

// ponytail: counts per Cloudflare location, so it is a rough cap; use a Durable Object if someone really abuses it
async function tooMany(request) {
  const key = new Request(`https://limit.homeqi/${request.headers.get("cf-connecting-ip")}/${Math.floor(Date.now() / 36e5)}`);
  const n = +(await (await caches.default.match(key))?.text() ?? 0) + 1;
  await caches.default.put(key, new Response(String(n), { headers: { "cache-control": "max-age=3600" } }));
  return n > 40;
}

// ?up=1 says which way each still is turned; without it, the layout
export async function onRequestPost({ request, env }) {
  const url = new URL(request.url);
  if (request.headers.get("origin") !== url.origin) return new Response("forbidden", { status: 403 });
  const body = await request.text();
  let shots;
  try { shots = body.length < 4_000_000 && JSON.parse(body); } catch {}
  if (!Array.isArray(shots) || !shots.length || shots.length > 12 || !shots.every(i => typeof i === "string" && i.startsWith("data:image/jpeg;base64,")))
    return new Response("bad images", { status: 400 });
  if (await tooMany(request)) return new Response("too many scans, try again in an hour", { status: 429 });
  try {
    if (url.searchParams.has("up")) return Response.json(JSON.parse((await ask(env, UPRIGHT, shots, 300)).match(/\[[\s\S]*\]/)[0]));
    return Response.json(layout(JSON.parse((await ask(env, ASK, shots, 2500)).match(/\{[\s\S]*\}/)[0])));
  } catch (e) {
    console.log(e.message);
    return new Response("could not read the photos", { status: 502 });
  }
}
