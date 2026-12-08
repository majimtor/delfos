import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import es from '../../i18n/es.json'
import { AnnouncerProvider } from '../../components/Announcer'
import { AnswerPage } from './AnswerPage'

/** A fake of the three public operations over one branching survey, enough to drive the page. */
const survey = {
  publicId: 'demo-test',
  title: 'Coches',
  language: 'es',
  status: 'PUBLISHED',
  acceptingResponses: true,
  version: {
    number: 1,
    status: 'PUBLISHED',
    createdAt: '2026-01-01T00:00:00Z',
    questions: [
      {
        key: 'owns',
        type: 'SINGLE_CHOICE',
        text: '¿Tienes coche?',
        required: true,
        options: [
          { key: 'yes', label: 'Sí' },
          { key: 'no', label: 'No' },
        ],
      },
      {
        key: 'fuel',
        type: 'SINGLE_CHOICE',
        text: '¿Qué combustible?',
        required: false,
        options: [
          { key: 'petrol', label: 'Gasolina' },
          { key: 'electric', label: 'Eléctrico' },
        ],
      },
      { key: 'note', type: 'TEXT', text: 'Comentario', required: false, maxLength: 5 },
    ],
    rules: [
      {
        targetQuestionKey: 'fuel',
        match: 'ALL',
        conditions: [
          { sourceQuestionKey: 'owns', operator: 'EQUALS', value: { optionKey: 'yes' } },
        ],
      },
    ],
  },
}

type Sent = { questionKey: string; optionKey?: string; text?: string }

function evaluate(answers: Sent[]) {
  const owns = answers.find((a) => a.questionKey === 'owns')?.optionKey
  const visible = owns === 'yes' ? ['owns', 'fuel', 'note'] : ['owns', 'note']
  const errors = answers.flatMap((a, i) =>
    a.questionKey === 'note' && (a.text ?? '').length > 5
      ? [{ path: `answers[${i}].text`, code: 'TOO_LONG', params: { max: 5 } }]
      : [],
  )
  const missing = owns ? [] : ['owns']
  return { visibleQuestionKeys: visible, errors, missingRequiredQuestionKeys: missing }
}

let submitted: Sent[][] = []
let tokensSeen: Array<string | null> = []

async function fakeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url =
    typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
  const rawBody = input instanceof Request ? await input.text() : String(init?.body ?? '')
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    })
  const parsed = new URL(url)
  const path = parsed.pathname
  tokensSeen.push(parsed.searchParams.get('invitation'))
  if (path.endsWith('/public/surveys/by-invitation')) {
    const token = parsed.searchParams.get('invitation')
    if (token === 'used-token') {
      return json(409, {
        type: 'urn:delfos:problem:invitation-used',
        title: 'Conflict',
        status: 409,
        code: 'INVITATION_USED',
      })
    }
    if (token !== 'good-token') {
      return json(403, {
        type: 'urn:delfos:problem:invitation-required',
        title: 'Forbidden',
        status: 403,
        code: token ? 'INVITATION_INVALID' : 'INVITATION_REQUIRED',
      })
    }
    return json(200, { ...survey, publicId: 'by-invitation', respondentMode: 'INVITED' })
  }
  if (path.endsWith('/public/surveys/demo-test')) return json(200, survey)
  if (path.endsWith('/public/surveys/missing')) {
    return json(404, {
      type: 'urn:delfos:problem:not-found',
      title: 'Not Found',
      status: 404,
      code: 'NOT_FOUND',
    })
  }
  const body = JSON.parse(rawBody || '{"answers":[]}') as { answers: Sent[] }
  if (path.endsWith('/evaluations')) return json(200, evaluate(body.answers))
  if (path.endsWith('/responses')) {
    const result = evaluate(body.answers)
    const errors = [
      ...result.errors,
      ...result.missingRequiredQuestionKeys.map((k) => ({
        path: 'answers',
        code: 'MISSING_REQUIRED_ANSWER',
        params: { questionKey: k },
      })),
    ]
    if (errors.length > 0) {
      return json(400, {
        type: 'urn:delfos:problem:validation-error',
        title: 'Bad Request',
        status: 400,
        code: 'VALIDATION_ERROR',
        errors,
      })
    }
    submitted.push(body.answers)
    return json(201, {
      responseId: '11111111-1111-1111-1111-111111111111',
      submittedAt: '2026-01-01T00:00:00Z',
    })
  }
  return json(404, { code: 'NOT_FOUND' })
}

function renderPage(publicId: string, search = '') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <IntlProvider locale="es" messages={es}>
        <AnnouncerProvider settleMs={50}>
          <MemoryRouter initialEntries={[`/s/${publicId}${search}`]}>
            <Routes>
              <Route path="/s/:publicId" element={<AnswerPage />} />
            </Routes>
          </MemoryRouter>
        </AnnouncerProvider>
      </IntlProvider>
    </QueryClientProvider>,
  )
}

const question = (name: RegExp) => screen.getByRole('group', { name })
const maybeQuestion = (name: RegExp) => screen.queryByRole('group', { name })

async function readySubmitButton() {
  const button = await screen.findByRole('button', { name: 'Enviar mi respuesta' })
  await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false))
  return button
}

const announced = () => document.getElementById('announcements')?.textContent

describe('AnswerPage', () => {
  beforeEach(() => {
    submitted = []
    tokensSeen = []
    vi.stubGlobal('fetch', vi.fn(fakeFetch))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows a not-found message for an unknown survey, with a heading and a title', async () => {
    renderPage('missing')
    await waitFor(() => expect(screen.getByText('Esta encuesta no existe.')).toBeTruthy())
    expect(screen.getByRole('heading', { level: 1, name: 'Encuesta no encontrada' })).toBeTruthy()
    expect(document.title).toBe('Encuesta no encontrada · Delfos')
  })

  it('reveals a question when its rule holds and sends only visible answers', async () => {
    renderPage('demo-test')
    await waitFor(() => expect(question(/Tienes coche/)).toBeTruthy())
    expect(maybeQuestion(/combustible/)).toBeNull()

    fireEvent.click(screen.getByLabelText('Sí'))
    await waitFor(() => expect(question(/combustible/)).toBeTruthy())
    fireEvent.click(screen.getByLabelText('Eléctrico'))

    fireEvent.click(screen.getByLabelText('No'))
    await waitFor(() => expect(maybeQuestion(/combustible/)).toBeNull())

    fireEvent.click(await readySubmitButton())
    await waitFor(() => expect(screen.getByText('Gracias')).toBeTruthy())
    expect(submitted).toHaveLength(1)
    expect(submitted[0].map((a) => a.questionKey)).toEqual(['owns'])
    // The thanks appear with their text, which a live region would not read; the shell's does.
    expect(screen.getByText('Gracias').closest('[role="status"]')).toBeNull()
    await waitFor(() => expect(announced()).toBe('Tu respuesta ha quedado registrada.'))
  })

  it('sums up the errors of a submission and moves the focus to the first question with one', async () => {
    renderPage('demo-test')
    await waitFor(() => expect(question(/Tienes coche/)).toBeTruthy())
    fireEvent.click(await readySubmitButton())
    const summary = await screen.findByText('1 pregunta necesita atención.')
    const owns = question(/Tienes coche/)
    expect(within(owns).getByRole('alert').textContent).toBe('Esta pregunta es obligatoria.')
    expect(submitted).toHaveLength(0)
    // The focus lands on the group of the question, which its error now describes.
    await waitFor(() => expect(document.activeElement).toBe(owns))
    expect(owns.getAttribute('aria-describedby')).toBe(within(owns).getByRole('alert').id)
    // The summary is not a live alert of its own: the shell's region reads it, after the focus.
    expect(summary.closest('[role="alert"]')).toBeNull()
    await waitFor(() => expect(announced()).toBe('1 pregunta necesita atención.'))
    // The summary goes away with the next change, like the errors it counts.
    fireEvent.click(screen.getByLabelText('No'))
    expect(summary.isConnected).toBe(false)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('says each mistake once when the evaluation and the submission both report it', async () => {
    renderPage('demo-test')
    await waitFor(() => expect(question(/Comentario/)).toBeTruthy())
    fireEvent.change(screen.getByLabelText('Comentario'), { target: { value: 'demasiado largo' } })
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe('Usa como máximo 5 caracteres.'),
    )
    fireEvent.click(await readySubmitButton())
    await screen.findByText('2 preguntas necesitan atención.')
    const note = question(/Comentario/)
    expect(within(note).getByRole('alert').textContent).toBe('Usa como máximo 5 caracteres.')
    // The first question of the survey with an error is the one that takes the focus.
    await waitFor(() => expect(document.activeElement).toBe(question(/Tienes coche/)))
    await waitFor(() => expect(announced()).toBe('2 preguntas necesitan atención.'))
  })

  it('shows a translated field error from the evaluation', async () => {
    renderPage('demo-test')
    await waitFor(() => expect(question(/Comentario/)).toBeTruthy())
    fireEvent.change(screen.getByLabelText('Comentario'), { target: { value: 'demasiado largo' } })
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('Usa como máximo 5 caracteres.'),
    )
  })

  it('forwards the invitation token of the link to every request and explains a refusal', async () => {
    renderPage('by-invitation')
    await waitFor(() =>
      expect(
        screen.getByText('Esta encuesta se responde por invitación: abre el enlace que recibiste.'),
      ).toBeTruthy(),
    )
    expect(
      screen.getByRole('heading', { level: 1, name: 'Hace falta una invitación' }),
    ).toBeTruthy()
    expect(document.title).toBe('Hace falta una invitación · Delfos')
    cleanup()

    renderPage('by-invitation', '?invitation=used-token')
    await waitFor(() => expect(screen.getByText('Esta invitación ya se ha usado.')).toBeTruthy())
    expect(screen.getByRole('heading', { level: 1, name: 'Invitación ya usada' })).toBeTruthy()
    expect(document.title).toBe('Invitación ya usada · Delfos')
    cleanup()

    renderPage('by-invitation', '?invitation=good-token')
    await waitFor(() => expect(question(/Tienes coche/)).toBeTruthy())
    fireEvent.click(screen.getByLabelText('No'))
    fireEvent.click(await readySubmitButton())
    await waitFor(() => expect(screen.getByText('Gracias')).toBeTruthy())
    expect(submitted).toHaveLength(1)
    expect(tokensSeen.filter((t) => t === 'good-token').length).toBeGreaterThanOrEqual(3)
    expect(tokensSeen.slice(-3)).toEqual(['good-token', 'good-token', 'good-token'])
  })
})
