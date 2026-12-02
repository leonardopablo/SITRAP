import { expect, test } from '@playwright/test'
import { chooseTheme } from '../e2e-support/theme'

test('la guía de Producción se busca sin tildes y se abre con teclado', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 })
  await page.goto('/acceso')
  await page.getByLabel('Usuario').fill('produccion')
  await page.getByLabel('Contraseña').fill('Demostracion123!')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Ayuda' }).click()
  await expect(page.getByRole('heading', { name: 'Cómo usar SITRAP' })).toBeVisible()
  const search = page.getByRole('searchbox', { name: 'Buscar en tu guía' })
  const layout = page.locator('.help-layout')
  for (const [width, mode] of [[320, 'dark'], [1280, 'light']] as const) {
    await page.setViewportSize({ width, height: 760 })
    await chooseTheme(page, mode)
    await expect(page.locator('.help-hero')).toHaveCSS('background-image', mode === 'dark'
      ? 'linear-gradient(115deg, rgb(24, 39, 74), rgb(16, 53, 47))'
      : 'linear-gradient(115deg, rgb(255, 255, 255), rgb(228, 242, 233))')
    await expect(page.locator('.help-hero__icon')).toHaveCSS('color', mode === 'dark' ? 'rgb(10, 233, 138)' : 'rgb(22, 116, 81)')
    expect(await layout.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(width === 320 ? 1 : 2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await search.fill('no existe este tema')
  await expect(page.getByText(/No hay temas que coincidan/)).toBeVisible()
  await page.getByRole('button', { name: 'Limpiar' }).click()
  await expect(search).toBeFocused()
  await search.fill('analizar produccion')
  await expect(page.getByText('1 tema disponible')).toBeVisible()
  const topic = page.locator('summary').filter({ hasText: 'Analizar producción por vaca' })
  const action = page.getByRole('link', { name: 'Abrir: Analizar producción por vaca' })
  await expect(action).toBeHidden()
  await topic.focus()
  await page.keyboard.press('Enter')
  await expect(action).toBeVisible()
  await action.click()
  await expect(page.getByRole('heading', { name: 'Análisis de producción' })).toBeVisible()
})
