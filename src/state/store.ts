import type { Absence, CustomerMessage, LogEntry, MessageKind, Visit } from '../types'
import { CLEANERS, CUSTOMERS, SEED_ABSENCES, WEEK, cleanerById, customerById, generateVisits } from '../data/seed'
import { cancelMessage, moveMessage, soloMessage, substituteMessage } from '../logic/messages'
import { fmtDate, fmtTime } from '../logic/time'
import type { World } from '../logic/feasibility'

export interface AppState {
  version: number
  selectedDate: string
  visits: Visit[]
  absences: Absence[]
  messages: CustomerMessage[]
  log: LogEntry[]
  seq: number
}

export const STATE_VERSION = 2
export const STORAGE_KEY = 'sijaisuustaulu-demo'

/** A pair visit done alone takes roughly 1.8× as long, rounded up to 15 min. */
export const SOLO_FACTOR = 1.8
export const soloDuration = (pairDurationMin: number) => Math.ceil((pairDurationMin * SOLO_FACTOR) / 15) * 15

export type Action =
  | { type: 'selectDate'; date: string }
  | { type: 'markSick'; cleanerId: string; date: string; fromMin: number; at: string; by?: 'siivooja' }
  | { type: 'undoAbsence'; absenceId: string; at: string }
  | { type: 'assign'; visitId: string; cleanerId: string; at: string }
  | { type: 'solo'; visitId: string; at: string }
  | { type: 'reschedule'; visitId: string; date: string; start: number; cleanerIds: string[]; at: string; by?: 'asiakas' }
  | { type: 'cancel'; visitId: string; reason: string; at: string; by?: 'asiakas' }
  | { type: 'customerAccept'; visitId: string; at: string }
  | { type: 'applyPlan'; steps: PlanStep[]; at: string }
  | { type: 'markAllSent'; at: string }
  | { type: 'scenarioFlu'; at: string }
  | { type: 'flag'; visitId: string; at: string }
  | { type: 'markSent'; messageId: string; at: string }
  | { type: 'editMessage'; messageId: string; text: string }
  | { type: 'reset' }
  /** used by the toast's "Kumoa" */
  | { type: 'restore'; state: AppState }

/** One step of a "Kata kaikki" plan, applied in order. */
export type PlanStep =
  | { kind: 'assign'; visitId: string; cleanerId: string }
  | { kind: 'solo'; visitId: string }
  | { kind: 'move'; visitId: string; date: string; start: number; cleanerIds: string[] }

/** The flu-day scenario: three cleaners call in sick on Thursday morning. */
export const FLU_DAY = { date: WEEK[3], cleanerIds: ['aino', 'elina', 'helmi'] }

export function initialState(): AppState {
  return {
    version: STATE_VERSION,
    selectedDate: WEEK[0],
    visits: generateVisits(),
    absences: [...SEED_ABSENCES],
    messages: [],
    log: [],
    seq: 1,
  }
}

export function worldOf(state: Pick<AppState, 'visits' | 'absences'>): World {
  return { visits: state.visits, absences: state.absences, customers: CUSTOMERS }
}

const nameOf = (id: string) => cleanerById(id).name
const names = (ids: string[]) => ids.map(nameOf).join(' ja ')

function addLog(s: AppState, at: string, text: string): AppState {
  return { ...s, seq: s.seq + 1, log: [{ id: `log-${s.seq}`, at, text }, ...s.log] }
}

/** Adds a draft message for a visit; an older unsent draft for the same visit is replaced. */
function addMessage(s: AppState, visit: Visit, kind: MessageKind, text: string, at: string): AppState {
  const msg: CustomerMessage = { id: `msg-${s.seq}`, visitId: visit.id, customerId: visit.customerId, kind, text, sent: false, createdAt: at }
  return { ...s, seq: s.seq + 1, messages: [...s.messages.filter((m) => m.sent || m.visitId !== visit.id), msg] }
}

function updateVisit(s: AppState, id: string, fn: (v: Visit) => Visit): AppState {
  return { ...s, visits: s.visits.map((v) => (v.id === id ? fn(v) : v)) }
}

const visitLabel = (v: Visit) => `${customerById(v.customerId).name} ${fmtDate(v.date)} klo ${fmtTime(v.start)}`

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'selectDate':
      return { ...state, selectedDate: action.date }

    case 'markSick': {
      const { cleanerId, date, fromMin, at } = action
      if (state.absences.some((a) => a.cleanerId === cleanerId && a.date === date)) return state
      const absence: Absence = { id: `abs-${state.seq}`, cleanerId, date, fromMin, kind: 'sairas' }
      let affected = 0
      const visits = state.visits.map((v) => {
        if (v.date !== date || v.status === 'cancelled' || !v.cleanerIds.includes(cleanerId) || v.start < fromMin) return v
        affected++
        return {
          ...v,
          snapshot: { cleanerIds: v.cleanerIds, status: v.status, missingCleanerIds: v.missingCleanerIds, resolution: v.resolution, substituteIds: v.substituteIds },
          cleanerIds: v.cleanerIds.filter((id) => id !== cleanerId),
          missingCleanerIds: [...v.missingCleanerIds, cleanerId],
          status: 'uncovered' as const,
          resolution: undefined,
          substituteIds: undefined,
          affectedByAbsenceId: absence.id,
          flagged: false,
        }
      })
      const s = { ...state, seq: state.seq + 1, visits, absences: [...state.absences, absence] }
      const from = fromMin > 0 ? `klo ${fmtTime(fromMin)} alkaen` : 'koko päivä'
      const who = action.by === 'siivooja' ? `${nameOf(cleanerId)} ilmoitti mobiilissa olevansa sairas` : `${nameOf(cleanerId)} merkitty sairaaksi`
      return addLog(s, at, `${who} ${fmtDate(date)} (${from}): ${affected} käyntiä kattamatta`)
    }

    case 'undoAbsence': {
      const absence = state.absences.find((a) => a.id === action.absenceId)
      if (!absence) return state
      let restored = 0
      let kept = 0
      const visits = state.visits.map((v) => {
        if (v.affectedByAbsenceId !== absence.id) return v
        if (v.status !== 'uncovered' || !v.snapshot) {
          kept++
          return v
        }
        restored++
        const snap = v.snapshot
        return {
          ...v,
          cleanerIds: snap.cleanerIds,
          status: snap.status,
          missingCleanerIds: snap.missingCleanerIds,
          resolution: snap.resolution,
          substituteIds: snap.substituteIds,
          snapshot: undefined,
          affectedByAbsenceId: undefined,
          flagged: false,
        }
      })
      const s = { ...state, visits, absences: state.absences.filter((a) => a.id !== absence.id) }
      const tail = kept > 0 ? `, ${kept} jo muutettua käyntiä jätettiin ennalleen` : ''
      return addLog(s, action.at, `Poissaolo peruttu: ${nameOf(absence.cleanerId)} ${fmtDate(absence.date)}. ${restored} käyntiä palautettu${tail}`)
    }

    case 'assign': {
      const visit = state.visits.find((v) => v.id === action.visitId)
      if (!visit || visit.cleanerIds.includes(action.cleanerId)) return state
      const replaced = visit.missingCleanerIds[0]
      const missing = visit.missingCleanerIds.slice(1)
      const updated: Visit = {
        ...visit,
        cleanerIds: [...visit.cleanerIds, action.cleanerId],
        substituteIds: [...(visit.substituteIds ?? []), action.cleanerId],
        missingCleanerIds: missing,
        status: missing.length === 0 ? 'substitute' : 'uncovered',
        resolution: missing.length === 0 ? 'sijainen' : undefined,
        flagged: false,
      }
      let s = updateVisit(state, visit.id, () => updated)
      s = addLog(s, action.at, `${nameOf(action.cleanerId)} sijaisena: ${visitLabel(visit)}${replaced ? ` (${nameOf(replaced)} sairaana)` : ''}`)
      const customer = customerById(visit.customerId)
      const absent = replaced ? [nameOf(replaced)] : []
      return addMessage(s, updated, 'sijainen', substituteMessage(customer, updated, absent, [nameOf(action.cleanerId)]), action.at)
    }

    case 'solo': {
      const visit = state.visits.find((v) => v.id === action.visitId)
      if (!visit || visit.cleanerIds.length !== 1 || visit.missingCleanerIds.length === 0) return state
      const updated: Visit = {
        ...visit,
        durationMin: soloDuration(visit.durationMin),
        missingCleanerIds: [],
        status: 'substitute',
        resolution: 'yksin',
        flagged: false,
      }
      let s = updateVisit(state, visit.id, () => updated)
      const solo = visit.cleanerIds[0]
      s = addLog(s, action.at, `${nameOf(solo)} tekee yksin: ${visitLabel(visit)}, kesto ${updated.durationMin} min`)
      return addMessage(s, updated, 'yksin', soloMessage(customerById(visit.customerId), updated, nameOf(visit.missingCleanerIds[0]), nameOf(solo)), action.at)
    }

    case 'reschedule': {
      const visit = state.visits.find((v) => v.id === action.visitId)
      if (!visit) return state
      const updated: Visit = {
        ...visit,
        date: action.date,
        start: action.start,
        durationMin: visit.original.durationMin,
        cleanerIds: action.cleanerIds,
        missingCleanerIds: [],
        status: 'moved',
        resolution: 'siirretty',
        flagged: false,
      }
      if (action.by === 'asiakas') {
        const s = updateVisit(state, visit.id, () => ({ ...updated, customerResponse: 'siirsi' as const }))
        return addLog(s, action.at, `Asiakas siirsi itse: ${visitLabel(visit)} → ${fmtDate(action.date)} klo ${fmtTime(action.start)} (${names(action.cleanerIds)})`)
      }
      let s = updateVisit(state, visit.id, () => updated)
      s = addLog(s, action.at, `Käynti siirretty: ${visitLabel(visit)} → ${fmtDate(action.date)} klo ${fmtTime(action.start)} (${names(action.cleanerIds)})`)
      const absent = visit.missingCleanerIds[0] ?? visit.original.cleanerIds[0]
      return addMessage(s, updated, 'siirto', moveMessage(customerById(visit.customerId), visit, updated, action.cleanerIds.map(nameOf), nameOf(absent)), action.at)
    }

    case 'cancel': {
      const visit = state.visits.find((v) => v.id === action.visitId)
      if (!visit) return state
      const updated: Visit = {
        ...visit,
        cleanerIds: [],
        missingCleanerIds: [...visit.missingCleanerIds, ...visit.cleanerIds],
        status: 'cancelled',
        resolution: 'peruttu',
        cancelReason: action.reason,
        flagged: false,
      }
      if (action.by === 'asiakas') {
        const s = updateVisit(state, visit.id, () => ({ ...updated, customerResponse: 'perui' as const }))
        return addLog(s, action.at, `Asiakas perui itse: ${visitLabel(visit)}`)
      }
      let s = updateVisit(state, visit.id, () => updated)
      s = addLog(s, action.at, `Käynti peruttu: ${visitLabel(visit)} (${action.reason})`)
      return addMessage(s, updated, 'peruutus', cancelMessage(customerById(visit.customerId), updated, action.reason), action.at)
    }

    case 'customerAccept': {
      const visit = state.visits.find((v) => v.id === action.visitId)
      if (!visit) return state
      const s = updateVisit(state, visit.id, (v) => ({ ...v, customerResponse: 'hyväksytty' }))
      return addLog(s, action.at, `Asiakas hyväksyi muutoksen: ${visitLabel(visit)}`)
    }

    case 'applyPlan': {
      let s = state
      for (const step of action.steps) {
        if (step.kind === 'assign') s = reducer(s, { type: 'assign', visitId: step.visitId, cleanerId: step.cleanerId, at: action.at })
        else if (step.kind === 'solo') s = reducer(s, { type: 'solo', visitId: step.visitId, at: action.at })
        else s = reducer(s, { type: 'reschedule', visitId: step.visitId, date: step.date, start: step.start, cleanerIds: step.cleanerIds, at: action.at })
      }
      return addLog(s, action.at, `Kata kaikki -suunnitelma hyväksytty: ${action.steps.length} käyntiä hoidettu kerralla`)
    }

    case 'markAllSent': {
      const unsent = state.messages.filter((m) => !m.sent)
      if (unsent.length === 0) return state
      const s = { ...state, messages: state.messages.map((m) => ({ ...m, sent: true })) }
      return addLog(s, action.at, `${unsent.length} asiakasviestiä merkitty lähetetyiksi`)
    }

    case 'scenarioFlu': {
      let s: AppState = { ...state, selectedDate: FLU_DAY.date }
      for (const id of FLU_DAY.cleanerIds) s = reducer(s, { type: 'markSick', cleanerId: id, date: FLU_DAY.date, fromMin: 0, at: action.at })
      return s
    }

    case 'flag': {
      const visit = state.visits.find((v) => v.id === action.visitId)
      if (!visit) return state
      const s = updateVisit(state, visit.id, (v) => ({ ...v, flagged: true }))
      return addLog(s, action.at, `Jätetty avoimeksi: ${visitLabel(visit)}`)
    }

    case 'markSent': {
      const msg = state.messages.find((m) => m.id === action.messageId)
      if (!msg || msg.sent) return state
      const s = { ...state, messages: state.messages.map((m) => (m.id === msg.id ? { ...m, sent: true } : m)) }
      return addLog(s, action.at, `Viesti merkitty lähetetyksi: ${customerById(msg.customerId).name} (${msg.kind})`)
    }

    case 'editMessage':
      return { ...state, messages: state.messages.map((m) => (m.id === action.messageId ? { ...m, text: action.text } : m)) }

    case 'reset':
      return initialState()

    case 'restore':
      return action.state
  }
}

const DAY_KEY = 'sijaisuustaulu-day'

/** Shared state as stored: the selected day is per window (sessionStorage), so synced windows don't fight over it. */
export function serialize(state: AppState): string {
  return JSON.stringify({ ...state, selectedDate: undefined })
}

export function parseState(raw: string | null, selectedDate: string): AppState | undefined {
  if (!raw) return undefined
  try {
    const parsed = JSON.parse(raw) as AppState
    if (parsed.version === STATE_VERSION && Array.isArray(parsed.visits)) return { ...parsed, selectedDate }
  } catch {
    // broken data: ignore
  }
  return undefined
}

function readDay(): string {
  try {
    const d = sessionStorage.getItem(DAY_KEY)
    if (d && WEEK.includes(d)) return d
  } catch {
    // ignore
  }
  return WEEK[0]
}

export function loadState(): AppState {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    // storage blocked: fall back to seed data
  }
  return parseState(raw, readDay()) ?? { ...initialState(), selectedDate: readDay() }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, serialize(state))
    sessionStorage.setItem(DAY_KEY, state.selectedDate)
  } catch {
    // storage may be unavailable (private mode); the demo still works in memory
  }
}

export { CLEANERS, WEEK }
