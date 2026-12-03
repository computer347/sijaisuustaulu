# Suunnittelumuistio

Yksi sivu siitä, miksi demo on rakennettu näin, mitä kysyisin työnjohdolta ensimmäiseksi ja mitä mittaisin oikeassa käytössä.

## Ongelma ja tavoite
Vakioasiakkaalle luvataan tuttu siivooja tai pari. Kun hän sairastuu, työnjohtaja järjestää sijaiset puhelimella ja muistinvaraisesti, ja asiakasmuutokset hoituvat puhelimitse klo 8–15. **Tavoite:** sairausilmoituksesta siihen, että kaikki käynnit on katettu ja asiakkaille ilmoitettu, kuluu noin 2 minuuttia, ja jokainen valinta on perusteltu.

## Kolme roolia, yksi tila
- **Siivooja** ilmoittaa sairastumisesta puhelimella, ja ilmoitus näkyy taululla heti. Sijainen näkee uuden keikan avainohjeineen, ja sairastunut näkee, kuka hänen käyntinsä hoitaa.
- **Työnjohtaja** näkee avoimet käynnit, perustellut ehdotukset ja koko päivän suunnitelman. Hän tekee aina lopullisen päätöksen.
- **Asiakas** saa viestin, jonka linkistä hän voi hyväksyä sijaisen, valita uuden ajan (tutun siivoojan ajat ensin) tai perua. Tämä poistaa puhelun, joka nyt tulee jokaisesta muutoksesta.

## Miksi pisteytys toimii näin
1. **Kovat ehdot ensin.** Mahdotonta vaihtoehtoa ei koskaan ehdoteta: päällekkäisyys, ei ehdi matkan takia, allergia lemmikille, puuttuva taito tai poissaolo. Estetyt näytetään syineen, jotta työnjohtaja luottaa listaan.
2. **Jatkuvuus painaa eniten**, koska se on asiakkaalle annettu lupaus ja vähentää perehdytystä (avaimet, lemmikit, kodin tavat).
3. **Lisämatka toiseksi:** se on sekä aikaa että rahaa, ja pääkaupunkiseudun ja Keski-Uudenmaan välillä erot ovat isoja.
4. **Viikkotunnit** viimeisenä: ylityö on sallittua, mutta se näkyy ja maksaa.

Painot ovat yhdessä `WEIGHTS`-oliossa, ja jokainen ehdotus näyttää pisteidensä erittelyn. Kyse ei ole mustasta laatikosta, vaan työkalusta, jonka päätökset työnjohtaja ymmärtää ja voi kumota.

## Miksi "Kata kaikki" suunnittelee kokonaisuutena
Jos käynnit katetaan yksi kerrallaan aina parhaalla tekijällä, ainoa henkilö, joka sopisi myöhempään käyntiin, voi kulua aiempaan. Suunnittelija käy avoimet käynnit läpi aikajärjestyksessä pienellä sädehaulla (40 vaihtoehtoista osasuunnitelmaa). Jokaisella osasuunnitelmalla on oma simuloitu aikataulu, joten myöhemmät ehdotukset huomioivat aiemmat valinnat. Demon flunssapäivänä kokonaisuutena saadaan katettua 2 käyntiä yhden sijaan. Hinta on 35 € enemmän lisämatkaa, mutta asiakkaalle tulee yksi siirto vähemmän. **Tämä vaihtokauppa näytetään työnjohtajalle**, eikä sitä piiloteta. Laskenta vie noin 10 ms.

## Mitä kysyisin työnjohdolta ensin
1. Kun valitsette sijaista nyt, mikä ratkaisee: tuttuus, matka vai joku muu? (Tällä viritetään painot.)
2. Mitä kovia rajoja en tunne? Esim. asiakkaan toiveet tietyistä siivoojista, kielitaito, ajokortti tai auto, avainten luovutus.
3. Kauanko yhden sairauspäivän järjestäminen nyt kestää, ja montako puhelua siihen menee?
4. Mistä järjestelmästä vuorot, asiakastiedot ja palkkatiedot saataisiin?
5. Miten asiakkaille kerrotaan muutoksista nyt, ja mikä aiheuttaa eniten palautetta?

## Mitä mittaisin
- **Aika ilmoituksesta siihen, että kaikki on katettu** (päätavoite)
- **Jatkuvuusaste sairauspäivinä:** kuinka suuri osa käynneistä hoituu tutulla siivoojalla
- **Siirrot ja peruutukset** sairauspäivinä, ja kuinka moni asiakas vastaa linkin kautta eikä soita
- **Lisämatka euroina** sairauspäivää kohden
- **Ehdotuksen hyväksymisaste:** kuinka usein työnjohtaja valitsee ehdotuksen nro 1. Jos harvoin, painot ovat väärin, ja datasta voi oppia paremmat.

## Oletukset ja riskit
- Matka-aika on karkea linnuntiearvio. Oikeassa käytössä tarvitaan reititysrajapinta ja ruuhka-ajat.
- Tila on selaimessa (localStorage). Oikeassa käytössä tarvitaan taustapalvelu, kirjautuminen ja reaaliaikainen synkronointi usealle työnjohtajalle.
- **Tietosuoja:** sairastuminen on terveystieto. Demo kertoo asiakkaalle "siivoojasi on sairastunut", kuten tehtävänannossa. Oikeassa käytössä sanamuodon voisi vaihtaa muotoon "on estynyt", ja poissaolon syyn näkyvyys rajattaisiin.
- Painot on asetettu käsin, eikä niitä ole validoitu oikealla datalla.
