'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@fairgarden/design/forms/field'
import { Form, FormActions } from '@fairgarden/design/forms/form'
import { Input } from '@fairgarden/design/forms/input'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LONGEST_REASON } from '@fairgarden/members/lib/hours-written'
import type { Member } from '@fairgarden/members/lib/members'
import { Choices } from '@fairgarden/members/lib/ui/Choices'
import { goToBox } from '@fairgarden/members/lib/ui/go-to-box'
import { useKept } from '@fairgarden/members/lib/ui/kept'
import { Refused } from '@fairgarden/members/lib/ui/Refused'
import { useSending } from '@fairgarden/members/lib/ui/sending'
import type { ChangeState } from '../actions'
import { LocaleStatus } from '../_locales'
import styles from './status.module.css'

/** How a membership stands and which committees somebody is on, and why it changes: all of it in one form, and in one line of what changed. */
export function ChangeForm({ action, name, whose, status, on, committees, left, noted, drawn, signIn, again }: { action: (state: ChangeState, form: FormData) => Promise<ChangeState>; /** Whose it is about. */ name: string; whose: string | null; status: Member['status'] | ''; /** The committees they are on. */ on: readonly string[]; /** Those there are. */ committees: readonly { id: string; name: string; /** What being on it lets somebody do here. */ note?: ReactNode }[]; /** Which are not to be picked, and why. */ left?: ReactNode; /** What was said of them, as `saidOf` has it. */ noted: string; drawn: string; signIn: string; again: string }) {
  const { state, came, isFirst, submit, onSubmit, pending } = useSending<ChangeState>(action)
  const from = came.typed ?? { status, committees: [...on], because: '' }
  const { form, first, remember, forget } = useKept(whose && `${whose} changes ${name}`, { status: [from.status].filter(Boolean) as string[], committees: from.committees, because: [from.because].filter(Boolean) }, state as { saved?: true })
  const [typed] = useState(() => came.typed ?? { status: first.status[0] ?? '', committees: first.committees, because: first.because[0] ?? '' })
  // Once they have been told that somebody else changed it, it is as it is now that they change it. Not before.
  const [read, setRead] = useState(came.drawn || drawn)
  const [settled, setSettled] = useState(state)
  if (state !== settled) {
    setSettled(state)
    if (state.error === 'changed' && state.drawn) setRead(state.drawn)
  }
  const question = useText(LocaleStatus.Why)
  const ofBecause = { missing: useText(LocaleStatus.WhyMissing), 'too-long': useText(Locale.TooLong, { box: question, most: LONGEST_REASON }) }
  const wrong = state.wrong?.because && ofBecause[state.wrong.because]
  const errors = useMemo(() => (wrong ? { because: wrong } : undefined), [wrong])
  const told = useRef(came.at)
  useEffect(() => {
    if (state.at === undefined || told.current === state.at) return undefined
    told.current = state.at
    return state.error === 'wrong' ? goToBox(form.current, 'because') : undefined
  }, [state, form])
  const error = state.error ?? (whose === null ? 'signed-out' : undefined)
  return (
    <Form
      ref={form}
      errors={errors}
      action={submit}
      onSubmit={(event) => {
        // Taken, they are on their way to the member's page.
        forget()
        onSubmit(event)
      }}
      onChange={remember}
      busy={pending}
    >
      <input type="hidden" name="whose" value={(isFirst && came.whose) || whose || ''} autoComplete="off" />
      <input type="hidden" name="drawn" value={read} autoComplete="off" />
      <input type="hidden" name="noted" value={noted} autoComplete="off" />
      <Choices
        id="member-status"
        name="status"
        kind="one"
        asks={<Locale.MembershipStatus />}
        chosen={[typed.status]}
        choices={[
          { value: 'active', label: <Locale.MemberStatusActive gender="other" /> },
          { value: 'probationary', label: <Locale.MemberStatusProbationary /> },
          { value: 'lapsed', label: <Locale.MemberStatusLapsed />, note: <LocaleStatus.OnHoldNote /> },
          { value: 'suspended', label: <Locale.MemberStatusSuspended gender="other" />, note: <LocaleStatus.OnHoldNote /> },
        ]}
      />
      {committees.length > 0 ? <Choices id="member-committees" name="committees" kind="several" laid="paired" asks={<Locale.Committees />} note={left} chosen={typed.committees} choices={committees.map((one) => ({ value: one.id, label: <bdi>{one.name}</bdi>, note: one.note }))} /> : null}
      <Field name="because">
        <FieldLabel>{question}</FieldLabel>
        <Input multiline rows={2} limit={LONGEST_REASON} defaultValue={typed.because} autoFocus={isFirst && came.error === 'wrong'} />
        <FieldDescription>
          <LocaleStatus.WhyNote />
        </FieldDescription>
        <FieldError />
      </Field>
      <FormActions>
        <Button type="submit" variant="solid">
          <LocaleStatus.SaveChange />
        </Button>
      </FormActions>
      {error ? (
        <div key={state.at} className={styles.refused}>
          <Refused error={error === 'own' ? 'wrong' : error} isRead={isFirst || error !== 'wrong'} says={error === 'changed' ? <LocaleStatus.ChangedSince /> : error === 'own' ? <LocaleStatus.NotYourOwn /> : wrong} signIn={signIn} again={again} />
        </div>
      ) : null}
    </Form>
  )
}
