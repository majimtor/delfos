import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { afterEach, describe, expect, it } from 'vitest'
import es from '../i18n/es.json'
import { useAnnounce } from './announce'
import { AnnouncerProvider } from './Announcer'

function Speaker({ text }: { text: string }) {
  const announce = useAnnounce()
  return <button onClick={() => announce(text)}>Avisar {text}</button>
}

const region = () => screen.getByRole('status', { name: 'Avisos' })

describe('Announcer', () => {
  afterEach(cleanup)

  it('mounts an empty live region, writes each message into it and empties it afterwards', async () => {
    render(
      <IntlProvider locale="es" messages={es}>
        <AnnouncerProvider clearMs={300}>
          <Speaker text="Hecho." />
          <Speaker text="Otra cosa." />
        </AnnouncerProvider>
      </IntlProvider>,
    )
    expect(region().textContent).toBe('')
    fireEvent.click(screen.getByRole('button', { name: 'Avisar Hecho.' }))
    await waitFor(() => expect(region().textContent).toBe('Hecho.'))
    fireEvent.click(screen.getByRole('button', { name: 'Avisar Otra cosa.' }))
    await waitFor(() => expect(region().textContent).toBe('Otra cosa.'))
    await waitFor(() => expect(region().textContent).toBe(''))
  })

  it('empties the region before repeating a message, so that the same text is read twice', async () => {
    render(
      <IntlProvider locale="es" messages={es}>
        <AnnouncerProvider settleMs={300}>
          <Speaker text="Hecho." />
        </AnnouncerProvider>
      </IntlProvider>,
    )
    const button = screen.getByRole('button', { name: 'Avisar Hecho.' })
    fireEvent.click(button)
    await waitFor(() => expect(region().textContent).toBe('Hecho.'))
    fireEvent.click(button)
    expect(region().textContent).toBe('')
    await waitFor(() => expect(region().textContent).toBe('Hecho.'))
  })

  it('does nothing outside the provider', () => {
    render(<Speaker text="Hecho." />)
    fireEvent.click(screen.getByRole('button', { name: 'Avisar Hecho.' }))
    expect(screen.queryByRole('status')).toBeNull()
  })
})
