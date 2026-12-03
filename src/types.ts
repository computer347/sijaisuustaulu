export type Skill = 'ikkunat' | 'muuttosiivous' | 'toimisto'
export type Pet = 'koira' | 'kissa'

export interface Area {
  name: string
  lat: number
  lng: number
}

export interface Cleaner {
  id: string
  name: string
  homeArea: string
  skills: Skill[]
  allergies: Pet[]
  weeklyContractHours: number
  pairWith?: string
}

export interface Customer {
  id: string
  name: string
  area: string
  address: string
  pets: Pet[]
  requiredSkills: Skill[]
  accessNote: string
  regularCleanerIds: string[]
  visitHistory: { cleanerId: string; count: number }[]
}

export type VisitStatus = 'normal' | 'uncovered' | 'substitute' | 'moved' | 'cancelled'

export interface Visit {
  id: string
  customerId: string
  /** ISO date YYYY-MM-DD */
  date: string
  /** minutes from midnight */
  start: number
  durationMin: number
  /** cleaners currently assigned */
  cleanerIds: string[]
  status: VisitStatus
  /** the seed assignment, used for undo */
  original: { date: string; start: number; durationMin: number; cleanerIds: string[] }
  /** cleaners that should be here but are absent (set when marked sick) */
  missingCleanerIds: string[]
  /** absence that made this visit uncovered */
  affectedByAbsenceId?: string
  snapshot?: VisitSnapshot
  /** set when a supervisor resolved the visit after the absence */
  resolution?: 'sijainen' | 'yksin' | 'siirretty' | 'peruttu'
  substituteIds?: string[]
  cancelReason?: string
  /** supervisor chose to leave it open for now */
  flagged?: boolean
  /** what the customer answered via their own link */
  customerResponse?: 'hyväksytty' | 'siirsi' | 'perui'
}

export interface Absence {
  id: string
  cleanerId: string
  date: string
  /** absent from this minute onwards (0 = whole day) */
  fromMin: number
  kind: 'sairas' | 'loma'
}

export type MessageKind = 'sijainen' | 'yksin' | 'siirto' | 'peruutus'

export interface CustomerMessage {
  id: string
  visitId: string
  customerId: string
  kind: MessageKind
  text: string
  sent: boolean
  createdAt: string
}

export interface LogEntry {
  id: string
  at: string
  text: string
}

/** What a visit looked like right before an absence touched it (for "Peru poissaolo"). */
export interface VisitSnapshot {
  cleanerIds: string[]
  status: VisitStatus
  missingCleanerIds: string[]
  resolution?: Visit['resolution']
  substituteIds?: string[]
}
