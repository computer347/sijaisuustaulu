import { expect, test, type Page } from '@playwright/test'

const SHOTS = 'docs/screenshots'
const shot = (page: Page, name: string) => page.screenshot({ animations: 'disabled', path: `${SHOTS}/${name}.png` })

async function fresh(page: Page) {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  await page.reload()
}

test('cleaner reports sick from the phone → the board updates live', async ({ page, context }) => {
  await fresh(page)
  const phone = await context.newPage()
  await phone.setViewportSize({ width: 400, height: 820 })
  await phone.goto('/#/siivooja/aino')
  await expect(phone.getByRole('heading', { name: 'Hei Aino!' })).toBeVisible()
  await expect(phone.locator('.phone__visit')).toHaveCount(4)
  await phone.getByRole('button', { name: '🤒 Olen sairas' }).click()
  await phone.getByRole('button', { name: 'Lähetä työnjohdolle' }).click()
  await expect(phone.getByText('Sairausilmoitus lähetetty ✓')).toBeVisible()
  await expect(phone.locator('[data-handed-over]')).toHaveCount(4)
  await expect(phone.locator('[data-handed-over="c01-12-07"]')).toContainText('Työnjohto etsii sijaista')

  // the board (another window) sees it without reloading
  await expect(page.getByTestId('uncovered-count')).toHaveText('4')
  await expect(page.locator('.toast')).toContainText('ilmoitti mobiilissa')
  await expect(page.locator('[data-cleaner="aino"] .status')).toContainText('Sairas')
  // the supervisor covers one → Aino's phone shows who took it
  await page.locator('[data-open-visit="c01-12-07"]').click()
  await page.getByRole('button', { name: 'Valitse sijainen' }).click()
  await expect(phone.locator('[data-handed-over="c01-12-07"]')).toContainText('Sijaisena Helmi')
  await shot(phone, 'h-siivooja-mobiili')
  // and the board keeps its own day while the phone switches days
  await phone.getByRole('tab', { name: /ti/ }).click()
  await page.waitForTimeout(200)
  await expect(page.getByRole('button', { name: /^ma 7\.12\./ })).toHaveAttribute('aria-pressed', 'true')
})

test('customer answers via the link in the message → the board updates live', async ({ page, context }) => {
  await fresh(page)
  await page.locator('.coach').getByRole('button', { name: 'Merkitse Aino sairaaksi' }).click()
  await page.getByRole('button', { name: 'Valitse sijainen' }).click()
  // the message carries a working link to the customer page
  await expect(page.locator('#msg-text')).toHaveValue(/#\/asiakas\/c01-12-07/)
  await page.getByRole('button', { name: 'Lähetä asiakasviesti' }).click()

  const phone = await context.newPage()
  await phone.setViewportSize({ width: 400, height: 820 })
  await phone.goto('/#/asiakas/c01-12-07')
  await expect(phone.locator('.phone__status')).toContainText('Aino on sairaana')
  await expect(phone.locator('.phone__status')).toContainText('Helmi')
  await shot(phone, 'g-asiakas-linkki')
  await phone.getByRole('button', { name: 'Sopii, kiitos' }).click()
  await expect(phone.locator('.phone__done')).toContainText('Vahvistit ajan')

  await expect(page.locator('[data-customer-response]')).toContainText('Asiakas hyväksyi')
  await expect(page.locator('.toast')).toContainText('Asiakas hyväksyi')

  // Helmi's phone shows the new substitute job
  await phone.goto('/#/siivooja/helmi')
  await expect(phone.locator('.phone__visit.is-new')).toContainText('Hanna Koivisto')
  await expect(phone.locator('.phone__visit.is-new')).toContainText('Avain avainkaapissa 12')
})

test('customer prefers their own cleaner → moves the visit themselves', async ({ page, context }) => {
  await fresh(page)
  await page.locator('.coach').getByRole('button', { name: 'Merkitse Aino sairaaksi' }).click()
  await page.getByRole('button', { name: 'Valitse sijainen' }).click()
  const phone = await context.newPage()
  await phone.goto('/#/asiakas/c01-12-07')
  await phone.getByRole('button', { name: 'Vaihda aika' }).click()
  const first = phone.locator('.phone__slot').first()
  await expect(first).toContainText('tuttu siivoojasi')
  await first.click()
  await expect(phone.locator('.phone__done')).toContainText('Uusi aika')
  await expect(page.locator('.log, .toast').first()).toBeVisible()
  await expect(page.locator('.toast')).toContainText('Asiakas siirsi itse')
})

test('flu day: Kata kaikki plans all visits together and beats one-at-a-time', async ({ page }) => {
  await fresh(page)
  await page.getByRole('button', { name: 'Skenaario: flunssapäivä' }).click()
  await expect(page.getByRole('button', { name: /^to 10\.12\./ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('uncovered-count')).toHaveText('6')
  await page.getByRole('button', { name: 'Kata kaikki', exact: true }).click()
  const together = page.locator('.plan-sum--best')
  const oneByOne = page.locator('.plan-sum').nth(1)
  await expect(together).toContainText('2 katettu')
  await expect(oneByOne).toContainText('1 katettu')
  await expect(page.locator('.plan-why')).toContainText('Miksi ero?')
  await shot(page, 'f-kata-kaikki')
  // leave one out for manual handling
  await page.getByLabel('Mukana: Eeva Toivonen').uncheck()
  await page.getByRole('button', { name: 'Hyväksy suunnitelma (5 käyntiä)' }).click()
  await expect(page.getByTestId('uncovered-count')).toHaveText('1')
  await expect(page.getByTestId('unsent-count')).toHaveText('5')
  await page.getByRole('button', { name: 'Lähetä kaikki' }).click()
  await expect(page.getByTestId('unsent-count')).toHaveText('0')
  // Kumoa restores the whole plan in one go
  await page.locator('.toast').getByRole('button', { name: 'Kumoa' }).click()
  await expect(page.getByTestId('unsent-count')).toHaveText('5')
})
