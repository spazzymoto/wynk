import { ref } from 'vue'

type ThemeMode = 'dark' | 'light'

const STORAGE_KEY = 'wynk_theme'
const theme = ref<ThemeMode>('dark')

function applyTheme(mode: ThemeMode) {
  theme.value = mode
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', mode === 'dark')
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', mode === 'dark' ? '#09090b' : '#ffffff')
    }
  }
  try {
    localStorage.setItem(STORAGE_KEY, mode)
  } catch {
    // ignore storage errors
  }
}

export function initTheme() {
  let saved: ThemeMode = 'dark'
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === 'light' || raw === 'dark') saved = raw
  } catch {
    // default dark
  }
  applyTheme(saved)
}

export function useTheme() {
  function toggleTheme() {
    applyTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  return {
    theme,
    setTheme: applyTheme,
    toggleTheme
  }
}
