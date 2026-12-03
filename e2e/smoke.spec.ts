import { expect, test, type Page } from '@playwright/test'

const SHOTS = 'docs/screenshots'

async function fresh(page: Page) {
  await page.goto('/')
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await page.reload()
}

async function markAinoSick(page: Page) {
  await page.getByRole('button', { name: 'Toiminnot: Aino Kettunen' }).click()
  await page.getByRole('menuitem', { name: 'Sairas koko päivän' }).click()
}

test('full flow: sick → cover all four visits → messages sent → undo absence', async ({ page }) => {
  await fresh(page)
  const uncovered = page.getByTestId('uncovered-count')
  const unsent = page.getByTestId('unsent-count')
  const drawer = page.locator('.panel')
  await expect(uncovered).toHaveText('0')
  await page.screenshot({ animations: 'disabled', path: `${SHOTS}/a-alkutila.png` })

  // mark sick → toast with Kumoa, drawer opens on the first open visit
  await markAinoSick(page)
  await expect(uncovered).toHaveText('4')
  await expect(page.locator('.toast')).toContainText('Aino Kettunen merkitty sairaaksi')
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await page.screenshot({ animations: 'disabled', path: `${SHOTS}/b-sairaaksi.png` })

  // the row offers the next action
  await page.getByRole('button', { name: 'Kata 4 käyntiä →' }).click()
  const best = page.locator('.cand').first()
  await expect(best).toHaveAttribute('data-candidate', 'helmi')
  await expect(best).toContainText('Suositeltu')
  await expect(best).toContainText('Käynyt asiakkaalla 5 kertaa')
  await expect(page.locator('[data-candidate="jussi"]')).toContainText('Ylittää viikon sopimustunnit 1,5 h')
  await best.hover()
  await expect(page.locator('[data-cleaner="helmi"] .ghost')).toBeVisible()
  await page.screenshot({ animations: 'disabled', path: `${SHOTS}/c-ehdotukset.png` })

  // pick → Kumoa restores → pick again with the Enter shortcut
  await best.getByRole('button', { name: 'Valitse sijainen' }).click()
  await expect(uncovered).toHaveText('3')
  await page.locator('.toast').getByRole('button', { name: 'Kumoa' }).click()
  await expect(uncovered).toHaveText('4')
  await page.locator('[data-open-visit="c01-12-07"]').click()
  await page.locator('.panel__head h2').click() // focus away from buttons
  await page.keyboard.press('Enter')
  await expect(uncovered).toHaveText('3')
  await expect(page.locator('[data-cleaner="helmi"] [data-visit="c01-12-07"]')).toContainText('Sijainen')

  // message inline in the drawer
  await expect(page.locator('#msg-text')).toHaveValue(/Aino on valitettavasti sairastunut/)
  await expect(unsent).toHaveText('1')
  await page.getByRole('button', { name: 'Lähetä asiakasviesti' }).click()
  await expect(unsent).toHaveText('0')

  // dog allergy case
  await page.getByRole('button', { name: 'Seuraava avoin käynti →' }).click()
  await expect(page.locator('.cand').first()).toHaveAttribute('data-candidate', 'mari')
  await expect(page.locator('.blocked')).toContainText('Allergia: asiakkaalla koira')
  await page.getByRole('button', { name: 'Valitse sijainen' }).click()
  await page.getByRole('button', { name: 'Lähetä asiakasviesti' }).click()

  // pair visit → do it alone
  await page.getByRole('button', { name: 'Seuraava avoin käynti →' }).click()
  await expect(drawer).toContainText('Parikäynti')
  await page.getByRole('button', { name: 'Tee yksin' }).click()
  await expect(page.locator('#msg-text')).toHaveValue(/yksin/)
  await page.getByRole('button', { name: 'Lähetä asiakasviesti' }).click()

  // no feasible substitute → move
  await page.getByRole('button', { name: 'Seuraava avoin käynti →' }).click()
  await expect(page.locator('.alert')).toContainText('Ei sopivaa sijaista')
  await expect(page.locator('.slots li').first()).toContainText('ti 8.12. klo 14.15')
  await page.screenshot({ animations: 'disabled', path: `${SHOTS}/d-ei-sijaista.png` })
  await page.locator('.slots li').first().getByRole('button', { name: 'Siirrä' }).click()
  await expect(page.locator('#msg-text')).toHaveValue(/Ehdotamme uudeksi ajaksi/)
  await page.getByRole('button', { name: 'Lähetä asiakasviesti' }).click()

  await expect(uncovered).toHaveText('0')
  await expect(unsent).toHaveText('0')
  await expect(page.locator('.queue')).toContainText('Kaikki käynnit katettu ✓')
  await expect(page.locator('[data-cleaner="aino"] .visit--away')).toContainText('Siirretty ti 8.12.')
  await page.waitForTimeout(6500) // let the toast go
  await page.screenshot({ animations: 'disabled', path: `${SHOTS}/e-kaikki-katettu.png` })

  // undo warns because visits were already changed
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Toiminnot: Aino Kettunen' }).click()
  await page.getByRole('menuitem', { name: 'Peru poissaolo' }).click()
  await expect(page.getByRole('dialog')).toContainText('eikä niitä palauteta automaattisesti')
  await page.getByRole('dialog').getByRole('button', { name: 'Peru poissaolo' }).click()
  await expect(page.locator('.log')).toContainText('Poissaolo peruttu')

  // persists over reload; reset restores the seed
  await page.reload()
  await expect(page.locator('.log')).toContainText('Poissaolo peruttu')
  await page.getByRole('button', { name: 'Palauta demodata' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Palauta' }).click()
  await expect(page.getByText('Ei tapahtumia vielä.')).toBeVisible()
})

test('cancelling a visit asks for confirmation and creates a no-charge message', async ({ page }) => {
  await fresh(page)
  await markAinoSick(page)
  await page.locator('[data-open-visit="c02-12-07"]').click()
  await page.getByText('Siirrä tai peru käynti').click()
  await page.getByRole('button', { name: 'Peru käynti…' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Peru käynti' }).click()
  await expect(page.locator('#msg-text')).toHaveValue(/Peruutuksesta ei veloiteta/)
  await expect(page.locator('[data-visit="c02-12-07"]')).toContainText('Peruttu')
})

test('sick from a given time only uncovers later visits', async ({ page }) => {
  await fresh(page)
  await page.getByRole('button', { name: 'Toiminnot: Aino Kettunen' }).click()
  await page.getByLabel('Sairas alkaen kellonaika').selectOption({ label: '13.00' })
  await page.getByRole('button', { name: 'alkaen' }).click()
  await expect(page.getByTestId('uncovered-count')).toHaveText('2')
})

test('guided "Kokeile näin" walks a first-time user through the flow', async ({ page }) => {
  await fresh(page)
  const coach = page.locator('.coach')
  const shot = (n: string) => page.screenshot({ animations: 'disabled', path: `${process.env.COACH_SHOTS ?? 'test-results'}/coach-${n}.png` })
  await expect(coach).toContainText('Vaihe 1/3')
  await shot('1')
  await coach.getByRole('button', { name: 'Merkitse Aino sairaaksi' }).click()
  await expect(page.getByTestId('uncovered-count')).toHaveText('4')
  // marking sick opens the first visit, so we are straight in step 3
  await expect(coach).toContainText('Vaihe 3/3: Vahvista sijainen')
  await page.keyboard.press('Escape')
  await expect(coach).toContainText('Vaihe 2/3')
  await shot('2')
  await coach.getByRole('button', { name: 'Avaa ensimmäinen avoin käynti' }).click()
  await expect(coach).toContainText('Vaihe 3/3: Vahvista sijainen')
  await shot('3')
  await page.getByRole('button', { name: 'Valitse sijainen' }).click()
  await expect(coach).toContainText('Lähetä viesti')
  await shot('3b')
  await page.getByRole('button', { name: 'Lähetä asiakasviesti' }).click()
  await expect(coach).toContainText('Valmista!')
  await coach.getByRole('button', { name: 'Parikäynti (13.45)' }).click()
  await expect(page.locator('.panel')).toContainText('Parikäynti')
  await shot('4')
  // hide and bring back
  await coach.getByRole('button', { name: 'Piilota ohje' }).click()
  await page.getByRole('button', { name: 'Näytä ohje' }).click()
  await expect(coach).toBeVisible()
})
