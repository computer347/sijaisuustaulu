import type { Cleaner, Visit } from '../types'
import { DAY_END, DAY_START, fmtHours, fmtTime } from './time'
import { travelMinutes } from './travel'
import { areaOf, checkFeasibility, isActive, visitEnd, type BlockReason, type Slot, type World } from './feasibility'

/**
 * All scoring weights in one place. A real deployment would tune these together with supervisors
 * (or learn them from which suggestions supervisors actually pick).
 */
export const WEIGHTS = {
  base: 100,
  perPreviousVisit: 8,
  continuityCap: 40,
  regularCleanerBonus: 15,
  perExtraTravelMin: 1,
  perOvertimeHour: 10,
  underUtilisedBonus: 5,
  /** below this share of contract hours (after the visit) the cleaner counts as under-utilised */
  underUtilisedShare: 0.8,
}

export type ChipTone = 'good' | 'neutral' | 'warn'

export interface Chip {
  text: string
  tone: ChipTone
}

export interface ScoreLine {
  label: string
  points: number
}

export interface Candidate {
  cleaner: Cleaner
  score: number
  chips: Chip[]
  breakdown: ScoreLine[]
  extraTravelMin: number
}

export interface Blocked {
  cleaner: Cleaner
  reasons: BlockReason[]
}

export interface Ranking {
  candidates: Candidate[]
  blocked: Blocked[]
}

/** Hours booked for a cleaner across the whole (demo) week. */
export function weeklyHours(world: World, cleanerId: string, excludeVisitId?: string): number {
  return (
    world.visits
      .filter((v) => isActive(v) && v.id !== excludeVisitId && v.cleanerIds.includes(cleanerId))
      .reduce((sum, v) => sum + v.durationMin, 0) / 60
  )
}

/** Score a cleaner who is already known to be feasible for the slot. */
export function scoreCandidate(cleaner: Cleaner, slot: Slot, world: World, prev?: Visit, next?: Visit): Candidate {
  const w = WEIGHTS
  const chips: Chip[] = []
  const breakdown: ScoreLine[] = [{ label: 'Lähtöpisteet', points: w.base }]
  const area = slot.customer.area
  // continuity
  const count = slot.customer.visitHistory.find((h) => h.cleanerId === cleaner.id)?.count ?? 0
  if (count > 0) {
    const pts = Math.min(count * w.perPreviousVisit, w.continuityCap)
    breakdown.push({ label: `Tuttu asiakas (${count} käyntiä)`, points: pts })
    chips.push({ text: `✅ Käynyt asiakkaalla ${count} ${count === 1 ? 'kerran' : 'kertaa'}`, tone: 'good' })
  } else {
    chips.push({ text: 'Ei aiempia käyntejä tällä asiakkaalla', tone: 'neutral' })
  }
  if (slot.customer.regularCleanerIds.includes(cleaner.id)) {
    breakdown.push({ label: 'Asiakkaan vakiosiivooja', points: w.regularCleanerBonus })
    chips.push({ text: 'Asiakkaan vakiosiivooja', tone: 'good' })
  }

  // travel: extra minutes compared with the cleaner's existing route (or from home if idle)
  const fromArea = prev ? areaOf(world, prev) : cleaner.homeArea
  const toIn = travelMinutes(fromArea, area)
  let extra = toIn
  if (next) {
    const nextArea = areaOf(world, next)
    extra = toIn + travelMinutes(area, nextArea) - travelMinutes(fromArea, nextArea)
  }
  extra = Math.max(0, extra)
  breakdown.push({ label: `Lisämatka ${extra} min`, points: -extra * w.perExtraTravelMin })
  chips.push({
    text: prev ? `+${extra} min matkaa edellisestä käynnistä` : `+${extra} min lisämatkaa (lähtö kotoa, ${cleaner.homeArea})`,
    tone: extra <= 20 ? 'good' : extra <= 45 ? 'neutral' : 'warn',
  })

  // free window
  const freeFrom = prev ? visitEnd(prev) : DAY_START
  const freeTo = next ? next.start : DAY_END
  chips.push({ text: `Vapaata ${fmtTime(freeFrom)}–${fmtTime(freeTo)}`, tone: 'neutral' })

  // workload
  const booked = weeklyHours(world, cleaner.id, slot.excludeVisitId)
  const after = booked + slot.durationMin / 60
  const over = after - cleaner.weeklyContractHours
  if (over > 0) {
    const pts = -Math.round(over * w.perOvertimeHour)
    breakdown.push({ label: `Ylitys ${fmtHours(over)} h`, points: pts })
    chips.push({ text: `⚠️ Ylittää viikon sopimustunnit ${fmtHours(over)} h`, tone: 'warn' })
  } else if (after / cleaner.weeklyContractHours < w.underUtilisedShare) {
    breakdown.push({ label: 'Viikolla vapaata kapasiteettia', points: w.underUtilisedBonus })
    chips.push({ text: `Viikko ${fmtHours(after)}/${fmtHours(cleaner.weeklyContractHours)} h`, tone: 'neutral' })
  }

  const score = breakdown.reduce((s, l) => s + l.points, 0)
  return { cleaner, score, chips, breakdown, extraTravelMin: extra }
}

export function slotForVisit(visit: Visit, world: World): Slot {
  const customer = world.customers.find((c) => c.id === visit.customerId)!
  return { date: visit.date, start: visit.start, durationMin: visit.durationMin, customer, excludeVisitId: visit.id }
}

/** Rank every cleaner for a slot. Cleaners in `exclude` (e.g. the remaining pair partner) are skipped. */
export function rankForSlot(slot: Slot, world: World, cleaners: Cleaner[], exclude: string[] = []): Ranking {
  const candidates: Candidate[] = []
  const blocked: Blocked[] = []
  for (const cleaner of cleaners) {
    if (exclude.includes(cleaner.id)) continue
    const f = checkFeasibility(cleaner, slot, world)
    if (f.ok) candidates.push(scoreCandidate(cleaner, slot, world, f.prev, f.next))
    else blocked.push({ cleaner, reasons: f.reasons })
  }
  candidates.sort((a, b) => b.score - a.score || a.extraTravelMin - b.extraTravelMin || a.cleaner.name.localeCompare(b.cleaner.name))
  blocked.sort((a, b) => a.cleaner.name.localeCompare(b.cleaner.name))
  return { candidates, blocked }
}

/** Substitute suggestions for an uncovered visit. */
export function rankCandidates(visit: Visit, world: World, cleaners: Cleaner[]): Ranking {
  return rankForSlot(slotForVisit(visit, world), world, cleaners, visit.cleanerIds)
}
