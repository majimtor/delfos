import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import es from '../../i18n/es.json'
import { AnnouncerProvider } from '../../components/Announcer'
import { EditorPage } from './EditorPage'

let putBodies: Array<Record<string, unknown>> = []
let published = 0
let serverRejectsMax: number | null = null
let serverRejectsRuleValue: number | null = null
let surveyPublished = false
let draftMissing = false
let patchBodies: Array<Record<string, unknown>> = []

const draft = () => ({
  number: 1,
  status: 'DRAFT',
  createdAt: '2026-01-01T00:00:00Z',
  questions: [
    {
      key: 'books',
      type: 'NUMBER',
      text: '¿Cuántos libros leíste?',
      required: true,
      min: 0,
      max: 200,
      integerOnly: true,
    },
  ],
  rules: [],
})

async function fakeFetch(input: RequestInfo | URL): Promise<Response> {
  const request = input as Request
  const url = new URL(request.url)
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
    })
  if (url.pathname.endsWith('/surveys/a') && request.method === 'GET') {
    return json(200, {
      id: 'a',
      publicId: 'pub-aaaaaaaa',
      title: 'Hábitos de lectura',
      language: 'es',
      status: surveyPublished ? 'PUBLISHED' : 'DRAFT',
      respondentMode: 'ANONYMOUS',
      responseCount: 0,
      hasDraft: true,
      ...(surveyPublished ? { publishedVersionNumber: 1 } : {}),
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    })
  }
  if (url.pathname.endsWith('/surveys/a') && request.method === 'PATCH') {
    const body = (await request.json()) as Record<string, unknown>
    patchBodies.push(body)
    if (body.title === 'rechazado') {
      return json(400, {
        type: 'urn:delfos:problem:validation-error',
        title: 'Bad Request',
        status: 400,
        code: 'VALIDATION_ERROR',
        errors: [{ path: 'title', code: 'TOO_LONG', params: { max: 200 } }],
      })
    }
    return json(200, { id: 'a', title: body.title })
  }
  if (url.pathname.endsWith('/surveys/a/draft') && request.method === 'GET') {
    if (draftMissing) {
      return json(404, {
        type: 'urn:delfos:problem:no-draft',
        title: 'Not Found',
        status: 404,
        code: 'NO_DRAFT',
      })
    }
    return json(200, { ...draft(), number: surveyPublished ? 2 : 1 })
  }
  if (url.pathname.endsWith('/surveys/a/draft') && request.method === 'PUT') {
    const body = (await request.json()) as {
      questions: Array<Record<string, unknown>>
      rules: Array<{ conditions: Array<{ value?: { number?: number } }> }>
    }
    putBodies.push(body)
    const rules = body.rules
    if (
      serverRejectsRuleValue !== null &&
      rules[0]?.conditions[0]?.value?.number === serverRejectsRuleValue
    ) {
      return json(400, {
        type: 'urn:delfos:problem:validation-error',
        title: 'Bad Request',
        status: 400,
        code: 'VALIDATION_ERROR',
        errors: [{ path: 'rules[0].conditions[0].value', code: 'VALUE_TYPE_MISMATCH' }],
      })
    }
    if (serverRejectsMax !== null && body.questions[0]?.max === serverRejectsMax) {
      return json(400, {
        type: 'urn:delfos:problem:validation-error',
        title: 'Bad Request',
        status: 400,
        code: 'VALIDATION_ERROR',
        errors: [{ path: 'questions[0].max', code: 'INVALID_VALUE' }],
      })
    }
    return json(200, { ...draft(), questions: body.questions, rules })
  }
  if (url.pathname.endsWith('/surveys/a/publish') && request.method === 'POST') {
    published += 1
    return json(200, { id: 'a', status: 'PUBLISHED' })
  }
  return json(404, { code: 'NOT_FOUND' })
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <IntlProvider locale="es" messages={es}>
        <AnnouncerProvider settleMs={50}>
          <MemoryRouter initialEntries={['/surveys/a/draft']}>
            <Routes>
              <Route path="/surveys/:surveyId/draft" element={<EditorPage />} />
              <Route path="/surveys" element={<p>Lista de encuestas</p>} />
            </Routes>
          </MemoryRouter>
        </AnnouncerProvider>
      </IntlProvider>
    </QueryClientProvider>,
  )
}

const question = (name: string) => screen.getByRole('region', { name })

// The editor renders a large tree; under a loaded CI runner the first test exceeds the default 5 s.
vi.setConfig({ testTimeout: 20_000 })

const announced = () => document.getElementById('announcements')?.textContent

describe('EditorPage', () => {
  beforeEach(() => {
    putBodies = []
    published = 0
    serverRejectsMax = null
    serverRejectsRuleValue = null
    surveyPublished = false
    draftMissing = false
    patchBodies = []
    vi.stubGlobal('fetch', vi.fn(fakeFetch))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('loads the draft, adds a choice question with its options and saves the whole definition', async () => {
    renderPage()
    await screen.findByText('Hábitos de lectura')
    expect(
      within(question('Pregunta 1'))
        .getByLabelText(/Texto de la pregunta/)
        .getAttribute('value') ??
        within(question('Pregunta 1')).getByLabelText(/Texto de la pregunta/).textContent,
    ).toContain('¿Cuántos libros leíste?')

    fireEvent.click(screen.getByRole('button', { name: 'Añadir una pregunta' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Elección única' }))
    const added = question('Pregunta 2')
    await waitFor(() => expect(announced()).toBe('Pregunta 2 añadida: Elección única.'))
    // The new question takes the focus at its text, the first thing to write.
    await waitFor(() =>
      expect(document.activeElement).toBe(within(added).getByLabelText(/Texto de la pregunta/)),
    )
    fireEvent.change(within(added).getByLabelText(/Texto de la pregunta/), {
      target: { value: '¿En qué formato lees?' },
    })
    fireEvent.change(within(added).getByLabelText('Opción 1'), { target: { value: 'Papel' } })
    fireEvent.change(within(added).getByLabelText('Opción 2'), { target: { value: 'Digital' } })
    fireEvent.click(within(added).getByRole('button', { name: 'Añadir una opción' }))
    fireEvent.change(within(added).getByLabelText('Opción 3'), { target: { value: 'Audio' } })
    fireEvent.click(within(added).getByRole('button', { name: 'Subir la opción 3' }))
    fireEvent.click(within(added).getByLabelText('Obligatoria'))

    fireEvent.click(screen.getByRole('button', { name: 'Guardar el borrador' }))
    await screen.findByText('Borrador guardado.')
    await waitFor(() => expect(announced()).toBe('Borrador guardado.'))
    expect(putBodies).toHaveLength(1)
    const sent = putBodies[0]!.questions as Array<Record<string, unknown>>
    expect(sent).toHaveLength(2)
    expect(sent[0]).toMatchObject({
      key: 'books',
      type: 'NUMBER',
      min: 0,
      max: 200,
      integerOnly: true,
    })
    expect(sent[1]).toMatchObject({
      type: 'SINGLE_CHOICE',
      text: '¿En qué formato lees?',
      required: true,
    })
    expect(sent[1]!.key).toMatch(/^q-[A-Za-z0-9]{8}$/)
    expect((sent[1]!.options as Array<{ label: string }>).map((o) => o.label)).toEqual([
      'Papel',
      'Audio',
      'Digital',
    ])
    expect(published).toBe(0)
  })

  it('says that the survey has no draft, with a heading and a title', async () => {
    draftMissing = true
    renderPage()
    await screen.findByText('Esta encuesta no tiene borrador que editar.')
    expect(screen.getByRole('heading', { level: 1, name: 'Sin borrador que editar' })).toBeTruthy()
    expect(document.title).toBe('Sin borrador que editar · Delfos')
    expect(screen.getByRole('link', { name: 'Mis encuestas' })).toBeTruthy()
  })

  it('marks the fields the mirror finds empty before any request', async () => {
    renderPage()
    await screen.findByText('Hábitos de lectura')
    fireEvent.click(screen.getByRole('button', { name: 'Añadir una pregunta' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Texto' }))
    const save = screen.getByRole('button', { name: 'Guardar el borrador' })
    save.focus()
    fireEvent.click(save)
    expect((await screen.findByRole('alert')).textContent).toContain('1 campo necesita atención.')
    expect(within(question('Pregunta 2')).getByText('Obligatorio.')).toBeTruthy()
    expect(putBodies).toHaveLength(0)
    // As on the login and the new survey, the focus goes to the first field with an error.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(question('Pregunta 2')).getByLabelText(/Texto de la pregunta/),
      ),
    )
    fireEvent.change(within(question('Pregunta 2')).getByLabelText(/Texto de la pregunta/), {
      target: { value: 'Recomiéndanos un libro.' },
    })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows the errors the server returns next to their fields', async () => {
    serverRejectsMax = 7
    renderPage()
    await screen.findByText('Hábitos de lectura')
    fireEvent.change(within(question('Pregunta 1')).getByLabelText('Máximo'), {
      target: { value: '7' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar el borrador' }))
    await screen.findByRole('alert')
    expect(within(question('Pregunta 1')).getByText('Este valor no es válido.')).toBeTruthy()
    expect(putBodies).toHaveLength(1)
    // The error came from the server; the focus goes to its field all the same.
    await waitFor(() =>
      expect(document.activeElement).toBe(within(question('Pregunta 1')).getByLabelText('Máximo')),
    )
  })

  it('saves and publishes, then returns to the list', async () => {
    renderPage()
    await screen.findByText('Hábitos de lectura')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y publicar' }))
    await screen.findByText('Lista de encuestas')
    expect(putBodies).toHaveLength(1)
    expect(published).toBe(1)
  })

  it('edits a visibility rule, sends it, and places the server error on its value', async () => {
    serverRejectsRuleValue = 7
    renderPage()
    await screen.findByText('Hábitos de lectura')
    expect(within(question('Pregunta 1')).getByText(/Siempre visible/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Añadir una pregunta' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Escala' }))
    const second = question('Pregunta 2')
    fireEvent.change(within(second).getByLabelText(/Texto de la pregunta/), {
      target: { value: '¿Recomendarías la lectura?' },
    })
    fireEvent.click(within(second).getByLabelText(/Mostrar solo cuando/))
    const condition = within(second).getByRole('group', { name: 'Condición 1' })
    expect(
      within(condition).getByRole('combobox', { name: 'Depende de la pregunta' }).textContent,
    ).toContain('1. ¿Cuántos libros leíste?')
    fireEvent.mouseDown(within(condition).getByRole('combobox', { name: 'Operador' }))
    fireEvent.click(await screen.findByRole('option', { name: 'es mayor que' }))
    fireEvent.change(within(condition).getByLabelText('Valor'), { target: { value: '7' } })

    fireEvent.click(screen.getByRole('button', { name: 'Guardar el borrador' }))
    await screen.findByRole('alert')
    expect(within(condition).getByText('Indica un valor acorde al operador.')).toBeTruthy()
    expect(putBodies).toHaveLength(1)
    await waitFor(() =>
      expect(document.activeElement).toBe(within(condition).getByLabelText('Valor')),
    )
    const sent = putBodies[0]!.rules as Array<Record<string, unknown>>
    expect(sent).toEqual([
      {
        targetQuestionKey: (putBodies[0]!.questions as Array<{ key: string }>)[1]!.key,
        match: 'ALL',
        conditions: [{ sourceQuestionKey: 'books', operator: 'GT', value: { number: 7 } }],
      },
    ])

    fireEvent.change(within(condition).getByLabelText('Valor'), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar el borrador' }))
    await screen.findByText('Borrador guardado.')
    expect(putBodies).toHaveLength(2)
  })

  it('checks the value of a new condition only once the cursor has left it', async () => {
    renderPage()
    await screen.findByText('Hábitos de lectura')
    fireEvent.click(screen.getByRole('button', { name: 'Añadir una pregunta' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Escala' }))
    const second = question('Pregunta 2')
    // After a failed attempt the editor checks the draft as one types.
    fireEvent.click(screen.getByRole('button', { name: 'Guardar el borrador' }))
    expect((await screen.findByRole('alert')).textContent).toContain('1 campo necesita atención.')
    fireEvent.change(within(second).getByLabelText(/Texto de la pregunta/), {
      target: { value: '¿Recomendarías la lectura?' },
    })
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    // The new condition has no value yet; nobody is told so until the cursor has left the field.
    fireEvent.click(within(second).getByLabelText(/Mostrar solo cuando/))
    const condition = within(second).getByRole('group', { name: 'Condición 1' })
    const value = within(condition).getByLabelText('Valor')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(within(condition).queryByText('Indica un valor acorde al operador.')).toBeNull()
    fireEvent.blur(value)
    expect((await screen.findByRole('alert')).textContent).toContain('1 campo necesita atención.')
    expect(within(condition).getByText('Indica un valor acorde al operador.')).toBeTruthy()
    // A value settles it.
    fireEvent.change(value, { target: { value: '3' } })
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(putBodies).toHaveLength(0)
  })

  it('saves the title and description before the draft, and says what a draft of a published survey becomes', async () => {
    surveyPublished = true
    renderPage()
    await screen.findByText('Hábitos de lectura')
    expect(screen.getByText(/La versión 1 está publicada/).textContent).toContain(
      'pasará a ser la versión 2',
    )
    const details = screen.getByRole('region', { name: 'Título y descripción' })
    fireEvent.change(within(details).getByLabelText(/Título/), {
      target: { value: ' Hábitos de lectura 2026 ' },
    })
    fireEvent.change(within(details).getByLabelText(/Descripción/), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar el borrador' }))
    await screen.findByText('Borrador guardado.')
    expect(patchBodies).toEqual([{ title: 'Hábitos de lectura 2026', description: null }])
    expect(putBodies).toHaveLength(1)

    fireEvent.change(within(details).getByLabelText(/Título/), { target: { value: 'rechazado' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar el borrador' }))
    await screen.findByRole('alert')
    expect(within(details).getByText('Usa como máximo 200 caracteres.')).toBeTruthy()
    expect(putBodies).toHaveLength(1)
    await waitFor(() =>
      expect(document.activeElement).toBe(within(details).getByLabelText(/Título/)),
    )

    fireEvent.change(within(details).getByLabelText(/Título/), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar el borrador' }))
    expect(within(details).getByText('Obligatorio.')).toBeTruthy()
    expect(patchBodies).toHaveLength(2)
  })

  it('removes a question and drops the rules that mention it', async () => {
    renderPage()
    await screen.findByText('Hábitos de lectura')
    fireEvent.click(
      within(question('Pregunta 1')).getByRole('button', { name: 'Quitar la pregunta 1' }),
    )
    expect(screen.getByText('El borrador todavía no tiene preguntas.')).toBeTruthy()
    await waitFor(() => expect(announced()).toBe('Pregunta 1 quitada.'))
    // No question is left: the focus goes to the button that adds one.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Añadir una pregunta' }),
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y publicar' }))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Añade al menos una pregunta antes de publicar.',
      ),
    )
    expect(putBodies).toHaveLength(0)
  })

  it('moves the focus to the heading of the question before when one is removed', async () => {
    renderPage()
    await screen.findByText('Hábitos de lectura')
    fireEvent.click(screen.getByRole('button', { name: 'Añadir una pregunta' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Texto' }))
    fireEvent.click(
      within(question('Pregunta 2')).getByRole('button', { name: 'Quitar la pregunta 2' }),
    )
    await waitFor(() => expect(announced()).toBe('Pregunta 2 quitada.'))
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(question('Pregunta 1')).getByRole('heading', { level: 2 }),
      ),
    )
  })

  it('names the page "Borrador" while the draft loads, and after the survey once it has', async () => {
    renderPage()
    expect(document.title).toBe('Borrador · Delfos')
    await screen.findByText('Hábitos de lectura')
    expect(document.title).toBe('Borrador de Hábitos de lectura · Delfos')
  })

  it('keeps the focus on the save button while the request is pending and ignores a second press', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if ((input as Request).method === 'PUT') {
          await new Promise((resolve) => setTimeout(resolve, 200))
        }
        return fakeFetch(input)
      }),
    )
    renderPage()
    await screen.findByText('Hábitos de lectura')
    const save = screen.getByRole('button', { name: 'Guardar el borrador' })
    save.focus()
    fireEvent.click(save)
    await waitFor(() => expect(save.getAttribute('aria-disabled')).toBe('true'))
    expect(save.hasAttribute('disabled')).toBe(false)
    expect(document.activeElement).toBe(save)
    fireEvent.click(save)
    await screen.findByText('Borrador guardado.')
    expect(save.getAttribute('aria-disabled')).toBe('false')
    expect(putBodies).toHaveLength(1)
  })

  it('clears the attempt after a successful save, so that a question added later is not wrong yet', async () => {
    renderPage()
    await screen.findByText('Hábitos de lectura')
    fireEvent.click(screen.getByRole('button', { name: 'Añadir una pregunta' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Texto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar el borrador' }))
    await screen.findByText('1 campo necesita atención.')
    fireEvent.change(within(question('Pregunta 2')).getByLabelText(/Texto de la pregunta/), {
      target: { value: '¿Qué libro recomiendas?' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar el borrador' }))
    await screen.findByText('Borrador guardado.')
    expect(putBodies).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Añadir una pregunta' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Texto' }))
    // The new question is empty, and nothing says so until the next attempt.
    expect(within(question('Pregunta 3')).queryByText('Obligatorio.')).toBeNull()
    expect(screen.queryByText('1 campo necesita atención.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar el borrador' }))
    await screen.findByText('1 campo necesita atención.')
    expect(within(question('Pregunta 3')).getByText('Obligatorio.')).toBeTruthy()
    expect(putBodies).toHaveLength(1)
  })
})
