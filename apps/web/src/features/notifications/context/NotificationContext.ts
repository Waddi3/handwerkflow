import { createContext } from 'react'

export interface NotificationState {
  count: number | null
  refresh: () => void
}

export const NotificationContext = createContext<NotificationState>({
  count: null,
  refresh: () => {},
})
