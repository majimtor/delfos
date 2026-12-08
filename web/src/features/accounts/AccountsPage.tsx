import {
  Alert,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  FormattedDate,
  FormattedMessage,
  defineMessages,
  useIntl,
  type MessageDescriptor,
} from 'react-intl'
import { api } from '../../api/client'
import type { Problem, Schemas } from '../../api/types'
import { useFocusAfterUpdate } from '../../app/useFocusAfterUpdate'
import { usePageTitle } from '../../app/usePageTitle'
import { PageSkeleton } from '../../components/PageSkeleton'
import { useAnnounce } from '../../components/announce'
import { PageState } from '../../components/PageState'
import { useSession } from '../auth/session'

type Account = Schemas['Account']

interface Fields {
  username: string
  password: string
  isAdmin: boolean
}

const USERNAME = /^[a-z0-9][a-z0-9._-]{2,63}$/
const MIN_PASSWORD = 12

const ACCOUNTS_QUERY_KEY = ['accounts'] as const

const statusCellId = (accountId: string) => `account-status-${accountId}`

const announcements: Record<'created' | 'disabled', MessageDescriptor> = defineMessages({
  created: { id: 'accounts.new.created', defaultMessage: 'Account {username} created.' },
  disabled: { id: 'accounts.announce.disabled', defaultMessage: 'Account {username} disabled.' },
})

class CreateError extends Error {
  readonly problem: Problem | null

  constructor(problem: Problem | null, status: number) {
    super(problem?.code ?? String(status))
    this.problem = problem
  }
}

/** The accounts of the managers, for an administrator: create them, see them, disable them. */
export function AccountsPage() {
  const intl = useIntl()
  const session = useSession()
  const queryClient = useQueryClient()
  const [created, setCreated] = useState<string | null>(null)
  const [disableFailed, setDisableFailed] = useState(false)
  const announce = useAnnounce()
  const form = useForm<Fields>({ defaultValues: { username: '', password: '', isAdmin: false } })
  const title = intl.formatMessage({ id: 'accounts.title', defaultMessage: 'Accounts' })
  usePageTitle(title)

  const isAdmin = session.data?.isAdmin ?? false
  const accounts = useInfiniteQuery({
    queryKey: ACCOUNTS_QUERY_KEY,
    enabled: isAdmin,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const { data, response } = await api.GET('/accounts', {
        params: { query: { cursor: pageParam, limit: 50 } },
      })
      if (!data) throw new Error(`unexpected status ${response.status}`)
      return data
    },
    getNextPageParam: (last) => last.nextCursor,
  })
  // The disable button goes away with the row's new state; the focus moves to the state cell once
  // the table shows it, so the screen reader reads the new state and not the one before.
  const focusAfterUpdate = useFocusAfterUpdate(accounts.data)

  const create = useMutation({
    mutationFn: async (fields: Fields) => {
      const { data, error, response } = await api.POST('/accounts', {
        body: { username: fields.username, password: fields.password, isAdmin: fields.isAdmin },
      })
      if (data) return data
      throw new CreateError(error ?? null, response.status)
    },
    onSuccess: async (account) => {
      setCreated(account.username)
      announce(intl.formatMessage(announcements.created, { username: account.username }))
      form.reset()
      await queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY })
    },
  })
  const disable = useMutation({
    mutationFn: async (accountId: string) => {
      const { data, response } = await api.POST('/accounts/{accountId}/disable', {
        params: { path: { accountId } },
      })
      if (!data) throw new Error(`unexpected status ${response.status}`)
      return data
    },
    onMutate: () => setDisableFailed(false),
    onSuccess: (account) => {
      announce(intl.formatMessage(announcements.disabled, { username: account.username }))
      focusAfterUpdate(
        statusCellId(account.id),
        (shown) =>
          shown?.pages.flatMap((page) => page.items).find((item) => item.id === account.id)
            ?.status === 'DISABLED',
      )
      return queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY })
    },
    onError: () => setDisableFailed(true),
  })

  if (!isAdmin) {
    return (
      <PageState title={title} severity="info">
        <FormattedMessage
          id="accounts.adminOnly"
          defaultMessage="Only an administrator manages accounts."
        />
      </PageState>
    )
  }
  if (accounts.isPending) {
    return (
      <PageSkeleton
        label={intl.formatMessage({
          id: 'accounts.loading',
          defaultMessage: 'Loading the accounts',
        })}
      />
    )
  }
  if (accounts.isError) {
    return (
      <PageState title={title} severity="error">
        <FormattedMessage
          id="accounts.loadFailed"
          defaultMessage="The accounts could not be loaded."
        />
      </PageState>
    )
  }

  const items: Account[] = accounts.data.pages.flatMap((page) => page.items)
  const errors = form.formState.errors
  const taken =
    create.error instanceof CreateError && create.error.problem?.code === 'USERNAME_TAKEN'
  const submit = form.handleSubmit((fields) => {
    if (create.isPending) return
    setCreated(null)
    create.mutate({ ...fields, username: fields.username.trim() })
  })

  return (
    <Stack spacing={3}>
      <Typography variant="h4" component="h1">
        <FormattedMessage id="accounts.title" defaultMessage="Accounts" />
      </Typography>
      <Paper
        variant="outlined"
        component="form"
        noValidate
        aria-labelledby="new-account"
        onSubmit={(event) => void submit(event)}
        sx={{ p: 2 }}
      >
        <Stack spacing={2} sx={{ maxWidth: 480 }}>
          <Typography id="new-account" variant="h6" component="h2">
            <FormattedMessage id="accounts.new.title" defaultMessage="New account" />
          </Typography>
          {created && (
            <Alert severity="success" role="status" onClose={() => setCreated(null)}>
              <FormattedMessage {...announcements.created} values={{ username: created }} />
            </Alert>
          )}
          {create.isError && (
            <Alert severity="error" role="alert">
              {taken ? (
                <FormattedMessage
                  id="accounts.new.taken"
                  defaultMessage="That username is already taken."
                />
              ) : (
                <FormattedMessage
                  id="accounts.new.failed"
                  defaultMessage="The account could not be created."
                />
              )}
            </Alert>
          )}
          <TextField
            label={intl.formatMessage({ id: 'login.username', defaultMessage: 'Username' })}
            autoComplete="off"
            required
            error={Boolean(errors.username)}
            // The hint becomes the error while the field is wrong, so the reader hears what to fix.
            helperText={
              errors.username
                ? intl.formatMessage({
                    id: 'accounts.new.usernameError',
                    defaultMessage:
                      'Use 3 to 64 lowercase letters, digits, dots, hyphens or underscores.',
                  })
                : intl.formatMessage({
                    id: 'accounts.new.usernameHint',
                    defaultMessage:
                      '3 to 64 lowercase letters, digits, dots, hyphens or underscores.',
                  })
            }
            {...form.register('username', { validate: (v) => USERNAME.test(v.trim()) })}
          />
          <TextField
            label={intl.formatMessage({ id: 'login.password', defaultMessage: 'Password' })}
            type="password"
            autoComplete="new-password"
            required
            error={Boolean(errors.password)}
            helperText={
              errors.password
                ? intl.formatMessage(
                    {
                      id: 'accounts.new.passwordError',
                      defaultMessage: 'The password needs at least {min} characters.',
                    },
                    { min: MIN_PASSWORD },
                  )
                : intl.formatMessage(
                    {
                      id: 'accounts.new.passwordHint',
                      defaultMessage: 'At least {min} characters.',
                    },
                    { min: MIN_PASSWORD },
                  )
            }
            {...form.register('password', { minLength: MIN_PASSWORD, required: true })}
          />
          <FormControlLabel
            control={<Checkbox {...form.register('isAdmin')} />}
            label={intl.formatMessage({
              id: 'accounts.role.ADMIN',
              defaultMessage: 'Administrator',
            })}
          />
          <Button
            type="submit"
            variant="contained"
            aria-disabled={create.isPending}
            sx={{ alignSelf: 'flex-start' }}
          >
            <FormattedMessage id="accounts.new.submit" defaultMessage="Create the account" />
          </Button>
        </Stack>
      </Paper>
      {disableFailed && (
        <Alert severity="error" role="alert" onClose={() => setDisableFailed(false)}>
          <FormattedMessage
            id="accounts.disableFailed"
            defaultMessage="The account could not be disabled."
          />
        </Alert>
      )}
      <TableContainer>
        <Table size="small" aria-label={title}>
          <TableHead>
            <TableRow>
              <TableCell>
                <FormattedMessage id="accounts.column.username" defaultMessage="Username" />
              </TableCell>
              <TableCell>
                <FormattedMessage id="accounts.column.role" defaultMessage="Role" />
              </TableCell>
              <TableCell>
                <FormattedMessage id="accounts.column.status" defaultMessage="Status" />
              </TableCell>
              <TableCell>
                <FormattedMessage id="accounts.column.created" defaultMessage="Created" />
              </TableCell>
              <TableCell>
                <FormattedMessage id="accounts.column.actions" defaultMessage="Actions" />
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((account) => {
              const self = account.id === session.data?.accountId
              return (
                <TableRow key={account.id}>
                  <TableCell>
                    {account.username}
                    {self && (
                      <>
                        {' '}
                        <Typography component="span" variant="body2" color="textSecondary">
                          <FormattedMessage id="accounts.you" defaultMessage="(you)" />
                        </Typography>
                      </>
                    )}
                  </TableCell>
                  <TableCell>
                    {account.isAdmin ? (
                      <FormattedMessage id="accounts.role.ADMIN" defaultMessage="Administrator" />
                    ) : (
                      <FormattedMessage id="accounts.role.MANAGER" defaultMessage="Manager" />
                    )}
                  </TableCell>
                  <TableCell id={statusCellId(account.id)} tabIndex={-1}>
                    <Chip
                      size="small"
                      color={account.status === 'ACTIVE' ? 'success' : 'default'}
                      label={
                        account.status === 'ACTIVE' ? (
                          <FormattedMessage id="accounts.status.ACTIVE" defaultMessage="Active" />
                        ) : (
                          <FormattedMessage
                            id="accounts.status.DISABLED"
                            defaultMessage="Disabled"
                          />
                        )
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <FormattedDate value={account.createdAt} dateStyle="medium" timeStyle="short" />
                  </TableCell>
                  <TableCell>
                    {account.status === 'ACTIVE' && !self && (
                      <Button
                        size="small"
                        onClick={() => disable.mutate(account.id)}
                        disabled={disable.isPending}
                        aria-label={intl.formatMessage(
                          { id: 'accounts.disableNamed', defaultMessage: 'Disable {username}' },
                          { username: account.username },
                        )}
                      >
                        <FormattedMessage id="accounts.disable" defaultMessage="Disable" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>
      {accounts.hasNextPage && (
        <Button
          onClick={() => void accounts.fetchNextPage()}
          disabled={accounts.isFetchingNextPage}
          sx={{ alignSelf: 'flex-start' }}
        >
          <FormattedMessage id="surveys.loadMore" defaultMessage="Load more" />
        </Button>
      )}
    </Stack>
  )
}
