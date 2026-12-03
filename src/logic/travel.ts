import { AREAS } from '../data/areas'

/** Assumptions shown in the UI and README: a rough public transport / car estimate, not a routing API. */
export const TRAVEL = {
  fixedMin: 10,
  speedKmh: 22,
  roundTo: 5,
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

const cache = new Map<string, number>()

/** Travel minutes between two areas: 10 min + km / 22 km/h, rounded up to 5 min. */
export function travelMinutes(fromArea: string, toArea: string): number {
  const key = `${fromArea}|${toArea}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const a = AREAS[fromArea]
  const b = AREAS[toArea]
  if (!a || !b) throw new Error(`Tuntematon alue: ${!a ? fromArea : toArea}`)
  const raw = TRAVEL.fixedMin + (haversineKm(a, b) / TRAVEL.speedKmh) * 60
  const min = Math.ceil(raw / TRAVEL.roundTo - 1e-9) * TRAVEL.roundTo
  cache.set(key, min)
  return min
}
