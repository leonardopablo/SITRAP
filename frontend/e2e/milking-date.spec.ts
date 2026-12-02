import { test, expect } from '@playwright/test'
import { chooseTheme } from '../e2e-support/theme'

test('los filtros del análisis de producción se alinean en escritorio y móvil', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 820 })
  await page.goto('/acceso')
  await page.getByLabel('Usuario').fill('produccion')
  await page.getByLabel('Contraseña').fill('Demostracion123!')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.getByRole('link', { name: 'Analizar producción por vaca' }).click()
  const from = page.getByLabel('Desde', { exact: true })
  const to = page.getByLabel('Hasta', { exact: true })
  const consult = page.getByRole('button', { name: 'Consultar', exact: true })
  for (const [width, theme] of [[1280, 'dark'], [320, 'light']] as const) {
    await page.setViewportSize({ width, height: 820 })
    await chooseTheme(page, theme)
    await expect(consult).toBeVisible()
    const chart = page.getByRole('region', { name: 'Litros por vaca' })
    const details = page.getByRole('region', { name: 'Detalle por vaca' })
    await expect(chart.getByRole('listitem')).toHaveCount(12)
    await expect(details.getByRole('listitem')).toHaveCount(12)
    await expect(chart.getByRole('listitem').first()).toContainText('Gloria')
    await expect(chart.getByRole('listitem').filter({ hasText: 'Nube' })).toContainText('0 L')
    await expect(chart.getByRole('listitem').last()).toContainText('Sin registro')
    await expect(details.getByRole('listitem').last()).toContainText('V-12 DEMO')
    expect(await chart.evaluate(node => node.scrollWidth)).toBeLessThanOrEqual((await chart.boundingBox())!.width)
    const [start, end, action] = (await Promise.all([from.boundingBox(), to.boundingBox(), consult.boundingBox()])).map(box => box!)
    expect(Math.abs(start.width - end.width)).toBeLessThan(1)
    expect(start.y).toBe(end.y)
    expect(start.height).toBe(end.height)
    expect(action.height).toBe(start.height)
    if (width === 1280) {
      expect(action.y).toBe(start.y)
      expect(action.x).toBeGreaterThan(end.x + end.width)
    } else {
      expect(action.y).toBeGreaterThan(start.y + start.height)
      expect(action.x).toBe(start.x)
      expect(action.x + action.width).toBeCloseTo(end.x + end.width)
    }
  }
  await consult.click()
  await expect(page.getByText(/^Período \d{4}-/)).toBeVisible()
})

test('producción solo muestra la fecha actual de Perú y no permite editarla', async ({ page }) => {
  await page.goto('/acceso')
  await page.getByLabel('Usuario').fill('produccion')
  await page.getByLabel('Contraseña').fill('Demostracion123!')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Producción' }).click()
  const date = page.getByLabel('Fecha de ordeño')
  await expect(date).toHaveAttribute('readonly', '')
  const today = await page.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()))
  await expect(date).toHaveValue(today)
})

test('el selector de turno deja espacio para la flecha y adapta el menú al tema', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 720 })
  await page.goto('/acceso')
  await page.getByLabel('Usuario').fill('produccion')
  await page.getByLabel('Contraseña').fill('Demostracion123!')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Producción' }).click()
  const select = page.getByRole('combobox', { name: 'Turno', exact: true })
  const icon = page.locator('.select-control__icon')
  await expect(select).toHaveCSS('padding-inline-end', '48px')
  await expect(icon).toHaveCSS('inset-inline-end', '16px')
  await expect(icon).toHaveCSS('pointer-events', 'none')
  for (const [mode, panel, selected] of [
    ['light', 'rgb(255, 255, 255)', 'rgb(228, 242, 233)'],
    ['dark', 'rgb(31, 49, 89)', 'rgb(18, 51, 40)'],
  ] as const) {
    await chooseTheme(page, mode)
    await select.click()
    const option = select.locator('option', { hasText: 'Diario (demo)' })
    await option.click()
    await expect(select).toHaveValue('diario-demo')
    await select.click()
    await expect(option).toHaveCSS('background-color', selected)
    expect(await select.evaluate(node => getComputedStyle(node, '::picker(select)').backgroundColor)).toBe(panel)
    await page.keyboard.press('Escape')
  }
})
