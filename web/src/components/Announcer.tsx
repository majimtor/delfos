import { Box } from '@mui/material'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnnounceContext, type Announce } from './announce'

// Out of sight and in the accessibility tree: the clip pattern, as the skip link's but permanent.
// The lengths carry their unit: a bare 1 is the whole of the container for a size and a step of
// the spacing scale for a margin, and a region that tall added an empty screen below the footer.
const hidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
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
 * visible page keeps its own alerts. The region has no name and is not atomic: with them, the
 * reader said the name before every message and read the emptying of the region as a message of
 * its own. The text is emptied before each message, so that the same message twice is read twice;
 * it is written once the keyboard focus has been still for a moment, because a message that lands
 * together with a move of the focus is sometimes lost under it; and it is emptied again after a
 * while, so that whoever walks into the region later does not find a stale message. The delays
 * are parameters for the tests.
 */
export function AnnouncerProvider({
  children,
  settleMs = 500,
  clearMs = 5000,
  maxWaitMs = 2000,
}: {
  children: ReactNode
  /** How long the focus has to be still before a message is written. */
  settleMs?: number
  /** How long a message stays in the region. */
  clearMs?: number
  /** The most a message waits for the focus to be still. */
  maxWaitMs?: number
}) {
  const [text, setText] = useState('')
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const lastFocus = useRef(0)
  useEffect(() => {
    const note = () => {
      lastFocus.current = Date.now()
    }
    document.addEventListener('focusin', note, true)
    return () => {
      document.removeEventListener('focusin', note, true)
      for (const timer of timers.current) clearTimeout(timer)
    }
  }, [])
  const announce = useCallback<Announce>(
    (message) => {
      for (const timer of timers.current) clearTimeout(timer)
      setText('')
      const asked = Date.now()
      const attempt = () => {
        const still = Date.now() - lastFocus.current
        if (still < settleMs && Date.now() - asked < maxWaitMs) {
          timers.current = [setTimeout(attempt, settleMs - still)]
          return
        }
        setText(message)
        timers.current = [setTimeout(() => setText(''), clearMs)]
      }
      timers.current = [setTimeout(attempt, settleMs)]
    },
    [settleMs, clearMs, maxWaitMs],
  )
  return (
    <AnnounceContext.Provider value={announce}>
      {children}
      <Box id="announcements" role="status" aria-live="polite" aria-atomic="false" sx={hidden}>
        {text}
      </Box>
    </AnnounceContext.Provider>
  )
}
