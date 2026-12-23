// ui/pickers.js — nothing is typed except numbers (ui__kb, Rule 31): text and JSON fields become selects, tick boxes or number inputs. Tooltips for buttons.
const o2 = a => (a ?? []).map(x => (typeof x === 'object' ? x : { v: x, l: x }))
export function pick(fd, o, v) {
  const sel = (options, blank) => ({ ...fd, type: 'select', options: [...(blank ? [{ v: '', l: blank }] : []), ...o2(options)] }), multi = options => ({ ...fd, type: 'multi', options: o2(options) }), n = fd.name
  if (fd.type === 'json') return null
  if (n === 'value' && 'entry' in v) { const [kind, id] = String(v.entry).split(':'), t = o.defs?.[kind]?.[id]?.valueType
    return !t || t === 'bool' || t === 'bitmask' ? sel([{ v: 'true', l: 'Granted' }, { v: 'false', l: 'Forbidden' }, { v: 'remove', l: 'Inherit' }]) : { ...fd, type: 'number', label: 'Value (blank: inherit)', step: 'any' } }
  if (fd.type !== 'text') return fd
  if (n.startsWith('ideal_') || n === 'floor' || n === 'ceiling') return { ...fd, type: 'number', step: 0.1 }
  if (['province', 'at', 'from', 'to', 'a', 'b'].includes(n)) return sel(o.provinces, 'choose a province')
  if (n === 'good') return sel(o.goods)
  if (n === 'goods') return multi(o.goods)
  if (n === 'nation') return sel(o.nations, 'choose a Nation')
  if (n === 'nations') return multi(o.nations)
  if (n === 'estate') return sel(o.estates, 'everyone')
  if (n === 'pool') return sel(o.pools)
  if (n === 'templateId') return sel(['Default'])
  if (n === 'against') return sel(o.countries, 'none')
  if (n === 'cooperation') return multi(['Trade', 'Science', 'Culture'])
  if (n === 'addresses') return multi(o.needs)
  if (n === 'terms') return multi(o.optTerms)
  if (n === 'domains') return multi(['war', 'taxLaw', 'treaty', 'market', 'retinue'])
  return fd }
export const TIPS = {
  setTaxLaw: 'Set market and wealth tax rates for the Scope', placeRequisition: 'Take a share of a good from the Scope', reformRightsDuties: 'Grant, forbid or lift a Right or Duty', mobilize: 'Raise the levy in the Scope', demobilize: 'Send levies home', fieldUnits: 'Raise a new army from one cell', orderMove: 'March an army to a province', setTactic: 'Choose how an army fights', declareWar: 'Start a war with chosen goals', proposePeace: 'Offer peace once, judged immediately', openPeaceConference: 'Negotiate peace terms on a table', borrow: 'Take a loan for the Government', defaultDebt: 'Repudiate Government debts', persuade: 'Spend money to win a faction over', proposeAnswer: 'Put a Government act to a debate', extendDebates: 'Keep a Question discussed longer', setControlAllocation: 'Decide where Control goes', setObservationAllocation: 'Decide where Observation goes',
  'End Turn': 'Resolve this turn', 'Actions…': 'Every Government action, by category', Fit: 'Show the whole map', '+': 'Zoom in', '−': 'Zoom out', '✕': 'Remove', '↑': 'Raise priority', '↓': 'Lower priority', Preview: 'Check validity and Vetoes without doing anything', 'Queue order': 'Add to this turn\u2019s orders', Cancel: 'Close without queuing', Commitments: 'Standing commitments', 'Queue changes': 'Queue this dial as an order', Empire: 'Clear the Scope' }
