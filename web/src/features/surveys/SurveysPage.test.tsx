import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import es from '../../i18n/es.json'
import { AnnouncerProvider } from '../../components/Announcer'
import { SurveysPage } from './SurveysPage'

const base = {
  language: 'es',
  respondentMode: 'ANONYMOUS',
  responseCount: 0,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
}

let surveys: Array<Record<string, unknown>> = []
let draftsCreated: string[] = []

function reset() {
  surveys = [
    {
      ...base,
      id: 'a',
      publicId: 'pub-aaaaaaaa',
      title: 'Primer borrador',
      status: 'DRAFT',
      hasDraft: true,
    },
    {
      ...base,
      id: 'b',
      publicId: 'pub-bbbbbbbb',
      title: 'Ya publicada',
      status: 'PUBLISHED',
      hasDraft: false,
      publishedVersionNumber: 1,
      responseCount: 7,
      respondentMode: 'INVITED',
    },
    {
      ...base,
      id: 'c',
      publicId: 'pub-cccccccc',
      title: 'Sin preguntas',
      status: 'DRAFT',
      hasDraft: true,
    },
  ]
}

async function fakeFetch(input: RequestInfo | URL): Promise<Response> {
  const request = input as Request
  const url = new URL(request.url)
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    })
  if (url.pathname.endsWith('/surveys') && request.method === 'GET') {
    const cursor = url.searchParams.get('cursor')
    return cursor
      ? json(200, { items: surveys.slice(2) })
      : json(200, { items: surveys.slice(0, 2), nextCursor: 'next' })
  }
  const publish = /\/surveys\/([a-z])\/publish$/.exec(url.pathname)
  if (publish && request.method === 'POST') {
    const id = publish[1]
    if (id === 'c') {
      return json(400, {
        type: 'urn:delfos:problem:validation-error',
        title: 'Bad Request',
        status: 400,
        code: 'VALIDATION_ERROR',
        errors: [{ path: 'questions', code: 'NO_QUESTIONS' }],
      })
    }
    surveys = surveys.map((s) =>
      s.id === id ? { ...s, status: 'PUBLISHED', hasDraft: false, publishedVersionNumber: 1 } : s,
    )
    return json(
      200,
      surveys.find((s) => s.id === id),
    )
  }
  const draft = /\/surveys\/([a-z])\/draft$/.exec(url.pathname)
  if (draft && request.method === 'POST') {
    draftsCreated.push(draft[1]!)
    return json(201, {
      number: 2,
      status: 'DRAFT',
      createdAt: '2026-01-03T00:00:00Z',
      questions: [],
      rules: [],
    })
  }
  return json(404, { code: 'NOT_FOUND' })
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <IntlProvider locale="es" messages={es}>
        <AnnouncerProvider settleMs={50}>
          <MemoryRouter initialEntries={['/surveys']}>
            <Routes>
              <Route path="/surveys" element={<SurveysPage />} />
              <Route path="/surveys/:surveyId/draft" element={<p>Editor del borrador</p>} />
            </Routes>
          </MemoryRouter>
        </AnnouncerProvider>
      </IntlProvider>
    </QueryClientProvider>,
  )
}

const row = (title: string) => screen.getByText(title).closest('tr')!

const announced = () => document.getElementById('announcements')?.textContent

describe('SurveysPage', () => {
  beforeEach(() => {
    reset()
    draftsCreated = []
    vi.stubGlobal('fetch', vi.fn(fakeFetch))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('lists surveys with their status and actions, loads more and publishes a draft', async () => {
    renderPage()
    await screen.findByText('Primer borrador')
    expect(screen.getByRole('table', { name: 'Encuestas' })).toBeTruthy()
    const draft = row('Primer borrador')
    expect(within(draft).getByText('Borrador')).toBeTruthy()
    // Every action names its survey, so a screen reader's list of buttons tells the rows apart.
    expect(within(draft).getByRole('button', { name: 'Publicar Primer borrador' })).toBeTruthy()
    expect(
      within(draft)
        .getByRole('link', { name: 'Editar el borrador de Primer borrador' })
        .getAttribute('href'),
    ).toBe('/surveys/a/draft')
    expect(screen.getByRole('link', { name: 'Nueva encuesta' }).getAttribute('href')).toBe(
      '/surveys/new',
    )
    const published = row('Ya publicada')
    expect(within(published).getByRole('button', { name: 'Cerrar Ya publicada' })).toBeTruthy()
    expect(
      within(published)
        .getByRole('link', { name: 'Resultados de Ya publicada' })
        .getAttribute('href'),
    ).toBe('/surveys/b/versions/1/results')
    expect(within(published).getByText('7')).toBeTruthy()
    expect(
      within(published)
        .getByRole('link', { name: 'Invitaciones de Ya publicada' })
        .getAttribute('href'),
    ).toBe('/surveys/b/invitations')
    const publicLink = within(published).getByRole('link', {
      name: 'Enlace público de Ya publicada (se abre en una pestaña nueva)',
    })
    expect(publicLink.getAttribute('target')).toBe('_blank')
    expect(within(draft).queryByRole('link', { name: /Invitaciones/ })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }))
    await waitFor(() => expect(screen.getByText('Sin preguntas')).toBeTruthy())

    fireEvent.click(within(draft).getByRole('button', { name: 'Publicar Primer borrador' }))
    await waitFor(() =>
      expect(
        within(row('Primer borrador')).getByRole('button', { name: 'Cerrar Primer borrador' }),
      ).toBeTruthy(),
    )
    // The row changed under the cursor; the screen reader hears what happened to which survey.
    await waitFor(() => expect(announced()).toBe('Primer borrador publicada.'))
    // The publish button went away with the row: the focus lands on the state cell, which reads
    // the new state.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(row('Primer borrador')).getByText('Publicada').closest('td'),
      ),
    )
  })

  it('creates a new version of a published survey and opens its editor', async () => {
    renderPage()
    await screen.findByText('Ya publicada')
    const published = row('Ya publicada')
    expect(within(published).queryByRole('link', { name: /Editar el borrador/ })).toBeNull()
    fireEvent.click(
      within(published).getByRole('button', { name: 'Nueva versión de Ya publicada' }),
    )
    await screen.findByText('Editor del borrador')
    expect(draftsCreated).toEqual(['b'])
  })

  it('explains why an empty draft cannot be published', async () => {
    renderPage()
    await screen.findByText('Primer borrador')
    fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }))
    await screen.findByText('Sin preguntas')
    fireEvent.click(
      within(row('Sin preguntas')).getByRole('button', { name: 'Publicar Sin preguntas' }),
    )
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('El borrador no tiene preguntas'),
    )
  })
})
