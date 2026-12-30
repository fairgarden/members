'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Alert } from '@fairgarden/design/feedback/alert'
import { useToastManager } from '@fairgarden/design/feedback/toast'
import { Fieldset, FieldsetLegend } from '@fairgarden/design/forms/fieldset'
import { Form, FormActions } from '@fairgarden/design/forms/form'
import { VisuallyHidden } from '@fairgarden/design/utils/words'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { BLANK, boxOf, isSameTyped, MOST_TIMES, OTHER, OTHER_BOX, PURPOSE_BOX, TICKED, typedIn, usualBox, type SetOf, type Typed, type TypedTimes, type Wrongs } from '@fairgarden/members/lib/availability-written'
import { Choices } from '@fairgarden/members/lib/ui/Choices'
import { draftOf, keepDraft } from '@fairgarden/members/lib/ui/drafts'
import { goToBox } from '@fairgarden/members/lib/ui/go-to-box'
import { Note, Stack } from '@fairgarden/members/lib/ui/Page'
import { Refused } from '@fairgarden/members/lib/ui/Refused'
import { useScripted } from '@fairgarden/members/lib/ui/scripted'
import { useSending } from '@fairgarden/members/lib/ui/sending'
import { LocaleAvailability } from '../_locales'
import type { AvailabilityState } from '../actions'
import styles from './availability.module.css'
import { fixOf, TimesQuestions, WhatToDo } from './TimesQuestions'

/** The form as it is on the page. */
interface Drawing {
  whose: string | null
  typed: Typed
  /** What it was filled in with to begin with: what is other than that is somebody's. */
  before: Typed
  /** Filled in anew with each one. */
  nth: number
  /** The other times for volunteering, as they were when they were last asked for or put away. */
  other?: TypedTimes
  /** They are asked for. */
  asksOther: boolean
  begun?: 'begun' | 'discarded'
}

const drawingOf = (whose: string | null, typed: Typed, before = typed, asksOther = typed.isOther): Drawing => ({ whose, typed, before, other: typed.volunteering, asksOther: asksOther && typed.volunteering !== undefined, nth: 0 })

const boxesOf = (of: SetOf): string[] => [usualBox(of), ...Array.from({ length: MOST_TIMES }, (_, nth) => [boxOf(of, 'days', nth), boxOf(of, 'from', nth), boxOf(of, 'to', nth)]).flat()]
/** Every box that something can be wrong with, in the order of the page. */
const BOXES = [...boxesOf(''), PURPOSE_BOX, ...boxesOf(OTHER)]
const inOrder = (wrong: Wrongs = {}): string[] => BOXES.filter((box) => wrong[box])

/** What is still said of the boxes once somebody changed one: nothing of that one, nor of the other end of the same time; and not that there is no time at all. */
const saidAfter = (wrong: Wrongs, box: string): Wrongs => {
  const of: SetOf = box.startsWith(OTHER) ? OTHER : ''
  const [name, nth] = box.slice(of.length).split('-')
  const isPurpose = box === PURPOSE_BOX || box === OTHER_BOX
  // Which times they have to say turns on what they are for.
  const over = isPurpose ? [box, usualBox(''), usualBox(OTHER)] : [box, usualBox(of), ...(name === 'from' || name === 'to' ? [`${of}from-${nth}`, `${of}to-${nth}`] : [])]
  return over.some((one) => wrong[one]) ? Object.fromEntries(Object.entries(wrong).filter(([one]) => !over.includes(one))) : wrong
}

/**
 * When somebody is usually free, and what they can be asked to come to then:
 * once for all of it, or once for meetings and once for volunteering. An
 * ordinary form, which an action on the server answers. Whatever comes of it, what they said is still there;
 * following a link and coming back too.
 */
export function AvailabilityForm({
  action,
  whose,
  values,
  lookedOver,
  isOld = false,
  signIn,
  again,
}: {
  action: (state: AvailabilityState, form: FormData) => Promise<AvailabilityState>
  /** The `id` of whoever is signed in; null where nobody is any more, and they had this open. */
  whose: string | null
  /** What they said before; undefined where they have said nothing. */
  values?: Typed
  /** The day they last looked it over, in words. */
  lookedOver?: string
  /** That was long ago. */
  isOld?: boolean
  signIn: string
  again: string
}) {
  const { add } = useToastManager()
  const scripted = useScripted()
  const form = useRef<HTMLFormElement>(null)
  const refusal = useRef<HTMLDivElement>(null)
  const { state, came, isFirst, submit, onSubmit, pending } = useSending<AvailabilityState>(action)
  const key = `${whose} availability`

  const [drawing, setDrawing] = useState<Drawing>(() => {
    // As they sent it, and theirs: whoever has signed in since is somebody else.
    // Their times for volunteering are there for as long as they are not let go, ticked or not: nothing on the page would bring them back.
    if (came.typed) return drawingOf(came.whose || null, came.typed, came.isSaved ? came.typed : (values ?? BLANK), true)
    const draft = whose === null ? undefined : draftOf<Typed>(key)
    return draft ? { ...drawingOf(whose, draft, values ?? BLANK), begun: 'begun' } : drawingOf(whose, values ?? BLANK)
  })

  const [settled, setSettled] = useState(state)
  const [wrong, setWrong] = useState<Wrongs>(state.wrong ?? {})
  if (state !== settled) {
    setSettled(state)
    setWrong(state.wrong ?? {})
    if (state.isSaved && state.typed) {
      const { typed } = state
      setDrawing((was) =>
        was.asksOther === typed.isOther
          ? // What was put away before is let go now.
            { ...was, before: typed, other: typed.volunteering && was.other, begun: undefined }
          : // Both came to the same times, and are one again.
            { ...drawingOf(was.whose, typed), nth: was.nth + 1 }
      )
    }
  }

  // They have taken it all back: the form is as it was before they said anything.
  const [hadSaid, setHadSaid] = useState(values !== undefined)
  if (hadSaid !== (values !== undefined)) {
    setHadSaid(values !== undefined)
    if (hadSaid) setDrawing((was) => ({ ...drawingOf(whose, BLANK), nth: was.nth + 1 }))
  }

  /** Keep what they said for as long as the page is there: see `drafts.ts`. */
  const remember = useCallback(() => {
    if (form.current === null || drawing.whose === null) return
    const typed = { volunteering: drawing.other, ...typedIn(new FormData(form.current)) }
    keepDraft(`${drawing.whose} availability`, isSameTyped(typed, drawing.before) ? undefined : typed)
  }, [drawing])
  // As the page's JavaScript arrives too: they may have begun by then. And as times come or go.
  useEffect(remember, [remember])

  const told = useRef(came.at)
  const first = inOrder(state.wrong)[0]
  useEffect(() => {
    if (state.at === undefined || told.current === state.at) return undefined
    told.current = state.at
    if (state.isSaved) {
      add({ id: 'saved', status: 'success', title: <Locale.Saved /> })
      return undefined
    }
    if (first) {
      // Where the exact times are folded away again, this opens them, as a box that the Form itself fails does.
      const box = form.current?.elements.namedItem(first)
      ;(box instanceof RadioNodeList ? box[0] : box)?.dispatchEvent(new Event('invalid'))
      return goToBox(form.current, first)
    }
    refusal.current?.scrollIntoView({ block: 'nearest' })
    return undefined
  }, [state, first, add])

  /** Ask for the times for volunteering too, filled in with the others to change; or put them away, as they are until the form is saved. */
  const askOther = (isTicked: boolean) => {
    if (form.current === null) return
    const { usual, times, volunteering } = typedIn(new FormData(form.current))
    setDrawing((was) => ({ ...was, asksOther: isTicked, other: isTicked ? (was.other ?? { usual, times }) : (volunteering ?? was.other) }))
  }
  const onRemoved = useCallback(() => setWrong({}), [])

  const discard = () => {
    keepDraft(key, undefined)
    setWrong({})
    setDrawing((was) => ({ ...drawingOf(whose, values ?? BLANK), nth: was.nth + 1, begun: 'discarded' }))
  }

  const error = isFirst ? (came.error ?? (whose === null ? 'signed-out' : undefined)) : state.error
  const refused = error ? (
    <Refused
      error={error}
      signIn={signIn}
      again={again}
      isRead={isFirst || error !== 'wrong'}
      says={
        <>
          {[...new Set(inOrder(state.wrong).map((box) => fixOf(box, state.wrong![box])))].map((fix) => (
            <span key={fix}>
              <WhatToDo fix={fix} />{' '}
            </span>
          ))}
          <Locale.StillHere />
        </>
      }
    />
  ) : null
  // Without JavaScript the page is drawn anew: at the box to look at again, or at the time that was asked for.
  const opensAt = isFirst && !came.isSaved ? (first ?? came.opensAt) : undefined
  const { typed, other, asksOther, before } = drawing
  const asked = { wrong, opensAt, onRows: remember, onRemoved }
  return (
    <Form
      ref={form}
      action={submit}
      onSubmit={onSubmit}
      onChange={(event) => {
        const { name: box } = event.target as unknown as HTMLInputElement
        setWrong((was) => saidAfter(was, box))
        if (box === OTHER_BOX) askOther((event.target as unknown as HTMLInputElement).checked)
        setTimeout(remember)
      }}
      busy={pending}
    >
      <input type="hidden" name="whose" value={drawing.whose ?? ''} autoComplete="off" />
      {scripted ? null : (
        // Enter in a box presses the first button there is, which would take a time away.
        <VisuallyHidden aria-hidden="true">
          <Button type="submit" tabIndex={-1}>
            <LocaleAvailability.SaveTimes />
          </Button>
        </VisuallyHidden>
      )}
      {drawing.begun ? (
        <Stack tight>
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
        </Stack>
      ) : null}
      {!isFirst ? null : (refused ?? (came.isSaved ? <Alert status="success" statusLabel={<Locale.StatusSuccess />} title={<Locale.Saved />} /> : null))}
      {isFirst && came.asksOther ? (
        <Alert status="info" statusLabel={<Locale.StatusInformation />} title={<Locale.NotSavedYet />}>
          <LocaleAvailability.VolunteerNext />
        </Alert>
      ) : null}
      {isOld && lookedOver ? (
        <Alert
          status="info"
          statusLabel={<Locale.StatusInformation />}
          title={<LocaleAvailability.StillRight />}
          action={
            <Button type="submit">
              <LocaleAvailability.ItsStillRight />
            </Button>
          }
        >
          <LocaleAvailability.LookedOver day={lookedOver} />
        </Alert>
      ) : null}
      <div key={drawing.nth} className={styles.questions}>
        <TimesQuestions of="" asks={asksOther ? <LocaleAvailability.WhenForMeetings /> : <LocaleAvailability.When />} typed={typed} hasKept={before.times.length > 0} {...asked} />
        <Fieldset className={styles.purposes}>
          <FieldsetLegend>
            <LocaleAvailability.Purposes />
          </FieldsetLegend>
          <Choices
            id="what-for"
            name={PURPOSE_BOX}
            kind="several"
            needs={wrong[PURPOSE_BOX] && <WhatToDo fix={fixOf(PURPOSE_BOX, wrong[PURPOSE_BOX])} />}
            opens={opensAt === PURPOSE_BOX}
            chosen={typed.purposes}
            choices={[
              { value: 'meetings', label: <LocaleAvailability.Meetings /> },
              { value: 'volunteering', label: <LocaleAvailability.Volunteering /> },
            ]}
          />
          <div className={styles.other}>
            <Choices id="other-times" name={OTHER_BOX} kind="several" chosen={typed.isOther ? [TICKED] : []} choices={[{ value: TICKED, label: <LocaleAvailability.OtherTimes /> }]} />
          </div>
        </Fieldset>
        {asksOther && other ? <TimesQuestions of={OTHER} asks={<LocaleAvailability.WhenToVolunteer />} typed={other} hasKept={(before.volunteering?.times.length ?? 0) > 0} {...asked} /> : null}
      </div>
      <FormActions>
        <Button type="submit" variant="solid" aria-busy={pending || undefined}>
          {pending ? <Locale.Saving /> : <LocaleAvailability.SaveTimes />}
        </Button>
      </FormActions>
      {/* Under the button, which stays where it was pressed. Each time anew, so that it is read out each time, and once. */}
      {isFirst || !refused ? null : (
        <div ref={refusal} key={state.at} className={styles.refused}>
          {refused}
        </div>
      )}
      {lookedOver && !isOld ? (
        <Note>
          <LocaleAvailability.LookedOver day={lookedOver} />
        </Note>
      ) : null}
    </Form>
  )
}
