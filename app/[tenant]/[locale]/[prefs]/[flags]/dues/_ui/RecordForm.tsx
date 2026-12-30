'use client'

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@fairgarden/design/forms/field'
import { Form, FormActions } from '@fairgarden/design/forms/form'
import { Input } from '@fairgarden/design/forms/input'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { asWords, LONGEST_AMOUNT, LONGEST_HOW, type DuesBox, type DuesWrong, type TypedDues } from '@fairgarden/members/lib/dues-written'
import { clockHere, FIRST_YEAR } from '@fairgarden/members/lib/hours-written'
import { Choices } from '@fairgarden/members/lib/ui/Choices'
import { Folded } from '@fairgarden/members/lib/ui/Folded'
import { goToBox } from '@fairgarden/members/lib/ui/go-to-box'
import { useKept } from '@fairgarden/members/lib/ui/kept'
import { Refused } from '@fairgarden/members/lib/ui/Refused'
import { useSending } from '@fairgarden/members/lib/ui/sending'
import type { DuesFormState } from '../actions'
import { LocaleDues } from '../_locales'
import { Taken } from './Taken'
import styles from './dues.module.css'

const NOTHING: TypedDues = { for: [], state: '', amount: '', day: '', how: '' }
const BOXES = ['for', 'state', 'amount', 'day', 'how'] as const satisfies DuesBox[]

/** The first box to look at again; where an amount can be read in more than one way, the question which it is. */
const firstIn = ({ error, wrong }: DuesFormState) => {
  const box = error === 'wrong' ? BOXES.find((one) => wrong?.[one]) : undefined
  return box === 'amount' && wrong?.amount === 'unsure' ? 'meant' : box
}

/** Record how a member's dues stand in a year, as whoever keeps that. */
export function RecordForm({ action, name, year, locale, whose, last, parts, drawn, signIn, again }: { action: (state: DuesFormState, form: FormData) => Promise<DuesFormState>; /** What tells it from the form of another member, or year. */ name: string; year: number; locale: string; whose: string | null; /** What is recorded now. */ last: TypedDues; /** The months it can be for, where they pay in parts, each with how it stands or what it comes to. */ parts: readonly { month: number; name: string; isSettled: boolean; isPaid: boolean; note: ReactNode }[]; drawn: number; signIn: string; again: string }) {
  const { state, came, isFirst, submit, onSubmit, pending } = useSending<DuesFormState>(action, { prepare: (form) => form.set('now', clockHere()) })
  // Each payment of a part is a record by itself. Once one is taken, the form is there for the next, with nothing of the last in it.
  const isNext = (one: DuesFormState) => one.saved === true && parts.length > 0
  const back = isNext(came) ? undefined : came.typed
  const from = back ?? last
  const { form, first, remember, forget } = useKept(whose && `${whose} dues ${name}`, { for: from.for, state: [from.state].filter(Boolean), amount: [from.amount].filter(Boolean), day: [from.day].filter(Boolean), how: [from.how].filter(Boolean) }, state)
  const [typed] = useState<TypedDues>(() => back ?? { for: first.for, state: first.state[0] ?? '', amount: first.amount[0] ?? '', day: first.day[0] ?? '', how: first.how[0] ?? '' })
  // Once they have been told that something else was recorded, it is that they have before them. Not before: it can come under them.
  const [read, setRead] = useState({ year: came.year ?? year, nth: came.drawn ?? drawn })
  const [settled, setSettled] = useState(state)
  const [taken, setTaken] = useState<number>()
  if (state !== settled) {
    setSettled(state)
    if (isNext(state)) setTaken(state.at)
    if (state.drawn !== undefined && (state.saved || state.error === 'changed')) setRead({ year: state.year ?? year, nth: state.drawn })
  }
  const [much, how] = [useText(LocaleDues.HowMuch), useText(LocaleDues.HowPaid)]
  const noMonth = useText(LocaleDues.ForMissing)
  const [none, tooMuch, tooLong] = [useText(LocaleDues.StateMissing), useText(Locale.TooLong, { box: much, most: LONGEST_AMOUNT }), useText(Locale.TooLong, { box: how, most: LONGEST_HOW })]
  const ofDay: Partial<Record<DuesWrong, string>> = { unread: useText(Locale.DayUnread), 'long-ago': useText(Locale.DayLongAgo, { year: String(FIRST_YEAR) }), future: useText(Locale.DayFuture) }
  const wrong = state.error === 'wrong' ? state.wrong : undefined
  const [ofMonths, ofState, ofAmount, wrongDay, ofHow] = [wrong?.for && noMonth, wrong?.state && none, wrong?.amount === 'too-long' && tooMuch, wrong?.day && ofDay[wrong.day], wrong?.how && tooLong]
  // The same from one drawing to the next, or what is said of a box comes back as somebody types in it.
  const errors = useMemo(() => (ofAmount || wrongDay || ofHow ? { ...(ofAmount ? { amount: ofAmount } : {}), ...(wrongDay ? { day: wrongDay } : {}), ...(ofHow ? { how: ofHow } : {}) } : undefined), [ofAmount, wrongDay, ofHow])
  const told = useRef(came.at)
  const at = firstIn(state)
  useEffect(() => {
    if (state.at === undefined || told.current === state.at) return undefined
    told.current = state.at
    return goToBox(form.current, at)
  }, [state, at, form])
  // Without JavaScript the page is drawn anew, and opens there.
  const opensAt = isFirst ? at : undefined
  // An amount that can be read in more than one way: which it is, they say themselves, or write it another way.
  const unsure = wrong?.amount === 'unsure' ? state.readings : undefined
  const meant = unsure ? <LocaleDues.HowIsItMeant /> : undefined
  const error = state.error ?? (whose === null ? 'signed-out' : undefined)
  const begins = taken === undefined ? typed : NOTHING
  // The next open month is what is written down over and over: those come first, and what is settled is only there to be put right.
  const [settledParts, open] = [parts.filter((part) => part.isSettled), parts.filter((part) => !part.isSettled)]
  const months = (some: typeof parts) => some.map(({ month, name: called, note }) => ({ value: String(month), label: called, note }))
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
      <input type="hidden" name="drawn" value={read.year === year ? read.nth : drawn} autoComplete="off" />
      <Fragment key={taken}>
        {parts.length > 0 ? (
          <Choices id="dues-for" name="for" kind="several" laid="many" asks={<LocaleDues.WhatFor />} needs={ofMonths} opens={opensAt === 'for'} chosen={begins.for} choices={[...months(open), { value: 'year', label: <LocaleDues.WholeYear /> }]} />
        ) : null}
        {settledParts.length > 0 ? (
          <Folded name={settledParts.every(({ isPaid }) => isPaid) ? <LocaleDues.AlreadyPaid count={settledParts.length} /> : <LocaleDues.AlreadySettled count={settledParts.length} />} isOpen={settledParts.some(({ month }) => begins.for.includes(String(month)))}>
            <Choices id="dues-for-settled" name="for" kind="several" laid="many" chosen={begins.for} choices={months(settledParts)} />
          </Folded>
        ) : null}
        <Choices
          id="dues-state"
          name="state"
          kind="one"
          asks={<LocaleDues.HowItStands />}
          needs={ofState}
          opens={opensAt === 'state'}
          chosen={[begins.state]}
          choices={[
            { value: 'paid', label: <Locale.DuesPaid /> },
            { value: 'part', label: <Locale.DuesPart /> },
            { value: 'arranged', label: <Locale.DuesArranged />, note: <LocaleDues.ArrangedNote /> },
            { value: 'waived', label: <Locale.DuesWaived />, note: <LocaleDues.WaivedNote /> },
            { value: 'none', label: <Locale.DuesNone />, note: <LocaleDues.NoneNote /> },
          ]}
        />
        <div className={styles.pair}>
          <Field name="amount">
            <FieldLabel>{much}</FieldLabel>
            <Input defaultValue={begins.amount} autoComplete="off" autoFocus={opensAt === 'amount'} />
            <FieldDescription>
              <LocaleDues.HowMuchNote />
            </FieldDescription>
            <FieldError />
          </Field>
          <Field name="day">
            <FieldLabel>
              <LocaleDues.DayPaid />
            </FieldLabel>
            <Input type="date" defaultValue={begins.day} autoFocus={opensAt === 'day'} />
            <FieldError />
          </Field>
        </div>
        {unsure ? (
          <Choices key={state.at} id="dues-meant" name="meant" kind="one" asks={<LocaleDues.HowIsItMeant />} opens={opensAt === 'meant'} chosen={[]} choices={[...unsure.map(({ value, says }) => ({ value, label: <bdi>{says}</bdi> })), { value: asWords(state.typed?.amount.trim() ?? ''), label: <LocaleDues.AsWords words={state.typed?.amount ?? ''} /> }]} />
        ) : null}
        <Field name="how">
          <FieldLabel>{how}</FieldLabel>
          <Input defaultValue={begins.how} autoComplete="off" autoFocus={opensAt === 'how'} />
          <FieldDescription>
            <LocaleDues.HowPaidNote />
          </FieldDescription>
          <FieldError />
        </Field>
      </Fragment>
      <FormActions>
        <Button type="submit" variant="solid">
          <LocaleDues.Record />
        </Button>
      </FormActions>
      {error ? (
        <div key={state.at} className={styles.refused}>
          <Refused error={error} isRead={isFirst || error !== 'wrong'} says={
              error === 'changed' ? (
                <LocaleDues.RecordedSince />
              ) : (
                <>
                  {[ofMonths, ofState].filter(Boolean).join(' ')} {meant} {[ofAmount, wrongDay, ofHow].filter(Boolean).join(' ')}
                </>
              )
            } signIn={signIn} again={again} />
        </div>
      ) : state.saved ? (
        <Taken key={state.at} year={state.year} shown={year} locale={locale} />
      ) : null}
    </Form>
  )
}
