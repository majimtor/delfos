import { ThemeProvider } from '@mui/material'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { themeFor } from '../app/theme'
import { usePageTitle } from '../app/usePageTitle'
import es from '../i18n/es.json'
import { useAnnounce } from './announce'
import { AppShell } from './AppShell'

function First() {
  usePageTitle('Primera página')
  const announce = useAnnounce()
  return (
    <>
      <button onClick={() => announce('Hecho.')}>Avisar</button>
      <Link to="/second">Segunda</Link>
    </>
  )
}

function Second() {
  usePageTitle('Segunda página')
  return <p>Contenido</p>
}

const unauthenticated = () =>
  new Response(
    JSON.stringify({
      type: 'urn:delfos:problem:unauthenticated',
      title: 'Unauthorized',
      status: 401,
      code: 'UNAUTHENTICATED',
    }),
    { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
  )

function renderShell() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <ThemeProvider theme={themeFor('es')}>
      <QueryClientProvider client={client}>
        <IntlProvider locale="es" messages={es}>
          <MemoryRouter initialEntries={['/first']}>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/first" element={<First />} />
                <Route path="/second" element={<Second />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </IntlProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  )
}

describe('AppShell', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => unauthenticated()),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('names the main region after the page and moves the focus there on navigation', async () => {
    renderShell()
    expect(screen.getByRole('main', { name: 'Primera página' })).toBeTruthy()
    expect(document.title).toBe('Primera página · Delfos')
    fireEvent.click(screen.getByRole('link', { name: 'Segunda' }))
    const main = await screen.findByRole('main', { name: 'Segunda página' })
    expect(document.title).toBe('Segunda página · Delfos')
    expect(document.activeElement).toBe(main)
  })

  it('carries one empty live region that the pages write their confirmations into', async () => {
    renderShell()
    const region = screen.getByRole('status', { name: 'Avisos' })
    expect(region.textContent).toBe('')
    fireEvent.click(screen.getByRole('button', { name: 'Avisar' }))
    await waitFor(() => expect(region.textContent).toBe('Hecho.'))
  })
})
