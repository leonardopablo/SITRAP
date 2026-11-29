import type { Page } from '@playwright/test'

const labels = { light: 'Claro', dark: 'Oscuro', system: 'Sistema' }

export const themeTrigger = (page: Page) => page.getByRole('button', { name: /^Tema de apariencia:/ })

export async function chooseTheme(page: Page, mode: keyof typeof labels) {
  await themeTrigger(page).click()
  await page.getByRole('menuitemradio', { name: labels[mode], exact: true }).click()
}
