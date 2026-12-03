import { useMemo, useState } from 'react'
import type { CustomerMessage, Visit } from '../types'
import { CLEANERS, WEEK, cleanerById, customerById, firstName } from '../data/seed'
import { checkFeasibility, skillLabel, visitEnd, type World } from '../logic/feasibility'
import { rankCandidates, type Candidate } from '../logic/ranking'
import { findRescheduleSlots, type SlotOption } from '../logic/reschedule'
import { fmtDate, fmtDuration, fmtTime } from '../logic/time'
import { soloDuration } from '../state/store'
import { MESSAGE_KIND, PET_ICON, PET_LABEL, statusLabel } from './labels'

interface Props {
  visit: Visit
  world: World
  message?: CustomerMessage
  nextOpenId?: string
  onClose: () => void
  onAssign: (cleanerId: string) => void
  onSolo: () => void
  onReschedule: (o: SlotOption) => void
  onCancel: (reason: string) => void
  onFlag: () => void
  onPreview: (cleanerId: string | undefined) => void
  onMarkSent: (messageId: string) => void
  onEditMessage: (messageId: string, text: string) => void
  onNext: (visitId: string) => void
  onOpenCustomer: (visitId: string) => void
}

const CANCEL_REASONS = ['Siivooja sairastui, sijaista ei saatavilla', 'Asiakkaan pyynnöstä', 'Muu syy']

/** Short names for the score breakdown line, e.g. "jatkuvuus +40 · matka −40". */
function shortLabel(label: string): string {
  if (label.startsWith('Tuttu')) return 'jatkuvuus'
  if (label.startsWith('Asiakkaan vakio')) return 'vakiosiivooja'
  if (label.startsWith('Lisämatka')) return 'matka'
  if (label.startsWith('Ylitys')) return 'ylityö'
  if (label.startsWith('Viikolla')) return 'vapaa kapasiteetti'
  return label.toLowerCase()
}
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')

export function CoverPanel(p: Props) {
  const { visit, world } = p
  const customer = customerById(visit.customerId)
  const ranking = useMemo(() => rankCandidates(visit, world, CLEANERS), [visit, world])
  const isOpen = visit.status === 'uncovered'
  const isPairGap = isOpen && visit.cleanerIds.length > 0
  const [pairMode, setPairMode] = useState<'choose' | 'substitute'>('choose')
  const showCandidates = isOpen && (!isPairGap || pairMode === 'substitute')
  const noCandidates = ranking.candidates.length === 0
  const label = statusLabel(visit)

  return (
    <aside className="panel" aria-label="Käynnin tiedot">
      <header className="panel__head">
        <div>
          <p className={`eyebrow eyebrow--${isOpen ? 'action' : 'quiet'}`}>
            {isOpen ? `! ${label?.text ?? 'Avoin'}` : label ? `${label.icon} ${label.text}` : 'Käynti'}
          </p>
          <h2>{customer.name}</h2>
          <p className="panel__when">
            {fmtDate(visit.date)} klo {fmtTime(visit.start)}–{fmtTime(visitEnd(visit))} · {customer.area}
          </p>
        </div>
        <button className="icon-btn" onClick={p.onClose} aria-label="Sulje paneeli" title="Sulje (Esc)">
          ✕
        </button>
      </header>

      <div className="panel__body">
        <dl className="facts">
          <div>
            <dt>Kulku</dt>
            <dd>{customer.accessNote}</dd>
          </div>
          <div>
            <dt>Vakiosiivooja</dt>
            <dd>{customer.regularCleanerIds.map((id) => cleanerById(id).name).join(', ')}</dd>
          </div>
          {(customer.pets.length > 0 || customer.requiredSkills.length > 0) && (
            <div>
              <dt>Huomioitavaa</dt>
              <dd className="chips">
                {customer.pets.map((pet) => (
                  <span key={pet} className="chip">{PET_ICON[pet]} {PET_LABEL[pet]}</span>
                ))}
                {customer.requiredSkills.map((s) => (
                  <span key={s} className="chip">Vaatii: {skillLabel(s)}</span>
                ))}
              </dd>
            </div>
          )}
          {isOpen && visit.missingCleanerIds.length > 0 && (
            <div>
              <dt>Poissa</dt>
              <dd>{visit.missingCleanerIds.map((id) => cleanerById(id).name).join(', ')} (sairas)</dd>
            </div>
          )}
        </dl>

        {!isOpen && (
          <Resolved visit={visit} message={p.message} nextOpenId={p.nextOpenId} onMarkSent={p.onMarkSent} onEdit={p.onEditMessage} onNext={p.onNext} onOpenCustomer={p.onOpenCustomer} />
        )}

        {isPairGap && pairMode === 'choose' && (
          <PairChoice visit={visit} world={world} candidateCount={ranking.candidates.length} onSubstitute={() => setPairMode('substitute')} onSolo={p.onSolo} />
        )}

        {showCandidates && !noCandidates && (
          <section className="section">
            <h3>
              Sijaisehdotukset <span className="count">{ranking.candidates.length}</span>
              <span className="kbd-hint">Enter = valitse suositeltu</span>
            </h3>
            <ol className="cands" onMouseLeave={() => p.onPreview(undefined)}>
              {ranking.candidates.map((c, i) => (
                <CandidateCard key={c.cleaner.id} c={c} best={i === 0} onAssign={() => p.onAssign(c.cleaner.id)} onHover={() => p.onPreview(c.cleaner.id)} />
              ))}
            </ol>
          </section>
        )}

        {showCandidates && noCandidates && <NoSubstitute visit={visit} world={world} onReschedule={p.onReschedule} onCancel={p.onCancel} onFlag={p.onFlag} />}

        {showCandidates && !noCandidates && (
          <details className="section fold">
            <summary>Siirrä tai peru käynti</summary>
            <h4>Siirrä uuteen aikaan</h4>
            <SlotList visit={visit} world={world} onReschedule={p.onReschedule} />
            <h4>Peru käynti</h4>
            <CancelForm onCancel={p.onCancel} />
          </details>
        )}

        {isOpen && (
          <details className="section fold blocked" open={noCandidates && showCandidates}>
            <summary>
              Ei käytettävissä <span className="count">{ranking.blocked.length}</span>
            </summary>
            <ul>
              {ranking.blocked.map((b) => (
                <li key={b.cleaner.id}>
                  <span className="blocked__name">{b.cleaner.name}</span>
                  <span className="blocked__why">{b.reasons.map((r) => r.text).join(' · ')}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </aside>
  )
}

function CandidateCard({ c, best, onAssign, onHover }: { c: Candidate; best: boolean; onAssign: () => void; onHover: () => void }) {
  return (
    <li className={`cand${best ? ' cand--best' : ''}`} data-candidate={c.cleaner.id} onMouseEnter={onHover} onFocus={onHover}>
      <div className="cand__top">
        <div className="cand__who">
          <strong>{c.cleaner.name}</strong>
          {best && <span className="tag-best">Suositeltu</span>}
        </div>
        <span className="score" title="Pisteet yhteensä">{c.score} p</span>
      </div>
      <div className="chips">
        {c.chips.map((ch) => (
          <span key={ch.text} className={`chip chip--${ch.tone}`}>{ch.text}</span>
        ))}
      </div>
      <p className="why" title={c.breakdown.map((l) => `${l.label}: ${signed(l.points)}`).join('\n')}>
        {c.breakdown
          .filter((l) => l.label !== 'Lähtöpisteet')
          .map((l) => `${shortLabel(l.label)} ${signed(l.points)}`)
          .join(' · ')}
        {c.breakdown.some((l) => l.label.startsWith('Ylitys')) ? '' : ' · ylityö 0'}
      </p>
      <button className={`btn ${best ? 'btn--primary' : 'btn--secondary'} btn--block`} onClick={onAssign}>
        {best ? 'Valitse sijainen' : `Valitse ${firstName(c.cleaner.name)}`}
      </button>
    </li>
  )
}

function PairChoice({ visit, world, candidateCount, onSubstitute, onSolo }: { visit: Visit; world: World; candidateCount: number; onSubstitute: () => void; onSolo: () => void }) {
  const partner = cleanerById(visit.cleanerIds[0])
  const missing = cleanerById(visit.missingCleanerIds[0])
  const customer = customerById(visit.customerId)
  const newDur = soloDuration(visit.durationMin)
  const solo = checkFeasibility(partner, { date: visit.date, start: visit.start, durationMin: newDur, customer, excludeVisitId: visit.id }, world)
  const pn = firstName(partner.name)
  return (
    <section className="section">
      <h3>Parikäynti</h3>
      <p className="muted">
        {firstName(missing.name)} on sairaana, {pn} on paikalla.
      </p>
      <div className="options">
        <div className={`option${solo.ok ? ' option--best' : ''}`}>
          <div className="option__head">
            <strong>Tee yksin</strong>
            {solo.ok && <span className="tag-best">Suositeltu</span>}
          </div>
          <span className="muted small">
            {pn} tekee yksin, kesto {fmtDuration(visit.durationMin)} → {fmtDuration(newDur)} (×1,8), klo {fmtTime(visit.start)}–{fmtTime(visit.start + newDur)}
          </span>
          {solo.ok ? (
            <span className="chip chip--good">✓ Mahtuu päivään</span>
          ) : (
            <span className="chip chip--warn">⚠ {solo.reasons.map((r) => r.text).join(' · ')}</span>
          )}
          <button className="btn btn--primary btn--block" onClick={onSolo} disabled={!solo.ok}>
            Tee yksin
          </button>
        </div>
        <div className="option">
          <div className="option__head">
            <strong>Hae sijainen parille</strong>
          </div>
          <span className="muted small">{candidateCount > 0 ? `${candidateCount} mahdollista sijaista` : 'Ei sopivia sijaisia'}</span>
          <button className="btn btn--secondary btn--block" onClick={onSubstitute}>
            Näytä ehdotukset
          </button>
        </div>
      </div>
    </section>
  )
}

function SlotList({ visit, world, onReschedule }: { visit: Visit; world: World; onReschedule: (o: SlotOption) => void }) {
  const slots = useMemo(() => findRescheduleSlots(visit, world, CLEANERS, WEEK), [visit, world])
  if (slots.length === 0) return <p className="empty">Tällä viikolla ei löytynyt sopivaa uutta aikaa.</p>
  return (
    <ul className="slots">
      {slots.map((o, i) => (
        <li key={`${o.date}-${o.start}`}>
          <div>
            <strong>
              {fmtDate(o.date)} klo {fmtTime(o.start)}–{fmtTime(o.start + visit.original.durationMin)}
            </strong>
            <span className="muted small">
              {o.cleanerIds.map((id) => cleanerById(id).name).join(' + ')}
              {o.regular ? ' · vakiosiivooja' : ''}
            </span>
          </div>
          <button className={`btn btn--small ${i === 0 ? 'btn--primary' : 'btn--secondary'}`} onClick={() => onReschedule(o)}>
            Siirrä
          </button>
        </li>
      ))}
    </ul>
  )
}

function CancelForm({ onCancel }: { onCancel: (reason: string) => void }) {
  const [reason, setReason] = useState(CANCEL_REASONS[0])
  return (
    <div className="cancel-form">
      <select value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Peruutuksen syy">
        {CANCEL_REASONS.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
      <button className="btn btn--small btn--danger-ghost" onClick={() => onCancel(reason)}>
        Peru käynti…
      </button>
    </div>
  )
}

function NoSubstitute({ visit, world, onReschedule, onCancel, onFlag }: { visit: Visit; world: World; onReschedule: (o: SlotOption) => void; onCancel: (r: string) => void; onFlag: () => void }) {
  return (
    <section className="section">
      <div className="alert" role="status">
        <strong>Ei sopivaa sijaista.</strong> Kukaan ei ehdi tai sovi tälle käynnille (syyt alla).
      </div>
      <h4>Ehdota uusi aika</h4>
      <p className="muted small">Lähimmät sopivat ajat. Vakiosiivooja on etusijalla, kun hän on töissä.</p>
      <SlotList visit={visit} world={world} onReschedule={onReschedule} />
      <h4>Tai</h4>
      <div className="row-actions">
        <CancelForm onCancel={onCancel} />
        <button className="btn btn--small btn--ghost" onClick={onFlag} disabled={visit.flagged}>
          {visit.flagged ? '⚑ Jätetty avoimeksi' : 'Jätä avoimeksi'}
        </button>
      </div>
    </section>
  )
}

function Resolved({ visit, message, nextOpenId, onMarkSent, onEdit, onNext, onOpenCustomer }: { visit: Visit; message?: CustomerMessage; nextOpenId?: string; onMarkSent: (id: string) => void; onEdit: (id: string, t: string) => void; onNext: (id: string) => void; onOpenCustomer: (id: string) => void }) {
  const [copied, setCopied] = useState(false)
  const who = visit.cleanerIds.map((id) => cleanerById(id).name).join(' + ')
  let text: string | undefined
  if (visit.resolution === 'sijainen') text = `Sijainen: ${visit.substituteIds?.map((id) => cleanerById(id).name).join(', ')}.`
  if (visit.resolution === 'yksin') text = `${who} tekee käynnin yksin (${fmtDuration(visit.durationMin)}).`
  if (visit.resolution === 'siirretty') text = `Siirretty ajasta ${fmtDate(visit.original.date)} klo ${fmtTime(visit.original.start)}. Tekijä: ${who}.`
  if (visit.resolution === 'peruttu') text = `Peruttu: ${visit.cancelReason}.`

  async function copy(t: string) {
    try {
      await navigator.clipboard.writeText(t)
    } catch {
      document.querySelector<HTMLTextAreaElement>('#msg-text')?.select()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <section className="section">
      {text ? <p className="resolved">{text}</p> : <p className="muted">Siivooja: {who}. Ei toimenpiteitä tarvita.</p>}
      {visit.customerResponse && (
        <p className={`customer-resp customer-resp--${visit.customerResponse}`} data-customer-response>
          📱 Asiakas {visit.customerResponse === 'hyväksytty' ? 'hyväksyi muutoksen ✓' : visit.customerResponse === 'siirsi' ? 'siirsi käynnin itse' : 'perui käynnin itse'}
        </p>
      )}
      {message && !message.sent && (
        <div className="composer">
          <h3>Asiakasviesti <span className="muted small">· {MESSAGE_KIND[message.kind]} · tekstiviesti</span></h3>
          <textarea id="msg-text" className="msg-text" value={message.text} onChange={(e) => onEdit(message.id, e.target.value)} rows={9} aria-label="Viestin teksti" />
          <div className="composer__actions">
            <button className="btn btn--secondary" onClick={() => copy(message.text)}>
              {copied ? 'Kopioitu ✓' : 'Kopioi'}
            </button>
            <button className="btn btn--primary" onClick={() => onMarkSent(message.id)}>
              Lähetä asiakasviesti
            </button>
          </div>
          <p className="muted small">
            Demo: mitään ei lähetetä oikeasti, viesti merkitään lähetetyksi.{' '}
            <button className="link-btn" onClick={() => onOpenCustomer(visit.id)}>
              Avaa asiakkaan linkki ↗
            </button>
          </p>
        </div>
      )}
      {message?.sent && (
        <>
          <p className="done-line">
            ✓ Asiakasviesti lähetetty
            {!visit.customerResponse && (
              <button className="link-btn" onClick={() => onOpenCustomer(visit.id)}>
                Kokeile asiakkaana ↗
              </button>
            )}
          </p>
          <details className="fold">
            <summary>Näytä viesti</summary>
            <pre className="msg-sent">{message.text}</pre>
          </details>
        </>
      )}
      {(!message || message.sent) &&
        (nextOpenId ? (
          <button className="btn btn--primary btn--block" onClick={() => onNext(nextOpenId)}>
            Seuraava avoin käynti →
          </button>
        ) : null)}
    </section>
  )
}
