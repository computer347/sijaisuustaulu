import { describe, expect, it } from 'vitest'
import { haversineKm, travelMinutes } from './travel'
import { AREAS } from '../data/areas'

describe('travel', () => {
  it('same area is the fixed 10 minutes', () => {
    expect(travelMinutes('Kallio', 'Kallio')).toBe(10)
  })

  it('Kerava → Järvenpää ≈ 7.9 km → 10 + 21.5 min → rounded up to 35 min', () => {
    const km = haversineKm(AREAS['Kerava'], AREAS['Järvenpää'])
    expect(km).toBeGreaterThan(7.5)
    expect(km).toBeLessThan(8.5)
    expect(travelMinutes('Kerava', 'Järvenpää')).toBe(35)
  })

  it('long cross-region trip (Matinkylä → Järvenpää) is 2 hours', () => {
    expect(travelMinutes('Matinkylä', 'Järvenpää')).toBe(120)
  })

  it('is symmetric and always a multiple of 5', () => {
    expect(travelMinutes('Malmi', 'Vantaa Tikkurila')).toBe(travelMinutes('Vantaa Tikkurila', 'Malmi'))
    expect(travelMinutes('Pasila', 'Vuosaari') % 5).toBe(0)
  })

  it('throws on unknown areas', () => {
    expect(() => travelMinutes('Atlantis', 'Kallio')).toThrow()
  })
})
