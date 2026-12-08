import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnnouncerProvider } from '../../components/Announcer'
import es from '../../i18n/es.json'
import { ResultsPage } from './ResultsPage'

let responseCount = 3
let etagsReceived: Array<string | null> = []
let comparableEtagsReceived: Array<string | null> = []

function versionResults() {
  return {
    surveyId: 'a',
    versionNumber: 1,
    responseCount,
    computedAt: '2026-01-01T10:00:00Z',
    questions: [
      {
        key: 'colour',
        text: 'Color',
        type: 'SINGLE_CHOICE',
        answerCount: responseCount,
        options: [
          { key: 'red', label: 'Rojo', count: 2 },
          { key: 'blue', label: 'Azul', count: 1 },
        ],
      },
      {
        key: 'age',
        text: 'Edad',
        type: 'NUMBER',
        answerCount: 3,
        number: { count: 3, mean: 30.5, min: 20, max: 40 },
      },
      {
        key: 'mood',
        text: 'Ánimo',
        type: 'SCALE',
        answerCount: 3,
        number: { count: 3, mean: 4, min: 3, max: 5 },
        distribution: [
          { value: 1, count: 0 },
          { value: 2, count: 0 },
          { value: 3, count: 1 },
          { value: 4, count: 1 },
          { value: 5, count: 1 },
        ],
      },
      { key: 'note', text: 'Nota', type: 'TEXT', answerCount: 2 },
    ],
  }
}

async function fakeFetch(input: RequestInfo | URL): Promise<Response> {
  const request = input as Request
  const url = new URL(request.url)
  const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    new Response(status === 304 ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', ...headers },
    })
  if (url.pathname.endsWith('/surveys/a')) {
    return json(200, {
      id: 'a',
      publicId: 'pub-aaaaaaaa',
      title: 'Colores',
      language: 'es',
      status: 'PUBLISHED',
      respondentMode: 'ANONYMOUS',
      responseCount,
      hasDraft: false,
      publishedVersionNumber: 1,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    })
  }
  if (url.pathname.endsWith('/versions/1/results')) {
    const etag = `"v1-${responseCount}"`
    etagsReceived.push(request.headers.get('If-None-Match'))
    if (request.headers.get('If-None-Match') === etag) return json(304, null, { ETag: etag })
    return json(200, versionResults(), { ETag: etag })
  }
  if (url.pathname.endsWith('/surveys/a/results')) {
    const etag = '"all-3"'
    comparableEtagsReceived.push(request.headers.get('If-None-Match'))
    if (request.headers.get('If-None-Match') === etag) return json(304, null, { ETag: etag })
    const base = versionResults()
    return json(
      200,
      {
        ...base,
        versionNumbers: [1, 2],
        questions: base.questions.map((q, i) => ({
          ...q,
          comparable: i !== 0,
          versionNumbers: i === 0 ? [1, 2] : [1],
        })),
      },
      { ETag: etag },
    )
  }
  if (url.pathname.endsWith('/answers')) {
    return json(200, {
      items: [
        {
          responseId: 'r1',
          submittedAt: '2026-01-01T09:00:00Z',
          answer: { questionKey: 'note', text: 'Primera nota' },
        },
        {
          responseId: 'r2',
          submittedAt: '2026-01-01T09:30:00Z',
          answer: { questionKey: 'note', text: 'Segunda nota' },
        },
      ],
    })
  }
  return json(404, { code: 'NOT_FOUND' })
}

function renderPage(announcer = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const page = (
    <MemoryRouter initialEntries={['/surveys/a/versions/1/results']}>
      <Routes>
        <Route
          path="/surveys/:surveyId/versions/:versionNumber/results"
          element={<ResultsPage pollIntervalMs={50} />}
        />
      </Routes>
    </MemoryRouter>
  )
  return render(
    <QueryClientProvider client={client}>
      <IntlProvider locale="es" messages={es}>
        {announcer ? <AnnouncerProvider settleMs={50}>{page}</AnnouncerProvider> : page}
      </IntlProvider>
    </QueryClientProvider>,
  )
}

class FakeEventSource {
  static instances: FakeEventSource[] = []
  readonly url: string
  readonly withCredentials: boolean
  onopen: (() => void) | null = null
  onerror: (() => void) | null = null
  private listeners: Record<string, Array<() => void>> = {}
  closed = false

  constructor(url: string, init?: { withCredentials?: boolean }) {
    this.url = url
    this.withCredentials = init?.withCredentials ?? false
    FakeEventSource.instances.push(this)
  }

  addEventListener(type: string, listener: () => void) {
    this.listeners[type] = [...(this.listeners[type] ?? []), listener]
  }

  open() {
    this.onopen?.()
  }

  emit(type: string) {
    this.listeners[type]?.forEach((listener) => listener())
  }

  close() {
    this.closed = true
  }
}

describe('ResultsPage', () => {
  beforeEach(() => {
    responseCount = 3
    etagsReceived = []
    comparableEtagsReceived = []
    vi.stubGlobal('fetch', vi.fn(fakeFetch))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows the aggregates per type, polls with the ETag and updates when responses arrive', async () => {
    renderPage()
    await screen.findByText('Colores')
    expect(screen.getByRole('status').textContent).toContain('3 respuestas')
    const colour = screen.getByRole('region', { name: 'Color' })
    expect(within(colour).getByText('Rojo')).toBeTruthy()
    expect(within(colour).getByText(/2 · 67 %/)).toBeTruthy()
    const age = screen.getByRole('region', { name: 'Edad' })
    expect(within(age).getByText('30,5')).toBeTruthy()
    const mood = screen.getByRole('region', { name: 'Ánimo' })
    expect(within(mood).getByRole('img', { name: '1: 0, 2: 0, 3: 1, 4: 1, 5: 1' })).toBeTruthy()

    await waitFor(() =>
      expect(etagsReceived.filter((e) => e === '"v1-3"').length).toBeGreaterThan(0),
    )
    expect(screen.getByRole('status').textContent).toContain('3 respuestas')

    responseCount = 4
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('4 respuestas'))
  })

  it('offers the responses of the version as a CSV download', async () => {
    renderPage()
    await screen.findByText('Colores')
    const link = screen.getByRole('link', {
      name: 'CSV, descargar las respuestas de la versión 1',
    })
    expect(link.getAttribute('href')).toBe(
      'http://localhost:8080/api/v1/surveys/a/versions/1/export.csv',
    )
    const workbook = screen.getByRole('link', {
      name: 'Excel, descargar las respuestas de la versión 1',
    })
    expect(workbook.getAttribute('href')).toBe(
      'http://localhost:8080/api/v1/surveys/a/versions/1/export.xlsx',
    )
  })

  it('reads the results again when the event stream announces a change, and shows it is live', async () => {
    FakeEventSource.instances = []
    vi.stubGlobal('EventSource', FakeEventSource)
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <IntlProvider locale="es" messages={es}>
          <MemoryRouter initialEntries={['/surveys/a/versions/1/results']}>
            <Routes>
              <Route
                path="/surveys/:surveyId/versions/:versionNumber/results"
                element={<ResultsPage pollIntervalMs={600_000} />}
              />
            </Routes>
          </MemoryRouter>
        </IntlProvider>
      </QueryClientProvider>,
    )
    await screen.findByText('Colores')
    expect(screen.getByRole('status').textContent).toContain('3 respuestas')
    const source = FakeEventSource.instances[0]!
    expect(source.url).toBe('http://localhost:8080/api/v1/surveys/a/results/events')
    expect(source.withCredentials).toBe(true)
    expect(screen.getByRole('status').textContent).not.toContain('en directo')
    source.open()
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('en directo'))

    responseCount = 4
    source.emit('results')
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('4 respuestas'))
    expect(etagsReceived.length).toBeGreaterThanOrEqual(2)
  })

  it('lists the text answers on demand', async () => {
    renderPage()
    await screen.findByText('Colores')
    const toggle = screen.getByRole('button', { name: 'Ver las contestaciones' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    toggle.focus()
    fireEvent.click(toggle)
    await waitFor(() => expect(screen.getByText(/Segunda nota/)).toBeTruthy())
    // The list is named after the question's text, not its key.
    expect(screen.getByRole('list', { name: /^Contestaciones a: .+/ })).toBeTruthy()
    expect(screen.queryByRole('list', { name: 'note' })).toBeNull()
    // The button stays under the cursor and says what it does now, instead of going away.
    expect(document.activeElement).toBe(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(toggle.textContent).toBe('Ocultar las contestaciones')
    fireEvent.click(toggle)
    expect(screen.queryByRole('list', { name: /^Contestaciones a: .+/ })).toBeNull()
  })

  it('keeps each query its own validator when the scope changes', async () => {
    renderPage()
    await screen.findByText('Colores')
    await waitFor(() => expect(etagsReceived).toContain('"v1-3"'))
    const group = screen.getByRole('group', { name: 'Ámbito de los resultados' })

    const all = screen.getByRole('button', { name: 'Todas las versiones' })
    all.focus()
    fireEvent.click(all)
    await waitFor(() => expect(screen.getByText('Versiones 1, 2')).toBeTruthy())
    // The results on screen stayed while the other scope loaded: the group of buttons was never
    // unmounted, and the focus is still on the button pressed.
    expect(screen.getByRole('group', { name: 'Ámbito de los resultados' })).toBe(group)
    expect(document.activeElement).toBe(all)
    // The first request of the other scope must not carry the validator of this one.
    expect(comparableEtagsReceived[0]).toBeNull()
    await waitFor(() => expect(comparableEtagsReceived).toContain('"all-3"'))

    fireEvent.click(screen.getByRole('button', { name: 'Versión 1' }))
    await waitFor(() => expect(screen.queryByText('Versiones 1, 2')).toBeNull())
    expect(screen.getByRole('status').textContent).toContain('3 respuestas')
  })

  it('tells the screen reader which scope it shows', async () => {
    renderPage(true)
    await screen.findByText('Colores')
    const announced = () => document.getElementById('announcements')?.textContent
    fireEvent.click(screen.getByRole('button', { name: 'Todas las versiones' }))
    await waitFor(() => expect(announced()).toBe('Mostrando todas las versiones.'))
    fireEvent.click(screen.getByRole('button', { name: 'Versión 1' }))
    await waitFor(() => expect(announced()).toBe('Mostrando solo la versión 1.'))
  })

  it('aggregates across versions and marks the question that changed', async () => {
    renderPage()
    await screen.findByText('Colores')
    fireEvent.click(screen.getByRole('button', { name: 'Todas las versiones' }))
    await waitFor(() =>
      expect(screen.getByText(/Esta pregunta cambió entre versiones/)).toBeTruthy(),
    )
    expect(screen.getByText('Versiones 1, 2')).toBeTruthy()
  })

  it('names the page "Resultados" while the results load, and after the survey once they have', async () => {
    renderPage()
    expect(document.title).toBe('Resultados · Delfos')
    await screen.findByText('Colores')
    expect(document.title).toMatch(/^Resultados de .+ · Delfos$/)
  })
})
