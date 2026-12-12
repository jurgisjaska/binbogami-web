export const TABLER_THEME_STORAGE_KEY = 'tabler-theme'
export const THEME_OPTIONS = ['auto', 'light', 'dark']

const isValidTheme = (value) => THEME_OPTIONS.includes(value)

export const getStoredTheme = () => {
  try {
    const stored = localStorage.getItem(TABLER_THEME_STORAGE_KEY)
    if (isValidTheme(stored)) {
      return stored
    }
  } catch {
    // Ignore storage access restrictions
  }
  return 'auto'
}

export const resolveTheme = (mode) => {
  if (mode === 'light' || mode === 'dark') {
    return mode
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}

export const applyTheme = (mode) => {
  const normalized = isValidTheme(mode) ? mode : 'auto'

  try {
    localStorage.setItem(TABLER_THEME_STORAGE_KEY, normalized)
  } catch {
    // Ignore storage access restrictions
  }

  const resolved = resolveTheme(normalized)
  if (typeof document !== 'undefined') {
    if (resolved === 'dark') {
      document.documentElement.setAttribute('data-bs-theme', 'dark')
    } else {
      document.documentElement.removeAttribute('data-bs-theme')
    }
  }

  return normalized
}
