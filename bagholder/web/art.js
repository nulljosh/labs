// Every picture is drawn here as flat print shapes: ink, red, yellow, teal and pink paper.
export const INK = '#1b2440', RED = '#e5352b', YEL = '#ffc935', TEAL = '#1c8c84', CREAM = '#fff3e4', PINK = '#f8b8ae', DEEP = '#f0948a';
export const SKIN = ['#ffd9bd', '#f0b183', '#c98552', '#8f5a3a'], SHADE = ['#f2b292', '#d98d5e', '#a4643a', '#6b3e26'];
const TOPS = { overall: TEAL, cardigan: RED, apron: CREAM, coat: INK, suit: INK, dress: YEL, collar: INK };
export const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><circle cx="4.5" cy="4.5" r="2.3" fill="${INK}"/></pattern>
<pattern id="dotsR" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(20)"><circle cx="4.5" cy="4.5" r="2.6" fill="${RED}"/></pattern>
<pattern id="rain" width="46" height="90" patternUnits="userSpaceOnUse" patternTransform="rotate(14)"><path d="M8 0v26M31 44v26" stroke="${CREAM}" stroke-width="2" opacity=".5"/></pattern>
</defs></svg>`;

function hair(k, c) {
  const p = {
    bald: [`<path d="M112 196q-14 34 4 62M288 196q14 34-4 62" fill="none" stroke="${c}" stroke-width="20" stroke-linecap="round"/>`, ''],
    curls: [[[118, 150], [140, 112], [178, 90], [222, 90], [260, 112], [282, 150], [292, 192], [108, 192], [200, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="32" fill="${c}"/>`).join(''), ''],
    flat: ['', `<path d="M112 178q-6-84 88-88 94 4 88 88-14-40-40-48-52 14-98 0-26 10-38 48z" fill="${c}"/>`],
    bob: [`<path d="M98 280q-18-196 102-198 120 2 102 198-22 14-40 4V170H138v114q-20 10-40-4z" fill="${c}"/>`, `<path d="M120 178q2-76 80-80 78 4 80 80-60-8-96-52-20 42-64 52z" fill="${c}"/>`],
    pony: [`<path d="M270 120q76 10 58 130-34-20-52-80z" fill="${c}"/>`, `<path d="M114 180q-4-90 86-92 90 2 86 92-24-54-70-60-62 4-102 60z" fill="${c}"/>`],
    side: ['', `<path d="M112 196q-14-98 88-106 100 8 90 104-12-16-16-40-70 6-122-28-24 24-26 70z" fill="${c}"/>`],
    bun: [`<circle cx="200" cy="72" r="36" fill="${c}"/>`, `<path d="M112 184q-4-92 88-96 92 4 88 96-20-52-88-56-68 4-88 56z" fill="${c}"/>`],
    big: [`<path d="M84 236q-34-60 10-106 10-66 106-68 96 2 106 68 44 46 10 106-20 30-46 20V160H130v96q-26 10-46-20z" fill="${c}"/>`, `<path d="M116 176q-2-80 84-84 86 4 84 84-40-40-84-20-44-20-84 20z" fill="${c}"/>`],
    hat: ['', `<path d="M60 146q140-40 280 0-4 18-24 18-116-26-232 0-20 0-24-18z" fill="${c}"/><path d="M128 134q-2-76 34-78 38 16 76 0 36 2 34 78-72-18-144 0z" fill="${c}"/><path d="M128 130q72-18 144 0v-16q-72-18-144 0z" fill="${RED}"/>`],
  };
  return p[k] || p.flat;
}
const HAIRC = { curls: '#d9d2c5', bald: '#b9b2a8', side: '#8d8577', bun: INK, big: RED, bob: '#5a2f1d', pony: '#d9892b', flat: INK, hat: '#5a3a24' };
// mood changes brows and mouth: 0 plain, 1 warm, -1 cross
export function face(look, { mood = 0, phone = true, id = 0 } = {}) {
  const s = SKIN[look.skin], d = SHADE[look.skin], [back, front] = hair(look.hair, HAIRC[look.hair]), top = TOPS[look.top];
  const tilt = mood < 0 ? 9 : mood > 0 ? -6 : 0, bw = look.brow === 2 ? 11 : 6;
  const wear = {
    overall: `<path d="M150 400V318l20-6v88zM250 400V318l-20-6v88z" fill="${YEL}"/>`, cardigan: `<path d="M170 304l30 96 30-96z" fill="${CREAM}"/><circle cx="196" cy="384" r="5" fill="${INK}"/>`,
    apron: `<path d="M150 400l12-90h76l12 90z" fill="${RED}"/>`, coat: `<path d="M160 306l40 60 40-60 22 12-46 82h-32l-46-82z" fill="${TEAL}"/>`,
    suit: `<path d="M166 306l34 94 34-94z" fill="${CREAM}"/><path d="M191 330h18l8 70h-34z" fill="${RED}"/>`, dress: `<path d="M156 312q44 50 88 0" fill="none" stroke="${CREAM}" stroke-width="12" stroke-dasharray="1 15" stroke-linecap="round"/>`,
    collar: `<path d="M166 304h68v26h-68z" fill="${CREAM}"/>`,
  }[look.top] || '';
  return `<svg class="face" viewBox="0 0 400 400" aria-hidden="true"><g class="bob">${back}
<path d="M40 400q6-86 116-96h88q110 10 116 96z" fill="${top}"/><path d="M250 306q104 12 110 94H286z" fill="url(#dots)" opacity=".35"/>${wear}
<path d="M166 262h68v46q-34 34-68 0z" fill="${d}"/>
<ellipse cx="112" cy="206" rx="15" ry="23" fill="${d}"/><ellipse cx="288" cy="206" rx="15" ry="23" fill="${d}"/>
<path d="M114 182q0-88 86-88t86 88q2 62-26 92-26 26-60 26t-60-26q-28-30-26-92z" fill="${s}"/>
<path d="M286 182q2 62-26 92-26 26-60 26 46-40 50-90 2-60-16-108 52 18 52 80z" fill="url(#dotsR)" opacity=".32"/>
${front}
<g class="eyes"><ellipse cx="164" cy="200" rx="8" ry="11" fill="${INK}"/><ellipse cx="236" cy="200" rx="8" ry="11" fill="${INK}"/><circle cx="167" cy="196" r="3" fill="#fff"/><circle cx="239" cy="196" r="3" fill="#fff"/></g>
<g stroke="${INK}" stroke-width="${bw}" stroke-linecap="round" class="brows"><path d="M146 ${176 - tilt}L180 ${174 + tilt}"/><path d="M254 ${176 - tilt}L220 ${174 + tilt}"/></g>
${look.glasses ? `<g fill="${CREAM}" fill-opacity=".28" stroke="${INK}" stroke-width="6"><circle cx="164" cy="202" r="28"/><circle cx="236" cy="202" r="28"/><path d="M192 200q8-7 16 0M136 198l-22-6M264 198l22-6" fill="none"/></g>` : ''}
<path d="M201 206q-18 30-4 34 8 2 14-2" fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"/>
${look.stache ? `<path d="M158 256q20-24 42-10 22-14 42 10-22 4-42-2-20 6-42 2z" fill="${HAIRC[look.hair]}"/>` : ''}
<g class="mouth">${mood > 0 ? `<path d="M172 262q28 26 56 0z" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` : `<path d="M176 ${mood < 0 ? 272 : 266}q24 ${mood < 0 ? -14 : 8} 48 0" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`}</g>
<ellipse class="mouth-open" cx="200" cy="268" rx="17" ry="12" fill="${INK}"/>
${phone ? `<g class="handset"><path d="M294 158q26-8 34 14l10 88q0 24-24 26l-14-2-2-26 12-6-8-58-12-4z" fill="${RED}"/><path d="M314 164q12 2 14 14l9 80q0 22-20 26" fill="none" stroke="${INK}" stroke-width="5" opacity=".5"/><path d="M262 388q-6-90 40-120l34-4q16 10 12 40-4 62-20 84z" fill="${s}"/><path d="M296 270h44M296 288h46M298 306h42" stroke="${d}" stroke-width="5" stroke-linecap="round"/></g>` : ''}</g></svg>`;
}
export const inspector = { hair: 'bun', skin: 3, top: 'coat', glasses: 1, brow: 2 };
