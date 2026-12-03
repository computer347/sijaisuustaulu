import type { Cleaner, Visit } from '../types'
import { checkFeasibility, type World } from './feasibility'
import { rankCandidates } from './ranking'
import { findRescheduleSlots } from './reschedule'

/**
 * "Kata kaikki": plan every open visit of a bad day together.
 *
 * Covering visits one at a time (always taking the best person for the current visit) can use up
 * the only person who fits a later visit. The planner instead runs a small beam search over the
 * open visits in time order. Each partial plan keeps its own simulated schedule, so later
 * suggestions account for earlier choices, and the plan with the best total value wins.
 * Greedy = the same search with beam width 1, so the two are directly comparable.
 */
export const PLANNER = {
  beamWidth: 40,
  candidatesPerVisit: 5,
  /** value of letting the remaining pair partner do the visit alone: familiar, no extra travel */
  soloValue: 95,
  /** moving a visit inconveniences the customer, but beats leaving it open */
  moveValue: -60,
  openValue: -250,
  /** fully loaded cleaner cost, used to show extra travel in euros (same assumption as the profitability analysis) */
  costPerHourEur: 30,
}

export type PlanKind = 'assign' | 'solo' | 'move' | 'open'

export interface PlanItem {
  visitId: string
  kind: PlanKind
  cleanerIds: string[]
  date?: string
  start?: number
  value: number
  extraTravelMin: number
  familiar: boolean
}

export interface Plan {
  items: PlanItem[]
  value: number
  covered: number
  solo: number
  moved: number
  open: number
  familiar: number
  extraTravelMin: number
  travelEur: number
}

export const SOLO_FACTOR = 1.8
const soloDur = (d: number) => Math.ceil((d * SOLO_FACTOR) / 15) * 15

function familiarWith(world: World, visit: Visit, cleanerId: string): boolean {
  const c = world.customers.find((x) => x.id === visit.customerId)!
  return c.regularCleanerIds.includes(cleanerId) || c.visitHistory.some((h) => h.cleanerId === cleanerId && h.count > 0)
}

/** Apply one plan item to a copy of the world so the next visits see it. */
function applyItem(world: World, visit: Visit, item: PlanItem): World {
  const visits = world.visits.map((v) => {
    if (v.id !== visit.id) return v
    if (item.kind === 'assign') return { ...v, cleanerIds: [...v.cleanerIds, ...item.cleanerIds], missingCleanerIds: [], status: 'substitute' as const }
    if (item.kind === 'solo') return { ...v, durationMin: soloDur(v.durationMin), missingCleanerIds: [], status: 'substitute' as const }
    if (item.kind === 'move') return { ...v, date: item.date!, start: item.start!, durationMin: v.original.durationMin, cleanerIds: item.cleanerIds, missingCleanerIds: [], status: 'moved' as const }
    return v
  })
  return { ...world, visits }
}

function optionsFor(visit: Visit, world: World, cleaners: Cleaner[], dates: string[]): PlanItem[] {
  const current = world.visits.find((v) => v.id === visit.id)!
  const opts: PlanItem[] = []
  const ranking = rankCandidates(current, world, cleaners)
  for (const c of ranking.candidates.slice(0, PLANNER.candidatesPerVisit)) {
    opts.push({ visitId: visit.id, kind: 'assign', cleanerIds: [c.cleaner.id], value: c.score, extraTravelMin: c.extraTravelMin, familiar: familiarWith(world, visit, c.cleaner.id) })
  }
  if (current.cleanerIds.length === 1 && current.missingCleanerIds.length > 0) {
    const partner = cleaners.find((c) => c.id === current.cleanerIds[0])!
    const customer = world.customers.find((c) => c.id === current.customerId)!
    const f = checkFeasibility(partner, { date: current.date, start: current.start, durationMin: soloDur(current.durationMin), customer, excludeVisitId: current.id }, world)
    if (f.ok) opts.push({ visitId: visit.id, kind: 'solo', cleanerIds: [partner.id], value: PLANNER.soloValue, extraTravelMin: 0, familiar: true })
  }
  if (opts.length === 0) {
    const slot = findRescheduleSlots(current, world, cleaners, dates)[0]
    if (slot) opts.push({ visitId: visit.id, kind: 'move', cleanerIds: slot.cleanerIds, date: slot.date, start: slot.start, value: PLANNER.moveValue, extraTravelMin: 0, familiar: slot.regular })
  }
  opts.push({ visitId: visit.id, kind: 'open', cleanerIds: [], value: PLANNER.openValue, extraTravelMin: 0, familiar: false })
  return opts.sort((a, b) => b.value - a.value)
}

interface Node {
  world: World
  items: PlanItem[]
  value: number
}

export function planOpenVisits(openVisits: Visit[], world: World, cleaners: Cleaner[], dates: string[], beamWidth = PLANNER.beamWidth): Plan {
  const order = [...openVisits].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.id.localeCompare(b.id))
  let beam: Node[] = [{ world, items: [], value: 0 }]
  for (const visit of order) {
    const next: Node[] = []
    for (const node of beam) {
      const opts = optionsFor(visit, node.world, cleaners, dates)
      for (const item of beamWidth === 1 ? opts.slice(0, 1) : opts) {
        next.push({ world: applyItem(node.world, visit, item), items: [...node.items, item], value: node.value + item.value })
      }
    }
    next.sort((a, b) => b.value - a.value || key(a).localeCompare(key(b)))
    beam = next.slice(0, beamWidth)
  }
  return summarize(beam[0].items)
}

const key = (n: Node) => n.items.map((i) => `${i.kind}:${i.cleanerIds.join('+')}`).join('|')

function summarize(items: PlanItem[]): Plan {
  const count = (k: PlanKind) => items.filter((i) => i.kind === k).length
  const extraTravelMin = items.reduce((s, i) => s + i.extraTravelMin, 0)
  return {
    items,
    value: items.reduce((s, i) => s + i.value, 0),
    covered: count('assign'),
    solo: count('solo'),
    moved: count('move'),
    open: count('open'),
    familiar: items.filter((i) => i.familiar && i.kind !== 'open').length,
    extraTravelMin,
    travelEur: Math.round((extraTravelMin / 60) * PLANNER.costPerHourEur),
  }
}

/** Baseline for comparison: cover the visits one at a time, always taking the best option right now. */
export function planGreedy(openVisits: Visit[], world: World, cleaners: Cleaner[], dates: string[]): Plan {
  return planOpenVisits(openVisits, world, cleaners, dates, 1)
}
