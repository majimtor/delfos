import { CssBaseline, ThemeProvider } from '@mui/material'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useMemo, type ReactNode } from 'react'
import { RouterProvider } from 'react-router'
import { WaitForApi } from '../components/WaitForApi'
import { useLocale } from '../i18n/locale'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { MODE_STORAGE_KEY } from './colorScheme'
import { router } from './router'
import { themeFor } from './theme'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})

export function App() {
  return (
    <LocaleProvider>
      <LocalisedTheme>
        <CssBaseline enableColorScheme />
        <QueryClientProvider client={queryClient}>
          <WaitForApi>
            <RouterProvider router={router} />
          </WaitForApi>
        </QueryClientProvider>
      </LocalisedTheme>
    </LocaleProvider>
  )
}

/** The theme follows the language of the interface, so the texts MUI brings of its own do too. */
function LocalisedTheme({ children }: { children: ReactNode }) {
  const { locale } = useLocale()
  const theme = useMemo(() => themeFor(locale), [locale])
  return (
    <ThemeProvider
      theme={theme}
      defaultMode="system"
      modeStorageKey={MODE_STORAGE_KEY}
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  )
}
