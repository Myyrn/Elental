// The Government's economic Events (economics/actions.js) and the in-kind consumption helper (economics/step.js `inKind`). WRITTEN, NOT YET RUN. Fake ctx with only the keys the code reads;
// the credit-pass and cascade edits in step.js (Government borrower/debtor, `govService`) are NOT exercised here. `grantGoods` goes through the real `scopeCtx` and `covers`
// (assumed: scopeCtx lists the cells of Regions owned by the Country through derive.worldmap.regionOwner; `{kind: 'empire'}` covers all of them).
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerEconomicsActions, sellGoods, mintCoin, grantGoods, econGovKey, METAL } from '../src/modules/economics/actions.js'
import { inKind } from '../src/modules/economics/step.js'

const defs = {}; registerEconomicsActions({ register: d => { defs[d.id] = d } })
const G = { kind: 'government', country: 'A' }
const mk = () => ({
  ruleset: { goods: { Grain: { baseValue: 2 }, [METAL]: { baseValue: 10 } } },
  derive: { economics: { zoneOf: () => 'hub', priceLevel: () => 1.5 }, worldmap: { regionOwner: r => ({ r1: 'A', r2: 'B' })[r] } },
  state: { meta: { turn: 3 }, world: { provinces: { pa: { owner: 'A' }, pb: { owner: 'B' } } },
    economy: { warehouses: {}, lastMarket: {}, coinage: { supply: 100 } },
    admin: { governments: { A: { ledger: 5, inventory: { Grain: 10, [METAL]: 4 } } } },
    polity: { cells: { 'n|e1|r1': { population: 100, wealth: 50 }, 'n|e2|r1': { population: 300, wealth: 0 }, 'm|e1|r2': { population: 500, wealth: 10 } } } } })
const act = (type, params, actor = G) => ({ actor, type, params })
const ok = (ctx, a) => defs[a.type].validate(ctx, a)

test('all four are registered as ungated, public Government events', () => {
  for (const id of ['governmentSell', 'governmentGrant', 'mint', 'borrow']) { assert.ok(defs[id], id); assert.equal(defs[id].class, 'event'); assert.equal(defs[id].gateDomain({}, {}), null); assert.equal(defs[id].defaultVisibility, 'public'); assert.deepEqual(defs[id].costs(), []) }
})

test('governmentSell: goods leave the inventory for the province warehouse, the last derived price goes to the Ledger; only what fits is sold; the fallback price is base × price level', () => {
  const ctx = mk(); ctx.state.economy.lastMarket = { hub: { Grain: { price: 3 } } }
  assert.equal(ok(ctx, act('governmentSell', { good: 'Grain', qty: 4, province: 'pa' })).ok, true)
  defs.governmentSell.apply(ctx, act('governmentSell', { good: 'Grain', qty: 4, province: 'pa' }))
  assert.equal(ctx.state.admin.governments.A.inventory.Grain, 6); assert.equal(ctx.state.economy.warehouses.pa.stock.Grain, 4); assert.equal(ctx.state.admin.governments.A.ledger, 5 + 12)
  const c2 = mk(); c2.state.economy.warehouses.pa = { capacity: 3, stock: { Wool: 1 } }                      // room for 2 of the 4
  const r = sellGoods(c2, 'A', 'Grain', 4, 'pa'); assert.deepEqual([r.sold, r.price, r.proceeds], [2, 3, 6], 'no lastMarket entry: 2 × 1.5')
  assert.equal(c2.state.admin.governments.A.inventory.Grain, 8, 'the unsold part stays')
  const c3 = mk(); c3.state.economy.warehouses.pa = { capacity: 1, stock: { Wool: 1 } }; assert.equal(sellGoods(c3, 'A', 'Grain', 4, 'pa').sold, 0)
})

test('governmentSell: refused for a foreign province, too much, an unknown good, a cell actor', () => {
  const ctx = mk()
  assert.equal(ok(ctx, act('governmentSell', { good: 'Grain', qty: 4, province: 'pb' })).ok, false)
  assert.equal(ok(ctx, act('governmentSell', { good: 'Grain', qty: 11, province: 'pa' })).ok, false)
  assert.equal(ok(ctx, act('governmentSell', { good: 'Nope', qty: 1, province: 'pa' })).ok, false)
  assert.equal(ok(ctx, act('governmentSell', { good: 'Grain', qty: 0, province: 'pa' })).ok, false)
  assert.equal(ok(ctx, act('governmentSell', { good: 'Grain', qty: 1, province: 'pa' }, { kind: 'cell', key: 'n|e1|r1' })).ok, false)
})

test('governmentGrant: shared by population among the Country\'s covered cells into `provision`; a decaying Opinion modifier sized like a loss share; no Ledger flow; foreign cells untouched', () => {
  const ctx = mk(), a = act('governmentGrant', { good: 'Grain', qty: 8, scope: { kind: 'empire' } })
  assert.equal(ok(ctx, a).ok, true); defs.governmentGrant.apply(ctx, a)
  const c = ctx.state.polity.cells, near = c['n|e1|r1'], far = c['n|e2|r1']
  assert.ok(Math.abs(near.provision.Grain - 2) < 1e-9 && Math.abs(far.provision.Grain - 6) < 1e-9, 'qty × population / Σ population (100 and 300)')
  assert.equal(c['m|e1|r2'].provision, undefined, 'a cell of another Country gets nothing')
  assert.equal(ctx.state.admin.governments.A.inventory.Grain, 2); assert.equal(ctx.state.admin.governments.A.ledger, 5, 'no Ledger flow')
  const m1 = near.opinionGovMods[0], m2 = far.opinionGovMods[0]
  assert.equal(m1.id, 'grant.3.Grain'); assert.equal(m1.source, 'grant'); assert.ok(m1.decay)
  assert.ok(Math.abs(m1.value - 4 / 54) < 1e-6, `v/(wealth+v) = 4/54, got ${m1.value}`); assert.ok(Math.abs(m2.value - 1) < 1e-6, 'a cell with no Wealth gets the full unit')
  assert.equal(econGovKey(ctx, 'grant.opinion'), 1)
  assert.equal(grantGoods(mk(), 'A', 'Grain', 1, { kind: 'empire' }), 2, 'returns the number of cells served')
})

test('governmentGrant: refused without a scope, without stock, or with a scope that covers nobody', () => {
  const ctx = mk()
  assert.equal(ok(ctx, act('governmentGrant', { good: 'Grain', qty: 1 })).ok, false)
  assert.equal(ok(ctx, act('governmentGrant', { good: 'Grain', qty: 99, scope: { kind: 'empire' } })).ok, false)
  const empty = mk(); for (const k of Object.keys(empty.state.polity.cells)) empty.state.polity.cells[k].population = 0
  assert.equal(ok(empty, act('governmentGrant', { good: 'Grain', qty: 1, scope: { kind: 'empire' } })).ok, false)
})

test('inKind: takes granted goods over the alternatives in order, never more than the need, and leaves the rest', () => {
  const c = { provision: { Bread: 3, 'Preserved Food': 5 } }, item = { any: ['Bread', 'Preserved Food'] }
  assert.equal(inKind(c, item, 4), 4); assert.deepEqual(c.provision, { Bread: 0, 'Preserved Food': 4 })
  assert.equal(inKind(c, item, 10), 4); assert.deepEqual(c.provision, { Bread: 0, 'Preserved Food': 0 })
  assert.equal(inKind({}, item, 5), 0, 'a cell with no provision takes nothing')
})

test('mint: face = q × base / fineness goes to the Ledger and the coinage supply, the metal leaves the inventory; the issuer record is the face-weighted fineness; debasement raises the face', () => {
  const ctx = mk(), a = act('mint', { metal: 2, fineness: 0.5 })
  assert.equal(ok(ctx, a).ok, true); defs.mint.apply(ctx, a)
  const g = ctx.state.admin.governments.A, co = ctx.state.economy.coinage
  assert.equal(g.inventory[METAL], 2); assert.equal(g.ledger, 5 + 40); assert.equal(co.supply, 140)                      // 2 × 10 / 0.5 = 40
  assert.deepEqual(co.issuers.A, { fineness: 0.5, face: 40, seigniorage: 20 })
  const r = mintCoin(ctx, 'A', 2, 1); assert.deepEqual([r.face, r.seigniorage], [20, 0], 'full fineness: no seigniorage')
  assert.ok(Math.abs(co.issuers.A.fineness - (0.5 * 40 + 1 * 20) / 60) < 1e-9); assert.equal(co.issuers.A.face, 60); assert.equal(co.issuers.A.seigniorage, 20)
})

test('mint: refused for no metal, fineness outside (0, 1], a non-positive quantity', () => {
  const ctx = mk()
  assert.equal(ok(ctx, act('mint', { metal: 5, fineness: 0.5 })).ok, false); assert.equal(ok(ctx, act('mint', { metal: 1, fineness: 1.2 })).ok, false)
  assert.equal(ok(ctx, act('mint', { metal: 1, fineness: 0 })).ok, false); assert.equal(ok(ctx, act('mint', { metal: 0, fineness: 0.5 })).ok, false)
})

test('borrow: records this turn\'s request (replacing an earlier one); refused for a non-positive amount or a cell actor', () => {
  const ctx = mk()
  assert.equal(ok(ctx, act('borrow', { amount: 30 })).ok, true); defs.borrow.apply(ctx, act('borrow', { amount: 30 })); assert.equal(ctx.state.admin.governments.A.borrowRequest, 30)
  defs.borrow.apply(ctx, act('borrow', { amount: 12 })); assert.equal(ctx.state.admin.governments.A.borrowRequest, 12)
  assert.equal(ok(ctx, act('borrow', { amount: 0 })).ok, false); assert.equal(ok(ctx, act('borrow', { amount: 5 }, { kind: 'cell', key: 'n|e1|r1' })).ok, false)
})
