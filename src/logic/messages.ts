import type { Customer, Visit } from '../types'
import { fmtDate, fmtTime } from './time'
import { visitEnd } from './feasibility'

const first = (name: string) => name.split(' ')[0]

/** Household names like "Perhe Lindholm" or "Matti ja Leena Virtanen" need a sensible greeting. */
export function greeting(customer: Customer): string {
  if (customer.name.startsWith('Perhe ') || customer.name.startsWith('Toimisto ') || customer.name.startsWith('Muuttosiivous ')) return 'Hei!'
  const parts = customer.name.split(' ')
  if (parts[1] === 'ja') return `Hei ${parts[0]} ja ${parts[2]}!`
  return `Hei ${parts[0]}!`
}

let linkBase = 'https://sijaisuustaulu.example/#/asiakas/'

/** The app sets this to its own address so the link in the message opens the customer's page. */
export function setLinkBase(base: string) {
  linkBase = base
}

export const changeLink = (visitId: string) => `${linkBase}${visitId}`

const SIGNATURE = 'Ystävällisin terveisin\nSiivouspalvelun työnjohto (demo)'

const when = (v: Pick<Visit, 'date' | 'start' | 'durationMin'>) =>
  `${fmtDate(v.date)} klo ${fmtTime(v.start)}–${fmtTime(visitEnd(v))}`

function access(customer: Customer): string {
  return customer.accessNote.toLowerCase().startsWith('asiakas kotona')
    ? 'Sijainen soittaa ovikelloa sovittuun aikaan.'
    : `Sijainen käyttää sovittua kulkutapaa (${customer.accessNote.charAt(0).toLowerCase()}${customer.accessNote.slice(1)}).`
}

export function substituteMessage(customer: Customer, visit: Visit, absentNames: string[], substituteNames: string[]): string {
  const absent = absentNames.map(first).join(' ja ')
  const subs = substituteNames.map(first).join(' ja ')
  const verb = absentNames.length > 1 ? 'ovat' : 'on'
  return [
    greeting(customer),
    '',
    `Tavallinen siivoojasi ${absent} ${verb} valitettavasti sairastunut. Siivouksesi ${when(visit)} tekee sijaisena ${subs}. Aika pysyy samana.`,
    access(customer),
    '',
    `Jos aika ei sovi, voit siirtää tai perua käynnin: ${changeLink(visit.id)}`,
    '',
    SIGNATURE,
  ].join('\n')
}

export function soloMessage(customer: Customer, visit: Visit, absentName: string, soloName: string): string {
  return [
    greeting(customer),
    '',
    `Toinen siivoojistanne, ${first(absentName)}, on valitettavasti sairastunut. ${first(soloName)} tekee siivouksen yksin, joten käynti kestää tavallista pidempään: ${when(visit)}.`,
    'Hinta pysyy ennallaan. Kulkujärjestelyt pysyvät samoina.',
    '',
    `Jos pidempi käynti ei sovi, voit siirtää tai perua sen: ${changeLink(visit.id)}`,
    '',
    SIGNATURE,
  ].join('\n')
}

export function moveMessage(customer: Customer, oldVisit: Pick<Visit, 'date' | 'start' | 'durationMin'>, newVisit: Visit, cleanerNames: string[], absentName: string): string {
  return [
    greeting(customer),
    '',
    `Siivoojasi ${first(absentName)} on valitettavasti sairastunut, eikä sopivaa sijaista löytynyt ajalle ${when(oldVisit)}.`,
    `Ehdotamme uudeksi ajaksi ${when(newVisit)}. Siivouksen tekee ${cleanerNames.map(first).join(' ja ')}.`,
    '',
    `Jos uusi aika ei sovi, valitse toinen aika tai peru käynti: ${changeLink(newVisit.id)}`,
    '',
    SIGNATURE,
  ].join('\n')
}

export function cancelMessage(customer: Customer, visit: Visit, reason: string): string {
  return [
    greeting(customer),
    '',
    `Joudumme valitettavasti perumaan siivouksesi ${when(visit)}. Syy: ${reason.charAt(0).toLowerCase()}${reason.slice(1)}.`,
    'Peruutuksesta ei veloiteta. Seuraavat sovitut käyntisi pysyvät ennallaan.',
    '',
    `Voit varata korvaavan ajan täältä: ${changeLink(visit.id)}`,
    '',
    SIGNATURE,
  ].join('\n')
}
