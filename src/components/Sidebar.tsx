import type { CustomerMessage, LogEntry, Visit } from '../types'
import { cleanerById, customerById } from '../data/seed'
import { fmtDate, fmtTime } from '../logic/time'
import { MESSAGE_KIND } from './labels'

export function Queue({ open, hadAbsence, selectedVisitId, onSelect, onPlanAll }: { open: Visit[]; hadAbsence: boolean; selectedVisitId?: string; onSelect: (id: string) => void; onPlanAll: () => void }) {
  return (
    <section className="card queue" aria-label="Avoimet käynnit">
      <h3>
        Avoimet käynnit <span className={`count${open.length ? ' count--action' : ''}`}>{open.length}</span>
        {open.length > 1 && <span className="kbd-hint">↑↓</span>}
        {open.length > 1 && (
          <button className="btn btn--small btn--primary queue__all" onClick={onPlanAll}>
            Kata kaikki
          </button>
        )}
      </h3>
      {open.length === 0 ? (
        <p className={hadAbsence ? 'all-done' : 'empty'}>{hadAbsence ? 'Kaikki käynnit katettu ✓' : 'Ei avoimia käyntejä tänään.'}</p>
      ) : (
        <ul className="list">
          {open.map((v) => {
            const c = customerById(v.customerId)
            return (
              <li key={v.id}>
                <button className={`list__item${v.id === selectedVisitId ? ' is-selected' : ''}`} onClick={() => onSelect(v.id)} data-open-visit={v.id}>
                  <span className="list__time">{fmtTime(v.start)}</span>
                  <span className="list__main">
                    <strong>{c.name}</strong>
                    <span className="muted small">
                      {c.area} · {v.cleanerIds.length > 0 ? 'parista puuttuu ' : ''}
                      {v.missingCleanerIds.map((id) => cleanerById(id).name.split(' ')[0]).join(', ')}
                      {v.flagged ? ' · ⚑ avoin' : ''}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export function Messages({ messages, visits, onOpen, onSendAll }: { messages: CustomerMessage[]; visits: Visit[]; onOpen: (visitId: string) => void; onSendAll: () => void }) {
  const unsent = messages.filter((m) => !m.sent)
  return (
    <section className="card">
      <h3>
        Asiakasviestit {unsent.length > 0 && <span className="count count--changed">{unsent.length} lähettämättä</span>}
        {unsent.length > 1 && (
          <button className="btn btn--small btn--secondary queue__all" onClick={onSendAll}>
            Lähetä kaikki
          </button>
        )}
      </h3>
      {messages.length === 0 ? (
        <p className="empty">Viestiluonnos syntyy, kun käynti hoidetaan.</p>
      ) : (
        <ul className="list">
          {[...unsent, ...messages.filter((m) => m.sent)].map((m) => {
            const v = visits.find((x) => x.id === m.visitId)
            return (
              <li key={m.id}>
                <button className="list__item" onClick={() => onOpen(m.visitId)}>
                  <span className={`msg-icon ${m.sent ? 'is-sent' : 'is-unsent'}`} aria-label={m.sent ? 'lähetetty' : 'lähettämättä'}>
                    {m.sent ? '✓' : '✉'}
                  </span>
                  <span className="list__main">
                    <strong>{customerById(m.customerId).name}</strong>
                    <span className="muted small">
                      {MESSAGE_KIND[m.kind]}
                      {v ? ` · ${fmtDate(v.date)}` : ''} · {m.sent ? 'lähetetty' : 'lähettämättä'}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export function EventLog({ log }: { log: LogEntry[] }) {
  return (
    <section className="card">
      <h3>Loki</h3>
      {log.length === 0 ? (
        <p className="empty">Ei tapahtumia vielä.</p>
      ) : (
        <ol className="log">
          {log.map((e) => (
            <li key={e.id}>
              <span className="log__at">{e.at}</span> {e.text}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export function Stats({ dayVisits, messages }: { dayVisits: Visit[]; messages: CustomerMessage[] }) {
  const active = dayVisits.filter((v) => v.status !== 'cancelled')
  const open = dayVisits.filter((v) => v.status === 'uncovered')
  const unsent = messages.filter((m) => !m.sent)
  return (
    <div className="stats" aria-label="Päivän yhteenveto">
      <div className="stat">
        <span className="stat__num">{active.length}</span>
        <span className="stat__label">käyntiä</span>
      </div>
      <div className={`stat${open.length ? ' stat--action' : ''}`}>
        <span className="stat__num" data-testid="uncovered-count">{open.length}</span>
        <span className="stat__label">kattamatta</span>
      </div>
      <div className={`stat${unsent.length ? ' stat--changed' : ''}`}>
        <span className="stat__num" data-testid="unsent-count">{unsent.length}</span>
        <span className="stat__label">viestiä lähettämättä</span>
      </div>
    </div>
  )
}
