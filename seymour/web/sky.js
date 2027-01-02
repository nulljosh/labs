// Where everything is, as degrees along the zodiac. A port of ios/App/Sky.swift: change both together.
export const PLANETS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
export const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const R = Math.PI / 180, { sin, cos, tan, atan2, abs } = Math;
export const wrap = d => ((d % 360) + 360) % 360;
export const gap = (a, b) => { const d = wrap(a - b); return d > 180 ? d - 360 : d; };
export const sign = lon => Math.floor(wrap(lon) / 30) % 12;
const julian = t => t / 864e5 + 2440587.5; // t in milliseconds

// a, e, I, L, longitude of perihelion, longitude of node, then the change in each per century (JPL, 1800 to 2050).
const EARTH = [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0];
const ELEMENTS = {
  mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  venus: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
  mars: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
  pluto: [39.48211675, 0.24882730, 17.14001206, 238.92903833, 224.06891629, 110.30393684, -0.00031596, 0.00005170, 0.00004818, 145.20780515, -0.04062942, -0.01183482],
};
function helio(el, t) {
  const [a, e, I, L, pl, node] = [0, 1, 2, 3, 4, 5].map(i => el[i] + el[i + 6] * t);
  const m = gap(L, pl) * R, w = (pl - node) * R, n = node * R, i = I * R;
  let E = m + e * sin(m);
  for (let k = 0; k < 8; k++) E -= (E - e * sin(E) - m) / (1 - e * cos(E));
  const x = a * (cos(E) - e), y = a * Math.sqrt(1 - e * e) * sin(E);
  return [(cos(w) * cos(n) - sin(w) * sin(n) * cos(i)) * x + (-sin(w) * cos(n) - cos(w) * sin(n) * cos(i)) * y,
    (cos(w) * sin(n) + sin(w) * cos(n) * cos(i)) * x + (-sin(w) * sin(n) + cos(w) * cos(n) * cos(i)) * y];
}
// Multiples of D, M, M', F, then millionths of a degree (Meeus, ch. 47).
const MOON = [[0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720], [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888], [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036], [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861]];

export function longitude(body, time) {
  const t = (julian(time) - 2451545) / 36525;
  if (body === 'moon') {
    const A = [297.8501921 + 445267.1114034 * t - 0.0018819 * t * t, 357.5291092 + 35999.0502909 * t, 134.9633964 + 477198.8675055 * t + 0.0087414 * t * t, 93.2720950 + 483202.0175233 * t - 0.0036539 * t * t];
    return wrap(218.3164477 + 481267.88123421 * t - 0.0015786 * t * t + MOON.reduce((s, k) => s + k[4] * sin((k[0] * A[0] + k[1] * A[1] + k[2] * A[2] + k[3] * A[3]) * R), 0) / 1e6);
  }
  const e = helio(EARTH, t), p = body === 'sun' ? [0, 0] : helio(ELEMENTS[body], t);
  return wrap(atan2(p[1] - e[1], p[0] - e[0]) / R + 1.396971 * t + 0.000309 * t * t);
}
export function ascendant(time, lat, lon) {
  const d = julian(time) - 2451545, s = wrap(280.46061837 + 360.98564736629 * d + lon) * R, e = (23.439291 - 0.0130042 * d / 36525) * R;
  return wrap(atan2(cos(s), -(sin(s) * cos(e) + tan(lat * R) * sin(e))) / R);
}
export const ASPECTS = [['conjunct', 0], ['sextile', 60], ['square', 90], ['trine', 120], ['opposite', 180]];
export function aspect(a, b, orb) {
  const apart = abs(gap(a, b));
  return ASPECTS.map(([name, at]) => ({ name, off: abs(apart - at) })).find(x => x.off <= orb);
}
export function phase(time) {
  const angle = wrap(longitude('moon', time) - longitude('sun', time));
  return { angle, lit: (1 - cos(angle * R)) / 2, name: ['New Moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full Moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'][Math.floor((angle + 22.5) / 45) % 8] };
}
/** The instant a wall clock in `zone` showed this date and time. */
export function instant(date, time, zone) {
  const wall = Date.parse(`${date}T${time || '12:00'}:00Z`);
  const offset = at => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(at).map(x => [x.type, +x.value]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at;
  };
  return wall - offset(wall - offset(wall)); // twice, in case the first guess lands across a clock change
}
/** Pushes crowded planets apart so their pictures don't overlap. */
export function spread(places, room = 16) {
  const s = Object.entries(places).sort((a, b) => a[1] - b[1]).map(x => [...x]);
  for (let n = 0; n < 200; n++) for (let i = 0; i < s.length; i++) {
    const j = (i + 1) % s.length, short = room - (s[j][1] - s[i][1] + (j ? 0 : 360));
    if (short > 0) { s[i][1] -= short / 2; s[j][1] += short / 2; }
  }
  return s;
}
