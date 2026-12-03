import { Box } from '@mui/material'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useIntl } from 'react-intl'
import { AnnounceContext, type Announce } from './announce'

// Out of sight and in the accessibility tree: the clip pattern, as the skip link's but permanent.
const hidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: 0,
} as const

/**
 * One live region for the whole application, mounted empty from the start. A screen reader
 * announces what changes inside a region that already exists, not a region that appears with its
 * text; so confirmations and changes of state are written here through useAnnounce(), while the
 * visible page keeps its own alerts. The text is emptied before each message, so that the same
 * message twice is read twice, and emptied again after a while, so that whoever walks into the
 * region later does not find a stale message. The two delays are parameters for the tests.
 */
export function AnnouncerProvider({
  children,
  settleMs = 50,
  clearMs = 5000,
}: {
  children: ReactNode
  settleMs?: number
  clearMs?: number
}) {
  const intl = useIntl()
  const [text, setText] = useState('')
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const announce = useCallback<Announce>(
    (message) => {
      for (const timer of timers.current) clearTimeout(timer)
      setText('')
      timers.current = [
        setTimeout(() => setText(message), settleMs),
        setTimeout(() => setText(''), clearMs),
      ]
    },
    [settleMs, clearMs],
  )
  useEffect(
    () => () => {
      for (const timer of timers.current) clearTimeout(timer)
    },
    [],
  )
  return (
    <AnnounceContext.Provider value={announce}>
      {children}
      <Box
        role="status"
        aria-live="polite"
        aria-atomic="true"
        aria-label={intl.formatMessage({
          id: 'app.announcements',
          defaultMessage: 'Announcements',
        })}
        sx={hidden}
      >
        {text}
      </Box>
    </AnnounceContext.Provider>
  )
}
