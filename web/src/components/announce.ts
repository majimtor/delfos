import { createContext, useContext } from 'react'

export type Announce = (text: string) => void

export const AnnounceContext = createContext<Announce>(() => {})

/** Speaks a short text to the screen reader; does nothing outside AnnouncerProvider, as in a unit test. */
export function useAnnounce(): Announce {
  return useContext(AnnounceContext)
}
