import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Absence, Cleaner, Visit } from '../types'
import { customerById } from '../data/seed'
import { DAY_END, DAY_START, fmtHours, fmtTime } from '../logic/time'
import { PET_LABEL, SKILL_SHORT } from './labels'
import { VisitBlock, pos } from './VisitBlock'

export interface Ghost {
  visit: Visit
  cleanerId: string
}

interface Props {
  cleaner: Cleaner
  /** e.g. "ma 7.12.": shown in the menu so it is clear which day the absence is for */
  dateLabel: string
  visits: Visit[]
  movedAway: Visit[]
  absence?: Absence
  weekHours: number
  openCount: number
  ghost?: Ghost
  selectedVisitId?: string
  onSelectVisit: (id: string) => void
  onMarkSick: (c: Cleaner, fromMin: number) => void
  onUndo: (a: Absence) => void
  onCover: (c: Cleaner) => void
  onOpenPhone: (cleanerId: string) => void
}

const FROM_TIMES = Array.from({ length: (DAY_END - DAY_START) / 30 - 1 }, (_, i) => DAY_START + 30 + i * 30)

function RowMenu({ cleaner, absence, dateLabel, onMarkSick, onUndo, onOpenPhone }: Pick<Props, 'cleaner' | 'absence' | 'dateLabel' | 'onMarkSick' | 'onUndo' | 'onOpenPhone'>) {
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState(12 * 60)
  const [at, setAt] = useState<{ top: number; left: number }>()
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  // The menu is rendered in a portal with fixed positioning, so the sticky board columns can never cover or clip it.
  useLayoutEffect(() => {
    if (!open || !btnRef.current) return
    const r = btnRef.current.getBoundingClientRect()
    const width = 248
    const height = popRef.current?.offsetHeight ?? 140
    const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8)
    const below = r.bottom + 4
    const top = below + height > window.innerHeight - 8 ? Math.max(8, r.top - height - 4) : below
    setAt({ top, left })
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!popRef.current?.contains(t) && !btnRef.current?.contains(t)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btnRef.current?.focus()
      }
    }
    const onMove = () => setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [open])

  if (absence?.kind === 'loma') return null
  return (
    <div className="menu">
      <button
        ref={btnRef}
        className="icon-btn icon-btn--row"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Toiminnot: ${cleaner.name}`}
        title="Ilmoita poissaolo"
      >
        ⋯
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            className="menu__pop"
            role="menu"
            aria-label={`${cleaner.name}, ${dateLabel}`}
            style={{ top: at?.top ?? -9999, left: at?.left ?? -9999 }}
          >
            <div className="menu__label">
              {cleaner.name} · {dateLabel}
            </div>
            {absence ? (
              <button role="menuitem" className="menu__item" onClick={() => { setOpen(false); onUndo(absence) }}>
                Peru poissaolo
              </button>
            ) : (
              <>
                <button role="menuitem" className="menu__item" onClick={() => { setOpen(false); onMarkSick(cleaner, 0) }}>
                  Sairas koko päivän
                </button>
                <div className="menu__item menu__item--row">
                  <span>Sairas klo</span>
                  <select value={from} onChange={(e) => setFrom(Number(e.target.value))} aria-label="Sairas alkaen kellonaika">
                    {FROM_TIMES.map((t) => (
                      <option key={t} value={t}>{fmtTime(t)}</option>
                    ))}
                  </select>
                  <button className="btn btn--small btn--secondary" onClick={() => { setOpen(false); onMarkSick(cleaner, from) }}>
                    alkaen
                  </button>
                </div>
              </>
            )}
            <button role="menuitem" className="menu__item menu__item--sep" onClick={() => { setOpen(false); onOpenPhone(cleaner.id) }}>
              📱 Avaa {cleaner.name.split(' ')[0]}n puhelinnäkymä ↗
            </button>
          </div>,
          document.body,
        )}
    </div>
  )
}

export function CleanerRow(p: Props) {
  const { cleaner, absence, weekHours, openCount, ghost } = p
  const over = weekHours > cleaner.weeklyContractHours
  return (
    <div className={`row${absence ? ' row--absent' : ''}`} data-cleaner={cleaner.id}>
      <div className="row__who">
        <div className="row__l1">
          <span className="row__name">{cleaner.name}</span>
          <span className={`row__hours${over ? ' is-over' : ''}`} title="Viikon varatut tunnit / sopimustunnit">
            {fmtHours(weekHours)}/{fmtHours(cleaner.weeklyContractHours)} h
          </span>
        </div>
        <div className="row__l2">
          {absence ? (
            <>
              <span className={`status ${absence.kind === 'loma' ? 'status--muted' : 'status--action'}`}>
                {absence.kind === 'loma' ? 'Lomalla' : absence.fromMin > 0 ? `! Sairas ${fmtTime(absence.fromMin)}–` : '! Sairas'}
              </span>
              {absence.kind === 'sairas' && openCount > 0 && (
                <button className="link-btn" onClick={() => p.onCover(cleaner)}>
                  Kata {openCount} {openCount === 1 ? 'käynti' : 'käyntiä'} →
                </button>
              )}
            </>
          ) : (
            <span>{cleaner.homeArea.replace('Vantaa ', '').replace('Espoo ', '')}</span>
          )}
          {cleaner.skills.map((s) => (
            <span key={s} className="mini">{SKILL_SHORT[s]}</span>
          ))}
          {cleaner.allergies.map((a) => (
            <span key={a} className="mini" title={`Allergia: ${PET_LABEL[a].toLowerCase()}`}>⚕ {PET_LABEL[a].toLowerCase()}</span>
          ))}
        </div>
        <div className="row__act">
          <RowMenu cleaner={cleaner} absence={absence} dateLabel={p.dateLabel} onMarkSick={p.onMarkSick} onUndo={p.onUndo} onOpenPhone={p.onOpenPhone} />
        </div>
      </div>
      <div className="row__track">
        {absence && absence.fromMin > DAY_START && <div className="absent-from" style={{ left: pos(absence.fromMin, 0).left }} aria-hidden />}
        {p.visits.map((v) => (
          <VisitBlock key={v.id} visit={v} selected={v.id === p.selectedVisitId} onSelect={p.onSelectVisit} />
        ))}
        {p.movedAway.map((v) => (
          <VisitBlock key={`away-${v.id}`} visit={v} movedAway selected={v.id === p.selectedVisitId} onSelect={p.onSelectVisit} />
        ))}
        {ghost && (
          <div className="ghost" style={pos(ghost.visit.start, ghost.visit.durationMin)} aria-hidden>
            <span className="visit__name">{customerById(ghost.visit.customerId).name}</span>
            <span className="visit__l2">esikatselu</span>
          </div>
        )}
      </div>
    </div>
  )
}
