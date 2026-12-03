import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { useFocusAfterUpdate } from './useFocusAfterUpdate'

function Rows() {
  const [rows, setRows] = useState([{ id: 'a', state: 'draft' }])
  const focusAfterUpdate = useFocusAfterUpdate(rows)
  return (
    <>
      <button
        onClick={() =>
          focusAfterUpdate(['missing', 'state-a'], (shown) => shown[0]!.state === 'published')
        }
      >
        ask
      </button>
      <button onClick={() => setRows([{ id: 'a', state: 'published' }])}>arrive</button>
      <button onClick={() => focusAfterUpdate('state-a')}>now</button>
      <p id="state-a" tabIndex={-1}>
        {rows[0]!.state}
      </p>
    </>
  )
}

describe('useFocusAfterUpdate', () => {
  afterEach(cleanup)

  it('waits until the screen shows the change, then focuses the first element that exists', () => {
    render(<Rows />)
    fireEvent.click(screen.getByRole('button', { name: 'ask' }))
    expect(document.activeElement).toBe(document.body)
    fireEvent.click(screen.getByRole('button', { name: 'arrive' }))
    expect(document.activeElement).toBe(screen.getByText('published'))
  })

  it('focuses after the next render when nothing has to be waited for', () => {
    render(<Rows />)
    fireEvent.click(screen.getByRole('button', { name: 'now' }))
    expect(document.activeElement).toBe(screen.getByText('draft'))
  })
})
