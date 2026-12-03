import type { MessageKind, Pet, Skill, Visit } from '../types'

export const SKILL_SHORT: Record<Skill, string> = { ikkunat: 'Ikkunat', muuttosiivous: 'Muutto', toimisto: 'Toimisto' }
export const PET_LABEL: Record<Pet, string> = { koira: 'Koira', kissa: 'Kissa' }
export const PET_ICON: Record<Pet, string> = { koira: '🐕', kissa: '🐈' }

export const MESSAGE_KIND: Record<MessageKind, string> = {
  sijainen: 'Sijainen',
  yksin: 'Tehdään yksin',
  siirto: 'Siirto',
  peruutus: 'Peruutus',
}

/** Colour means status only. Every status also has an icon + label so colour is never the only cue. */
export type Tone = 'normal' | 'action' | 'changed' | 'cancelled'

export function visitTone(v: Visit): Tone {
  if (v.status === 'uncovered') return 'action'
  if (v.status === 'cancelled') return 'cancelled'
  if (v.status === 'normal') return 'normal'
  return 'changed'
}

export function statusLabel(v: Visit): { icon: string; text: string } | undefined {
  switch (v.status) {
    case 'uncovered':
      return { icon: '!', text: v.cleanerIds.length > 0 ? 'Pari puuttuu' : 'Kattamatta' }
    case 'substitute':
      return v.resolution === 'yksin' ? { icon: '↻', text: 'Yksin' } : { icon: '↻', text: 'Sijainen' }
    case 'moved':
      return { icon: '→', text: 'Siirretty' }
    case 'cancelled':
      return { icon: '✕', text: 'Peruttu' }
    default:
      return undefined
  }
}
