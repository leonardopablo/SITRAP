import { expect, test } from '@playwright/test'
import { chooseTheme } from '../e2e-support/theme'

test('Producción puede renombrar y consultar varias vacas sin salir de la lista', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/acceso')
  await page.getByLabel('Usuario', { exact: true }).fill('produccion')
  await page.getByLabel('Contraseña', { exact: true }).fill('Demostracion123!')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Vacas', exact: true }).click()

  const cards = page.getByRole('article')
  for (const code of ['V-01', 'V-02', 'V-03']) {
    await page.getByRole('button', { name: 'Registrar vaca', exact: true }).click()
    const form = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Registrar vaca' }) })
    await form.getByLabel('Código de vaca').fill(code)
    await form.getByLabel('Nombre (opcional)').fill(`Nombre ${code}`)
    await form.getByRole('button', { name: 'Registrar vaca' }).click()
    await expect(cards.getByRole('heading', { name: `${code} · Nombre ${code}` })).toBeVisible()
  }

  const modal = page.getByRole('dialog', { name: 'Editar vaca' })
  for (const [code, previousName, nextName] of [
    ['V-03', 'Nombre V-03', 'Lucera'],
    ['V-02', 'Nombre V-02', 'Canela'],
    ['V-03', 'Lucera', 'Lucera nueva'],
  ]) {
    const card = cards.filter({ has: page.getByRole('heading', { name: new RegExp(`^${code} ·`) }) })
    const edit = card.getByRole('button', { name: 'Editar', exact: true })
    await edit.click()
    await expect(modal).toBeInViewport()
    await expect(modal).toContainText(`Código de vaca: ${code}`)
    const name = modal.getByLabel('Nombre (opcional)')
    await expect(name).toHaveValue(previousName)
    await name.fill(nextName)
    await modal.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(modal).toBeHidden()
    await expect(card.getByRole('heading', { name: `${code} · ${nextName}` })).toBeInViewport()
  }
  await expect(cards.getByRole('heading', { name: 'V-01 · Nombre V-01' })).toBeVisible()

  const detail = page.getByRole('dialog', { name: 'Detalle de vaca' })
  for (const [code, name] of [['V-02', 'Canela'], ['V-03', 'Lucera nueva']]) {
    const card = cards.filter({ has: page.getByRole('heading', { name: `${code} · ${name}`, exact: true }) })
    const trigger = card.getByRole('button', { name: 'Ver detalle' })
    await trigger.click()
    await expect(detail).toBeInViewport()
    await expect(detail).toContainText(`Código: ${code}`)
    await expect(detail).toContainText(`Nombre: ${name}`)
    await expect(detail).toContainText('Estado: Activa')
    if (code === 'V-02') await detail.getByRole('button', { name: 'Cerrar', exact: true }).click()
    else await page.keyboard.press('Escape')
    await expect(detail).toBeHidden()
    await expect(trigger).toBeInViewport()
    await expect(trigger).toBeFocused()
  }

  const card = cards.filter({ has: page.getByRole('heading', { name: 'V-02 · Canela', exact: true }) })
  for (const { mode, width, height } of [
    { mode: 'dark', width: 320, height: 430 },
    { mode: 'light', width: 1280, height: 820 },
  ] as const) {
    await page.setViewportSize({ width, height })
    await chooseTheme(page, mode)
    const titleGradient = mode === 'dark'
      ? 'linear-gradient(110deg, rgb(38, 58, 102), rgb(31, 49, 89))'
      : 'linear-gradient(110deg, rgb(228, 242, 233), rgba(0, 0, 0, 0))'
    await card.getByRole('button', { name: 'Editar', exact: true }).click()
    await expect(modal.getByRole('heading', { name: 'Editar vaca' })).toHaveCSS('background-image', titleGradient)
    const editBox = (await modal.boundingBox())!
    const editActions = (await modal.locator('.dialog-actions').boundingBox())!
    expect(editBox.width).toBeLessThanOrEqual(width - 32)
    expect(editBox.height).toBeLessThanOrEqual(height - 32)
    await expect(modal.getByRole('button', { name: 'Guardar cambios' })).toBeInViewport()
    await modal.getByRole('button', { name: 'Cancelar' }).click()

    await card.getByRole('button', { name: 'Ver detalle' }).click()
    await expect(detail.getByRole('heading', { name: 'Detalle de vaca' })).toHaveCSS('background-image', titleGradient)
    await expect(detail).toContainText('Nombre: Canela')
    const detailBox = (await detail.boundingBox())!
    const detailActions = (await detail.locator('.dialog-actions').boundingBox())!
    expect(detailBox).toEqual(editBox)
    expect(detailActions.y).toBe(editActions.y)
    await detail.getByRole('button', { name: 'Cerrar', exact: true }).click()
  }
})
