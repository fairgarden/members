'use client'

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Field, FieldDescription, FieldError, FieldLabel } from '@fairgarden/design/forms/field'
import { Form, FormActions } from '@fairgarden/design/forms/form'
import { Input } from '@fairgarden/design/forms/input'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LONGEST_LINE, REMINDER_WORDS, type ReminderAbout, type ReminderWords } from '@fairgarden/members/lib/reminder-written'
import { Choices } from '@fairgarden/members/lib/ui/Choices'
import { goToBox } from '@fairgarden/members/lib/ui/go-to-box'
import { useKept } from '@fairgarden/members/lib/ui/kept'
import { Note } from '@fairgarden/members/lib/ui/Page'
import { Refused } from '@fairgarden/members/lib/ui/Refused'
import { useScripted } from '@fairgarden/members/lib/ui/scripted'
import { useSending } from '@fairgarden/members/lib/ui/sending'
import type { RemindState } from '../actions'
import { LocaleReminders } from '../_locales'

/** The first box to look at again. */
const firstIn = ({ wrong }: RemindState) => (wrong?.to ? 'to' : wrong?.line ? 'line' : undefined)

/** Whom to remind, in which words, and a line of one's own. Nobody is picked to begin with. */
export function RemindForm({ action, about, whose, says, isEmailed, notes, people, signIn, again }: { action: (state: RemindState, form: FormData) => Promise<RemindState>; about: ReminderAbout; whose: string; /** What each of the words to pick says. */ says: Record<ReminderWords, ReactNode>; /** Whether it goes by email as well. */ isEmailed: boolean; /** What there is to know before picking any. */ notes: readonly ReactNode[]; people: readonly { id: string; name: string | null; /** When, where that was within the month. */ reminded: string | null }[]; signIn: string; again: string }) {
  const { state, came, isFirst, submit, onSubmit, pending } = useSending<RemindState>(action)
  const { form, first, remember, forget } = useKept(`${whose} reminds ${about}`, { to: came.typed?.to ?? [], words: [came.typed?.words || REMINDER_WORDS[0]], line: [came.typed?.line ?? ''].filter(Boolean) }, state as { saved?: true })
  const scripted = useScripted()
  const line = useText(LocaleReminders.YourLine)
  const tooLong = useText(Locale.TooLong, { box: line, most: LONGEST_LINE })
  const wrong = state.wrong?.line && tooLong
  const errors = useMemo(() => (wrong ? { line: wrong } : undefined), [wrong])
  const told = useRef(came.at)
  const [drawnAt] = useState(came.at)
  useEffect(() => {
    if (state.at === undefined || told.current === state.at) return undefined
    told.current = state.at
    return goToBox(form.current, firstIn(state))
  }, [state, form])
  // Without JavaScript the page is drawn anew, and opens there.
  const opensAt = isFirst ? firstIn(state) : undefined
  const { error } = state
  const [open, had] = [people.filter(({ reminded }) => reminded === null), people.filter(({ reminded }) => reminded !== null)]
  const named = (name: string | null) => (name === null ? <Locale.NoName /> : <bdi>{name}</bdi>)
  const missing = state.wrong?.to ? <LocaleReminders.ChooseSomebody /> : undefined
  return (
    <Form
      ref={form}
      // As in `KeptForm`: a line for one person is not for the next at this browser.
      autoComplete={scripted ? 'off' : undefined}
      errors={errors}
      action={submit}
      onSubmit={(event) => {
        forget()
        onSubmit(event)
      }}
      onChange={remember}
      busy={pending}
    >
      {state.sent === undefined ? null : <Alert key={state.at ?? drawnAt} status="success" statusLabel={<Locale.StatusSuccess />} title={<LocaleReminders.RemindersSent count={state.sent} />} />}
      <input type="hidden" name="whose" value={(isFirst && came.whose) || whose} autoComplete="off" />
      {open.length > 0 ? (
        <Choices id="remind-to" name="to" kind="several" laid="paired" asks={<LocaleReminders.Whom />} note={notes.length > 0 ? notes.map((one, at) => <Fragment key={at}>{at > 0 ? ' ' : null}{one}</Fragment>) : undefined} needs={missing} opens={opensAt === 'to'} chosen={first.to} choices={open.map(({ id, name }) => ({ value: id, label: named(name) }))} />
      ) : (
        <Note>
          <LocaleReminders.NobodyToRemind />
        </Note>
      )}
      {had.length > 0 ? (
        <Note>
          <LocaleReminders.OnceAMonth />{' '}
          {had.map(({ id, name, reminded }, index) => (
            <span key={id}>
              {index > 0 ? ' · ' : null}
              {named(name)} ({reminded})
            </span>
          ))}
        </Note>
      ) : null}
      {open.length > 0 ? (
        <>
          <Choices id="remind-words" name="words" kind="one" asks={<LocaleReminders.WhichWords />} chosen={[first.words[0]]} choices={REMINDER_WORDS.map((one) => ({ value: one, label: says[one] }))} />
          <Field name="line">
            <FieldLabel>{line}</FieldLabel>
            <Input defaultValue={first.line[0] ?? ''} autoFocus={opensAt === 'line'} />
            <FieldDescription>
              <LocaleReminders.YourLineNote />
              {isEmailed ? (
                <>
                  {' '}
                  <LocaleReminders.YourLineEmailed />
                </>
              ) : null}
            </FieldDescription>
            <FieldError />
          </Field>
          <FormActions>
            <Button type="submit">
              <Locale.SendReminder />
            </Button>
          </FormActions>
        </>
      ) : null}
      {error ? <Refused key={state.at} error={error} isRead={isFirst || firstIn(state) === undefined} says={missing ?? wrong} signIn={signIn} again={again} /> : null}
    </Form>
  )
}
