import type { DraftQuestion } from './draft'

/** The id of the control that edits the value at a path of the draft, so that an error can send the focus to it. */
export const fieldId = (path: string) => `draft-${path.replace(/[^A-Za-z0-9]+/g, '-')}`

/** The id of the heading of a question: it names the section and takes the focus when a neighbour is removed. */
export const questionHeadingId = (question: DraftQuestion) => `${question.id}-heading`

/** The id of the button that adds a question, which takes the focus when the last question is removed. */
export const ADD_QUESTION_ID = 'add-question'
