import { Alert, ThemeProvider } from '@mui/material'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { themeFor } from './theme'

// MUI names the close button of an alert itself; the theme of each language carries that text, so
// a Spanish interface does not read "Close" to a screen reader.
describe('the theme of a language', () => {
  afterEach(cleanup)

  it.each([
    ['es', 'Cerrar'],
    ['en', 'Close'],
  ] as const)('names the close button of an alert in %s', (locale, name) => {
    render(
      <ThemeProvider theme={themeFor(locale)}>
        <Alert onClose={() => {}}>Guardado.</Alert>
      </ThemeProvider>,
    )
    expect(screen.getByRole('button', { name })).toBeTruthy()
  })

  it('keeps the colour schemes of the base theme', () => {
    const localised = themeFor('es') as unknown as { colorSchemes: Record<string, unknown> }
    expect(Object.keys(localised.colorSchemes)).toEqual(['light', 'dark'])
  })
})
