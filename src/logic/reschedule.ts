import type { Cleaner, Visit } from '../types'
import { DAY_END, DAY_START } from './time'
import { checkFeasibility, findAbsence, type World } from './feasibility'
import { scoreCandidate } from './ranking'

export interface SlotOption {
  date: string
  start: number
  cleanerIds: string[]
  /** true if the slot keeps the customer's regular cleaner(s) */
  regular: boolean
  score: number
}

export const RESCHEDULE = { stepMin: 15, maxSlots: 3 }

/**
 * The nearest feasible new times for a visit on the following days.
 * One option per day (the best one), at most 3, sorted by time.
 * The customer's regular cleaner is preferred whenever they are available that day,
 * so a one-day sickness usually moves the visit to the regular cleaner's next free slot.
 * Pair visits are only moved together with the original pair.
 */
export function findRescheduleSlots(visit: Visit, world: World, cleaners: Cleaner[], dates: string[]): SlotOption[] {
  const customer = world.customers.find((c) => c.id === visit.customerId)!
  const team = visit.original.cleanerIds
  const durationMin = visit.original.durationMin
  const options: SlotOption[] = []

  for (const date of dates.filter((d) => d > visit.date).sort()) {
    let best: SlotOption | undefined
    const consider = (o: SlotOption) => {
      if (!best || (o.regular && !best.regular) || (o.regular === best.regular && (o.score > best.score || (o.score === best.score && o.start < best.start)))) {
        best = o
      }
    }

    const teams: Cleaner[][] =
      team.length > 1 ? [team.map((id) => cleaners.find((c) => c.id === id)!)] : cleaners.map((c) => [c])

    for (const members of teams) {
      // earliest feasible start for this cleaner/team on this day
      for (let start = DAY_START; start + durationMin <= DAY_END; start += RESCHEDULE.stepMin) {
        const slot = { date, start, durationMin, customer, excludeVisitId: visit.id }
        const checks = members.map((m) => checkFeasibility(m, slot, world))
        if (checks.every((f) => f.ok)) {
          const score = checks.reduce((s, f, i) => s + scoreCandidate(members[i], slot, world, f.prev, f.next).score, 0) / members.length
          const regular = members.every((m) => customer.regularCleanerIds.includes(m.id))
          consider({ date, start, cleanerIds: members.map((m) => m.id), regular, score })
          break
        }
      }
    }
    if (best) options.push(best)
    if (options.length >= RESCHEDULE.maxSlots) break
  }
  return options
}

/** Is the cleaner away for the whole day? (Used in the UI to explain why the regular cleaner is not offered.) */
export function absentAllDay(world: World, cleanerId: string, date: string): boolean {
  return !!findAbsence(world, cleanerId, date, DAY_START, DAY_END)
}
