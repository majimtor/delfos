import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAnnounce } from './announce'
import { AnnouncerProvider } from './Announcer'

function Speaker({ text }: { text: string }) {
  const announce = useAnnounce()
  return <button onClick={() => announce(text)}>Avisar {text}</button>
}

const region = () => document.getElementById('announcements')!

describe('Announcer', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('mounts an empty, unnamed and non-atomic live region, writes each message into it and empties it afterwards', async () => {
    render(
      <AnnouncerProvider settleMs={50} clearMs={300}>
        <Speaker text="Hecho." />
        <Speaker text="Otra cosa." />
      </AnnouncerProvider>,
    )
    expect(region().textContent).toBe('')
    expect(region().getAttribute('role')).toBe('status')
    expect(region().getAttribute('aria-live')).toBe('polite')
    expect(region().getAttribute('aria-atomic')).toBe('false')
    expect(region().hasAttribute('aria-label')).toBe(false)
    expect(region().hasAttribute('aria-labelledby')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Avisar Hecho.' }))
    await waitFor(() => expect(region().textContent).toBe('Hecho.'))
    fireEvent.click(screen.getByRole('button', { name: 'Avisar Otra cosa.' }))
    await waitFor(() => expect(region().textContent).toBe('Otra cosa.'))
    await waitFor(() => expect(region().textContent).toBe(''))
  })

  it('keeps the region one pixel in size, so that it adds nothing to the page', () => {
    render(
      <AnnouncerProvider>
        <Speaker text="Hecho." />
      </AnnouncerProvider>,
    )
    const style = getComputedStyle(region())
    expect(style.position).toBe('absolute')
    expect(style.width).toBe('1px')
    expect(style.height).toBe('1px')
  })

  it('empties the region before repeating a message, so that the same text is read twice', async () => {
    render(
      <AnnouncerProvider settleMs={300}>
        <Speaker text="Hecho." />
      </AnnouncerProvider>,
    )
    const button = screen.getByRole('button', { name: 'Avisar Hecho.' })
    fireEvent.click(button)
    await waitFor(() => expect(region().textContent).toBe('Hecho.'))
    fireEvent.click(button)
    expect(region().textContent).toBe('')
    await waitFor(() => expect(region().textContent).toBe('Hecho.'))
  })

  it('writes the message once the focus has been still for the settle time', () => {
    vi.useFakeTimers()
    render(
      <AnnouncerProvider settleMs={200} maxWaitMs={1000}>
        <Speaker text="Hecho." />
        <input aria-label="Campo" />
      </AnnouncerProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Avisar Hecho.' }))
    act(() => vi.advanceTimersByTime(100))
    fireEvent.focusIn(screen.getByRole('textbox', { name: 'Campo' }))
    // 200 ms after the request the focus has only been still for 100 ms: the region waits.
    act(() => vi.advanceTimersByTime(150))
    expect(region().textContent).toBe('')
    // 200 ms after the last move of the focus, the message is written.
    act(() => vi.advanceTimersByTime(50))
    expect(region().textContent).toBe('Hecho.')
  })

  it('does not wait for the focus beyond the maximum', () => {
    vi.useFakeTimers()
    render(
      <AnnouncerProvider settleMs={200} maxWaitMs={500}>
        <Speaker text="Hecho." />
        <input aria-label="Campo" />
      </AnnouncerProvider>,
    )
    const field = screen.getByRole('textbox', { name: 'Campo' })
    fireEvent.click(screen.getByRole('button', { name: 'Avisar Hecho.' }))
    for (let i = 0; i < 3; i++) {
      act(() => vi.advanceTimersByTime(150))
      fireEvent.focusIn(field)
    }
    expect(region().textContent).toBe('')
    act(() => vi.advanceTimersByTime(50))
    expect(region().textContent).toBe('Hecho.')
  })

  it('does nothing outside the provider', () => {
    render(<Speaker text="Hecho." />)
    fireEvent.click(screen.getByRole('button', { name: 'Avisar Hecho.' }))
    expect(screen.queryByRole('status')).toBeNull()
  })
})
