// Nations: the affinity-biased default labour profile (nations/profile.js, buildState). WRITTEN 2026-12-20.
import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultLaborProfile } from '../src/modules/nations/profile.js'

const sum = o => Object.values(o).reduce((s, x) => s + x, 0)

test('affinity re-weights the Estate template and the profile keeps the template total', () => {
  const out = defaultLaborProfile({ Cavalry: 0.2, Farming: 0.6, Crafts: 0.2 }, { Cavalry: 2 })
  assert.ok(Math.abs(sum(out) - 1) < 1e-9)
  assert.ok(out.Cavalry > 0.2 && out.Farming < 0.6, 'the leaning pool gains, the others give way')
  assert.ok(Math.abs(out.Cavalry / out.Farming - (0.2 * 2) / 0.6) < 1e-9, 'ratios follow the multipliers')
})

test('affinity never creates a pool the Estate does not work; no affinity (or all 1) leaves the template unchanged', () => {
  const share = { Farming: 0.7, Crafts: 0.3 }
  assert.equal(defaultLaborProfile(share, { Cavalry: 1.3 }).Cavalry, undefined)
  assert.deepEqual(defaultLaborProfile(share, {}), share); assert.deepEqual(defaultLaborProfile(share, undefined), share)
  const same = defaultLaborProfile(share, { Farming: 1, Crafts: 1 }); assert.ok(Math.abs(same.Farming - 0.7) < 1e-12)
})

test('degenerate input: an empty template stays empty; a zero multiplier drops a pool; all-zero falls back to the template', () => {
  assert.deepEqual(defaultLaborProfile({}, { A: 2 }), {})
  const z = defaultLaborProfile({ A: 0.5, B: 0.5 }, { A: 0 }); assert.equal(z.A, 0); assert.ok(Math.abs(z.B - 1) < 1e-9)
  assert.deepEqual(defaultLaborProfile({ A: 1 }, { A: 0 }), { A: 1 })
})
