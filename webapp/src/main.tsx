import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { api } from './api/client'
import App from './App'
import { ThemeProvider } from './context/ThemeContext'
import { applyTheme, readCachedTheme } from './lib/theme'
import './index.css'

window.api = api
applyTheme(readCachedTheme() ?? 'light')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>
)
