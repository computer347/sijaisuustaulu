import { describe, expect, it } from 'vitest'
import { initialState, parseState, reducer, serialize, soloDuration, worldOf, type Action } from './store'
import { WEEK, CLEANERS } from '../data/seed'
import { rankCandidates } from '../logic/ranking'

const MON = WEEK[0]
const run = (...actions: Action[]) => actions.reduce(reducer, initialState())
const sick: Action = { type: 'markSick', cleanerId: 'aino', date: MON, fromMin: 0, at: '08:00' }

describe('flow (reducer)', () => {
  it('marking sick uncovers all of that day’s visits', () => {
    const s = run(sick)
    const aino = s.visits.filter((v) => v.affectedByAbsenceId)
    expect(aino.map((v) => v.id)).toEqual(['c01-12-07', 'c02-12-07', 'c03-12-07', 'c04-12-07'])
    expect(aino.every((v) => v.status === 'uncovered')).toBe(true)
    expect(s.log[0].text).toContain('4 käyntiä kattamatta')
  })

  it('"from a given time" only uncovers later visits', () => {
    const s = run({ ...sick, fromMin: 13 * 60 })
    expect(s.visits.filter((v) => v.status === 'uncovered').map((v) => v.id)).toEqual(['c03-12-07', 'c04-12-07'])
  })

  it('assigning moves the visit to the substitute and creates an unsent message', () => {
    const s = run(sick, { type: 'assign', visitId: 'c01-12-07', cleanerId: 'helmi', at: '08:05' })
    const v = s.visits.find((x) => x.id === 'c01-12-07')!
    expect(v).toMatchObject({ status: 'substitute', cleanerIds: ['helmi'], resolution: 'sijainen' })
    expect(s.messages).toHaveLength(1)
    expect(s.messages[0]).toMatchObject({ visitId: v.id, kind: 'sijainen', sent: false })
    expect(s.messages[0].text).toContain('Helmi')
    expect(s.messages[0].text).toContain('Aino')
    const sent = reducer(s, { type: 'markSent', messageId: s.messages[0].id, at: '08:06' })
    expect(sent.messages[0].sent).toBe(true)
  })

  it('later suggestions take the new assignment into account', () => {
    const s = run(sick, { type: 'assign', visitId: 'c02-12-07', cleanerId: 'pekka', at: '08:05' })
    // Pekka is now in Kerava until 13:15 → his suggestion for the Tuusula pair visit starts from there
    const pair = s.visits.find((x) => x.id === 'c03-12-07')!
    const pekka = rankCandidates(pair, worldOf(s), CLEANERS).candidates.find((c) => c.cleaner.id === 'pekka')!
    expect(pekka.chips.map((c) => c.text)).toContain('+25 min matkaa edellisestä käynnistä')
  })

  it('pair visit done alone: duration × 1.8 rounded to 15 min', () => {
    expect(soloDuration(120)).toBe(225)
    const s = run(sick, { type: 'solo', visitId: 'c03-12-07', at: '08:10' })
    const v = s.visits.find((x) => x.id === 'c03-12-07')!
    expect(v).toMatchObject({ cleanerIds: ['mari'], durationMin: 225, status: 'substitute', resolution: 'yksin' })
    expect(s.messages[0].kind).toBe('yksin')
  })

  it('reschedule and cancel create the right messages', () => {
    const s = run(
      sick,
      { type: 'reschedule', visitId: 'c04-12-07', date: WEEK[1], start: 14 * 60 + 15, cleanerIds: ['aino'], at: '08:20' },
      { type: 'cancel', visitId: 'c01-12-07', reason: 'Ei sijaista saatavilla', at: '08:21' },
    )
    expect(s.visits.find((x) => x.id === 'c04-12-07')).toMatchObject({ status: 'moved', date: WEEK[1], cleanerIds: ['aino'] })
    expect(s.visits.find((x) => x.id === 'c01-12-07')).toMatchObject({ status: 'cancelled', cleanerIds: [] })
    expect(s.messages.map((m) => m.kind)).toEqual(['siirto', 'peruutus'])
    expect(s.messages[1].text).toContain('ei veloiteta')
  })

  it('undo restores untouched visits and keeps manually changed ones', () => {
    const s1 = run(sick, { type: 'assign', visitId: 'c01-12-07', cleanerId: 'helmi', at: '08:05' })
    const absenceId = s1.absences.find((a) => a.cleanerId === 'aino')!.id
    const s = reducer(s1, { type: 'undoAbsence', absenceId, at: '09:00' })
    expect(s.absences.find((a) => a.id === absenceId)).toBeUndefined()
    expect(s.visits.find((x) => x.id === 'c02-12-07')).toMatchObject({ status: 'normal', cleanerIds: ['aino'] })
    expect(s.visits.find((x) => x.id === 'c03-12-07')).toMatchObject({ status: 'normal', cleanerIds: ['aino', 'mari'] })
    expect(s.visits.find((x) => x.id === 'c01-12-07')).toMatchObject({ status: 'substitute', cleanerIds: ['helmi'] })
    expect(s.log[0].text).toContain('1 jo muutettua')
  })

  it('a second sick mark for the same day is ignored', () => {
    const s = run(sick)
    expect(reducer(s, sick)).toBe(s)
  })
})

describe('customer, cleaner and plan actions', () => {
  const assigned = () => run(sick, { type: 'assign', visitId: 'c01-12-07', cleanerId: 'helmi', at: '8.05' })

  it('customer accepts the substitute', () => {
    const s = reducer(assigned(), { type: 'customerAccept', visitId: 'c01-12-07', at: '8.10' })
    expect(s.visits.find((v) => v.id === 'c01-12-07')!.customerResponse).toBe('hyväksytty')
    expect(s.log[0].text).toContain('Asiakas hyväksyi')
  })

  it('customer moves the visit back to the regular cleaner: no new message to send', () => {
    const before = assigned()
    const s = reducer(before, { type: 'reschedule', visitId: 'c01-12-07', date: WEEK[1], start: 15 * 60, cleanerIds: ['aino'], at: '8.10', by: 'asiakas' })
    expect(s.visits.find((v) => v.id === 'c01-12-07')).toMatchObject({ status: 'moved', customerResponse: 'siirsi', cleanerIds: ['aino'] })
    expect(s.messages).toHaveLength(before.messages.length)
  })

  it('customer cancels: no charge message needed, logged as customer action', () => {
    const s = reducer(assigned(), { type: 'cancel', visitId: 'c01-12-07', reason: 'Asiakkaan pyynnöstä', at: '8.10', by: 'asiakas' })
    expect(s.visits.find((v) => v.id === 'c01-12-07')).toMatchObject({ status: 'cancelled', customerResponse: 'perui' })
    expect(s.log[0].text).toContain('Asiakas perui')
  })

  it('cleaner self-report is logged as coming from the phone', () => {
    const s = run({ ...sick, by: 'siivooja' })
    expect(s.log[0].text).toContain('ilmoitti mobiilissa')
  })

  it('applyPlan runs every step and markAllSent clears the queue', () => {
    const s = run(sick, {
      type: 'applyPlan',
      at: '8.20',
      steps: [
        { kind: 'assign', visitId: 'c01-12-07', cleanerId: 'helmi' },
        { kind: 'assign', visitId: 'c02-12-07', cleanerId: 'mari' },
        { kind: 'solo', visitId: 'c03-12-07' },
        { kind: 'move', visitId: 'c04-12-07', date: WEEK[1], start: 14 * 60 + 15, cleanerIds: ['aino'] },
      ],
    })
    expect(s.visits.filter((v) => v.status === 'uncovered')).toHaveLength(0)
    expect(s.messages.filter((m) => !m.sent)).toHaveLength(4)
    const sent = reducer(s, { type: 'markAllSent', at: '8.21' })
    expect(sent.messages.every((m) => m.sent)).toBe(true)
  })

  it('the selected day is not part of the shared (synced) state', () => {
    const s = { ...run(sick), selectedDate: WEEK[2] }
    expect(JSON.parse(serialize(s)).selectedDate).toBeUndefined()
    expect(parseState(serialize(s), WEEK[4])!.selectedDate).toBe(WEEK[4])
  })
})
