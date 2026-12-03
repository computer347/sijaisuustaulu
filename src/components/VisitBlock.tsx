import type { Visit } from '../types'
import { customerById } from '../data/seed'
import { DAY_END, DAY_START, fmtDate, fmtTime } from '../logic/time'
import { visitEnd } from '../logic/feasibility'
import { statusLabel, visitTone } from './labels'

interface Props {
  visit: Visit
  /** drawn on the original day of a moved visit */
  movedAway?: boolean
  selected: boolean
  onSelect: (id: string) => void
}

const SPAN = DAY_END - DAY_START
export const pos = (start: number, durationMin: number) => ({
  left: `${((start - DAY_START) / SPAN) * 100}%`,
  width: `${(durationMin / SPAN) * 100}%`,
})

export function VisitBlock({ visit, movedAway, selected, onSelect }: Props) {
  const customer = customerById(visit.customerId)
  const label = movedAway ? { icon: '→', text: `Siirretty ${fmtDate(visit.date)}` } : statusLabel(visit)
  const isPair = visit.original.cleanerIds.length > 1
  const time = `${fmtTime(visit.start)}–${fmtTime(visitEnd(visit))}`
  return (
    <button
      className={`visit visit--${visitTone(visit)}${movedAway ? ' visit--away' : ''}${selected ? ' is-selected' : ''}${visit.flagged ? ' is-flagged' : ''}`}
      style={pos(visit.start, visit.durationMin)}
      onClick={() => onSelect(visit.id)}
      title={`${customer.name}, ${customer.area}, klo ${time}${isPair ? ', parikäynti' : ''}${label ? `, ${label.text}` : ''}`}
      aria-label={`${customer.name}, ${customer.area}, klo ${time}${label ? `, ${label.text}` : ''}`}
      data-visit={movedAway ? undefined : visit.id}
    >
      <span className="visit__l1">
        {label && (
          <span className="visit__tag">
            <span aria-hidden>{visit.flagged ? '⚑' : label.icon}</span> {label.text}
          </span>
        )}
        <span className="visit__name">{customer.name}</span>
      </span>
      <span className="visit__l2">
        {time} · {customer.area.replace('Vantaa ', '').replace('Espoo ', '').replace('Helsinki ', '')}
        {isPair ? ' · pari' : ''}
      </span>
    </button>
  )
}
