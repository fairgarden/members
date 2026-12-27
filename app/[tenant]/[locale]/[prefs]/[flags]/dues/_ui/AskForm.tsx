'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@fairgarden/design/forms/field'
import { Form, FormActions } from '@fairgarden/design/forms/form'
import { Input } from '@fairgarden/design/forms/input'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LONGEST_ASK } from '@fairgarden/members/lib/dues-written'
import { goToBox } from '@fairgarden/members/lib/ui/go-to-box'
import { useKept } from '@fairgarden/members/lib/ui/kept'
import { Refused } from '@fairgarden/members/lib/ui/Refused'
import { useSending } from '@fairgarden/members/lib/ui/sending'
import type { AskState } from '../actions'
import { LocaleDues } from '../_locales'
import { Taken } from './Taken'
import styles from './dues.module.css'

/** Ask for another arrangement, or say it another way: a few words, for whoever keeps the record alone. */
export function AskForm({ action, year, locale, whose, words, relief, signIn, again }: { action: (state: AskState, form: FormData) => Promise<AskState>; year: number; locale: string; whose: string | null; /** What they asked before. */ words: string; /** What the documents say of it. */ relief: ReactNode; signIn: string; again: string }) {
  const { state, came, isFirst, submit, onSubmit, pending } = useSending<AskState>(action)
  const { form, first, remember, forget } = useKept(whose && `${whose} dues ask`, { words: [came.words ?? words].filter(Boolean) }, state)
  const [written] = useState(came.words ?? first.words[0] ?? '')
  const question = useText(LocaleDues.WhatWouldHelp)
  const says = { missing: useText(LocaleDues.AskMissing), 'too-long': useText(Locale.TooLong, { box: question, most: LONGEST_ASK }) }
  const wrong = state.wrong && says[state.wrong]
  const errors = useMemo(() => (wrong ? { words: wrong } : undefined), [wrong])
  const told = useRef(came.at)
  useEffect(() => {
    if (state.at === undefined || told.current === state.at) return undefined
    told.current = state.at
    return state.error === 'wrong' ? goToBox(form.current, 'words') : undefined
  }, [state, form])
  const error = state.error ?? (whose === null ? 'signed-out' : undefined)
  return (
    <Form
      ref={form}
      errors={errors}
      action={submit}
      onSubmit={(event) => {
        forget()
        onSubmit(event)
      }}
      onChange={remember}
      busy={pending}
    >
      <input type="hidden" name="whose" value={(isFirst && came.whose) || whose || ''} autoComplete="off" />
      {relief}
      <Field name="words">
        <FieldLabel>{question}</FieldLabel>
        <Input multiline rows={3} limit={LONGEST_ASK} defaultValue={written} autoFocus={isFirst && came.error === 'wrong'} />
        <FieldDescription>
          <LocaleDues.OnlyKeepers />
        </FieldDescription>
        <FieldError />
      </Field>
      <FormActions>
        <Button type="submit">
          <LocaleDues.Ask />
        </Button>
      </FormActions>
      {error ? (
        <div key={state.at} className={styles.refused}>
          <Refused error={error} isRead={isFirst || error !== 'wrong'} says={wrong} signIn={signIn} again={again} />
        </div>
      ) : state.saved ? (
        <Taken key={state.at} year={state.year} shown={year} locale={locale} />
      ) : null}
    </Form>
  )
}
