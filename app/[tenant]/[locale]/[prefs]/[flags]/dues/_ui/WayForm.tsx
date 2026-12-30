'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Form, FormActions } from '@fairgarden/design/forms/form'
import { clockHere } from '@fairgarden/members/lib/hours-written'
import { Choices, type Choice } from '@fairgarden/members/lib/ui/Choices'
import { goToBox } from '@fairgarden/members/lib/ui/go-to-box'
import { useKept } from '@fairgarden/members/lib/ui/kept'
import { Refused } from '@fairgarden/members/lib/ui/Refused'
import { useSending } from '@fairgarden/members/lib/ui/sending'
import type { WayState } from '../actions'
import { LocaleDues } from '../_locales'
import { Taken } from './Taken'
import styles from './dues.module.css'

/** Pick one of the ways there are to pay: a member theirs, or whoever keeps the record a member's. */
export function WayForm({ action, name, year, locale, whose, way, drawn, instead, asks, choices, signIn, again }: { action: (state: WayState, form: FormData) => Promise<WayState>; /** What tells it from the form of another member, or year. */ name: string; year: number; locale: string; whose: string | null; /** The one they pay by now, picked or not. */ way: string; /** The one that was picked. */ drawn: string; /** What is there once it is not theirs to change any more: with why, for somebody who was just about to. */ instead?: ReactNode; asks: ReactNode; choices: readonly Choice[]; signIn: string; again: string }) {
  const { state, came, isFirst, submit, onSubmit, pending } = useSending<WayState>(action, { prepare: (form) => form.set('now', clockHere()) })
  const { form, first, remember, forget } = useKept(whose && `${whose} way ${name}`, { way: [came.way || way].filter(Boolean) }, state)
  const told = useRef(came.at)
  const [picked] = useState(first.way)
  useEffect(() => {
    if (state.at === undefined || told.current === state.at) return undefined
    told.current = state.at
    return state.error === 'wrong' ? goToBox(form.current, 'way') : undefined
  }, [state, form])
  const error = state.error ?? (whose === null ? 'signed-out' : undefined)
  const missing = state.error === 'wrong' ? <LocaleDues.WayMissing /> : undefined
  if (instead)
    return (
      <>
        {instead}
        {state.error === 'recorded' ? (
          <div key={state.at} className={styles.refused}>
            <Refused error="wrong" says={<LocaleDues.WayRecorded />} signIn={signIn} again={again} />
          </div>
        ) : null}
      </>
    )
  return (
    <Form
      ref={form}
      action={submit}
      onSubmit={(event) => {
        forget()
        onSubmit(event)
      }}
      onChange={remember}
      busy={pending}
    >
      <input type="hidden" name="whose" value={(isFirst && came.whose) || whose || ''} autoComplete="off" />
      <input type="hidden" name="drawn" value={state.saved && state.year === year ? state.drawn : drawn} autoComplete="off" />
      <Choices id="dues-way" name="way" kind="one" asks={asks} needs={missing} opens={isFirst && missing !== undefined} chosen={picked} choices={choices} />
      <FormActions>
        <Button type="submit">
          <LocaleDues.ChooseWay />
        </Button>
      </FormActions>
      {error ? (
        <div key={state.at} className={styles.refused}>
          <Refused error={error === 'recorded' ? 'wrong' : error} isRead={isFirst || error !== 'wrong'} says={error === 'recorded' ? <LocaleDues.WayRecorded /> : missing} signIn={signIn} again={again} />
        </div>
      ) : state.saved ? (
        <Taken key={state.at} year={state.year} shown={year} locale={locale} />
      ) : null}
    </Form>
  )
}
