import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  List,
  ListItem,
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
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import {
  FormattedDate,
  FormattedMessage,
  defineMessages,
  useIntl,
  type MessageDescriptor,
} from 'react-intl'
import { useParams } from 'react-router'
import { api } from '../../api/client'
import type { Schemas } from '../../api/types'
import { useFocusAfterUpdate } from '../../app/useFocusAfterUpdate'
import { usePageTitle } from '../../app/usePageTitle'
import { useAnnounce } from '../../components/announce'
import { PageSkeleton } from '../../components/PageSkeleton'
import { PageState } from '../../components/PageState'
import { ParentLink } from '../../components/ParentLink'

type Invitation = Schemas['Invitation']
type CreatedInvitation = Schemas['CreatedInvitation']

const MAX_PER_BATCH = 200

const statusCellId = (invitationId: string) => `invitation-status-${invitationId}`

const announcements: Record<'created' | 'revoked' | 'copied' | 'copiedAll', MessageDescriptor> =
  defineMessages({
    created: {
      id: 'invitations.announce.created',
      defaultMessage:
        '{count, plural, one {# invitation created; its link is below.} other {# invitations created; the links are below.}}',
    },
    revoked: { id: 'invitations.announce.revoked', defaultMessage: 'Invitation {number} revoked.' },
    copied: { id: 'invitations.announce.copied', defaultMessage: 'Link {number} copied.' },
    copiedAll: { id: 'invitations.announce.copiedAll', defaultMessage: 'All the links copied.' },
  })

/** The single-use invitations of a survey: created in batches whose links are shown once, listed with their state, revoked one by one. */
export function InvitationsPage() {
  const intl = useIntl()
  const queryClient = useQueryClient()
  const surveyId = useParams().surveyId ?? ''
  const [count, setCount] = useState(5)
  const [created, setCreated] = useState<CreatedInvitation[]>([])
  const [failure, setFailure] = useState<'create' | 'revoke' | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const announce = useAnnounce()
  // The links are shown once: the focus goes to their heading as soon as they exist.
  const newLinks = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (created.length > 0) newLinks.current?.focus()
  }, [created])

  const survey = useQuery({
    queryKey: ['survey', surveyId],
    queryFn: async () => {
      const { data, response } = await api.GET('/surveys/{surveyId}', {
        params: { path: { surveyId } },
      })
      if (!data) throw new Error(`unexpected status ${response.status}`)
      return data
    },
  })
  const invitationsKey = ['invitations', surveyId] as const
  const invitations = useInfiniteQuery({
    queryKey: invitationsKey,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const { data, response } = await api.GET('/surveys/{surveyId}/invitations', {
        params: { path: { surveyId }, query: { cursor: pageParam, limit: 50 } },
      })
      if (!data) throw new Error(`unexpected status ${response.status}`)
      return data
    },
    getNextPageParam: (last) => last.nextCursor,
  })
  usePageTitle(
    survey.data && invitations.data
      ? intl.formatMessage(
          { id: 'invitations.pageTitle', defaultMessage: 'Invitations of {title}' },
          { title: survey.data.title },
        )
      : survey.isPending || invitations.isPending
        ? intl.formatMessage({ id: 'invitations.title', defaultMessage: 'Invitations' })
        : null,
  )

  // The revoke button goes away with the row's new state; the focus moves to the state cell once
  // the table shows it, so the screen reader reads the new state and not the one before.
  const focusAfterUpdate = useFocusAfterUpdate(invitations.data)

  const create = useMutation({
    mutationFn: async (howMany: number) => {
      const { data, response } = await api.POST('/surveys/{surveyId}/invitations', {
        params: { path: { surveyId } },
        body: { count: howMany },
      })
      if (!data) throw new Error(`unexpected status ${response.status}`)
      return data.items
    },
    onMutate: () => setFailure(null),
    onSuccess: async (items) => {
      setCreated(items)
      announce(intl.formatMessage(announcements.created, { count: items.length }))
      await queryClient.invalidateQueries({ queryKey: invitationsKey })
    },
    onError: () => setFailure('create'),
  })
  const revoke = useMutation({
    mutationFn: async ({ id: invitationId }: { id: string; number: number }) => {
      const { response } = await api.DELETE('/surveys/{surveyId}/invitations/{invitationId}', {
        params: { path: { surveyId, invitationId } },
      })
      if (!response.ok) throw new Error(`unexpected status ${response.status}`)
    },
    onMutate: () => setFailure(null),
    onSuccess: (_, { id, number }) => {
      announce(intl.formatMessage(announcements.revoked, { number }))
      focusAfterUpdate(
        statusCellId(id),
        (shown) =>
          shown?.pages.flatMap((page) => page.items).find((item) => item.id === id)?.status ===
          'REVOKED',
      )
      return queryClient.invalidateQueries({ queryKey: invitationsKey })
    },
    onError: () => setFailure('revoke'),
  })

  if (survey.isPending || invitations.isPending) {
    return (
      <PageSkeleton
        label={intl.formatMessage({
          id: 'invitations.loading',
          defaultMessage: 'Loading the invitations',
        })}
      />
    )
  }
  if (survey.isError || invitations.isError) {
    return (
      <PageState
        title={intl.formatMessage({
          id: 'invitations.unavailable',
          defaultMessage: 'Invitations unavailable',
        })}
        severity="error"
      >
        <FormattedMessage
          id="invitations.loadFailed"
          defaultMessage="The invitations could not be loaded."
        />
      </PageState>
    )
  }

  const linkOf = (token: string) =>
    `${window.location.origin}/s/${survey.data.publicId}?invitation=${encodeURIComponent(token)}`
  const copy = async (text: string, what: string, announcement: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      announce(announcement)
    } catch {
      setCopied(null)
    }
  }
  const items: Invitation[] = invitations.data.pages.flatMap((page) => page.items)
  const invited = survey.data.respondentMode === 'INVITED'
  const canCreate = invited && survey.data.status !== 'CLOSED'

  return (
    <Stack spacing={3}>
      <Box>
        <ParentLink to="/surveys">
          <FormattedMessage id="app.nav.surveys" defaultMessage="My surveys" />
        </ParentLink>
        <Typography variant="h4" component="h1">
          <FormattedMessage id="invitations.title" defaultMessage="Invitations" />
        </Typography>
        <Typography color="textSecondary" lang={survey.data.language}>
          {survey.data.title}
        </Typography>
      </Box>
      {!invited && (
        <Alert severity="info">
          <FormattedMessage
            id="invitations.anonymous"
            defaultMessage="This survey is answered by anyone with the link; invitations apply to surveys in invited mode."
          />
        </Alert>
      )}
      {invited && survey.data.status === 'CLOSED' && (
        <Alert severity="info">
          <FormattedMessage
            id="invitations.closed"
            defaultMessage="The survey is closed: its invitations can be listed, but no new ones created."
          />
        </Alert>
      )}
      {failure && (
        <Alert severity="error" role="alert" onClose={() => setFailure(null)}>
          {failure === 'create' ? (
            <FormattedMessage
              id="invitations.createFailed"
              defaultMessage="The invitations could not be created."
            />
          ) : (
            <FormattedMessage
              id="invitations.revokeFailed"
              defaultMessage="The invitation could not be revoked."
            />
          )}
        </Alert>
      )}
      {canCreate && (
        <Stack
          component="form"
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ alignItems: { sm: 'flex-start' } }}
          onSubmit={(event) => {
            event.preventDefault()
            if (!create.isPending) create.mutate(count)
          }}
        >
          <TextField
            label={intl.formatMessage({ id: 'invitations.count', defaultMessage: 'How many' })}
            type="number"
            size="small"
            value={count}
            onChange={(event) =>
              setCount(Math.min(MAX_PER_BATCH, Math.max(1, Number(event.target.value) || 1)))
            }
            slotProps={{ htmlInput: { min: 1, max: MAX_PER_BATCH } }}
            sx={{ width: 140 }}
          />
          <Button type="submit" variant="contained" aria-disabled={create.isPending}>
            <FormattedMessage id="invitations.create" defaultMessage="Create invitations" />
          </Button>
        </Stack>
      )}
      {created.length > 0 && (
        <Paper variant="outlined" component="section" aria-labelledby="new-links" sx={{ p: 2 }}>
          <Stack spacing={1}>
            <Typography
              id="new-links"
              variant="subtitle1"
              component="h2"
              ref={newLinks}
              tabIndex={-1}
            >
              <FormattedMessage
                id="invitations.newLinks"
                defaultMessage="New links, shown once: copy them now."
              />
            </Typography>
            <List dense disablePadding>
              {created.map((item, index) => (
                <ListItem
                  key={item.id}
                  disableGutters
                  secondaryAction={
                    <IconButton
                      size="small"
                      onClick={() =>
                        void copy(
                          linkOf(item.token),
                          item.id,
                          intl.formatMessage(announcements.copied, { number: index + 1 }),
                        )
                      }
                      aria-label={intl.formatMessage(
                        { id: 'invitations.copy', defaultMessage: 'Copy link {number}' },
                        { number: index + 1 },
                      )}
                    >
                      <ContentCopyIcon fontSize="small" />
                    </IconButton>
                  }
                >
                  <Typography component="code" sx={{ fontSize: '0.85rem', wordBreak: 'break-all' }}>
                    {linkOf(item.token)}
                  </Typography>
                  {copied === item.id && (
                    <Typography component="span" variant="caption" sx={{ ml: 1 }}>
                      <FormattedMessage id="invitations.copied" defaultMessage="Copied." />
                    </Typography>
                  )}
                </ListItem>
              ))}
            </List>
            <Button
              size="small"
              onClick={() =>
                void copy(
                  created.map((item) => linkOf(item.token)).join('\n'),
                  'all',
                  intl.formatMessage(announcements.copiedAll),
                )
              }
              sx={{ alignSelf: 'flex-start' }}
            >
              <FormattedMessage id="invitations.copyAll" defaultMessage="Copy all the links" />
              {copied === 'all' && (
                <>
                  {' '}
                  <FormattedMessage id="invitations.copied" defaultMessage="Copied." />
                </>
              )}
            </Button>
          </Stack>
        </Paper>
      )}
      {items.length === 0 ? (
        <Typography color="textSecondary">
          <FormattedMessage id="invitations.empty" defaultMessage="No invitations yet." />
        </Typography>
      ) : (
        <TableContainer>
          <Table
            size="small"
            aria-label={intl.formatMessage({
              id: 'invitations.title',
              defaultMessage: 'Invitations',
            })}
          >
            <TableHead>
              <TableRow>
                <TableCell>
                  <FormattedMessage id="invitations.column.number" defaultMessage="No." />
                </TableCell>
                <TableCell>
                  <FormattedMessage id="invitations.column.created" defaultMessage="Created" />
                </TableCell>
                <TableCell>
                  <FormattedMessage id="invitations.column.status" defaultMessage="Status" />
                </TableCell>
                <TableCell>
                  <FormattedMessage id="invitations.column.used" defaultMessage="Used at" />
                </TableCell>
                <TableCell>
                  <FormattedMessage id="invitations.column.actions" defaultMessage="Actions" />
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((invitation, index) => (
                <TableRow key={invitation.id}>
                  <TableCell>{index + 1}</TableCell>
                  <TableCell>
                    <FormattedDate
                      value={invitation.createdAt}
                      dateStyle="medium"
                      timeStyle="short"
                    />
                  </TableCell>
                  <TableCell id={statusCellId(invitation.id)} tabIndex={-1}>
                    <StatusChip status={invitation.status} />
                  </TableCell>
                  <TableCell>
                    {invitation.usedAt && (
                      <FormattedDate
                        value={invitation.usedAt}
                        dateStyle="medium"
                        timeStyle="short"
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    {invitation.status === 'PENDING' && (
                      <Button
                        size="small"
                        onClick={() => revoke.mutate({ id: invitation.id, number: index + 1 })}
                        disabled={revoke.isPending}
                        aria-label={intl.formatMessage(
                          {
                            id: 'invitations.revokeNamed',
                            defaultMessage: 'Revoke invitation {number}',
                          },
                          { number: index + 1 },
                        )}
                      >
                        <FormattedMessage id="invitations.revoke" defaultMessage="Revoke" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {invitations.hasNextPage && (
        <Button
          onClick={() => void invitations.fetchNextPage()}
          disabled={invitations.isFetchingNextPage}
          sx={{ alignSelf: 'flex-start' }}
        >
          <FormattedMessage id="surveys.loadMore" defaultMessage="Load more" />
        </Button>
      )}
    </Stack>
  )
}

function StatusChip({ status }: { status: Invitation['status'] }) {
  const label =
    status === 'PENDING' ? (
      <FormattedMessage id="invitations.status.PENDING" defaultMessage="Pending" />
    ) : status === 'USED' ? (
      <FormattedMessage id="invitations.status.USED" defaultMessage="Used" />
    ) : (
      <FormattedMessage id="invitations.status.REVOKED" defaultMessage="Revoked" />
    )
  const color = status === 'USED' ? 'success' : status === 'PENDING' ? 'warning' : 'default'
  return <Chip size="small" color={color} label={label} />
}
