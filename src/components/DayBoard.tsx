import type { Absence, Cleaner, Visit } from '../types'
import { DAY_END, DAY_START, fmtDate, fmtTime } from '../logic/time'
import { CleanerRow, type Ghost } from './CleanerRow'
import { pos } from './VisitBlock'

interface Props {
  cleaners: Cleaner[]
  date: string
  visits: Visit[]
  absences: Absence[]
  weekHours: (cleanerId: string) => number
  nowMin?: number
  ghost?: Ghost
  selectedVisitId?: string
  onSelectVisit: (id: string) => void
  onMarkSick: (c: Cleaner, fromMin: number) => void
  onUndo: (a: Absence) => void
  onCover: (c: Cleaner) => void
  onOpenPhone: (cleanerId: string) => void
}

const HOURS = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START / 60 + i)

/** Visits drawn on a cleaner's row: the ones they do, plus the holes they left while absent. */
export function visitsForRow(visits: Visit[], cleanerId: string): Visit[] {
  return visits.filter(
    (v) => v.cleanerIds.includes(cleanerId) || ((v.status === 'uncovered' || v.status === 'cancelled') && v.missingCleanerIds.includes(cleanerId)),
  )
}

/** Visits moved away from this day, drawn at their original time so the supervisor sees where they went. */
export function movedAwayForRow(visits: Visit[], date: string, cleanerId: string): Visit[] {
  return visits
    .filter((v) => v.status === 'moved' && v.original.date === date && v.date !== date && v.original.cleanerIds.includes(cleanerId))
    .map((v) => ({ ...v, start: v.original.start, durationMin: v.original.durationMin }))
}

export function DayBoard(p: Props) {
  const dayVisits = p.visits.filter((v) => v.date === p.date)
  return (
    <section className="board" aria-label="Päivänäkymä">
      <div className="board__scroll">
        <div className="board__inner">
          <div className="board__head">
            <div className="row__who row__who--head">Siivooja · viikko h</div>
            <div className="row__track row__track--head" aria-hidden>
              {HOURS.filter((h) => p.nowMin === undefined || Math.abs(h * 60 - p.nowMin) >= 20).map((h) => (
                <span key={h} className={`hour${h * 60 === DAY_START ? ' hour--first' : h * 60 === DAY_END ? ' hour--last' : ''}`} style={{ left: pos(h * 60, 0).left }}>
                  {h}
                </span>
              ))}
              {p.nowMin !== undefined && (
                <span className="now-label" style={{ left: pos(p.nowMin, 0).left }}>
                  {fmtTime(p.nowMin)}
                </span>
              )}
            </div>
          </div>
          <div className="board__rows">
            {p.nowMin !== undefined && <div className="now-line" style={{ left: `calc(var(--who-w) + (100% - var(--who-w)) * ${(p.nowMin - DAY_START) / (DAY_END - DAY_START)})` }} aria-hidden />}
            {p.cleaners.map((c) => {
              const rowVisits = visitsForRow(dayVisits, c.id)
              const movedAway = movedAwayForRow(p.visits, p.date, c.id)
              return (
                <CleanerRow
                  key={c.id}
                  cleaner={c}
                  dateLabel={fmtDate(p.date)}
                  visits={rowVisits}
                  movedAway={movedAway}
                  absence={p.absences.find((a) => a.cleanerId === c.id && a.date === p.date)}
                  weekHours={p.weekHours(c.id)}
                  openCount={rowVisits.filter((v) => v.status === 'uncovered' && v.missingCleanerIds.includes(c.id)).length}
                  ghost={p.ghost?.cleanerId === c.id ? p.ghost : undefined}
                  selectedVisitId={p.selectedVisitId}
                  onSelectVisit={p.onSelectVisit}
                  onMarkSick={p.onMarkSick}
                  onUndo={p.onUndo}
                  onCover={p.onCover}
                  onOpenPhone={p.onOpenPhone}
                />
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

export function Legend() {
  return (
    <div className="legend" aria-label="Värien selitykset">
      <span><i className="sw sw--normal" /> Normaali</span>
      <span><i className="sw sw--action" /> ! Vaatii toimenpiteen</span>
      <span><i className="sw sw--changed" /> ↻ Sijainen / muutettu</span>
      <span><i className="sw sw--cancelled" /> ✕ Peruttu</span>
      <span><i className="sw sw--ghost" /> Esikatselu</span>
    </div>
  )
}
