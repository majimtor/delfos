import { useCallback, useEffect, useRef, useState } from 'react'

interface Request<T> {
  ids: string[]
  isShown: (shown: T) => boolean
}

/**
 * Moves the keyboard focus to an element that a later render shows or changes: the state cell of a
 * row whose button went away with the action, the heading next to a removed question, the first
 * field a validation marked. A request names the element, or the elements to try in order, and
 * how to tell that the screen shows the change already; the focus moves on the first render for
 * which it does, so that the screen reader reads the element in its new state and not in the one
 * before. The data of a query reaches the screen a tick after its promise settles, which is why a
 * request cannot simply follow the `await`.
 */
export function useFocusAfterUpdate<T = undefined>(shown?: T) {
  // The request lives in a ref and the counter only makes the effect run once more after it.
  const request = useRef<Request<T> | null>(null)
  const [asked, setAsked] = useState(0)
  useEffect(() => {
    const wanted = request.current
    if (!wanted || !wanted.isShown(shown as T)) return
    request.current = null
    wanted.ids
      .map((id) => document.getElementById(id))
      .find(Boolean)
      ?.focus()
  }, [asked, shown])
  return useCallback((ids: string | string[], isShown: (shown: T) => boolean = () => true) => {
    request.current = { ids: Array.isArray(ids) ? ids : [ids], isShown }
    setAsked((count) => count + 1)
  }, [])
}
