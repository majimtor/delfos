# Accessibility of the public pages

Audit of 2026-11-11 against WCAG 2.2 level AA, on the pages a visitor
reaches without an account: the landing page, the answer page, the wait
screen, the page for unknown routes and the login page, together with the
header and the language switch they share. The interface was audited in
Spanish, the primary language, and checked for parity in English.

## Method

- Automated: axe-core with the WCAG 2.0, 2.1 and 2.2 rules of levels A and AA
  runs on every page of the end-to-end path (`web/e2e/`), on every pull
  request, and fails the build on any violation; the landing and answer pages
  are checked in the dark colour scheme too, the manager's list and menu are
  checked at phone width, and a unit test keeps every text pair of the design
  tokens at 4.5:1 or more (ADR 0017).
- Manual: a keyboard-only pass (tab order, visible focus, activation with
  Enter and Space, no traps); a review of the accessibility tree in
  Chromium for the name, role and state of every control and for the live
  regions; 200 % zoom and reflow at 320 px wide; the reduced-motion
  preference; the document language and the page titles.
- Screen reader: a pass with VoiceOver on Safari on 2026-11-17, in Spanish,
  over the landing page, the answer page with its conditional questions and its
  errors, the recorded-response message, the login, the survey list, the
  results and the unknown route; it found nothing to fix. A second, longer
  pass on 2026-12-02 and 03 is described under Screen reader pass. NVDA has
  not been run.

## Findings and fixes

| Finding | Criterion | Fix |
| --- | --- | --- |
| The status chip of a draft showed white text on an orange of 3.2:1 | 1.4.3 | A darker warning colour in the theme, 5:1 |
| The document language was always Spanish, whatever the interface showed | 3.1.1 | A script loaded first by `index.html` sets the `lang` attribute from the stored preference or the browser language before the application runs, and the interface keeps it in step afterwards |
| Every page shared the title "Delfos" | 2.4.2 | A title per page: the survey, the results, the login, the list, the unknown route |
| No way to skip the header with the keyboard | 2.4.1 | A skip link as the first tab stop, visible when focused |
| After a navigation the focus stayed wherever it was | 2.4.3 | The focus moves to the main region on every route change |
| Hints and errors hung from the fieldset, which assistive technology does not read for the inputs | 1.3.1, 3.3.1, 3.3.2 | They are attached to the control itself; required and invalid states are exposed on it |
| The end labels of a scale ("Muy mal · Muy bien") were not associated with the scale | 1.3.1 | The scale group is described by them |
| Keyboard focus on buttons was only the default ripple | 2.4.7, 2.4.11 | A visible ring on every button-like control |
| The elapsed-time counter of the wait screen sat in a live region and was announced every three seconds | 4.1.3 | The title and the explanation are announced once; the counter is visual only |
| The required marker was glued to the question text in the accessible name | 1.3.1 | A space between them |
| Animations played regardless of the visitor's preference | 2.3.3 (AAA) | Reduced motion honoured for spinners and transitions |

## Verified and left as is

Landmarks (banner, main) and one first-level heading per page; labels on
the login fields; the language of the survey content marked on titles,
descriptions and questions; target sizes of at least 24 by 24 pixels;
status messages for loading, for a recorded response and for a closed
survey; errors identified by text, never by colour alone; no time limits
and no keyboard traps; 200 % zoom without loss of content; reflow at 320 px
(the manager's survey table scrolls horizontally, which the criterion
allows for data tables).

## Known limits

- A scale question is a row of buttons: operable with Tab and Enter, with one
  stop per value where a radio group would offer one. Kept: the VoiceOver pass
  found nothing confusing in it.
- The manager pages (survey list, results, the new-survey form and the
  draft editor) get the automated checks on every pull request and the
  shared fixes. The editor had its own pass on 2026-11-12, with the rules
  editor in: every control labelled; questions, options and conditions
  move or go with named buttons rather than drag and drop; each question
  is a region, its visibility a group and each condition a group, so the
  tree reads as the page looks; the selects open and choose with the
  keyboard (the end-to-end path picks an option that way). Left as is: the
  selects are custom comboboxes that announce their value as text, and a
  condition row wraps onto several lines below tablet width.

## Screen reader pass

A second pass with VoiceOver, on Safari 26.1 and macOS 26.1, on 2026-12-02 and
03, in Spanish, against a local instance served over HTTPS (the compose stack
behind a TLS proxy with the routes of `deploy/Caddyfile`) with the demo data.
It went further than the first one: the manager and administrator pages were
heard too, step by step, as a listener who cannot see the screen would use
them.

- As a visitor: the landing page; the sample survey with its conditional
  question, its hints and its errors, sent empty and sent complete; the survey
  that does not exist; the invitation-only survey without a link and with a
  used one; the login with wrong and right credentials.
- As a manager: the survey list in its table and compact layouts, with new
  version, publish and close; the editor, with a question of each type, its
  options, a visibility rule and its conditions, saving with and without
  errors, and publishing; the results, their scope and the text answers.
- As an administrator: the invitations of an invited survey (a batch, copying
  the links, revoking one); the accounts (creating one, a wrong form, disabling
  one); the wait screen while the API starts; a private route without a
  session.

### What it found and what changed

| Heard | Fix |
| --- | --- |
| Eleven rows of identical "Publish", "Close" and "New version" buttons, and three identical "Revoke" buttons | Every action names its survey or its invitation number; the public link says that it opens in a new tab |
| Tables and groups named with identifiers ("surveys", "accounts", "scope") | Translated names |
| The close button of every alert said "Close" in the Spanish interface | The texts of the component library follow the interface language |
| Error and refusal states without a heading, in a tab still titled "Delfos" | A heading and a title for each of them |
| Confirmations in silence: a sent response, a saved draft, a published or closed survey, a created or disabled account, a revoked invitation, a copied link, a question added or removed, the scope of the results. The focus fell to the start of the page | One live region for the application that every page writes to; the main region carries the page's title, so a change of route reads it |
| The links of a new batch of invitations could not be reached: a status region swallowed their buttons | A plain section whose heading takes the focus, with the count announced |
| After publish, close, revoke, disable or removing a question the focus was on the body, and the button pressed had gone | The focus moves to the state of the row, or to the question before, once the screen shows the change |
| "Show the answers" disappeared under the cursor; the scope buttons were remounted | The button stays, expanded, and becomes "Hide the answers"; the results stay on screen while the other scope loads |
| A draft saved with errors kept the focus on the button | The first field with an error takes it, as the login and the new survey already did |
| Each error of the public survey read twice; after sending an empty form, one "This question is required." out of three, with nothing saying where | Each error once; a summary with the number of questions that need attention; the focus on the first question with an error |
| Ticking "Shown only when…" in the editor said at once "2 fields need attention." with the empty value already wrong | The value of a new condition is checked once the cursor leaves it, or on save |
| The accounts form read "invalid data" with the same hint as always | The hint becomes the specific error while the field is wrong |
| Safari did not keep the session cookie over `http://localhost`, which blocked the manager flows until the instance ran over HTTPS | A note in the README |

### Behaviours of the reader or the browser, verified and left as they are

- "Clickable" after every label and on the status chips: Safari adds it to
  elements with a click handler or a pointer cursor, which is usual with the
  component library.
- The name of a public question is heard three times ("… (required), group",
  the legend, "… radio group") and "(required)" twice: a fieldset, its legend
  and a radio group labelled by the same legend. The structure is correct;
  it is verbose.
- The end labels of a scale ("Muy mal · Muy bien") are read after the group
  rather than inside it; the group is described by them, as the findings table
  records.
- A disabled item of the compact menu ("Signed in as …") is skipped when
  arrowing through it: VoiceOver skips disabled items.
- VoiceOver's generic help on the selects ("You are on a combo box…"), the
  autofill menu, "visited" on links and the position of the text cursor are
  the browser's and the reader's.
- The skip link, activated through VoiceOver, leaves the focus on the body;
  activated with a click it focuses the main region. A screen reader user
  moves by landmarks; the link is for keyboard users.

### A second listen, after the changes

A shorter listen on 2026-12-08, with the same reader, browser and instance,
went through the same list to confirm the fixes. Everything in the table above
was heard as described. Six things were left, and changed:

| Heard | Fix |
| --- | --- |
| "Announcements" before every confirmation, and again when the region emptied a while later | The region has no name and is not atomic: only the message is read, and its emptying is silent |
| Now and then a confirmation was lost when it landed together with a move of the focus (a question added, a survey published) | The region writes the message once the focus has been still for half a second, and after two seconds at most |
| After sending the public survey empty, the summary of how many questions need attention was not heard: the errors of the questions and the move of the focus cut it off | The summary is read through the live region once the focus has settled; the visible summary is no longer a live alert of its own |
| While a draft, the results or the invitations loaded, the main region had no name; the landing page's never had one | "Draft", "Results" or "Invitations" name the region until the survey's title arrives; the landing's is "Home", with the tab still "Delfos" |
| "Save the draft", "Create the account", "Create invitations", "Log in" and "Create and edit the questions" were disabled while their request ran, which dropped the focus to the body | The button stays focusable, says that it is pending and ignores a second press |
| After a draft was saved, a question added next was already marked as wrong | A successful save closes the attempt; the new question is checked at the next one |

Not covered: other readers and browsers (NVDA has not been run), the dark
scheme (visual only), the mobile application and the API.

## How to repeat it

The automated part is the end-to-end path (see the README). The manual
part is the list under Method, in the order given, with the keyboard only
and the browser's accessibility panel open.

The screen reader part is the list of flows under Screen reader pass, with
VoiceOver on Safari over an instance served with HTTPS (see the note on Safari
and the session cookie in the README).
