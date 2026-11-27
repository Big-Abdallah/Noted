import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { ThemeContext } from './ThemeContext.js'

const storageKey = 'noted-theme'
const themes = ['light', 'dark', 'system']

function readStoredTheme() {
  try {
    const storedTheme = window.localStorage.getItem(storageKey)
    return {
      theme: themes.includes(storedTheme) ? storedTheme : 'system',
      storageError: '',
    }
  } catch {
    return {
      theme: 'system',
      storageError: 'Your browser could not read the saved theme preference.',
    }
  }
}

function ThemeProvider({ children }) {
  const [storedPreference] = useState(readStoredTheme)
  const [theme, setThemePreference] = useState(storedPreference.theme)
  const [systemPrefersDark, setSystemPrefersDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  )
  const [storageError, setStorageError] = useState(storedPreference.storageError)
  const isDark = theme === 'dark' || (theme === 'system' && systemPrefersDark)

  useLayoutEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mediaQuery) return undefined

    const updateSystemTheme = (event) => setSystemPrefersDark(event.matches)
    mediaQuery.addEventListener('change', updateSystemTheme)
    return () => mediaQuery.removeEventListener('change', updateSystemTheme)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', isDark)
    root.style.colorScheme = isDark ? 'dark' : 'light'

    const themeColor = document.querySelector('meta[name="theme-color"]')
    if (themeColor) themeColor.content = isDark ? '#171e1a' : '#f7f8f5'
  }, [isDark])

  function setTheme(nextTheme) {
    if (!themes.includes(nextTheme)) return
    setThemePreference(nextTheme)
    setStorageError('')
    try {
      window.localStorage.setItem(storageKey, nextTheme)
    } catch {
      setStorageError('The theme changed, but your browser could not save the preference.')
    }
  }

  const value = useMemo(
    () => ({ theme, setTheme, storageError }),
    [theme, storageError],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export default ThemeProvider
