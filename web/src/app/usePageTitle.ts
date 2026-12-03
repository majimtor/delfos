import { useEffect, useSyncExternalStore } from 'react'

const APP_NAME = 'Delfos'

// The title of the page on screen, one at a time, for the shell to name the main region with.
let current: string | null = null
const listeners = new Set<() => void>()

function publish(title: string | null) {
  if (current === title) return
  current = title
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function read() {
  return current
}

/**
 * Names the browser tab after the page, so history, bookmarks and screen readers tell pages apart.
 * Without a title the hook leaves the tab alone: a page that has nothing to show yet, or that
 * delegates the title to the state it renders, passes null.
 */
export function usePageTitle(title: string | null | undefined) {
  useEffect(() => {
    if (!title) return
    document.title = `${title} · ${APP_NAME}`
    publish(title)
    return () => {
      document.title = APP_NAME
      publish(null)
    }
  }, [title])
}

/** The title the page on screen set through usePageTitle, or null when it set none. */
export function usePageTitleValue() {
  return useSyncExternalStore(subscribe, read, read)
}
