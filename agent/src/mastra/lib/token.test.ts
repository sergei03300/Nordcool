import assert from 'node:assert/strict'
import { sign, verify } from './token'

const key = 'x'.repeat(40)
const exp = Math.floor(Date.now() / 1000) + 60
const t = sign({ sub: 'customer:1', cid: 1, loc: 'pl', aud: 'agent', exp }, key)
assert.equal(verify(t, key, 'agent')?.cid, 1)
assert.equal(verify(t, key, 'shop'), null, 'wrong audience')
assert.equal(verify(t, 'y'.repeat(40), 'agent'), null, 'wrong key')
assert.equal(verify(t.slice(0, -2) + 'AA', key, 'agent'), null, 'tampered')
assert.equal(verify(sign({ sub: 'g', cid: null, loc: 'pl', aud: 'agent', exp: 1 }, key), key, 'agent'), null, 'expired')
console.log('token tests ok')
