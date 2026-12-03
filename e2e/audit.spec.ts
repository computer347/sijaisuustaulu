import { expect, test, type Page } from '@playwright/test'

const CLEANER_IDS = ['aino', 'mari', 'helmi', 'elina', 'jussi', 'sanna', 'oskari', 'laura', 'pekka', 'tiina']
const DAYS = ['ma 7.12.', 'ti 8.12.', 'ke 9.12.', 'to 10.12.', 'pe 11.12.']

function trackConsole(page: Page) {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}

async function fresh(page: Page) {
  await page.goto('/')
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await page.reload()
}

/** The topmost element at a point must belong to the menu (i.e. nothing covers it). */
async function menuIsOnTop(page: Page) {
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  const box = (await menu.boundingBox())!
  const vp = page.viewportSize()!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width)
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height)
  const points = [
    [box.x + 6, box.y + 6],
    [box.x + box.width - 6, box.y + 6],
    [box.x + 6, box.y + box.height - 6],
    [box.x + box.width - 6, box.y + box.height - 6],
    [box.x + box.width / 2, box.y + box.height / 2],
  ]
  for (const [x, y] of points) {
    const onTop = await page.evaluate(([px, py]) => !!document.elementFromPoint(px, py)?.closest('[role="menu"]'), [x, y])
    expect(onTop, `menu covered at ${Math.round(x)},${Math.round(y)}`).toBe(true)
  }
}

async function expectNoBlockOverlap(page: Page, label: string) {
  const overlaps = await page.evaluate(() => {
    const out: string[] = []
    document.querySelectorAll('.row').forEach((row) => {
      const blocks = [...row.querySelectorAll<HTMLElement>('.visit')].map((b) => ({ id: b.getAttribute('aria-label') ?? '', r: b.getBoundingClientRect() }))
      for (let i = 0; i < blocks.length; i++)
        for (let j = i + 1; j < blocks.length; j++) {
          const a = blocks[i].r
          const b = blocks[j].r
          if (a.left < b.right - 1 && b.left < a.right - 1) out.push(`${row.getAttribute('data-cleaner')}: ${blocks[i].id} × ${blocks[j].id}`)
        }
    })
    return out
  })
  expect(overlaps, label).toEqual([])
}

for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }]) {
  test(`row menus are fully visible and clickable on every row and day (${vp.width}px)`, async ({ page }) => {
    await page.setViewportSize(vp)
    const errors = trackConsole(page)
    await fresh(page)
    for (const day of DAYS) {
      await page.getByRole('button', { name: day, exact: true }).click()
      for (const id of CLEANER_IDS) {
        const btn = page.locator(`[data-cleaner="${id}"]`).getByRole('button', { name: /^Toiminnot/ })
        if ((await btn.count()) === 0) continue // on holiday: no menu
        await btn.click()
        await menuIsOnTop(page)
        await expect(page.getByRole('menu')).toContainText(day)
        await page.keyboard.press('Escape')
        await expect(page.getByRole('menu')).toHaveCount(0)
      }
    }
    // clicking the far-left edge of a menu item on a lower row actually hits it
    await page.getByRole('button', { name: 'ma 7.12.', exact: true }).click()
    await page.locator('[data-cleaner="pekka"]').getByRole('button', { name: /^Toiminnot/ }).click()
    await page.getByRole('menuitem', { name: 'Sairas koko päivän' }).click({ position: { x: 4, y: 8 } })
    await expect(page.locator('[data-cleaner="pekka"] .status')).toContainText('Sairas')
    expect(errors).toEqual([])
  })
}

test('no visit blocks overlap on any day, before and after covering everything', async ({ page }) => {
  const errors = trackConsole(page)
  await fresh(page)
  for (const day of DAYS) {
    await page.getByRole('button', { name: day, exact: true }).click()
    await expectNoBlockOverlap(page, `alkutila ${day}`)
  }
  await page.getByRole('button', { name: 'ma 7.12.', exact: true }).click()
  await page.locator('.coach').getByRole('button', { name: 'Merkitse Aino sairaaksi' }).click()
  await expectNoBlockOverlap(page, 'sairaana')
  // cover everything: Helmi, Mari, alone, move
  await page.getByRole('button', { name: 'Valitse sijainen' }).click()
  await page.getByRole('button', { name: 'Lähetä asiakasviesti' }).click()
  await page.getByRole('button', { name: 'Seuraava avoin käynti →' }).click()
  await page.getByRole('button', { name: 'Valitse sijainen' }).click()
  await page.getByRole('button', { name: 'Lähetä asiakasviesti' }).click()
  await page.getByRole('button', { name: 'Seuraava avoin käynti →' }).click()
  await page.getByRole('button', { name: 'Tee yksin' }).click()
  await page.getByRole('button', { name: 'Lähetä asiakasviesti' }).click()
  await page.getByRole('button', { name: 'Seuraava avoin käynti →' }).click()
  await page.locator('.slots li').first().getByRole('button', { name: 'Siirrä' }).click()
  await page.getByRole('button', { name: 'Lähetä asiakasviesti' }).click()
  await expect(page.getByTestId('uncovered-count')).toHaveText('0')
  for (const day of DAYS) {
    await page.getByRole('button', { name: day, exact: true }).click()
    await expectNoBlockOverlap(page, `katettu ${day}`)
  }
  // the moved visit really is on Tuesday on Aino's row
  await page.getByRole('button', { name: 'ti 8.12.', exact: true }).click()
  await expect(page.locator('[data-cleaner="aino"] [data-visit="c04-12-07"]')).toContainText('Siirretty')
  expect(errors).toEqual([])
})

test('guide started from another day acts on Monday', async ({ page }) => {
  await fresh(page)
  await page.getByRole('button', { name: 'ke 9.12.', exact: true }).click()
  await page.locator('.coach').getByRole('button', { name: 'Merkitse Aino sairaaksi' }).click()
  await expect(page.getByRole('button', { name: /^ma 7\.12\./ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('uncovered-count')).toHaveText('4')
  await expect(page.locator('.panel h2')).toHaveText('Hanna Koivisto')
  // Wednesday untouched
  await page.getByRole('button', { name: 'ke 9.12.', exact: true }).click()
  await expect(page.getByTestId('uncovered-count')).toHaveText('0')
  // step 2 button finds Monday's open visits from Wednesday
  await expect(page.locator('.coach')).toContainText('Vaihe 2/3')
  await page.locator('.coach').getByRole('button', { name: 'Avaa ensimmäinen avoin käynti' }).click()
  await expect(page.locator('.panel h2')).toHaveText('Hanna Koivisto')
  // Kumoa returns to the state before
  await page.goto('/')
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await page.reload()
  await page.getByRole('button', { name: 'ke 9.12.', exact: true }).click()
  await page.locator('.coach').getByRole('button', { name: 'Merkitse Aino sairaaksi' }).click()
  await page.locator('.toast').getByRole('button', { name: 'Kumoa' }).click()
  await expect(page.getByTestId('uncovered-count')).toHaveText('0')
  await expect(page.locator('.coach')).toContainText('Vaihe 1/3')
})
