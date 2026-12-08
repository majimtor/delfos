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
 * Names the browser tab after the page, so history, bookmarks and screen readers tell pages apart,
 * and the main region with it. Without a title the hook leaves both alone: a page that has nothing
 * to show yet, or that delegates the title to the state it renders, passes null. A page whose tab
 * keeps the application's name, like the landing, passes `tab: false` to name only the main region.
 */
export function usePageTitle(
  title: string | null | undefined,
  { tab = true }: { tab?: boolean } = {},
) {
  useEffect(() => {
    if (!title) return
    if (tab) document.title = `${title} · ${APP_NAME}`
    publish(title)
    return () => {
      if (tab) document.title = APP_NAME
      publish(null)
    }
  }, [title, tab])
}

/** The title the page on screen set through usePageTitle, or null when it set none. */
export function usePageTitleValue() {
  return useSyncExternalStore(subscribe, read, read)
}
