import { useMemo, useState } from 'react'
import type { Visit } from '../types'
import { CLEANERS, WEEK, cleanerById, customerById, firstName } from '../data/seed'
import type { World } from '../logic/feasibility'
import { PLANNER, planGreedy, planOpenVisits, type Plan, type PlanItem } from '../logic/planner'
import { fmtDate, fmtTime } from '../logic/time'
import type { PlanStep } from '../state/store'

interface Props {
  openVisits: Visit[]
  world: World
  onApply: (steps: PlanStep[]) => void
  onClose: () => void
}

function describe(item: PlanItem): { text: string; tone: 'good' | 'neutral' | 'warn' } {
  const names = item.cleanerIds.map((id) => firstName(cleanerById(id).name)).join(' + ')
  switch (item.kind) {
    case 'assign':
      return { text: `Sijainen: ${names}${item.familiar ? ' (tuttu)' : ''} · +${item.extraTravelMin} min`, tone: item.familiar ? 'good' : 'neutral' }
    case 'solo':
      return { text: `${names} tekee yksin (tuttu)`, tone: 'good' }
    case 'move':
      return { text: `Siirto → ${fmtDate(item.date!)} klo ${fmtTime(item.start!)}, ${names}${item.familiar ? ' (vakiosiivooja)' : ''}`, tone: 'warn' }
    default:
      return { text: 'Ei ratkaisua: jää avoimeksi', tone: 'warn' }
  }
}

function shortWho(item: PlanItem): string {
  const names = item.cleanerIds.map((id) => firstName(cleanerById(id).name)).join(' + ')
  if (item.kind === 'assign') return names
  if (item.kind === 'solo') return `${names} yksin`
  if (item.kind === 'move') return `siirto ${fmtDate(item.date!)}`
  return 'jää avoimeksi'
}

function Summary({ title, plan, highlight }: { title: string; plan: Plan; highlight?: boolean }) {
  return (
    <div className={`plan-sum${highlight ? ' plan-sum--best' : ''}`}>
      <div className="plan-sum__title">{title}</div>
      <div className="plan-sum__nums">
        <span><b>{plan.covered + plan.solo}</b> katettu</span>
        <span><b>{plan.moved}</b> siirretään</span>
        {plan.open > 0 && <span className="neg"><b>{plan.open}</b> avoinna</span>}
      </div>
      <div className="muted small">
        Tuttu siivooja {plan.familiar}/{plan.items.length} · lisämatka {plan.extraTravelMin} min ≈ {plan.travelEur} €
      </div>
    </div>
  )
}

/** "Kata kaikki": one plan for every open visit of the day, reviewed and approved by the supervisor. */
export function PlanPanel({ openVisits, world, onApply, onClose }: Props) {
  const { plan, greedy } = useMemo(
    () => ({ plan: planOpenVisits(openVisits, world, CLEANERS, WEEK), greedy: planGreedy(openVisits, world, CLEANERS, WEEK) }),
    [openVisits, world],
  )
  const [excluded, setExcluded] = useState<Set<string>>(new Set())
  const toggle = (id: string) => {
    const next = new Set(excluded)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setExcluded(next)
  }
  const visitById = (id: string) => openVisits.find((v) => v.id === id)!
  const differs = plan.items.filter((it, i) => {
    const g = greedy.items[i]
    return g.kind !== it.kind || g.cleanerIds.join() !== it.cleanerIds.join()
  })
  const steps: PlanStep[] = plan.items
    .filter((i) => i.kind !== 'open' && !excluded.has(i.visitId))
    .map((i) =>
      i.kind === 'assign'
        ? { kind: 'assign', visitId: i.visitId, cleanerId: i.cleanerIds[0] }
        : i.kind === 'solo'
          ? { kind: 'solo', visitId: i.visitId }
          : { kind: 'move', visitId: i.visitId, date: i.date!, start: i.start!, cleanerIds: i.cleanerIds },
    )

  return (
    <aside className="panel" aria-label="Kata kaikki -suunnitelma">
      <header className="panel__head">
        <div>
          <p className="eyebrow eyebrow--quiet">Kata kaikki</p>
          <h2>Suunnitelma {openVisits.length} avoimelle käynnille</h2>
          <p className="panel__when">Kaikki käynnit suunnitellaan yhdessä, ei yksi kerrallaan.</p>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Sulje suunnitelma" title="Sulje (Esc)">
          ✕
        </button>
      </header>
      <div className="panel__body">
        <div className="plan-compare">
          <Summary title="Kokonaisuutena" plan={plan} highlight />
          <Summary title="Yksi kerrallaan" plan={greedy} />
        </div>
        {differs.length > 0 ? (
          <div className="plan-why">
            <b>Miksi ero?</b> Yksi kerrallaan valitsee aina juuri nyt parhaan tekijän, jolloin myöhemmälle käynnille ei välttämättä jää ketään.
            <ul>
              {differs.map((it) => {
                const g = greedy.items[plan.items.indexOf(it)]
                return (
                  <li key={it.visitId}>
                    {customerById(visitById(it.visitId).customerId).name}: <b>{shortWho(it)}</b> <span className="muted">(yksi kerrallaan: {shortWho(g)})</span>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : (
          <p className="plan-why muted">Tänään yksi kerrallaan päätyisi samaan tulokseen.</p>
        )}

        <ul className="plan-list">
          {plan.items.map((it) => {
            const v = visitById(it.visitId)
            const c = customerById(v.customerId)
            const d = describe(it)
            const off = excluded.has(it.visitId) || it.kind === 'open'
            return (
              <li key={it.visitId} className={off ? 'is-off' : ''} data-plan-item={it.visitId}>
                <label className="plan-item">
                  <input type="checkbox" checked={!off} disabled={it.kind === 'open'} onChange={() => toggle(it.visitId)} aria-label={`Mukana: ${c.name}`} />
                  <span className="plan-item__time">{fmtTime(v.start)}</span>
                  <span className="plan-item__main">
                    <strong>{c.name}</strong>
                    <span className="muted small">{c.area} · poissa {v.missingCleanerIds.map((id) => firstName(cleanerById(id).name)).join(', ')}</span>
                    <span className={`chip chip--${d.tone}`}>{d.text}</span>
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
        <p className="muted small">
          Poista ruksi, jos haluat hoitaa käynnin itse. Lisämatkan hinta: {PLANNER.costPerHourEur} €/h (siivoojan kokonaiskustannus, oletus).
        </p>
        <button className="btn btn--primary btn--block" onClick={() => onApply(steps)} disabled={steps.length === 0}>
          Hyväksy suunnitelma ({steps.length} käyntiä)
        </button>
      </div>
    </aside>
  )
}
