import '@fontsource-variable/cairo/wght.css'
import '@fontsource-variable/noto-sans-arabic/wght.css'
import '@fontsource/tajawal/400.css'
import '@fontsource/tajawal/500.css'
import '@fontsource/tajawal/700.css'
import './styles/tokens.css'
import './styles/app.css'
import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import { I18nProvider } from './i18n/i18n'
import { qc } from './lib/people'
import { ThemeProvider } from './theme/theme'
import { UiProvider } from './ui/kit'

createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={qc}><I18nProvider><ThemeProvider><UiProvider><BrowserRouter><App /></BrowserRouter></UiProvider></ThemeProvider></I18nProvider></QueryClientProvider></StrictMode>,
)
