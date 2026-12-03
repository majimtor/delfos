import { Alert, Stack, Typography, type AlertColor } from '@mui/material'
import type { ReactNode } from 'react'
import { usePageTitle } from '../app/usePageTitle'

/**
 * A page that has only a state to show (nothing found, nothing loaded, an invitation refused). The
 * heading names the state for the tab, the landmarks rotor and whoever lands on the page; the alert
 * explains it. The page that renders it leaves the title to it.
 */
export function PageState({
  title,
  severity,
  action,
  children,
}: {
  title: string
  severity: AlertColor
  action?: ReactNode
  children: ReactNode
}) {
  usePageTitle(title)
  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        {title}
      </Typography>
      <Alert severity={severity} action={action}>
        {children}
      </Alert>
    </Stack>
  )
}
