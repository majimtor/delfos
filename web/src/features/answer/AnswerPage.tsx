import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useMemo, useState } from 'react'
import { FormattedMessage, defineMessages, useIntl, type MessageDescriptor } from 'react-intl'
import { useParams, useSearchParams } from 'react-router'
import { api } from '../../api/client'
import { useFocusAfterUpdate } from '../../app/useFocusAfterUpdate'
import { usePageTitle } from '../../app/usePageTitle'
import type { PublicSurvey, Question } from '../../api/types'
import { useAnnounce } from '../../components/announce'
import { PageState } from '../../components/PageState'
import {
  answersToSend,
  attributeErrors,
  type Answers,
  type AnswerValue,
  type QuestionError,
} from './answers'
import { questionGroupId } from './ids'
import { QuestionField } from './QuestionField'
import { useEvaluation } from './useEvaluation'

type Refusal = 'INVITATION_REQUIRED' | 'INVITATION_INVALID' | 'INVITATION_USED'

const REFUSALS: Refusal[] = ['INVITATION_REQUIRED', 'INVITATION_INVALID', 'INVITATION_USED']

export function AnswerPage() {
  const intl = useIntl()
  const { publicId = '' } = useParams()
  const [params] = useSearchParams()
  // The invitation travels in the link the respondent received; an anonymous survey ignores it.
  const invitation = params.get('invitation') ?? undefined
  const survey = useQuery({
    queryKey: ['public-survey', publicId, invitation],
    queryFn: async () => {
      const { data, error, response } = await api.GET('/public/surveys/{publicId}', {
        params: { path: { publicId }, query: invitation ? { invitation } : undefined },
      })
      if (response.status === 404) return null
      if (error && REFUSALS.includes(error.code as Refusal)) return error.code as Refusal
      if (!data) throw new Error(`unexpected status ${response.status}`)
      return data
    },
  })
  usePageTitle(typeof survey.data === 'object' && survey.data ? survey.data.title : null)

  if (survey.isPending) {
    return (
      <Box role="status" aria-live="polite" sx={{ py: 4, textAlign: 'center' }}>
        <CircularProgress aria-hidden />
        <Typography sx={{ mt: 2 }}>
          <FormattedMessage id="answer.loading" defaultMessage="Loading the survey" />
        </Typography>
      </Box>
    )
  }
  if (survey.isError) {
    return (
      <PageState
        title={intl.formatMessage({
          id: 'answer.unavailable',
          defaultMessage: 'Survey unavailable',
        })}
        severity="error"
      >
        <FormattedMessage id="answer.failed" defaultMessage="The survey could not be loaded." />
      </PageState>
    )
  }
  if (survey.data === null) {
    return (
      <PageState
        title={intl.formatMessage({
          id: 'answer.notFound.title',
          defaultMessage: 'Survey not found',
        })}
        severity="warning"
      >
        <FormattedMessage id="answer.notFound" defaultMessage="This survey does not exist." />
      </PageState>
    )
  }
  if (typeof survey.data === 'string') return <InvitationRefused code={survey.data} />
  return <SurveyForm publicId={publicId} survey={survey.data} invitation={invitation} />
}

const refusalTitles = defineMessages({
  INVITATION_REQUIRED: {
    id: 'answer.invitation.required.title',
    defaultMessage: 'Invitation required',
  },
  INVITATION_INVALID: {
    id: 'answer.invitation.invalid.title',
    defaultMessage: 'Invitation not valid',
  },
  INVITATION_USED: {
    id: 'answer.invitation.used.title',
    defaultMessage: 'Invitation already used',
  },
})

const thanks = defineMessages({
  title: { id: 'answer.thanks.title', defaultMessage: 'Thank you' },
  body: { id: 'answer.thanks.body', defaultMessage: 'Your response has been recorded.' },
})

const summary: Record<'fixErrors', MessageDescriptor> = defineMessages({
  fixErrors: {
    id: 'answer.fixErrors',
    defaultMessage: '{count, plural, one {# question needs} other {# questions need}} attention.',
  },
})

function InvitationRefused({ code }: { code: Refusal }) {
  const intl = useIntl()
  return (
    <PageState
      title={intl.formatMessage(refusalTitles[code])}
      severity={code === 'INVITATION_REQUIRED' ? 'info' : 'warning'}
    >
      {code === 'INVITATION_REQUIRED' && (
        <FormattedMessage
          id="answer.invitation.required"
          defaultMessage="This survey is answered by invitation: open the link you received."
        />
      )}
      {code === 'INVITATION_INVALID' && (
        <FormattedMessage
          id="answer.invitation.invalid"
          defaultMessage="This invitation is not valid for this survey."
        />
      )}
      {code === 'INVITATION_USED' && (
        <FormattedMessage
          id="answer.invitation.used"
          defaultMessage="This invitation has already been used."
        />
      )}
    </PageState>
  )
}

interface FormProps {
  publicId: string
  survey: PublicSurvey
  invitation: string | undefined
}

function SurveyForm({ publicId, survey, invitation }: FormProps) {
  const intl = useIntl()
  const announce = useAnnounce()
  const focusAfterUpdate = useFocusAfterUpdate()
  const questions: Question[] = useMemo(() => survey.version.questions, [survey])
  const [answers, setAnswers] = useState<Answers>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitErrors, setSubmitErrors] = useState<QuestionError[]>([])
  const [outcome, setOutcome] = useState<'idle' | 'done' | 'closed' | 'used' | 'failed'>('idle')
  const evaluation = useEvaluation(publicId, survey.version.number, questions, answers, invitation)

  const onChange = useCallback((key: string, value: AnswerValue) => {
    setSubmitErrors([])
    setAnswers((previous) => ({ ...previous, [key]: value }))
  }, [])

  const submit = async () => {
    setSubmitting(true)
    const sent = answersToSend(questions, answers, evaluation.visible)
    const { data, error, response } = await api.POST('/public/surveys/{publicId}/responses', {
      params: { path: { publicId }, query: invitation ? { invitation } : undefined },
      body: { versionNumber: survey.version.number, answers: sent },
    })
    setSubmitting(false)
    if (data) {
      setOutcome('done')
      announce(intl.formatMessage(thanks.body))
      return
    }
    if (response.status === 400 && error?.errors) {
      const found = attributeErrors(error.errors, sent)
      setSubmitErrors(found)
      // As on the other forms, the focus goes to the first question with an error, in survey order.
      const flagged = new Set(found.map((item) => item.questionKey))
      focusAfterUpdate(
        questions
          .filter((question) => flagged.has(question.key))
          .map((question) => questionGroupId(question.key)),
      )
      // The summary is read through the live region, once the focus has settled on that question:
      // the alerts of the questions, which appear at the same time, would cut it off.
      const withErrors = new Set([...found, ...evaluation.errors].map((item) => item.questionKey))
      announce(
        intl.formatMessage(summary.fixErrors, {
          count: questions.filter((q) => evaluation.visible.has(q.key) && withErrors.has(q.key))
            .length,
        }),
      )
      return
    }
    if (error?.code === 'INVITATION_USED') {
      setOutcome('used')
      return
    }
    setOutcome(response.status === 409 ? 'closed' : 'failed')
  }

  if (outcome === 'used') return <InvitationRefused code="INVITATION_USED" />

  if (outcome === 'done') {
    return (
      <Stack spacing={2}>
        <Typography variant="h5" component="h1">
          <FormattedMessage {...thanks.title} />
        </Typography>
        <Typography>
          <FormattedMessage {...thanks.body} />
        </Typography>
      </Stack>
    )
  }

  // The evaluation and the submission report the same mistakes: each shows once per question.
  const errorsByKey = new Map<string, QuestionError[]>()
  for (const error of [...evaluation.errors, ...submitErrors]) {
    const known = errorsByKey.get(error.questionKey) ?? []
    if (known.some((item) => item.code === error.code)) continue
    errorsByKey.set(error.questionKey, [...known, error])
  }
  const missingFromSubmit = new Set(
    submitErrors.filter((e) => e.code === 'MISSING_REQUIRED_ANSWER').map((e) => e.questionKey),
  )
  const shown = questions.filter((question) => evaluation.visible.has(question.key))
  // After a submission with errors, a summary says how many questions need a look; it goes away
  // with the next change, like the errors it counts. It is not a live alert: the live region
  // announces it, after the alerts of the questions and the move of the focus.
  const attention =
    submitErrors.length > 0
      ? shown.filter((q) => errorsByKey.has(q.key) || missingFromSubmit.has(q.key)).length
      : 0
  const closed = !survey.acceptingResponses || outcome === 'closed'

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <Typography variant="h4" component="h1" gutterBottom lang={survey.language}>
        {survey.title}
      </Typography>
      {survey.description && (
        <Typography color="textSecondary" sx={{ mb: 3 }} lang={survey.language}>
          {survey.description}
        </Typography>
      )}
      {closed && (
        <Alert severity="info" sx={{ mb: 3 }}>
          <FormattedMessage
            id="answer.closed"
            defaultMessage="This survey is no longer accepting responses."
          />
        </Alert>
      )}
      {outcome === 'failed' && (
        <Alert severity="error" sx={{ mb: 3 }}>
          <FormattedMessage
            id="answer.submitFailed"
            defaultMessage="The response could not be sent. Try again."
          />
        </Alert>
      )}
      {attention > 0 && (
        <Alert severity="error" role="presentation" sx={{ mb: 3 }}>
          <FormattedMessage {...summary.fixErrors} values={{ count: attention }} />
        </Alert>
      )}
      <Box lang={survey.language}>
        {shown.map((question) => (
          <QuestionField
            key={question.key}
            question={question}
            value={answers[question.key]}
            errors={errorsByKey.get(question.key) ?? []}
            missing={missingFromSubmit.has(question.key)}
            onChange={(value) => onChange(question.key, value)}
          />
        ))}
      </Box>
      <Button
        type="submit"
        variant="contained"
        disabled={closed || submitting || evaluation.pending}
      >
        {submitting ? (
          <FormattedMessage id="answer.submitting" defaultMessage="Sending" />
        ) : (
          <FormattedMessage id="answer.submit" defaultMessage="Send my response" />
        )}
      </Button>
    </form>
  )
}
