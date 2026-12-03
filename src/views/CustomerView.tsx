import { useMemo, useState } from 'react'
import { CLEANERS, WEEK, cleanerById, customerById, firstName } from '../data/seed'
import { visitEnd } from '../logic/feasibility'
import { greeting } from '../logic/messages'
import { findRescheduleSlots } from '../logic/reschedule'
import { fmtDate, fmtDuration, fmtTime } from '../logic/time'
import { worldOf } from '../state/store'
import { nowHHMM, useAppState } from '../state/useAppState'

/** What the customer sees behind the link in the SMS: accept the change, pick another time, or cancel. */
export function CustomerView({ visitId }: { visitId: string }) {
  const [state, dispatch] = useAppState()
  const [mode, setMode] = useState<'main' | 'move' | 'cancel'>('main')
  const visit = state.visits.find((v) => v.id === visitId)
  const world = useMemo(() => worldOf(state), [state])
  const slots = useMemo(() => (visit ? findRescheduleSlots(visit, world, CLEANERS, WEEK) : []), [visit, world])

  if (!visit) {
    return (
      <div className="phone">
        <p className="phone__brand">Siivouspalvelu (demo)</p>
        <div className="phone__card">
          <h1>Linkki ei ole voimassa</h1>
          <p className="muted">Tätä käyntiä ei löytynyt.</p>
        </div>
      </div>
    )
  }

  const customer = customerById(visit.customerId)
  const names = (ids: string[]) => ids.map((id) => firstName(cleanerById(id).name)).join(' ja ')
  const absent = visit.original.cleanerIds.filter((id) => !visit.cleanerIds.includes(id))
  const canAnswer = !visit.customerResponse && (visit.status === 'substitute' || visit.status === 'moved' || visit.status === 'normal')

  let status: string
  if (visit.status === 'cancelled') status = 'Käynti on peruttu. Peruutuksesta ei veloiteta.'
  else if (visit.status === 'uncovered') status = 'Siivoojasi on sairastunut. Järjestämme sijaista ja ilmoitamme pian.'
  else if (visit.resolution === 'yksin') status = `${names(absent)} on sairaana, joten ${names(visit.cleanerIds)} tekee siivouksen yksin. Käynti kestää tavallista pidempään.`
  else if (visit.status === 'substitute') status = `Tavallinen siivoojasi ${names(absent)} on sairaana. Siivouksen tekee sijaisena ${names(visit.substituteIds ?? visit.cleanerIds)}.`
  else if (visit.status === 'moved') status = `Käynti on siirretty uuteen aikaan. Siivouksen tekee ${names(visit.cleanerIds)}.`
  else status = `Siivous normaalisti. Siivoojasi on ${names(visit.cleanerIds)}.`

  return (
    <div className="phone" data-view="asiakas">
      <p className="phone__brand">Siivouspalvelu (demo)</p>
      <div className="phone__card">
        <h1>{greeting(customer)}</h1>
        <p className="phone__status">{status}</p>
        <dl className="phone__facts">
          <div>
            <dt>Aika</dt>
            <dd>
              {fmtDate(visit.date)} klo {fmtTime(visit.start)}–{fmtTime(visitEnd(visit))} ({fmtDuration(visit.durationMin)})
            </dd>
          </div>
          <div>
            <dt>Osoite</dt>
            <dd>{customer.address}</dd>
          </div>
          <div>
            <dt>Kulku</dt>
            <dd>{customer.accessNote}</dd>
          </div>
        </dl>
      </div>

      {visit.customerResponse && (
        <div className="phone__done" role="status">
          ✓ Kiitos! {visit.customerResponse === 'hyväksytty' ? 'Vahvistit ajan.' : visit.customerResponse === 'siirsi' ? 'Uusi aika on vahvistettu.' : 'Käynti on peruttu, eikä siitä veloiteta.'} Tieto välittyi työnjohdolle.
        </div>
      )}

      {canAnswer && mode === 'main' && (
        <div className="phone__actions">
          <button className="btn btn--primary btn--block" onClick={() => dispatch({ type: 'customerAccept', visitId: visit.id, at: nowHHMM() })}>
            Sopii, kiitos
          </button>
          <button className="btn btn--secondary btn--block" onClick={() => setMode('move')}>
            Vaihda aika
          </button>
          <button className="btn btn--ghost btn--block" onClick={() => setMode('cancel')}>
            Peru käynti
          </button>
        </div>
      )}

      {canAnswer && mode === 'move' && (
        <div className="phone__card">
          <h2>Valitse uusi aika</h2>
          {slots.length === 0 ? (
            <p className="muted">Vapaita aikoja ei löytynyt tällä viikolla. Soita meille.</p>
          ) : (
            <ul className="phone__slots">
              {slots.map((o) => (
                <li key={`${o.date}-${o.start}`}>
                  <button
                    className="phone__slot"
                    onClick={() =>
                      dispatch({ type: 'reschedule', visitId: visit.id, date: o.date, start: o.start, cleanerIds: o.cleanerIds, at: nowHHMM(), by: 'asiakas' })
                    }
                  >
                    <strong>
                      {fmtDate(o.date)} klo {fmtTime(o.start)}
                    </strong>
                    <span className="muted small">
                      {names(o.cleanerIds)}
                      {o.regular ? ', tuttu siivoojasi' : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button className="btn btn--ghost btn--block" onClick={() => setMode('main')}>
            Takaisin
          </button>
        </div>
      )}

      {canAnswer && mode === 'cancel' && (
        <div className="phone__card">
          <h2>Perutaanko käynti?</h2>
          <p className="muted">Koska muutos johtuu meistä, peruutuksesta ei veloiteta.</p>
          <button
            className="btn btn--danger btn--block"
            onClick={() => dispatch({ type: 'cancel', visitId: visit.id, reason: 'Asiakkaan pyynnöstä', at: nowHHMM(), by: 'asiakas' })}
          >
            Kyllä, peru käynti
          </button>
          <button className="btn btn--ghost btn--block" onClick={() => setMode('main')}>
            Takaisin
          </button>
        </div>
      )}

      <p className="phone__foot">Demo: kuvitteellinen asiakkaan näkymä. Valinnat näkyvät työnjohdon taululla heti.</p>
    </div>
  )
}
