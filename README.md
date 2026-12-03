# Sijaisuustaulu (demo)

[![CI](https://github.com/computer347/sijaisuustaulu/actions/workflows/ci.yml/badge.svg)](https://github.com/computer347/sijaisuustaulu/actions/workflows/ci.yml)

Selainpohjainen minidemo siivouspalvelun työnjohdolle: **kun vakiosiivooja sairastuu, koko päivän käynnit katetaan parissa minuutissa.** Jokaiselle sijaisehdotukselle näytetään perustelut, ja jokaiselle asiakkaalle syntyy valmis viesti.

Demossa ovat mukana kaikki kolme roolia: siivooja ilmoittaa sairastumisesta puhelimella, työnjohtaja kattaa käynnit taululla ja asiakas vastaa muutokseen omasta linkistään. Muutokset näkyvät kaikissa näkymissä heti.

Kaikki data on kuvitteellista. Demo ei liity minkään yrityksen oikeisiin järjestelmiin.

![Läpikäynti](docs/walkthrough.gif)

## Kokeile näin

Sivun yläreunan **Kokeile näin** -palkki opastaa vaihe kerrallaan, ja kohta, jota pitää klikata, sykkii.

1. **Merkitse Aino sairaaksi** (ma 7.12.)
2. **Valitse avoin käynti.** Paras ehdokas on ylimpänä, merkitty *Suositeltu* ja perusteltu.
3. **Valitse sijainen → Lähetä asiakasviesti → Seuraava avoin käynti**

Sen jälkeen:
- **Skenaario: flunssapäivä**: kolme siivoojaa sairastuu torstaiaamuna, ja **Kata kaikki** suunnittelee kaikki 6 käyntiä kerralla.
- **📱 Siivoojan näkymä**: avaa siivoojan puhelinnäkymän omaan ikkunaan. Paina *Olen sairas* ja katso, kun taulu päivittyy.
- **Avaa asiakkaan linkki** (viestin alla): asiakas voi hyväksyä sijaisen, valita uuden ajan tai perua.

| Ainon maanantai | Mitä näkyy |
|---|---|
| 8.00 Tikkurila | Helmi (käynyt asiakkaalla 5 kertaa) ohittaa lähempänä asuvan Jussin, jolle tulisi myös 1,5 h ylityötä |
| 11.15 Kerava, koira | Jatkuvuudeltaan paras Elina on estetty koira-allergian vuoksi |
| 13.45 Tuusula, parikäynti | Mari tekee yksin (kesto ×1,8, mahtuu päivään) tai parille haetaan sijainen |
| 16.30 Järvenpää, ikkunanpesu | Kukaan ei ehdi eikä osaa: uusi aika (vakiosiivooja ensin), peruutus tai avoimeksi jättäminen |

Kaikki muutokset voi kumota ilmoituksen **Kumoa**-painikkeella. Pikanäppäimet: ↑↓ avoimissa käynneissä, Enter valitsee suositellun ja Esc sulkee paneelin.

## Asennus ja ajo

Vaatii Node.js 20+.

```bash
npm install
npm run dev          # http://127.0.0.1:5180 (kiinteä portti)
npm test             # Vitest: logiikka, suunnittelija ja tilanhallinta (42 testiä)
npm run test:e2e     # Playwright: kulut, roolien synkronointi ja UI-tarkastukset (12 testiä)
npm run build        # tuotantoversio dist/-kansioon
npm run record:gif   # nauhoittaa docs/walkthrough.gif (vaatii ffmpeg)
```

Näkymät: `/#/` työnjohto, `/#/siivooja/aino` siivoojan puhelin ja `/#/asiakas/<käynti-id>` asiakkaan linkki.

## Rakenne

```
src/logic/      puhtaat funktiot ja niiden testit
  feasibility.ts  kovat ehdot: päällekkäisyys, matka, allergia, taito, poissaolo, työpäivä
  ranking.ts      pisteytys ja perustelut (painot yhdessä WEIGHTS-oliossa)
  planner.ts      "Kata kaikki": sädehaku koko päivälle vs. yksi kerrallaan
  reschedule.ts   lähimmät uudet ajat (vakiosiivooja ensin)
  messages.ts     suomenkieliset asiakasviestit
  travel.ts       matka-arvio
src/state/      reducer (kaikki muutokset), localStorage ja ikkunoiden välinen synkronointi
src/components/ työnjohdon taulu: aikajana, jono, sivupaneeli, suunnitelma, opastus
src/views/      siivoojan ja asiakkaan puhelinnäkymät
```

**Pisteytys:** lähtöpisteet ovat 100. Jatkuvuus antaa +8 jokaisesta aiemmasta käynnistä (enintään +40), ja vakiosiivooja saa +15. Lisämatka nykyiseen reittiin verrattuna on −1/min, ylityö −10/h, ja vajaakäytössä oleva saa +5. **Matka-aika on karkea arvio:** 10 min + linnuntie / 22 km/h, pyöristettynä ylöspäin 5 minuuttiin (ei reititysrajapintaa). Perustelut ja seuraavat askeleet ovat tiedostossa **[docs/SUUNNITTELU.md](docs/SUUNNITTELU.md)**.

## Testaus

- **Yksikkötestit (Vitest, 42):**
  - kovat ehdot
  - pisteytys (demon tapaukset ja painot)
  - uudet ajat
  - suunnittelija: ansa, jossa yksi kerrallaan häviää; jokainen suunnitelman askel tarkistetaan toteutettavaksi järjestyksessä
  - reducer: koko kulku, asiakkaan ja siivoojan toiminnot, kumoaminen
  - koko kuvitteellinen viikko on itsessään toteutettavissa
- **Selaintestit (Playwright, 12):**
  - koko kulku ja poikkeukset
  - siivoojan ilmoitus ja asiakkaan vastaus toisesta ikkunasta päivittävät taulun
  - flunssapäivän suunnitelma
  - UI-tarkastus: valikot eivät jää minkään alle, käyntilohkot eivät mene päällekkäin millään päivällä, konsolissa ei ole virheitä
- CI ajaa kaiken jokaisella pushilla. Kuvakaappaukset ovat kansiossa `docs/screenshots/`.

| Ehdotukset | Kata kaikki | Asiakas | Siivooja |
|---|---|---|---|
| ![](docs/screenshots/c-ehdotukset.png) | ![](docs/screenshots/f-kata-kaikki.png) | ![](docs/screenshots/g-asiakas-linkki.png) | ![](docs/screenshots/h-siivooja-mobiili.png) |

## Rajaukset

Ei oikeaa reititysrajapintaa, ei oikeaa tekstiviestien lähetystä, ei kirjautumista eikä taustapalvelua. Ikkunat synkronoituvat saman selaimen sisällä. Työnjohdon taulu on tehty työpöydälle (1440×900, toimii 1280 px:iin asti). Siivoojan ja asiakkaan näkymät on tehty puhelimelle. Demon kello on ma 7.12. klo 7.45.

## Seuraavat askeleet

Taustapalvelu ja reaaliaikaisuus usealle työnjohtajalle, tekstiviesti-integraatio, oikeat matka-ajat reititysrajapinnasta, painojen oppiminen työnjohdon valinnoista ja liitäntä nykyiseen vuoro- ja asiakasjärjestelmään.

---

**English summary:** A React/TypeScript demo of sick-call cover for a home-cleaning company, covering all three roles. A cleaner reports sick from a phone view. The supervisor's board then ranks substitutes with explained scores (continuity, travel, workload) after hard constraints (overlap, travel time, pet allergies, skills), drafts Finnish customer messages, and handles pair visits, no-substitute cases and undo. The customer answers through the link in the message (accept, pick a new time, or cancel), and every window updates live. "Kata kaikki" plans a whole bad day jointly with a beam search and shows why that beats covering visits one at a time. The logic is pure and unit-tested (42 Vitest tests), with 12 Playwright tests and CI. All data is fictional.
