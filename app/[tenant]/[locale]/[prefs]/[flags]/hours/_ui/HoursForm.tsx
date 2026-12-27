'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Alert } from '@fairgarden/design/feedback/alert'
import { useToastManager } from '@fairgarden/design/feedback/toast'
import { Field, FieldDescription, FieldError, FieldLabel } from '@fairgarden/design/forms/field'
import { Form, FormActions } from '@fairgarden/design/forms/form'
import { Input } from '@fairgarden/design/forms/input'
import type from '@fairgarden/design/utils/type.module.css'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { chosenIn } from '@fairgarden/members/lib/chosen'
import { isFound, lookedInFor, wordsIn } from '@fairgarden/members/lib/finding'
import { BLANK, BOXES, clockHere, FIRST_YEAR, isSameTyped, LONGEST_WHAT, typedIn, type Typed } from '@fairgarden/members/lib/hours-written'
import { Choices } from '@fairgarden/members/lib/ui/Choices'
import { draftOf, keepDraft } from '@fairgarden/members/lib/ui/drafts'
import { Note, Section } from '@fairgarden/members/lib/ui/Page'
import { goToBox } from '@fairgarden/members/lib/ui/go-to-box'
import { useSending } from '@fairgarden/members/lib/ui/sending'
import type { HoursState } from '../actions'
import { LocaleHours } from '../_locales'
import { LengthBoxes, saidAfter, useWrongs } from './boxes'
import { HoursRefused } from './HoursRefused'
import styles from './hours.module.css'

/** A member who may have been there: by what they go by in the list. */
export interface Companion {
  id: string
  name: string
}

/** What was begun in one of these, and not sent. */
interface Draft {
  typed: Typed
  with: string[]
  form: string
  drawn: string
}

/** The form as it is on the page. */
interface Drawing extends Draft {
  whose: string | null
  /** What it was filled in with to begin with: what is other than that is somebody's. */
  before: Typed
  /** Filled in anew with each one. */
  nth: number
  begun?: 'begun' | 'discarded'
}

/** The same from one drawing to the next. */
const NOBODY: readonly string[] = []

/** More than are taken in at a glance: with a box to narrow them. */
const MANY = 8

/** Who was with them: any number of members, each of whom is asked. */
function WhoWasThere({ people, chosen }: { people: readonly Companion[]; chosen: readonly string[] }) {
  const id = useId()
  const [typed, setTyped] = useState('')
  const words = wordsIn(typed)
  const isLeftOut = people.map(({ name }) => words.length > 0 && !isFound(lookedInFor({ name, roles: [], skills: [] }), words))
  return (
    <fieldset className={styles.companions} aria-describedby={`${id}-note`}>
      <legend className={type.typeFieldLabel}>
        <LocaleHours.WhoWasThere /> <Locale.Optional />
      </legend>
      <p id={`${id}-note`} className={`${type.typeCaption} ${styles.note}`}>
        <LocaleHours.WhoWasThereNote />
      </p>
      {people.length > MANY ? (
        // Not one of the form's own: it sends nothing.
        <div role="search" className={styles.find}>
          <Field>
            <FieldLabel>
              <Locale.Find />
            </FieldLabel>
            <Input type="search" autoComplete="off" spellCheck={false} value={typed} onValueChange={(value) => setTyped(String(value))} onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()} />
          </Field>
        </div>
      ) : null}
      <div className={people.length > MANY ? styles.people : undefined}>
        {people.length > MANY ? (
          // In the box, which stays as tall as it is: nothing under it moves.
          <p role="status" className={`${type.typeCaption} ${styles.note}`}>
            {words.length > 0 ? <Locale.PeopleFound found={isLeftOut.filter((one) => !one).length} /> : null}
          </p>
        ) : null}
        <Choices
          id={`${id}-with`}
          name="with"
          kind="several"
          laid="paired"
          chosen={chosen}
          choices={people.map(({ id: value, name }, index) => ({ value, label: <bdi>{name}</bdi>, isLeftOut: isLeftOut[index] }))}
        />
      </div>
    </fieldset>
  )
}

/**
 * What somebody did for the organization: to log it, to log it for a member
 * who does not, or to change it. An ordinary form, which an action on the
 * server answers. Whatever comes of it, what they typed is still there;
 * following a link and coming back too.
 */
export function HoursForm({
  is,
  title,
  note,
  isOver = false,
  action,
  name,
  whose,
  form: formId,
  values = BLANK,
  drawn = '',
  people = [],
  withThem = NOBODY,
  year,
  signIn,
  again,
}: {
  is: 'log' | 'log-for' | 'change'
  title: ReactNode
  /** Over it. */
  note?: ReactNode
  /** There is nothing to log or to change any more: it is only here where they had sent it by then, with what they wrote. */
  isOver?: boolean
  action: (state: HoursState, form: FormData) => Promise<HoursState>
  /** What the form is about, which tells what was begun in it from another. */
  name: string
  /** The `id` of whoever is signed in; null where nobody is any more, and they had this open. */
  whose: string | null
  /** What tells it from the next one: see `logHours`. */
  form: string
  /** What an entry is, to change it, and how it stood. */
  values?: Typed
  drawn?: string
  people?: readonly Companion[]
  /** Whoever of them is picked to begin with. */
  withThem?: readonly string[]
  /** The year the page shows: one logged in another is somewhere else. */
  year?: number
  signIn: string
  again: string
}) {
  const { add } = useToastManager()
  const form = useRef<HTMLFormElement>(null)
  const refusal = useRef<HTMLDivElement>(null)
  const { state, came, isFirst, submit, onSubmit, pending } = useSending<HoursState>(action, { prepare: (sending) => sending.set('now', clockHere()) })
  const key = `${whose} ${name}`

  const [drawing, setDrawing] = useState<Drawing>(() => {
    const fresh: Drawing = { whose, typed: values, before: values, with: [...withThem], form: formId, drawn, nth: 0 }
    // As they sent it, and theirs: whoever has signed in since is somebody else.
    if (came.error) return { ...fresh, whose: came.whose || null, typed: came.typed ?? values, with: came.with ?? [], form: came.form || formId, drawn: came.drawn || drawn }
    const draft = whose === null ? undefined : draftOf<Draft>(key)
    return draft ? { ...fresh, ...draft, begun: 'begun' } : fresh
  })

  const [settled, setSettled] = useState(state)
  if (state !== settled) {
    setSettled(state)
    setDrawing((was) => {
      if (state.error) return { ...was, form: state.form ?? was.form, drawn: state.drawn ?? was.drawn }
      if (is === 'change') return { ...was, before: state.typed ?? was.typed, drawn: state.drawn ?? was.drawn, begun: undefined }
      return { ...was, typed: BLANK, before: BLANK, with: [...withThem], form: state.form ?? was.form, nth: was.nth + 1, begun: undefined }
    })
  }

  /** Keep what they typed for as long as the page is there: see `drafts.ts`. */
  const remember = useCallback(() => {
    if (form.current === null || drawing.whose === null) return
    const sending = new FormData(form.current)
    const [typed, companions] = [typedIn(sending), chosenIn(sending, 'with')]
    // The day that is there by itself is nothing they typed.
    const today = { ...drawing.before, day: drawing.before.day || clockHere().slice(0, 10) }
    const isBegun = [...companions].sort().join() !== [...withThem].sort().join() || (!isSameTyped(typed, drawing.before) && !isSameTyped(typed, today))
    keepDraft(`${drawing.whose} ${name}`, isBegun ? ({ typed, with: companions, form: drawing.form, drawn: drawing.drawn } satisfies Draft) : undefined)
  }, [drawing, name, withThem])

  // Today, by the calendar where they are: what most of them log. Only a browser knows which day that is.
  useLayoutEffect(() => {
    const day = form.current?.elements.namedItem('day')
    if (is !== 'change' && day instanceof HTMLInputElement && !day.value) day.value = clockHere().slice(0, 10)
  }, [is, drawing.nth])
  // As the page's JavaScript arrives too: they may have begun by then.
  useEffect(remember, [remember])

  const [askedWhat, theyWhat] = [useText(LocaleHours.What), useText(LocaleHours.WhatTheyDid)]
  const what = is === 'log-for' ? theyWhat : askedWhat
  const wrongs = useWrongs(what)
  const inOrder = BOXES.filter((box) => state.error === 'wrong' && state.wrong?.[box])
  // The same from one drawing to the next, or what is said of a box comes back as somebody types in it.
  const wrongIn = (of: HoursState) => ({ of, errors: of.error === 'wrong' ? wrongs(of.wrong) : undefined })
  const [wrong, setWrong] = useState(() => wrongIn(state))
  if (wrong.of !== state) setWrong(wrongIn(state))

  const told = useRef(came.at)
  const first = inOrder[0]
  useEffect(() => {
    if (state.at === undefined || told.current === state.at) return undefined
    told.current = state.at
    if (!state.error) {
      add({ id: 'saved', status: 'success', title: <Taken state={state} year={year} isTheirs={is === 'log-for'} /> })
      return undefined
    }
    if (first) return goToBox(form.current, first)
    refusal.current?.scrollIntoView({ block: 'nearest' })
    return undefined
  }, [state, first, year, is, add])

  const discard = () => {
    keepDraft(key, undefined)
    setDrawing((was) => ({ ...was, whose, typed: values, before: values, with: [...withThem], form: formId, drawn, nth: was.nth + 1, begun: 'discarded' }))
  }

  const error = isFirst ? (came.error ?? (whose === null ? 'signed-out' : undefined)) : state.error
  const refused = error ? (
    <HoursRefused
      error={error}
      signIn={signIn}
      again={again}
      isRead={isFirst || error !== 'wrong'}
      says={
        error === 'changed' ? (
          <>
            <LocaleHours.Changed /> <Locale.SaveAgain />
          </>
        ) : (
          <>
            {inOrder.map((box) => (
              <span key={box}>{wrong.errors?.[box]} </span>
            ))}
            <Locale.StillHere />
          </>
        )
      }
    />
  ) : null
  const opensAt = isFirst ? first : undefined
  const { typed } = drawing
  if (isOver && !came.error) return null
  return (
    <Section title={title}>
      {note ? <Note>{note}</Note> : null}
      <Form
        ref={form}
        errors={wrong.errors}
        action={submit}
        onSubmit={onSubmit}
        onChange={(event) => {
          const { name: box } = event.target as unknown as HTMLInputElement
          setWrong((was) => ({ ...was, errors: saidAfter(was.errors, box) }))
          setTimeout(remember)
        }}
        busy={pending}
      >
        <input type="hidden" name="whose" value={drawing.whose ?? ''} autoComplete="off" />
        <input type="hidden" name="form" value={drawing.form} autoComplete="off" />
        <input type="hidden" name="drawn" value={drawing.drawn} autoComplete="off" />
        {drawing.begun ? (
          <div className={styles.begun}>
            <Alert status="info" statusLabel={<Locale.StatusInformation />} title={drawing.begun === 'begun' ? <Locale.NotSavedYet /> : <Locale.Discarded />}>
              {drawing.begun === 'begun' ? <Locale.NotSavedYetNote /> : null}
            </Alert>
            {drawing.begun === 'begun' ? (
              <div>
                <Button size="sm" onClick={discard}>
                  <Locale.DiscardChanges />
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
        {!isFirst ? null : (refused ?? (came.at !== undefined ? <Alert status="success" statusLabel={<Locale.StatusSuccess />} title={<Taken state={came} year={year} isTheirs={is === 'log-for'} />} /> : null))}
        <div key={drawing.nth} className={styles.questions}>
          <Field name="what">
            <FieldLabel>{what}</FieldLabel>
            <Input multiline rows={2} limit={LONGEST_WHAT} defaultValue={typed.what} autoFocus={opensAt === 'what'} />
            <FieldDescription>
              <LocaleHours.WhatNote />
            </FieldDescription>
            <FieldError />
          </Field>
          <LengthBoxes hours={typed.hours} minutes={typed.minutes} opensAt={opensAt} />
          <div className={styles.pair}>
            <Field name="day">
              <FieldLabel>
                <LocaleHours.Day />
              </FieldLabel>
              <Input type="date" min={`${FIRST_YEAR}-01-01`} defaultValue={typed.day} autoFocus={opensAt === 'day'} />
              <FieldError />
            </Field>
            <Field name="start">
              <FieldLabel>
                <LocaleHours.Start /> <Locale.Optional />
              </FieldLabel>
              <Input type="time" defaultValue={typed.start} autoFocus={opensAt === 'start'} />
              <FieldError />
            </Field>
          </div>
          <Choices
            id={`kind-${is}`}
            name="kind"
            kind="one"
            asks={<LocaleHours.Kind />}
            chosen={[typed.kind]}
            choices={[
              { value: 'work', label: <Locale.OtherWork />, note: <LocaleHours.OtherWorkNote /> },
              { value: 'open', label: <Locale.KeepingOpen />, note: <LocaleHours.KeepingOpenNote /> },
            ]}
          />
          {people.length > 0 ? <WhoWasThere people={people} chosen={drawing.with} /> : null}
        </div>
        <FormActions>
          <Button type="submit" variant="solid" aria-busy={pending || undefined}>
            {pending ? <Locale.Saving /> : is === 'change' ? <LocaleHours.SaveChanges /> : <LocaleHours.SaveHours />}
          </Button>
        </FormActions>
        {/* Under the button, which stays where it was pressed. Each time anew, so that it is read out each time, and once. */}
        {isFirst || !refused ? null : (
          <div ref={refusal} key={state.at} className={styles.refused}>
            {refused}
          </div>
        )}
      </Form>
    </Section>
  )
}

/** That it was saved; and of one that was logged, who is asked, and where it is if that is not on this page. */
function Taken({ state: { logged }, year, isTheirs }: { state: HoursState; year?: number; /** It was logged for somebody else. */ isTheirs: boolean }) {
  if (!logged) return <Locale.Saved />
  return (
    <>
      <LocaleHours.Logged asked={logged.asked} />
      {year !== undefined && logged.year !== year ? (
        <>
          {' '}
          {isTheirs ? <LocaleHours.LoggedInTheirs year={String(logged.year)} /> : <LocaleHours.LoggedIn year={String(logged.year)} />}
        </>
      ) : null}
    </>
  )
}
