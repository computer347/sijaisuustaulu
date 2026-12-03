import type { Area } from '../types'

const list: Area[] = [
  { name: 'Helsinki keskusta', lat: 60.1699, lng: 24.9384 },
  { name: 'Kallio', lat: 60.1841, lng: 24.9497 },
  { name: 'Pasila', lat: 60.1986, lng: 24.933 },
  { name: 'Munkkiniemi', lat: 60.198, lng: 24.876 },
  { name: 'Herttoniemi', lat: 60.195, lng: 25.033 },
  { name: 'Kulosaari', lat: 60.186, lng: 25.009 },
  { name: 'Vuosaari', lat: 60.208, lng: 25.144 },
  { name: 'Malmi', lat: 60.251, lng: 25.011 },
  { name: 'Espoo Tapiola', lat: 60.175, lng: 24.805 },
  { name: 'Leppävaara', lat: 60.219, lng: 24.813 },
  { name: 'Matinkylä', lat: 60.159, lng: 24.739 },
  { name: 'Kauniainen', lat: 60.21, lng: 24.729 },
  { name: 'Vantaa Tikkurila', lat: 60.292, lng: 25.044 },
  { name: 'Myyrmäki', lat: 60.261, lng: 24.854 },
  { name: 'Kerava', lat: 60.403, lng: 25.105 },
  { name: 'Tuusula', lat: 60.403, lng: 25.029 },
  { name: 'Järvenpää', lat: 60.474, lng: 25.09 },
  { name: 'Nurmijärvi', lat: 60.464, lng: 24.807 },
]

export const AREAS: Record<string, Area> = Object.fromEntries(list.map((a) => [a.name, a]))
export const AREA_NAMES = list.map((a) => a.name)
