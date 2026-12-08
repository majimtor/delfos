import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Menu,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useReducer, useState } from 'react'
import { FormattedMessage, defineMessages, useIntl, type MessageDescriptor } from 'react-intl'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../api/client'
import type { FieldError, Problem, Schemas, SurveyVersion } from '../../api/types'
import { useFocusAfterUpdate } from '../../app/useFocusAfterUpdate'
import { usePageTitle } from '../../app/usePageTitle'
import { useAnnounce } from '../../components/announce'
import { PageState } from '../../components/PageState'
import { ParentLink } from '../../components/ParentLink'
import {
  QUESTION_TYPES,
  draftReducer,
  fromVersion,
  toDraftDefinition,
  type DraftAction,
  type DraftDefinition,
} from './draft'
import { draftErrorMessage } from './errors'
import { ADD_QUESTION_ID, fieldId, questionHeadingId } from './ids'
import { typeLabel } from './labels'
import { QuestionEditor } from './QuestionEditor'
import type { Condition } from './rules'
import { validateDetails, validateDraft, type DraftError, type SurveyDetails } from './validation'

/** The path of a condition's value in the errors, with the indexes of its rule and condition. */
const CONDITION_VALUE = /^rules\[(\d+)\]\.conditions\[(\d+)\]\.value/

class RequestFailed extends Error {
  readonly status: number
  readonly problem: Problem | null

  constructor(status: number, problem: Problem | null) {
    super(`request failed with ${status}`)
    this.status = status
    this.problem = problem
  }
}

/** Loads the survey and its draft, then hands them to the editor; the states before that are shown here. */
export function EditorPage() {
  const intl = useIntl()
  const surveyId = useParams().surveyId ?? ''
  const survey = useQuery({
    queryKey: ['survey', surveyId],
    queryFn: async () => {
      const { data, response } = await api.GET('/surveys/{surveyId}', {
        params: { path: { surveyId } },
      })
      if (!data) throw new RequestFailed(response.status, null)
      return data
    },
  })
  const draft = useQuery({
    queryKey: ['draft', surveyId],
    queryFn: async () => {
      const { data, error, response } = await api.GET('/surveys/{surveyId}/draft', {
        params: { path: { surveyId } },
      })
      if (!data) throw new RequestFailed(response.status, error ?? null)
      return data
    },
    retry: false,
  })
  // While the draft loads, the main region is named after what is coming; an error names itself.
  usePageTitle(
    survey.data && draft.data
      ? intl.formatMessage(
          { id: 'editor.pageTitle', defaultMessage: 'Draft of {title}' },
          { title: survey.data.title },
        )
      : survey.isPending || draft.isPending
        ? intl.formatMessage({ id: 'editor.loadingTitle', defaultMessage: 'Draft' })
        : null,
  )

  if (survey.isPending || draft.isPending) {
    return (
      <Box role="status" sx={{ py: 4, textAlign: 'center' }}>
        <CircularProgress aria-hidden />
      </Box>
    )
  }
  if (
    draft.isError &&
    draft.error instanceof RequestFailed &&
    draft.error.problem?.code === 'NO_DRAFT'
  ) {
    return (
      <PageState
        title={intl.formatMessage({
          id: 'editor.noDraft.title',
          defaultMessage: 'No draft to edit',
        })}
        severity="info"
        action={<BackToSurveys />}
      >
        <FormattedMessage id="editor.noDraft" defaultMessage="This survey has no draft to edit." />
      </PageState>
    )
  }
  if (survey.isError || draft.isError) {
    return (
      <PageState
        title={intl.formatMessage({
          id: 'editor.unavailable',
          defaultMessage: 'Draft unavailable',
        })}
        severity="error"
      >
        <FormattedMessage id="editor.loadFailed" defaultMessage="The draft could not be loaded." />
      </PageState>
    )
  }
  return <DraftEditor surveyId={surveyId} survey={survey.data} draft={draft.data} />
}

type Notice = 'saved' | 'saveFailed' | 'state' | null

const announcements: Record<'saved' | 'questionAdded' | 'questionRemoved', MessageDescriptor> =
  defineMessages({
    saved: { id: 'editor.saved', defaultMessage: 'Draft saved.' },
    questionAdded: {
      id: 'editor.announce.questionAdded',
      defaultMessage: 'Question {number} added: {type}.',
    },
    questionRemoved: {
      id: 'editor.announce.questionRemoved',
      defaultMessage: 'Question {number} removed.',
    },
  })

interface EditorProps {
  surveyId: string
  survey: Schemas['Survey']
  draft: SurveyVersion
}

/** The questions and options of the draft, saved as a whole with every error shown in place. */
function DraftEditor({ surveyId, survey, draft }: EditorProps) {
  const intl = useIntl()
  const announce = useAnnounce()
  const focusAfterUpdate = useFocusAfterUpdate()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [state, dispatch] = useReducer(draftReducer, draft, fromVersion)
  const [details, setDetails] = useState<SurveyDetails>({
    title: survey.title,
    description: survey.description ?? '',
  })
  const [attempted, setAttempted] = useState<'save' | 'publish' | null>(null)
  const [serverErrors, setServerErrors] = useState<FieldError[] | null>(null)
  // The value of a condition is checked once the cursor has left it or a save was attempted, so
  // that a condition just added is not scolded for the value nobody has typed yet. An edit makes
  // a new condition, which waits for the next blur.
  const [checked, setChecked] = useState<ReadonlySet<Condition>>(() => new Set())
  const [notice, setNotice] = useState<Notice>(null)
  const [addMenu, setAddMenu] = useState<HTMLElement | null>(null)

  const save = useMutation({
    mutationFn: async (definition: DraftDefinition): Promise<SurveyVersion> => {
      const { data, error, response } = await api.PUT('/surveys/{surveyId}/draft', {
        params: { path: { surveyId } },
        body: definition,
      })
      if (data) return data
      throw new RequestFailed(response.status, error ?? null)
    },
  })
  const update = useMutation({
    mutationFn: async (next: SurveyDetails) => {
      const { data, error, response } = await api.PATCH('/surveys/{surveyId}', {
        params: { path: { surveyId } },
        body: { title: next.title, description: next.description || null },
      })
      if (data) return data
      throw new RequestFailed(response.status, error ?? null)
    },
  })
  const publish = useMutation({
    mutationFn: async () => {
      const { data, error, response } = await api.POST('/surveys/{surveyId}/publish', {
        params: { path: { surveyId } },
      })
      if (data) return data
      throw new RequestFailed(response.status, error ?? null)
    },
  })

  const edit = (action: DraftAction) => {
    setServerErrors(null)
    setNotice(null)
    dispatch(action)
    // The list of questions changes under the cursor: the screen reader hears what happened and
    // the focus lands on what is there now.
    if (action.type === 'addQuestion') {
      announce(
        intl.formatMessage(announcements.questionAdded, {
          number: state.questions.length + 1,
          type: typeLabel(intl, action.questionType),
        }),
      )
      // The new question takes the focus at its text, the first thing to write.
      focusAfterUpdate(fieldId(`questions[${state.questions.length}].text`))
    } else if (action.type === 'removeQuestion') {
      const index = state.questions.findIndex((question) => question.id === action.id)
      if (index >= 0) {
        announce(intl.formatMessage(announcements.questionRemoved, { number: index + 1 }))
        // The heading of the question before, or of the next one when the first is removed, or
        // the button that adds one when none is left.
        const neighbour = state.questions[index - 1] ?? state.questions[index + 1]
        focusAfterUpdate(neighbour ? questionHeadingId(neighbour) : ADD_QUESTION_ID)
      }
    }
  }
  const mirror = (mode: 'save' | 'publish') => [
    ...validateDetails(details),
    ...validateDraft(state, mode),
  ]
  const unchecked = (error: DraftError) => {
    const match = CONDITION_VALUE.exec(error.path)
    const condition = match && state.rules[Number(match[1])]?.conditions[Number(match[2])]
    return condition ? !checked.has(condition) : false
  }
  const errors: DraftError[] =
    serverErrors ?? (attempted ? mirror(attempted).filter((error) => !unchecked(error)) : [])
  const errorsAt = (path: string, prefix = false) =>
    errors.filter((error) => (prefix ? error.path.startsWith(path) : error.path === path))
  const topErrors = errors.filter((error) => error.path === 'questions')

  // While a request is pending the buttons stay focusable and ignore a second press: disabling
  // them would drop the keyboard focus to the body.
  const busy = update.isPending || save.isPending || publish.isPending
  const submit = async (andPublish: boolean) => {
    if (busy) return
    const mode = andPublish ? 'publish' : 'save'
    setAttempted(mode)
    setChecked(new Set(state.rules.flatMap((rule) => rule.conditions)))
    setNotice(null)
    setServerErrors(null)
    const found = mirror(mode)
    if (found.length > 0) {
      // As on the login and the new survey, the focus goes to the first field with an error.
      focusAfterUpdate(found.map((error) => fieldId(error.path)))
      return
    }
    try {
      const trimmed = { title: details.title.trim(), description: details.description.trim() }
      if (trimmed.title !== survey.title || trimmed.description !== (survey.description ?? '')) {
        await update.mutateAsync(trimmed)
        setDetails(trimmed)
        await queryClient.invalidateQueries({ queryKey: ['survey', surveyId] })
      }
      const saved = await save.mutateAsync(toDraftDefinition(state))
      dispatch({ type: 'loaded', version: saved })
      await queryClient.invalidateQueries({ queryKey: ['surveys'] })
      if (!andPublish) {
        // What is saved is right: a question added afterwards is not wrong until the next attempt.
        setAttempted(null)
        setNotice('saved')
        announce(intl.formatMessage(announcements.saved))
        return
      }
      await publish.mutateAsync()
      navigate('/surveys')
    } catch (failure) {
      if (failure instanceof RequestFailed && failure.problem?.code === 'VALIDATION_ERROR') {
        const returned = failure.problem.errors ?? []
        setServerErrors(returned)
        focusAfterUpdate(returned.map((error) => fieldId(error.path)))
      } else if (failure instanceof RequestFailed && failure.status === 409) {
        setNotice('state')
      } else {
        setNotice('saveFailed')
      }
    }
  }

  const fieldErrors = (path: string) => {
    const found = errorsAt(path)
    return {
      id: fieldId(path),
      error: found.length > 0,
      helperText: found.length > 0 ? draftErrorMessage(intl, found[0]!) : undefined,
    }
  }
  return (
    <Stack spacing={3}>
      <Box>
        <ParentLink to="/surveys">
          <FormattedMessage id="app.nav.surveys" defaultMessage="My surveys" />
        </ParentLink>
        <Typography variant="h4" component="h1" lang={survey.language}>
          {survey.title}
        </Typography>
        <Typography color="textSecondary">
          <FormattedMessage
            id="editor.draftNumber"
            defaultMessage="Draft of version {number}"
            values={{ number: draft.number }}
          />
          {survey.publishedVersionNumber !== undefined && (
            <>
              {'. '}
              <FormattedMessage
                id="editor.supersedes"
                defaultMessage="Version {published} is published and keeps receiving responses; publishing this draft makes it version {number}."
                values={{ published: survey.publishedVersionNumber, number: draft.number }}
              />
            </>
          )}
        </Typography>
      </Box>
      <Stack
        spacing={2}
        component="section"
        aria-label={intl.formatMessage({
          id: 'editor.details',
          defaultMessage: 'Title and description',
        })}
      >
        <TextField
          label={intl.formatMessage({ id: 'survey.field.title', defaultMessage: 'Title' })}
          required
          value={details.title}
          onChange={(event) => {
            setServerErrors(null)
            setNotice(null)
            setDetails({ ...details, title: event.target.value })
          }}
          {...fieldErrors('title')}
        />
        <TextField
          label={intl.formatMessage({
            id: 'survey.field.description',
            defaultMessage: 'Description',
          })}
          multiline
          minRows={2}
          value={details.description}
          onChange={(event) => {
            setServerErrors(null)
            setNotice(null)
            setDetails({ ...details, description: event.target.value })
          }}
          {...fieldErrors('description')}
        />
      </Stack>
      {notice && (
        <Alert
          severity={notice === 'saved' ? 'success' : 'error'}
          role={notice === 'saved' ? 'status' : 'alert'}
          onClose={() => setNotice(null)}
        >
          {notice === 'saved' && <FormattedMessage {...announcements.saved} />}
          {notice === 'saveFailed' && (
            <FormattedMessage
              id="editor.saveFailed"
              defaultMessage="The draft could not be saved."
            />
          )}
          {notice === 'state' && (
            <FormattedMessage
              id="surveys.error.state"
              defaultMessage="The survey does not allow that action in its current state."
            />
          )}
        </Alert>
      )}
      {errors.length > 0 && (
        <Alert severity="error" role="alert">
          {topErrors.length > 0
            ? draftErrorMessage(intl, topErrors[0]!)
            : intl.formatMessage(
                {
                  id: 'editor.fixErrors',
                  defaultMessage:
                    '{count, plural, one {# field needs} other {# fields need}} attention.',
                },
                { count: errors.length },
              )}
        </Alert>
      )}
      {state.questions.length === 0 && (
        <Typography color="textSecondary">
          <FormattedMessage id="editor.empty" defaultMessage="The draft has no questions yet." />
        </Typography>
      )}
      {state.questions.map((question, index) => (
        <QuestionEditor
          key={question.id}
          question={question}
          questions={state.questions}
          rules={state.rules}
          index={index}
          count={state.questions.length}
          errorsAt={errorsAt}
          onEdit={edit}
          onTouch={(condition) => setChecked((before) => new Set(before).add(condition))}
        />
      ))}
      <Box>
        <Button
          id={ADD_QUESTION_ID}
          variant="outlined"
          onClick={(event) => setAddMenu(event.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={addMenu ? true : undefined}
        >
          <FormattedMessage id="editor.addQuestion" defaultMessage="Add a question" />
        </Button>
        <Menu anchorEl={addMenu} open={Boolean(addMenu)} onClose={() => setAddMenu(null)}>
          {QUESTION_TYPES.map((type) => (
            <MenuItem
              key={type}
              onClick={() => {
                setAddMenu(null)
                edit({ type: 'addQuestion', questionType: type })
              }}
            >
              {typeLabel(intl, type)}
            </MenuItem>
          ))}
        </Menu>
      </Box>
      <Stack direction="row" spacing={2}>
        <Button variant="contained" aria-disabled={busy} onClick={() => void submit(false)}>
          <FormattedMessage id="editor.save" defaultMessage="Save the draft" />
        </Button>
        <Button variant="outlined" aria-disabled={busy} onClick={() => void submit(true)}>
          <FormattedMessage id="editor.publish" defaultMessage="Save and publish" />
        </Button>
      </Stack>
    </Stack>
  )
}

function BackToSurveys() {
  return (
    <Button component={Link} to="/surveys" color="inherit" size="small">
      <FormattedMessage id="app.nav.surveys" defaultMessage="My surveys" />
    </Button>
  )
}
