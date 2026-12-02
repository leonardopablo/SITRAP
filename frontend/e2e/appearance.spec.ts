import { expect, test } from '@playwright/test'
import { chooseTheme, themeTrigger } from '../e2e-support/theme'

test('Sistema responde al dispositivo y la elección explícita sobrevive a la sesión', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/acceso')
  const root = page.locator('html')
  const selector = themeTrigger(page)
  const brand = page.getByRole('link', { name: 'SITRAP, inicio' })
  const logo = brand.getByRole('img', { name: 'SITRAP', exact: true })
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await expect(logo).toHaveAttribute('src', '/brand/sitrap-logo-dark.svg')
  await expect(logo).toHaveJSProperty('naturalWidth', 975)
  // A cached copy of appearance.css may still define the old logo background.
  await root.evaluate(element => element.style.setProperty('--color-logo-ground', '#edf6ef'))
  await expect(brand).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(selector).toHaveAccessibleName('Tema de apariencia: Sistema')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0e1932')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(root).toHaveAttribute('data-theme', 'light')
  await expect(logo).toHaveAttribute('src', '/brand/sitrap-logo.svg')
  await chooseTheme(page, 'dark')
  await expect(logo).toHaveAttribute('src', '/brand/sitrap-logo-dark.svg')
  await page.getByLabel('Usuario', { exact: true }).fill('admin')
  await page.getByLabel('Contraseña', { exact: true }).fill('Demostracion123!')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Resumen administrativo' })).toBeVisible()
  await expect(page.locator('.login-atmosphere')).toHaveCount(0)
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(selector).toHaveAccessibleName('Tema de apariencia: Oscuro')
  await page.reload()
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await chooseTheme(page, 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(root).toHaveAttribute('data-theme', 'light')
  await chooseTheme(page, 'system')
  await expect(root).toHaveAttribute('data-theme', 'dark')
})

test('el menú de tema se puede recorrer y cerrar con teclado o clic fuera', async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.setViewportSize({ width: 320, height: 760 })
  await page.goto('/acceso')
  const trigger = themeTrigger(page)
  const menu = page.getByRole('menu', { name: 'Tema de apariencia' })
  await trigger.focus()
  await trigger.press('Enter')
  await expect(menu.getByRole('menuitemradio', { name: 'Sistema', checked: true })).toBeFocused()
  await page.keyboard.press('Home')
  await expect(menu.getByRole('menuitemradio', { name: 'Claro' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(menu.getByRole('menuitemradio', { name: 'Oscuro' })).toBeFocused()
  await page.screenshot({ path: info.outputPath('menu-tema-oscuro.png'), animations: 'disabled' })
  await page.keyboard.press('Enter')
  await expect(trigger).toHaveAccessibleName('Tema de apariencia: Oscuro')
  await expect(trigger).toBeFocused()
  await expect(menu).toHaveCount(0)
  await trigger.press('ArrowUp')
  await expect(menu.getByRole('menuitemradio', { name: 'Sistema' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(menu).toHaveCount(0)
  await trigger.press('Enter')
  await page.keyboard.press('Tab')
  await expect(menu).toHaveCount(0)
  await expect(page.getByLabel('Usuario', { exact: true })).toBeFocused()
  await trigger.click()
  await page.getByRole('heading', { name: 'Acceso a SITRAP' }).click()
  await expect(menu).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('el documento tiene el tema correcto incluso sin descargar React', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sitrap:theme', 'dark'))
  await page.route('**/assets/*.js', route => route.abort())
  await page.goto('/acceso')
  await expect(page.locator('#root')).toBeEmpty()
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(14, 25, 50)')
  await expect(page.locator('html')).toHaveCSS('background-image', 'linear-gradient(145deg, rgb(14, 25, 50), rgb(18, 31, 61))')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0e1932')
})

test('el login anima solo capas decorativas y respeta movimiento reducido', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/acceso')
  const background = page.locator('.login-atmosphere')
  const layers = () => background.evaluate(node => ['::before', '::after'].map(p => getComputedStyle(node, p).animationName))
  await expect(background).toHaveAttribute('aria-hidden', 'true')
  await expect(background).toHaveCSS('pointer-events', 'none')
  expect(await layers()).toEqual(['login-drift', 'login-contours'])
  const animatedProperties = await background.evaluate(node => {
    const frames = node.getAnimations({ subtree: true }).flatMap(animation =>
      animation.effect instanceof KeyframeEffect ? animation.effect.getKeyframes() : [])
    return [...new Set(frames.flatMap(frame => Object.keys(frame))
      .filter(key => !['offset', 'computedOffset', 'easing', 'composite'].includes(key)))].sort()
  })
  expect(animatedProperties).toEqual(['opacity', 'transform'])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(layers).toEqual(['none', 'none'])
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('html').evaluate(node => node.setAttribute('data-reduce-motion', 'true'))
  await expect.poll(layers).toEqual(['none', 'none'])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

for (const mode of ['light', 'dark'] as const) {
  test(`contraste de textos, controles y estados en ${mode}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: mode })
    await page.goto('/acceso')
    const ratios = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement)
      const lum = (token: string) => {
        let hex = style.getPropertyValue(`--color-${token}`).trim().slice(1)
        if (hex.length === 3) hex = [...hex].map(d => d.repeat(2)).join('')
        return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
          .map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
          .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
      }
      const pairs = [
        ['text', 'background'], ['text', 'surface'], ['text-secondary', 'surface'],
        ['text-secondary', 'surface-secondary'], ['text-secondary', 'milk-soft'], ['text-secondary', 'cuyes-soft'],
        ['text-secondary', 'danger-soft'], ['text-secondary', 'warning-soft'],
        ['on-primary', 'primary'], ['on-primary', 'primary-hover'], ['on-danger', 'danger'],
        ['milk', 'milk-soft'], ['cuyes', 'cuyes-soft'], ['maize', 'maize-soft'],
        ['success', 'success-soft'], ['primary', 'brand-soft'], ['info', 'info-soft'], ['danger', 'danger-soft'], ['warning', 'warning-soft'],
        ['on-hero', 'hero-glow'], ['on-hero-muted', 'hero-glow'], ['on-hero-accent', 'hero-glow'],
        ['chart-weaning', 'surface'], ['success', 'surface'], ['danger', 'surface'],
        ['focus', 'surface', 3], ['focus', 'background', 3],
        ['border-control', 'surface', 3], ['border-control', 'surface-secondary', 3],
      ] as const
      const darkPairs = [
        ['on-primary', 'primary-active'], ['on-info-solid', 'info-solid'],
        ['text-muted', 'surface-secondary'], ['text-secondary', 'selection-neutral'],
        ['chart-axis', 'surface'], ['focus', 'selection-neutral', 3],
        ['border-control', 'surface-elevated', 3], ['border-on-selection', 'selection-neutral', 3],
      ] as const
      return (document.documentElement.dataset.theme === 'dark' ? [...pairs, ...darkPairs] : pairs).map(([a, b, minimum]) => {
        const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
        return { pair: `${a} / ${b}`, value: (x + .05) / (y + .05), minimum: minimum ?? 4.5 }
      })
    })
    for (const { pair, value, minimum } of ratios) expect(value, pair).toBeGreaterThanOrEqual(minimum)
  })
}

for (const [user, link, heading] of [
  ['admin', 'Catálogos', 'Catálogos'],
  ['produccion', 'Producción', 'Registrar producción por vaca'],
  ['transporte', 'Diario', 'Diario de transporte'],
  ['recepcion', 'Recepciones', 'Historial de recepciones'],
]) {
  test(`el espacio de ${user} conserva navegación y aplica ambos temas`, async ({ page }, info) => {
    await page.goto('/acceso')
    await page.getByLabel('Usuario', { exact: true }).fill(user)
    await page.getByLabel('Contraseña', { exact: true }).fill('Demostracion123!')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: link, exact: true }).click()
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    const navigation = page.getByRole('navigation', { name: 'Navegación principal' })
    for (const [mode, width, surface] of [
      ['dark', 1280, 'rgb(24, 39, 74)'], ['light', 1280, 'rgb(255, 255, 255)'],
      ['dark', 320, 'rgb(24, 39, 74)'], ['light', 320, 'rgb(255, 255, 255)'],
    ] as const) {
      await page.setViewportSize({ width, height: 820 })
      await chooseTheme(page, mode)
      await expect(page.locator('.workspace-account')).toHaveCSS('background-color', surface)
      if (mode === 'dark' && width === 1280) {
        const { borderRadius: cardRadius, borderTop: cardBorder } = await page.locator('.workspace-account').evaluate(node => {
          const { borderRadius, borderTop } = getComputedStyle(node)
          return { borderRadius, borderTop }
        })
        await expect(navigation).toHaveCSS('border-radius', cardRadius)
        await expect(navigation).toHaveCSS('background-color', surface)
        for (const side of ['top', 'right', 'bottom', 'left']) {
          await expect(navigation).toHaveCSS(`border-${side}`, cardBorder)
        }
      }
      const activeLink = navigation.locator('a[aria-current="page"]')
      await expect(activeLink).toHaveCount(1)
      await expect(activeLink).toHaveText(link)
      await expect(activeLink.locator('.workspace-nav__glyph')).toHaveCSS('background-color',
        mode === 'dark' ? 'rgb(18, 51, 40)' : 'rgb(228, 242, 233)')
      if (width === 320) {
        await expect(activeLink).toHaveCSS('background-image', 'none')
        await expect(activeLink.locator('.workspace-nav__glyph')).toHaveCSS('border-radius', '999px')
        expect((await activeLink.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      } else {
        await expect(activeLink).toHaveCSS('background-image', /linear-gradient/)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await page.screenshot({ path: info.outputPath(`${user}-${mode}-${width}.png`), animations: 'disabled' })
    }
  })
}

test('el cambio de contraseña conserva el tema y no tiene movimiento ambiental', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/acceso')
  for (const mode of ['light', 'dark'] as const) {
    await chooseTheme(page, mode)
    const [logo, control] = await Promise.all([page.locator('.brand-link').boundingBox(), page.locator('.theme-control').boundingBox()])
    expect(logo!.x + logo!.width).toBeLessThanOrEqual(control!.x)
    await page.screenshot({ path: info.outputPath(`acceso-${mode}.png`), animations: 'disabled' })
  }
  await page.getByLabel('Usuario', { exact: true }).fill('produccion')
  await page.getByLabel('Contraseña', { exact: true }).fill('Temporal123!')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Cambiar contraseña' })).toBeVisible()
  await expect(page.locator('.login-atmosphere')).toHaveCount(0)
  await expect(page.locator('.auth-card')).toHaveCSS('background-color', 'rgb(24, 39, 74)')
  await page.screenshot({ path: info.outputPath('clave-dark.png') })
})

test('el botón verde distingue reposo, foco, hover y pulsación', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/acceso')
  const button = page.getByRole('button', { name: 'Ingresar', exact: true })
  await expect(button).toBeEnabled()
  await expect(button).toHaveCSS('background-color', 'rgb(10, 233, 138)')
  await expect(button).toHaveCSS('color', 'rgb(14, 25, 50)')
  await button.hover()
  await expect(button).toHaveCSS('background-color', 'rgb(54, 242, 163)')
  await page.mouse.down()
  await expect(button).toHaveCSS('background-color', 'rgb(8, 202, 120)')
  await page.mouse.up()
  await page.getByLabel('Contraseña', { exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Mostrar contraseña' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Mostrar contraseña' })).toHaveCSS('outline-color', 'rgb(10, 233, 138)')
})
