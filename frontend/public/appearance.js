/* Synchronous head bootstrap; shared with the React control. */
(() => {
  const key = 'sitrap:theme'
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const subscribers = new Set()
  const normalize = (value) => value === 'light' || value === 'dark' ? value : 'system'
  let preference = 'system'
  try { preference = normalize(window.localStorage.getItem(key)) } catch { /* blocked storage */ }

  function apply() {
    const theme = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference
    const root = document.documentElement
    root.dataset.theme = theme
    const color = getComputedStyle(root).getPropertyValue('--color-background').trim()
    if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
    subscribers.forEach((notify) => notify())
  }

  apply()
  media.addEventListener('change', () => { if (preference === 'system') apply() })
  window.addEventListener('storage', (event) => {
    if (event.key !== null && event.key !== key) return
    preference = normalize(event.newValue)
    apply()
  })
  window.sitrapAppearance = {
    getPreference: () => preference,
    subscribe(notify) {
      subscribers.add(notify)
      return () => { subscribers.delete(notify) }
    },
    setPreference(value) {
      preference = normalize(value)
      try {
        if (preference === 'system') window.localStorage.removeItem(key)
        else window.localStorage.setItem(key, preference)
      } catch { /* selection still works for this page */ }
      apply()
    },
  }
})()
