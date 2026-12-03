import { useState } from 'react'
import { CLEANERS, WEEK, cleanerById, customerById, firstName } from '../data/seed'
import { visitEnd } from '../logic/feasibility'
import { DAY_END, DAY_START, fmtDate, fmtTime } from '../logic/time'
import { PET_ICON } from '../components/labels'
import { nowHHMM, useAppState } from '../state/useAppState'

const FROM_TIMES = Array.from({ length: (DAY_END - DAY_START) / 30 - 1 }, (_, i) => DAY_START + 30 + i * 30)

/** The cleaner's phone: today's visits, and one big "Olen sairas" button that reaches the board instantly. */
export function CleanerView({ cleanerId }: { cleanerId: string }) {
  const [state, dispatch] = useAppState()
  const [date, setDate] = useState(WEEK[0])
  const [asking, setAsking] = useState(false)
  const [from, setFrom] = useState(0)
  const cleaner = CLEANERS.find((c) => c.id === cleanerId)

  if (!cleaner) {
    return (
      <div className="phone">
        <p className="phone__brand">Siivouspalvelu · työntekijä (demo)</p>
        <div className="phone__card">
          <h1>Tuntematon siivooja</h1>
        </div>
      </div>
    )
  }

  const absence = state.absences.find((a) => a.cleanerId === cleaner.id && a.date === date)
  const visits = state.visits
    .filter((v) => v.date === date && v.status !== 'cancelled' && v.cleanerIds.includes(cleaner.id))
    .sort((a, b) => a.start - b.start)
  // visits that were mine today but were handed over because of the absence
  const handedOver = state.visits
    .filter((v) => v.original.date === date && v.original.cleanerIds.includes(cleaner.id) && !v.cleanerIds.includes(cleaner.id))
    .sort((a, b) => a.original.start - b.original.start)
  const handoverNote = (v: (typeof handedOver)[number]) => {
    if (v.status === 'uncovered') return 'Työnjohto etsii sijaista'
    if (v.status === 'cancelled') return 'Peruttu, asiakkaalle ilmoitettu'
    if (v.status === 'moved') return `Siirretty: ${fmtDate(v.date)} klo ${fmtTime(v.start)} (${v.cleanerIds.map((id) => firstName(cleanerById(id).name)).join(' + ')})`
    if (v.resolution === 'yksin') return `${v.cleanerIds.map((id) => firstName(cleanerById(id).name)).join(' + ')} tekee yksin`
    return `Sijaisena ${(v.substituteIds ?? v.cleanerIds).map((id) => firstName(cleanerById(id).name)).join(' + ')}`
  }

  return (
    <div className="phone" data-view="siivooja">
      <p className="phone__brand">Siivouspalvelu · työntekijä (demo)</p>
      <div className="phone__head">
        <h1>Hei {firstName(cleaner.name)}!</h1>
        <div className="phone__days" role="tablist" aria-label="Päivä">
          {WEEK.map((d) => (
            <button key={d} role="tab" aria-selected={d === date} className={d === date ? 'is-active' : ''} onClick={() => { setDate(d); setAsking(false) }}>
              {fmtDate(d).split(' ')[0]}
              <span>{fmtDate(d).split(' ')[1]}</span>
            </button>
          ))}
        </div>
      </div>

      {absence ? (
        <div className={`phone__banner${absence.kind === 'loma' ? '' : ' phone__banner--sick'}`} role="status">
          {absence.kind === 'loma' ? (
            'Lomalla. Hyvää lomaa!'
          ) : (
            <>
              <strong>Sairausilmoitus lähetetty ✓</strong>
              <span>
                {fmtDate(date)}
                {absence.fromMin > 0 ? ` klo ${fmtTime(absence.fromMin)} alkaen` : ', koko päivä'}. Työnjohto järjestää sijaiset ja ilmoittaa asiakkaille. Parane pian!
              </span>
              <button className="link-btn" onClick={() => dispatch({ type: 'undoAbsence', absenceId: absence.id, at: nowHHMM() })}>
                Peru ilmoitus
              </button>
            </>
          )}
        </div>
      ) : asking ? (
        <div className="phone__card">
          <h2>Ilmoita sairastuminen</h2>
          <p className="muted small">{fmtDate(date)}</p>
          <label className="phone__radio">
            <input type="radio" checked={from === 0} onChange={() => setFrom(0)} /> Koko päivä
          </label>
          <label className="phone__radio">
            <input type="radio" checked={from > 0} onChange={() => setFrom(12 * 60)} /> Alkaen klo
            <select value={from || 12 * 60} onChange={(e) => setFrom(Number(e.target.value))} aria-label="Alkaen">
              {FROM_TIMES.map((t) => (
                <option key={t} value={t}>{fmtTime(t)}</option>
              ))}
            </select>
          </label>
          <button
            className="btn btn--danger btn--block"
            onClick={() => {
              dispatch({ type: 'markSick', cleanerId: cleaner.id, date, fromMin: from, at: nowHHMM(), by: 'siivooja' })
              setAsking(false)
            }}
          >
            Lähetä työnjohdolle
          </button>
          <button className="btn btn--ghost btn--block" onClick={() => setAsking(false)}>
            Peruuta
          </button>
        </div>
      ) : (
        <button className="phone__sick" onClick={() => setAsking(true)}>
          🤒 Olen sairas
        </button>
      )}

      {(visits.length > 0 || handedOver.length === 0) && <h2 className="phone__h2">{visits.length === 0 ? 'Ei käyntejä' : `Käynnit (${visits.length})`}</h2>}
      <ul className="phone__visits">
        {visits.map((v) => {
          const c = customerById(v.customerId)
          const isSub = v.substituteIds?.includes(cleaner.id)
          const partner = v.cleanerIds.filter((id) => id !== cleaner.id)
          return (
            <li key={v.id} className={`phone__visit${isSub ? ' is-new' : ''}`}>
              <div className="phone__visit-time">
                {fmtTime(v.start)}–{fmtTime(visitEnd(v))}
              </div>
              <div>
                <strong>{c.name}</strong>
                {isSub && <span className="tag-new">Uusi sijaiskeikka</span>}
                {v.resolution === 'yksin' && <span className="tag-new">Teet yksin, kesto pidempi</span>}
                {v.status === 'moved' && <span className="tag-new">Siirretty</span>}
                <div className="muted small">{c.address}</div>
                <div className="small">🔑 {c.accessNote}</div>
                {(c.pets.length > 0 || partner.length > 0) && (
                  <div className="small">
                    {c.pets.map((p) => PET_ICON[p]).join(' ')}
                    {partner.length > 0 && ` Pari: ${partner.map((id) => firstName(cleanerById(id).name)).join(', ')}`}
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {handedOver.length > 0 && (
        <>
          <h2 className="phone__h2">Sinun tilallasi ({handedOver.length})</h2>
          <ul className="phone__visits">
            {handedOver.map((v) => (
              <li key={v.id} className="phone__visit is-gone" data-handed-over={v.id}>
                <div className="phone__visit-time">{fmtTime(v.original.start)}</div>
                <div>
                  <strong>{customerById(v.customerId).name}</strong>
                  <span className="phone__note">{handoverNote(v)}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <label className="phone__switch">
        Demo: vaihda siivooja
        <select value={cleaner.id} onChange={(e) => (location.hash = `#/siivooja/${e.target.value}`)}>
          {CLEANERS.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
      <p className="phone__foot">Demo: kuvitteellinen työntekijän näkymä. Ilmoitus näkyy työnjohdon taululla heti.</p>
    </div>
  )
}
