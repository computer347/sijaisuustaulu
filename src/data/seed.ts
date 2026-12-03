import type { Absence, Cleaner, Customer, Skill, Pet, Visit } from '../types'
import { parseTime } from '../logic/time'

export { AREAS, AREA_NAMES } from './areas'

/** Fictional demo week (Mon–Fri). */
export const WEEK = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']

/** All people and addresses below are fictional. */
export const CLEANERS: Cleaner[] = [
  { id: 'aino', name: 'Aino Kettunen', homeArea: 'Kerava', skills: ['ikkunat'], allergies: [], weeklyContractHours: 30, pairWith: 'mari' },
  { id: 'mari', name: 'Mari Lahtinen', homeArea: 'Tuusula', skills: [], allergies: [], weeklyContractHours: 30, pairWith: 'aino' },
  { id: 'helmi', name: 'Helmi Saarinen', homeArea: 'Malmi', skills: [], allergies: [], weeklyContractHours: 32 },
  { id: 'elina', name: 'Elina Rantanen', homeArea: 'Kerava', skills: ['ikkunat'], allergies: ['koira'], weeklyContractHours: 30 },
  { id: 'jussi', name: 'Jussi Mäkelä', homeArea: 'Vantaa Tikkurila', skills: ['muuttosiivous'], allergies: [], weeklyContractHours: 37.5 },
  { id: 'sanna', name: 'Sanna Heikkinen', homeArea: 'Kallio', skills: ['toimisto', 'ikkunat'], allergies: [], weeklyContractHours: 37.5 },
  { id: 'oskari', name: 'Oskari Nieminen', homeArea: 'Espoo Tapiola', skills: ['toimisto', 'muuttosiivous'], allergies: [], weeklyContractHours: 37.5 },
  { id: 'laura', name: 'Laura Koskinen', homeArea: 'Leppävaara', skills: ['ikkunat'], allergies: ['kissa'], weeklyContractHours: 25 },
  { id: 'pekka', name: 'Pekka Laine', homeArea: 'Herttoniemi', skills: ['toimisto'], allergies: [], weeklyContractHours: 30 },
  { id: 'tiina', name: 'Tiina Järvinen', homeArea: 'Myyrmäki', skills: [], allergies: [], weeklyContractHours: 25 },
]

/** weekday index 0 = Mon … 4 = Fri */
type Pattern = [weekday: number, start: string, durationMin: number, cleanerIds: string[]]

interface CustomerSeed {
  id: string
  name: string
  area: string
  pets?: Pet[]
  skills?: Skill[]
  access: string
  regular: string[]
  history: Record<string, number>
  patterns: Pattern[]
}

const ALL_DAYS = (start: string, dur: number, ids: string[]): Pattern[] => [0, 1, 2, 3, 4].map((d) => [d, start, dur, ids])

const CUSTOMER_SEEDS: CustomerSeed[] = [
  // --- Aino's Monday: the four demo scenarios ---
  // 1) good continuity candidate (Helmi has been here 5 times), closer stranger = Jussi
  { id: 'c01', name: 'Hanna Koivisto', area: 'Vantaa Tikkurila', access: 'Avain avainkaapissa 12', regular: ['aino'], history: { aino: 30, helmi: 5 }, patterns: [[0, '08:00', 150, ['aino']]] },
  // 2) best continuity candidate (Elina) is allergic to dogs
  { id: 'c02', name: 'Matti ja Leena Virtanen', area: 'Kerava', pets: ['koira'], access: 'Asiakas kotona, koira Nappi on ystävällinen', regular: ['aino'], history: { aino: 22, elina: 6, mari: 2 }, patterns: [[0, '11:15', 120, ['aino']]] },
  // 3) pair visit (Aino + Mari)
  { id: 'c03', name: 'Perhe Lindholm', area: 'Tuusula', pets: ['kissa'], access: 'Ovikoodi 4711, avain eteisen lipastossa', regular: ['aino', 'mari'], history: { aino: 40, mari: 40 }, patterns: [[0, '13:45', 120, ['aino', 'mari']]] },
  // 4) late Järvenpää visit needing window cleaning: no feasible substitute
  { id: 'c04', name: 'Kaisa Nyberg', area: 'Järvenpää', skills: ['ikkunat'], access: 'Avain avainkaapissa 8', regular: ['aino'], history: { aino: 12 }, patterns: [[0, '16:30', 90, ['aino']]] },

  // --- Aino, rest of the week ---
  { id: 'c06', name: 'Riikka Sundström', area: 'Kerava', pets: ['koira'], access: 'Asiakas kotona', regular: ['aino'], history: { aino: 15 }, patterns: [[1, '08:00', 180, ['aino']]] },
  { id: 'c07', name: 'Anni ja Tero Mustonen', area: 'Järvenpää', skills: ['ikkunat'], access: 'Avain avainkaapissa 3', regular: ['aino'], history: { aino: 9 }, patterns: [[1, '12:00', 120, ['aino']]] },
  { id: 'c09', name: 'Jari Peltonen', area: 'Tuusula', access: 'Avain avainkaapissa 7', regular: ['aino'], history: { aino: 20 }, patterns: [[2, '08:30', 180, ['aino']]] },
  { id: 'c10', name: 'Sari Lindqvist', area: 'Kerava', pets: ['kissa'], access: 'Ovikoodi 1234', regular: ['aino'], history: { aino: 11, elina: 3 }, patterns: [[2, '13:00', 150, ['aino']], [4, '09:00', 150, ['aino']]] },
  { id: 'c11', name: 'Eeva Toivonen', area: 'Järvenpää', access: 'Asiakas kotona', regular: ['aino'], history: { aino: 14 }, patterns: [[3, '08:00', 150, ['aino']]] },
  { id: 'c12', name: 'Mikko Rautio', area: 'Tuusula', pets: ['koira'], access: 'Avain naapurilla (A 3)', regular: ['aino'], history: { aino: 8, mari: 4 }, patterns: [[3, '11:30', 150, ['aino']]] },

  // --- Mari ---
  { id: 'c05', name: 'Ville Hakala', area: 'Järvenpää', access: 'Avain postilaatikossa, koodi 2580', regular: ['mari'], history: { mari: 18 }, patterns: [[0, '08:00', 150, ['mari']], [4, '10:00', 150, ['mari']]] },
  { id: 'c13', name: 'Leila Huttunen', area: 'Tuusula', access: 'Avain avainkaapissa 19', regular: ['mari'], history: { mari: 16 }, patterns: [[1, '09:00', 180, ['mari']], [3, '09:00', 150, ['mari']]] },
  { id: 'c14', name: 'Oona ja Jani Kivelä', area: 'Kerava', pets: ['koira'], access: 'Asiakas kotona', regular: ['mari'], history: { mari: 10 }, patterns: [[1, '13:00', 120, ['mari']]] },
  { id: 'c16', name: 'Kirsi Penttilä', area: 'Järvenpää', pets: ['kissa'], access: 'Ovikoodi 9087', regular: ['mari'], history: { mari: 21 }, patterns: [[2, '08:00', 150, ['mari']]] },
  { id: 'c15', name: 'Aaro Salmela', area: 'Nurmijärvi', access: 'Avain postilaatikossa', regular: ['mari'], history: { mari: 8 }, patterns: [[2, '12:00', 180, ['mari']]] },

  // --- Helmi ---
  { id: 'c17', name: 'Tuula Väisänen', area: 'Malmi', pets: ['kissa'], access: 'Asiakas kotona', regular: ['helmi'], history: { helmi: 30 }, patterns: [[0, '11:30', 120, ['helmi']], [3, '13:00', 150, ['helmi']]] },
  { id: 'c08', name: 'Paula Heino', area: 'Vantaa Tikkurila', access: 'Asiakas kotona', regular: ['helmi'], history: { helmi: 25 }, patterns: [[0, '14:30', 150, ['helmi']], [2, '09:00', 150, ['helmi']]] },
  { id: 'c18', name: 'Petri ja Maija Aalto', area: 'Malmi', pets: ['koira'], access: 'Avain avainkaapissa 5', regular: ['helmi'], history: { helmi: 12 }, patterns: [[1, '08:00', 180, ['helmi']], [4, '08:00', 150, ['helmi']]] },
  { id: 'c19', name: 'Noora Ek', area: 'Pasila', access: 'Ovikoodi 3310', regular: ['helmi'], history: { helmi: 7 }, patterns: [[1, '12:00', 150, ['helmi']]] },
  { id: 'c20', name: 'Hilkka Laaksonen', area: 'Kallio', pets: ['kissa'], access: 'Asiakas kotona', regular: ['helmi'], history: { helmi: 9, sanna: 4 }, patterns: [[3, '08:30', 180, ['helmi']]] },

  // --- Jussi (move-out cleanings + one regular) ---
  { id: 'c21', name: 'Muuttosiivous Ojala', area: 'Malmi', skills: ['muuttosiivous'], access: 'Avaimet isännöitsijältä klo 11.45', regular: ['jussi'], history: {}, patterns: [[0, '12:00', 180, ['jussi']]] },
  { id: 'c22', name: 'Kari Rinne', area: 'Vantaa Tikkurila', access: 'Avain avainkaapissa 22', regular: ['jussi'], history: { jussi: 14 }, patterns: [[0, '15:30', 150, ['jussi']], [4, '15:00', 120, ['jussi']]] },
  { id: 'c23', name: 'Muuttosiivous Hirvonen', area: 'Myyrmäki', skills: ['muuttosiivous'], access: 'Avain avainkaapissa 1', regular: ['jussi'], history: {}, patterns: [[1, '08:00', 420, ['jussi']]] },
  { id: 'c24', name: 'Muuttosiivous Lehto', area: 'Kerava', skills: ['muuttosiivous'], access: 'Avain välittäjältä', regular: ['jussi'], history: {}, patterns: [[2, '08:00', 480, ['jussi']]] },
  { id: 'c25', name: 'Muuttosiivous Grönroos', area: 'Vuosaari', skills: ['muuttosiivous'], access: 'Ovikoodi 5566', regular: ['jussi'], history: {}, patterns: [[3, '08:00', 480, ['jussi']]] },
  { id: 'c26', name: 'Muuttosiivous Pulkkinen', area: 'Malmi', skills: ['muuttosiivous'], access: 'Avain avainkaapissa 9', regular: ['jussi'], history: {}, patterns: [[4, '08:00', 360, ['jussi']]] },

  // --- Elina (allergic to dogs) ---
  { id: 'c27', name: 'Johanna Kurki', area: 'Kerava', access: 'Ovikoodi 2468', regular: ['elina'], history: { elina: 19 }, patterns: [[0, '08:00', 180, ['elina']], [4, '08:00', 180, ['elina']]] },
  { id: 'c28', name: 'Antti Heikkilä', area: 'Kerava', pets: ['kissa'], skills: ['ikkunat'], access: 'Asiakas kotona', regular: ['elina'], history: { elina: 13 }, patterns: [[0, '15:00', 150, ['elina']], [3, '09:00', 150, ['elina']]] },
  { id: 'c29', name: 'Marja Saari', area: 'Vantaa Tikkurila', access: 'Avain avainkaapissa 14', regular: ['elina'], history: { elina: 6 }, patterns: [[1, '09:00', 150, ['elina']], [3, '12:30', 120, ['elina']]] },
  { id: 'c30', name: 'Seppo Vainio', area: 'Järvenpää', skills: ['ikkunat'], access: 'Asiakas kotona', regular: ['elina'], history: { elina: 5 }, patterns: [[2, '09:00', 180, ['elina']]] },

  // --- Sanna (Helsinki, office + windows) ---
  { id: 'c31', name: 'Toimisto Demo Oy', area: 'Helsinki keskusta', skills: ['toimisto'], access: 'Kulkukortti vastaanotosta', regular: ['sanna'], history: { sanna: 60 }, patterns: ALL_DAYS('07:00', 120, ['sanna']) },
  { id: 'c32', name: 'Liisa Forsman', area: 'Kallio', access: 'Ovikoodi 7012', regular: ['sanna'], history: { sanna: 17 }, patterns: [[0, '09:30', 180, ['sanna']], [2, '09:30', 180, ['sanna']]] },
  { id: 'c33', name: 'Henrik Blom', area: 'Kallio', pets: ['koira'], skills: ['ikkunat'], access: 'Avain avainkaapissa 2', regular: ['sanna'], history: { sanna: 10 }, patterns: [[0, '13:00', 150, ['sanna']], [3, '09:30', 180, ['sanna']]] },
  { id: 'c34', name: 'Satu Mäkinen', area: 'Pasila', pets: ['kissa'], access: 'Asiakas kotona', regular: ['sanna'], history: { sanna: 12 }, patterns: [[1, '09:30', 180, ['sanna']], [4, '09:30', 150, ['sanna']]] },

  // --- Oskari (Espoo, office + move-out) ---
  { id: 'c35', name: 'Toimisto Esimerkki Ky', area: 'Espoo Tapiola', skills: ['toimisto'], access: 'Kulkukortti, hälytyskoodi viestillä', regular: ['oskari'], history: { oskari: 80 }, patterns: ALL_DAYS('16:00', 120, ['oskari']) },
  { id: 'c36', name: 'Muuttosiivous Rask', area: 'Leppävaara', skills: ['muuttosiivous'], access: 'Avain välittäjältä', regular: ['oskari'], history: {}, patterns: [[0, '08:00', 360, ['oskari']]] },
  { id: 'c37', name: 'Elisa Berg', area: 'Kauniainen', access: 'Avain avainkaapissa 4', regular: ['oskari'], history: { oskari: 22 }, patterns: [[1, '09:00', 180, ['oskari']], [3, '09:00', 180, ['oskari']]] },
  { id: 'c38', name: 'Kim Lindroos', area: 'Munkkiniemi', access: 'Asiakas kotona', regular: ['oskari'], history: { oskari: 6 }, patterns: [[2, '09:00', 180, ['oskari']]] },

  // --- Laura (Espoo, windows, allergic to cats) ---
  { id: 'c39', name: 'Minna Westerlund', area: 'Matinkylä', pets: ['koira'], skills: ['ikkunat'], access: 'Ovikoodi 8080', regular: ['laura'], history: { laura: 11 }, patterns: [[0, '12:30', 150, ['laura']], [2, '12:30', 150, ['laura']]] },
  { id: 'c40', name: 'Juha Tamminen', area: 'Leppävaara', access: 'Asiakas kotona', regular: ['laura'], history: { laura: 15 }, patterns: [[0, '08:30', 180, ['laura']], [3, '08:30', 180, ['laura']]] },
  { id: 'c41', name: 'Pia Holm', area: 'Espoo Tapiola', access: 'Avain avainkaapissa 6', regular: ['laura'], history: { laura: 9 }, patterns: [[1, '09:00', 180, ['laura']], [4, '09:00', 180, ['laura']]] },

  // --- Pekka (east Helsinki, office) ---
  { id: 'c42', name: 'Toimisto Mallitalo Oy', area: 'Herttoniemi', skills: ['toimisto'], access: 'Kulkukortti postilokerossa', regular: ['pekka'], history: { pekka: 90 }, patterns: ALL_DAYS('07:00', 120, ['pekka']) },
  { id: 'c43', name: 'Raili Korhonen', area: 'Kulosaari', access: 'Asiakas kotona', regular: ['pekka'], history: { pekka: 18 }, patterns: [[1, '10:00', 180, ['pekka']], [3, '10:00', 180, ['pekka']]] },
  { id: 'c44', name: 'Erkki Salo', area: 'Vuosaari', pets: ['koira'], access: 'Avain avainkaapissa 11', regular: ['pekka'], history: { pekka: 7 }, patterns: [[2, '10:00', 150, ['pekka']]] },

  // --- Tiina (on holiday Mon–Tue) ---
  { id: 'c45', name: 'Ritva Kantola', area: 'Myyrmäki', pets: ['kissa'], access: 'Ovikoodi 1357', regular: ['tiina'], history: { tiina: 26 }, patterns: [[2, '09:00', 180, ['tiina']], [4, '09:00', 180, ['tiina']]] },
  { id: 'c46', name: 'Esa Kokko', area: 'Nurmijärvi', pets: ['koira'], access: 'Avain postilaatikossa', regular: ['tiina'], history: { tiina: 10 }, patterns: [[3, '10:00', 150, ['tiina']]] },
]

const STREETS = ['Demotie', 'Esimerkkikatu', 'Kuvitelmankuja', 'Mallipolku', 'Testitie']

export const CUSTOMERS: Customer[] = CUSTOMER_SEEDS.map((c, i) => ({
  id: c.id,
  name: c.name,
  area: c.area,
  address: `${STREETS[i % STREETS.length]} ${(i % 17) + 1}, ${c.area} (kuvitteellinen)`,
  pets: c.pets ?? [],
  requiredSkills: c.skills ?? [],
  accessNote: c.access,
  regularCleanerIds: c.regular,
  visitHistory: Object.entries(c.history).map(([cleanerId, count]) => ({ cleanerId, count })),
}))

export const SEED_ABSENCES: Absence[] = [
  { id: 'loma-tiina-1', cleanerId: 'tiina', date: WEEK[0], fromMin: 0, kind: 'loma' },
  { id: 'loma-tiina-2', cleanerId: 'tiina', date: WEEK[1], fromMin: 0, kind: 'loma' },
]

export function generateVisits(): Visit[] {
  const visits: Visit[] = []
  for (const c of CUSTOMER_SEEDS) {
    for (const [weekday, start, durationMin, cleanerIds] of c.patterns) {
      const date = WEEK[weekday]
      const s = parseTime(start)
      visits.push({
        id: `${c.id}-${date.slice(5)}`,
        customerId: c.id,
        date,
        start: s,
        durationMin,
        cleanerIds: [...cleanerIds],
        status: 'normal',
        original: { date, start: s, durationMin, cleanerIds: [...cleanerIds] },
        missingCleanerIds: [],
      })
    }
  }
  return visits.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start)
}

export const cleanerById = (id: string) => CLEANERS.find((c) => c.id === id)!
export const customerById = (id: string) => CUSTOMERS.find((c) => c.id === id)!
export const firstName = (fullName: string) => fullName.split(' ')[0]
