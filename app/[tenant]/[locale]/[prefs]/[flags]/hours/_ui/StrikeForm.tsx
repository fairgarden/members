'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@fairgarden/design/forms/field'
import { Form, FormActions } from '@fairgarden/design/forms/form'
import { Input } from '@fairgarden/design/forms/input'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LONGEST_REASON } from '@fairgarden/members/lib/hours-written'
import { draftOf, keepDraft } from '@fairgarden/members/lib/ui/drafts'
import { goToBox } from '@fairgarden/members/lib/ui/go-to-box'
import { Section } from '@fairgarden/members/lib/ui/Page'
import { useSending } from '@fairgarden/members/lib/ui/sending'
import type { StrikeState } from '../actions'
import { LocaleHours } from '../_locales'
import { HoursRefused } from './HoursRefused'
import styles from './hours.module.css'

/** Have another member's entry count for nothing, with a reason: they read it, and so does whoever may let people in. */
export function StrikeForm({ action, entry, whose, drawn, isOver = false, signIn, again }: { action: (state: StrikeState, form: FormData) => Promise<StrikeState>; entry: string; whose: string | null; /** How the entry stood as it was read. */ drawn: string; /** There is nothing to strike any more, as for `HoursForm`. */ isOver?: boolean; signIn: string; again: string }) {
  const { state, came, isFirst, submit, onSubmit, pending } = useSending<StrikeState>(action)
  const form = useRef<HTMLFormElement>(null)
  const refusal = useRef<HTMLDivElement>(null)
  const key = `${whose} strike ${entry}`
  const [because] = useState(() => came.because ?? draftOf<string>(key) ?? '')
  // Once they have been told that it was changed, it is the entry as it is now that they have before them. Not before: it can change under them.
  const [read, setRead] = useState(came.drawn || drawn)
  const [settled, setSettled] = useState(state)
  if (state !== settled) {
    setSettled(state)
    if (state.drawn) setRead(state.drawn)
  }
  const remember = useCallback(() => {
    if (form.current === null || whose === null) return
    keepDraft(key, String(new FormData(form.current).get('because') ?? '') || undefined)
  }, [key, whose])
  // As the page's JavaScript arrives, and once it was not taken.
  useEffect(remember, [remember, state])

  const question = useText(LocaleHours.StrikeReason)
  const says = { missing: useText(LocaleHours.ReasonMissing), 'too-long': useText(Locale.TooLong, { box: question, most: LONGEST_REASON }) }
  const wrong = state.error === 'wrong' && state.wrong ? says[state.wrong] : undefined
  // The same from one drawing to the next, or what is said of the box comes back as somebody types in it.
  const errors = useMemo(() => (wrong ? { because: wrong } : undefined), [wrong])
  const told = useRef(came.at)
  useEffect(() => {
    if (state.at === undefined || told.current === state.at) return undefined
    told.current = state.at
    if (state.error === 'wrong') return goToBox(form.current, 'because')
    refusal.current?.scrollIntoView({ block: 'nearest' })
    return undefined
  }, [state])

  const error = state.error ?? (whose === null ? 'signed-out' : undefined)
  const refused = error ? <HoursRefused error={error} isRead={isFirst || error !== 'wrong'} says={error === 'changed' ? <LocaleHours.ChangedByThem /> : wrong} signIn={signIn} again={again} /> : null
  if (isOver && !came.error) return null
  return (
    <Section title={<LocaleHours.IsWrong />}>
      <Form
        ref={form}
        errors={errors}
        action={submit}
        onSubmit={(event) => {
          // Taken, they are on their way to the entry as it is then, and there is nothing to come back to.
          keepDraft(key, undefined)
          onSubmit(event)
        }}
        onChange={() => setTimeout(remember)}
        busy={pending}
      >
        <input type="hidden" name="whose" value={(isFirst && came.whose) || whose || ''} autoComplete="off" />
        <input type="hidden" name="drawn" value={read} autoComplete="off" />
        {isFirst ? refused : null}
        <Field name="because">
          <FieldLabel>{question}</FieldLabel>
          <Input multiline rows={2} limit={LONGEST_REASON} defaultValue={because} autoFocus={isFirst && came.error === 'wrong'} />
          <FieldDescription>
            <LocaleHours.StrikeNote />
          </FieldDescription>
          <FieldError />
        </Field>
        <FormActions>
          <Button type="submit">
            <LocaleHours.Strike />
          </Button>
        </FormActions>
        {isFirst || !refused ? null : (
          <div ref={refusal} key={state.at} className={styles.refused}>
            {refused}
          </div>
        )}
      </Form>
    </Section>
  )
}
