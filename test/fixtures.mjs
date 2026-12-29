// writes awkward data sets and builds a page from each. usage: node test/fixtures.mjs <folder>
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const out = process.argv[2], here = new URL('..', import.meta.url);
const id = i => String(2000000000000000000n + BigInt(i) * 4000000n);
export const hostile = [
  { id: id(1), handle: '"><img src=x onerror=window.__pwned=1>', name: '</script><script>window.__pwned=1</script>', date: 'nonsense', text: '<svg onload=window.__pwned=1> javascript:alert(1) https://a.example/"onmouseover="window.__pwned=1 __proto__ constructor __HASH__ /*DATA*/null $& $\'', notes: ['<iframe src=https://example.com></iframe>'] },
  { id: id(2), handle: null, text: 'x '.repeat(30000) }, { id: id(3) }, { id: id(3), handle: 'duplicate' }, { id: '"><img>' }, { id: 7 }, null, 5, 'text', [],
  { id: id(4), handle: 'rtl', text: 'שלום \u202e evil \u0000 é 😀', notes: 'not a list', topics: [null, 3] },
];
const words = 'agent claude video game paywall icon model server tiktok steam font voice launch review ship test'.split(' ');
export const many = n => Array.from({ length: n }, (_, i) => ({ id: id(i + 10), handle: `user${i % 700}`, text: Array.from({ length: 12 + i % 30 }, (_, k) => words[(i * 7 + k * 13) % words.length] + (k % 5 ? '' : i % 900)).join(' ') }));
if (out) {
  for (const [name, data] of Object.entries({ hostile, empty: [], one: many(1), big: many(5000) })) {
    fs.writeFileSync(`${out}/${name}.json`, JSON.stringify(data));
    const t = Date.now();
    execFileSync(process.execPath, ['src/build.mjs', `${out}/${name}.json`, `${out}/${name}.html`], { cwd: here, stdio: ['ignore', 'ignore', 'inherit'] });
    console.log(`${name}: built in ${Date.now() - t} ms`);
  }
  fs.writeFileSync(`${out}/broken.html`, '<!DOCTYPE html><p>half a pa');
}
