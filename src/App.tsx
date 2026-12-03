import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Absence, Cleaner } from './types'
import { CLEANERS, WEEK, cleanerById, customerById, firstName } from './data/seed'
import { fmtDate, fmtTime } from './logic/time'
import { rankCandidates, weeklyHours } from './logic/ranking'
import { TRAVEL } from './logic/travel'
import { worldOf, type Action } from './state/store'
import { nowHHMM, useAppState } from './state/useAppState'
import { DayBoard, Legend } from './components/DayBoard'
import { CoverPanel } from './components/CoverPanel'
import { EventLog, Messages, Queue, Stats } from './components/Sidebar'
import { Modal } from './components/Modal'
import { Toast, type ToastData } from './components/Toast'
import { Coach, type CoachStep } from './components/Coach'
import { PlanPanel } from './components/PlanPanel'
import { openPhone } from './views/openPhone'
import { statusLabel } from './components/labels'

const HINT_KEY = 'sijaisuustaulu-hint-hidden'
/** The demo plays out on the morning of Monday 7.12. at 7.45. */
const DEMO_NOW = { date: WEEK[0], min: 7 * 60 + 45 }

function readHintHidden(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === '1'
  } catch {
    return false
  }
}

const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)

export default function App() {
  const [state, dispatch, external] = useAppState()
  const [planOpen, setPlanOpen] = useState(false)
  const [selectedVisitId, setSelectedVisitId] = useState<string>()
  const [previewCleanerId, setPreviewCleanerId] = useState<string>()
  const [toast, setToast] = useState<ToastData>()
  const [undoAbsence, setUndoAbsence] = useState<Absence>()
  const [confirmCancel, setConfirmCancel] = useState<{ visitId: string; reason: string }>()
  const [confirmReset, setConfirmReset] = useState(false)
  const [hintHidden, setHintHidden] = useState(readHintHidden)

  const world = useMemo(() => worldOf(state), [state])
  const date = state.selectedDate
  const dayVisits = useMemo(() => state.visits.filter((v) => v.date === date), [state.visits, date])
  const openVisits = useMemo(() => dayVisits.filter((v) => v.status === 'uncovered').sort((a, b) => a.start - b.start), [dayVisits])
  const selectedVisit = state.visits.find((v) => v.id === selectedVisitId)
  const modalOpen = !!(undoAbsence || confirmCancel || confirmReset)

  /** Dispatch with a "Kumoa" toast that restores the state from just before. */
  const act = useCallback(
    (action: Action, text: string) => {
      const prev = state
      dispatch(action)
      setToast({ id: Date.now(), text, onUndo: () => dispatch({ type: 'restore', state: prev }) })
    },
    [state, dispatch],
  )
  const closeToast = useCallback(() => setToast(undefined), [])

  // changes made in another window (cleaner's phone, customer's link) show up live
  useEffect(() => {
    if (external) setToast({ id: Date.now(), text: `📱 ${external.text}` })
  }, [external])

  const select = useCallback((id: string | undefined) => {
    setSelectedVisitId(id)
    setPlanOpen(false)
    setPreviewCleanerId(undefined)
  }, [])

  function goToVisit(visitId: string) {
    const v = state.visits.find((x) => x.id === visitId)
    if (v && v.date !== date) dispatch({ type: 'selectDate', date: v.date })
    select(visitId)
  }

  function markSick(c: Cleaner, fromMin: number, onDate: string = date) {
    if (onDate !== date) dispatch({ type: 'selectDate', date: onDate })
    act({ type: 'markSick', cleanerId: c.id, date: onDate, fromMin, at: nowHHMM() }, `${c.name} merkitty sairaaksi ${fmtDate(onDate)}`)
    const first = state.visits
      .filter((v) => v.date === onDate && v.cleanerIds.includes(c.id) && v.status !== 'cancelled' && v.start >= fromMin)
      .sort((a, b) => a.start - b.start)[0]
    select(first?.id)
  }

  function cover(c: Cleaner) {
    const first = openVisits.find((v) => v.missingCleanerIds.includes(c.id))
    if (first) select(first.id)
  }

  function requestUndo(a: Absence) {
    const changed = state.visits.filter((v) => v.affectedByAbsenceId === a.id && v.status !== 'uncovered')
    if (changed.length > 0) setUndoAbsence(a)
    else act({ type: 'undoAbsence', absenceId: a.id, at: nowHHMM() }, `Poissaolo peruttu: ${cleanerById(a.cleanerId).name}`)
  }

  function assign(visitId: string, cleanerId: string) {
    act({ type: 'assign', visitId, cleanerId, at: nowHHMM() }, `Sijainen vaihdettu: ${firstName(cleanerById(cleanerId).name)}`)
    setPreviewCleanerId(undefined)
  }

  // keyboard: ↑↓ move in the open queue, Enter picks the suggested substitute, Esc closes the drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modalOpen || isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape' && (selectedVisitId || planOpen)) {
        select(undefined)
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && openVisits.length > 0) {
        e.preventDefault()
        const i = openVisits.findIndex((v) => v.id === selectedVisitId)
        const next = e.key === 'ArrowDown' ? (i + 1) % openVisits.length : i <= 0 ? openVisits.length - 1 : i - 1
        select(openVisits[next].id)
      } else if (e.key === 'Enter' && selectedVisit?.status === 'uncovered' && selectedVisit.cleanerIds.length === 0) {
        if (e.target instanceof HTMLButtonElement) return // let the focused button do its own thing
        const best = rankCandidates(selectedVisit, world, CLEANERS).candidates[0]
        if (best) {
          e.preventDefault()
          assign(selectedVisit.id, best.cleaner.id)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function showHint() {
    setHintHidden(false)
    try {
      localStorage.removeItem(HINT_KEY)
    } catch {
      /* ignore */
    }
  }

  function hideHint() {
    setHintHidden(true)
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch {
      /* ignore */
    }
  }

  const ainoSick = state.absences.some((a) => a.cleanerId === 'aino' && a.kind === 'sairas')
  const anyOpen = state.visits.some((v) => v.status === 'uncovered')
  const anySent = state.messages.some((m) => m.sent)
  const pendingMessage = selectedVisit && state.messages.some((m) => m.visitId === selectedVisit.id && !m.sent)
  const sendPhase = !!pendingMessage
  const coachStep: CoachStep = anySent ? 'done' : !ainoSick ? 1 : selectedVisit?.status === 'uncovered' || pendingMessage ? 3 : anyOpen ? 2 : 1
  const hadAbsence = state.absences.some((a) => a.date === date && a.kind === 'sairas') || dayVisits.some((v) => v.resolution)
  const message = selectedVisit ? [...state.messages].reverse().find((m) => m.visitId === selectedVisit.id) : undefined
  const nextOpen = openVisits.find((v) => v.id !== selectedVisitId)
  const ghost = selectedVisit && previewCleanerId && selectedVisit.date === date ? { visit: selectedVisit, cleanerId: previewCleanerId } : undefined

  return (
    <div className="app" data-coach={hintHidden ? undefined : coachStep === 1 && date !== DEMO_NOW.date ? '1-other-day' : `${coachStep}${sendPhase ? '-send' : ''}`}>
      <header className="top">
        <h1>
          Demo: Sijaisuustaulu <span className="muted">(kuvitteellinen data)</span>
        </h1>
        <div className="top__actions">
          <button
            className="btn btn--ghost btn--small"
            onClick={() => {
              select(undefined)
              act({ type: 'scenarioFlu', at: nowHHMM() }, 'Skenaario: flunssapäivä to 10.12. (3 sairasta)')
            }}
            title="Kolme siivoojaa sairastuu samana aamuna"
          >
            Skenaario: flunssapäivä
          </button>
          <button className="btn btn--ghost btn--small" onClick={() => openPhone('#/siivooja/aino')} title="Siivoojan puhelinnäkymä uuteen ikkunaan">
            📱 Siivoojan näkymä ↗
          </button>
          {hintHidden && (
            <button className="btn btn--ghost btn--small" onClick={showHint}>
              Näytä ohje
            </button>
          )}
          <button className="btn btn--ghost btn--small" onClick={() => setConfirmReset(true)}>
            Palauta demodata
          </button>
        </div>
      </header>

      <div className="toolbar">
        <nav className="days" aria-label="Valitse päivä">
          {WEEK.map((d) => {
            const open = state.visits.filter((v) => v.date === d && v.status === 'uncovered').length
            return (
              <button
                key={d}
                className={`day${d === date ? ' is-active' : ''}`}
                onClick={() => {
                  dispatch({ type: 'selectDate', date: d })
                  select(undefined)
                }}
                aria-pressed={d === date}
              >
                {fmtDate(d)}
                {open > 0 && (
                  <span className="day__badge" aria-label={`${open} kattamatta`}>
                    {open}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
        <Stats dayVisits={dayVisits} messages={state.messages} />
      </div>

      {!hintHidden && (
        <Coach
          step={coachStep}
          sendPhase={sendPhase}
          onStep1={() => {
            // the demo cases are on Monday: act there even if another day is open
            const existing = state.absences.find((a) => a.cleanerId === 'aino' && a.date === DEMO_NOW.date)
            if (!existing) markSick(cleanerById('aino'), 0, DEMO_NOW.date)
          }}
          onStep2={() => {
            const first =
              openVisits[0] ?? [...state.visits].filter((v) => v.status === 'uncovered').sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start)[0]
            if (first) goToVisit(first.id)
          }}
          onJump={goToVisit}
          onFlu={() => act({ type: 'scenarioFlu', at: nowHHMM() }, 'Skenaario: flunssapäivä to 10.12. (3 sairasta)')}
          onPhone={() => openPhone('#/siivooja/aino')}
          onHide={hideHint}
        />
      )}

      <main className="layout">
        <div className="layout__main">
          <DayBoard
            cleaners={CLEANERS}
            date={date}
            visits={state.visits}
            absences={state.absences}
            weekHours={(id) => weeklyHours(world, id)}
            nowMin={date === DEMO_NOW.date ? DEMO_NOW.min : undefined}
            ghost={ghost}
            selectedVisitId={selectedVisitId}
            onSelectVisit={select}
            onMarkSick={markSick}
            onUndo={requestUndo}
            onCover={cover}
            onOpenPhone={(id) => openPhone(`#/siivooja/${id}`)}
          />
          <div className="board__foot">
            <Legend />
            <p className="muted small">
              Matka-aika on arvio: {TRAVEL.fixedMin} min + linnuntie / {TRAVEL.speedKmh} km/h, pyöristys ylös {TRAVEL.roundTo} min (ei reititystä). Demon kello: ma 7.12. klo {fmtTime(DEMO_NOW.min)}.
            </p>
          </div>
        </div>

        <div className="layout__side">
          <Queue open={openVisits} hadAbsence={hadAbsence} selectedVisitId={selectedVisitId} onSelect={select} onPlanAll={() => { setSelectedVisitId(undefined); setPlanOpen(true) }} />
          {planOpen && openVisits.length > 0 ? (
            <PlanPanel
              key={openVisits.map((v) => v.id).join()}
              openVisits={openVisits}
              world={world}
              onClose={() => setPlanOpen(false)}
              onApply={(steps) => {
                act({ type: 'applyPlan', steps, at: nowHHMM() }, `Suunnitelma hyväksytty: ${steps.length} käyntiä hoidettu`)
                setPlanOpen(false)
              }}
            />
          ) : selectedVisit ? (
            <CoverPanel
              key={selectedVisit.id}
              visit={selectedVisit}
              world={world}
              message={message}
              nextOpenId={nextOpen?.id}
              onClose={() => select(undefined)}
              onAssign={(cleanerId) => assign(selectedVisit.id, cleanerId)}
              onSolo={() => act({ type: 'solo', visitId: selectedVisit.id, at: nowHHMM() }, `${firstName(cleanerById(selectedVisit.cleanerIds[0]).name)} tekee käynnin yksin`)}
              onReschedule={(o) =>
                act(
                  { type: 'reschedule', visitId: selectedVisit.id, date: o.date, start: o.start, cleanerIds: o.cleanerIds, at: nowHHMM() },
                  `Käynti siirretty: ${fmtDate(o.date)} klo ${fmtTime(o.start)}`,
                )
              }
              onCancel={(reason) => setConfirmCancel({ visitId: selectedVisit.id, reason })}
              onFlag={() => act({ type: 'flag', visitId: selectedVisit.id, at: nowHHMM() }, 'Käynti jätetty avoimeksi')}
              onPreview={setPreviewCleanerId}
              onMarkSent={(id) => act({ type: 'markSent', messageId: id, at: nowHHMM() }, 'Asiakasviesti merkitty lähetetyksi')}
              onEditMessage={(id, text) => dispatch({ type: 'editMessage', messageId: id, text })}
              onNext={select}
              onOpenCustomer={(id) => openPhone(`#/asiakas/${id}`)}
            />
          ) : (
            <>
              <Messages
                messages={state.messages}
                visits={state.visits}
                onOpen={goToVisit}
                onSendAll={() => act({ type: 'markAllSent', at: nowHHMM() }, 'Kaikki asiakasviestit merkitty lähetetyiksi')}
              />
              <EventLog log={state.log} />
            </>
          )}
        </div>
      </main>

      {toast && <Toast toast={toast} onDone={closeToast} />}

      {confirmCancel && (
        <Modal
          title="Peru käynti?"
          onClose={() => setConfirmCancel(undefined)}
          footer={
            <>
              <button className="btn btn--ghost" onClick={() => setConfirmCancel(undefined)}>
                Takaisin
              </button>
              <button
                className="btn btn--danger"
                data-autofocus
                onClick={() => {
                  act({ type: 'cancel', visitId: confirmCancel.visitId, reason: confirmCancel.reason, at: nowHHMM() }, 'Käynti peruttu')
                  setConfirmCancel(undefined)
                }}
              >
                Peru käynti
              </button>
            </>
          }
        >
          {(() => {
            const v = state.visits.find((x) => x.id === confirmCancel.visitId)!
            return (
              <p>
                {customerById(v.customerId).name}, {fmtDate(v.date)} klo {fmtTime(v.start)}. Syy: {confirmCancel.reason.toLowerCase()}. Asiakkaalle luodaan peruutusviesti (ei veloitusta).
              </p>
            )
          })()}
        </Modal>
      )}

      {undoAbsence && (
        <Modal
          title="Peru poissaolo?"
          onClose={() => setUndoAbsence(undefined)}
          footer={
            <>
              <button className="btn btn--ghost" onClick={() => setUndoAbsence(undefined)}>
                Takaisin
              </button>
              <button
                className="btn btn--primary"
                data-autofocus
                onClick={() => {
                  act({ type: 'undoAbsence', absenceId: undoAbsence.id, at: nowHHMM() }, `Poissaolo peruttu: ${cleanerById(undoAbsence.cleanerId).name}`)
                  setUndoAbsence(undefined)
                }}
              >
                Peru poissaolo
              </button>
            </>
          }
        >
          <p>{cleanerById(undoAbsence.cleanerId).name}: hoitamattomat käynnit palautetaan hänelle.</p>
          <p>
            <strong>Nämä käynnit on jo hoidettu toisin, eikä niitä palauteta automaattisesti:</strong>
          </p>
          <ul className="warn-list">
            {state.visits
              .filter((v) => v.affectedByAbsenceId === undoAbsence.id && v.status !== 'uncovered')
              .map((v) => (
                <li key={v.id}>
                  klo {fmtTime(v.original.start)} {customerById(v.customerId).name}: {statusLabel(v)?.text.toLowerCase()}
                </li>
              ))}
          </ul>
          <p className="muted small">Muuta ne tarvittaessa käsin ja ilmoita asiakkaalle.</p>
        </Modal>
      )}

      {confirmReset && (
        <Modal
          title="Palauta demodata?"
          onClose={() => setConfirmReset(false)}
          footer={
            <>
              <button className="btn btn--ghost" onClick={() => setConfirmReset(false)}>
                Takaisin
              </button>
              <button
                className="btn btn--danger"
                data-autofocus
                onClick={() => {
                  dispatch({ type: 'reset' })
                  select(undefined)
                  setToast(undefined)
                  setConfirmReset(false)
                }}
              >
                Palauta
              </button>
            </>
          }
        >
          <p>Poissaolot, sijaisuudet, viestit ja loki poistetaan, ja viikko palautetaan alkutilaan.</p>
        </Modal>
      )}
    </div>
  )
}
