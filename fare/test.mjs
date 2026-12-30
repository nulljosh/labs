import assert from 'node:assert'
import { readFileSync } from 'node:fs'

const read = eval(`(${readFileSync(new URL('shared/balance.js', import.meta.url), 'utf8')}\n)`)

assert.equal(read('Stored ValueLearn more\n$12.40\n Remove AutoLoad'), '12.40')
assert.equal(read('Stored Value\n\n   Learn more   \n -$1.25'), '-1.25')
assert.equal(read('Stored Value $1,020.00'), '1020.00')
// Signed out, or only the small print that names it: no balance, never a wrong one.
assert.equal(read('Sign in to your account'), '')
assert.equal(read('AutoLoad $10.00 the next time it is tapped after the Stored Value drops below $5.'), '')
assert.equal(read('converted to Stored Value on your Compass Card. You will pay $1.00/day'), '')
console.log('balance.js ok')

const load = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
const card = eval(`(${load('shared/card.js')}\n)`)
assert.deepEqual(card('Card last used:\nJan-02-2026 05:11 PM\n You currently have no passes. This card is set to AutoLoad $10.00 the next time'),
  { lastUsed: 'Jan-02-2026 05:11 PM', autoload: '$10.00', noPass: true })
assert.deepEqual(card('Sign in'), { lastUsed: '', autoload: '', noPass: false })
// `tap` may only open a flow. Anything that acts at once (remove, enrol, report, replace) is `show`: scrolled to, never clicked.
for (const f of JSON.parse(load('shared/features.json'))) assert(!/remove|enrol|report|replace|program/i.test(f.tap || ''), f.title)
console.log('card.js and features.json ok')
