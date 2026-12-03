import { useEffect } from 'react'

const APP_NAME = 'Delfos'

/**
 * Names the browser tab after the page, so history, bookmarks and screen readers tell pages apart.
 * Without a title the hook leaves the tab alone: a page that has nothing to show yet, or that
 * delegates the title to the state it renders, passes null.
 */
export function usePageTitle(title: string | null | undefined) {
  useEffect(() => {
    if (!title) return
    document.title = `${title} · ${APP_NAME}`
    return () => {
      document.title = APP_NAME
    }
  }, [title])
}
