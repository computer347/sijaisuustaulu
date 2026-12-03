import type { Absence, Cleaner, Customer, Visit } from '../types'
import { DAY_END, DAY_START, fmtDuration, fmtTime, overlaps } from './time'
import { travelMinutes } from './travel'

/** Everything the pure logic needs to know about the current schedule. */
export interface World {
  visits: Visit[]
  absences: Absence[]
  customers: Customer[]
}

/** A time window we want someone to work in. */
export interface Slot {
  date: string
  start: number
  durationMin: number
  customer: Customer
  /** the visit being re-planned is ignored when looking at the cleaner's day */
  excludeVisitId?: string
}

export type BlockCode = 'absent' | 'overlap' | 'arrive' | 'next' | 'allergy' | 'skill' | 'dayBounds'

export interface BlockReason {
  code: BlockCode
  text: string
}

export interface Feasibility {
  ok: boolean
  reasons: BlockReason[]
  prev?: Visit
  next?: Visit
}

const PET_LABEL = { koira: 'koira', kissa: 'kissa' } as const
const SKILL_LABEL = { ikkunat: 'ikkunanpesu', muuttosiivous: 'muuttosiivous', toimisto: 'toimistosiivous' } as const

export const skillLabel = (s: keyof typeof SKILL_LABEL) => SKILL_LABEL[s]

export const visitEnd = (v: { start: number; durationMin: number }) => v.start + v.durationMin

export function isActive(v: Visit): boolean {
  return v.status !== 'cancelled'
}

/** The visits a cleaner is actually doing that day, sorted by start. */
export function cleanerDayVisits(world: World, cleanerId: string, date: string, excludeVisitId?: string): Visit[] {
  return world.visits
    .filter((v) => v.date === date && v.id !== excludeVisitId && isActive(v) && v.cleanerIds.includes(cleanerId))
    .sort((a, b) => a.start - b.start)
}

/** Absence that covers (part of) the given window, if any. */
export function findAbsence(world: World, cleanerId: string, date: string, start: number, end: number): Absence | undefined {
  return world.absences.find((a) => a.cleanerId === cleanerId && a.date === date && end > a.fromMin && start < 24 * 60)
}

function areaOf(world: World, v: Visit): string {
  return world.customers.find((c) => c.id === v.customerId)!.area
}

function customerName(world: World, v: Visit): string {
  return world.customers.find((c) => c.id === v.customerId)!.name
}

/** Hard constraints: if any reason is returned the cleaner cannot take the slot. */
export function checkFeasibility(cleaner: Cleaner, slot: Slot, world: World): Feasibility {
  const reasons: BlockReason[] = []
  const end = slot.start + slot.durationMin
  const area = slot.customer.area

  const absence = findAbsence(world, cleaner.id, slot.date, slot.start, end)
  if (absence) {
    reasons.push({
      code: 'absent',
      text: absence.kind === 'loma' ? 'Lomalla' : absence.fromMin > 0 ? `Sairaana klo ${fmtTime(absence.fromMin)} alkaen` : 'Sairaana',
    })
  }

  for (const pet of slot.customer.pets) {
    if (cleaner.allergies.includes(pet)) {
      reasons.push({ code: 'allergy', text: `Allergia: asiakkaalla ${PET_LABEL[pet]}` })
    }
  }

  for (const skill of slot.customer.requiredSkills) {
    if (!cleaner.skills.includes(skill)) {
      reasons.push({ code: 'skill', text: `Puuttuu taito: ${SKILL_LABEL[skill]}` })
    }
  }

  if (slot.start < DAY_START || end > DAY_END) {
    reasons.push({ code: 'dayBounds', text: `Ei mahdu työpäivään ${fmtTime(DAY_START)}–${fmtTime(DAY_END)}` })
  }

  const day = cleanerDayVisits(world, cleaner.id, slot.date, slot.excludeVisitId)
  const clash = day.find((v) => overlaps(slot.start, end, v.start, visitEnd(v)))
  let prev: Visit | undefined
  let next: Visit | undefined
  if (clash) {
    reasons.push({
      code: 'overlap',
      text: `Päällekkäinen käynti ${fmtTime(clash.start)}–${fmtTime(visitEnd(clash))} (${customerName(world, clash)})`,
    })
  } else {
    prev = [...day].reverse().find((v) => visitEnd(v) <= slot.start)
    next = day.find((v) => v.start >= end)
    if (prev) {
      const t = travelMinutes(areaOf(world, prev), area)
      if (visitEnd(prev) + t > slot.start) {
        reasons.push({
          code: 'arrive',
          text: `Ei ehdi: edellinen käynti päättyy ${fmtTime(visitEnd(prev))} (${areaOf(world, prev)}), matka ${fmtDuration(t)}`,
        })
      }
    }
    if (next) {
      const t = travelMinutes(area, areaOf(world, next))
      if (end + t > next.start) {
        reasons.push({
          code: 'next',
          text: `Ei ehdi seuraavalle käynnille klo ${fmtTime(next.start)} (${areaOf(world, next)}), matka ${fmtDuration(t)}`,
        })
      }
    }
  }

  return { ok: reasons.length === 0, reasons, prev, next }
}

export { areaOf }
