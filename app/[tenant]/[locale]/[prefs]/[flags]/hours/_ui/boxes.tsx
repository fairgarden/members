'use client'

import { Field, FieldError, FieldLabel } from '@fairgarden/design/forms/field'
import { FormRow } from '@fairgarden/design/forms/form'
import { Input } from '@fairgarden/design/forms/input'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { FIRST_YEAR, LONGEST_WHAT, type Box, type Typed, type Wrong, type Wrongs } from '@fairgarden/members/lib/hours-written'
import { LocaleHours } from '../_locales'

/** What to do about each box that can't be taken as it is. */
export const useWrongs = (what: string) => {
  const length: Partial<Record<Wrong, string>> = {
    missing: useText(LocaleHours.LengthMissing),
    unread: useText(LocaleHours.LengthUnread),
    'too-long': useText(LocaleHours.LengthTooLong),
    'past-midnight': useText(LocaleHours.LengthPastMidnight),
    future: useText(LocaleHours.LengthFuture),
  }
  const says: Partial<Record<Box, Partial<Record<Wrong, string>>>> = {
    day: {
      missing: useText(LocaleHours.DayMissing),
      unread: useText(LocaleHours.DayUnread),
      'long-ago': useText(LocaleHours.DayLongAgo, { year: String(FIRST_YEAR) }),
      future: useText(LocaleHours.DayFuture),
    },
    start: { unread: useText(LocaleHours.StartUnread), future: useText(LocaleHours.StartFuture) },
    hours: length,
    minutes: length,
    what: { missing: useText(LocaleHours.WhatMissing), 'too-long': useText(Locale.TooLong, { box: what, most: LONGEST_WHAT }) },
  }
  /** By box, for a Form: it says each under its own. */
  return (wrong: Wrongs = {}): Partial<Record<Box, string>> => Object.fromEntries(Object.entries(wrong).map(([box, why]) => [box, says[box as Box]?.[why] ?? '']))
}

/** The boxes that say when it was and how long. What is wrong with one of them can be put right in another: an earlier start, say. */
const WHEN: readonly string[] = ['hours', 'minutes', 'day', 'start'] satisfies Box[]

/** What is still said of the boxes once somebody typed in one of them: nothing of that one, nor of those it can put right. The Form sends nothing while anything is said of any. */
export const saidAfter = <Said extends Partial<Record<Box, string>> | undefined>(said: Said, box: string): Said => {
  const over = WHEN.includes(box) ? WHEN : [box]
  return said && Object.keys(said).some((one) => over.includes(one)) ? (Object.fromEntries(Object.entries(said).filter(([one]) => !over.includes(one))) as Said) : said
}

/** How long it was, in two boxes: “1” and “30”, or “1.5” in the first. */
export function LengthBoxes({ hours, minutes, opensAt }: Pick<Typed, 'hours' | 'minutes'> & { /** The box that something is wrong with, where the page came with that. */ opensAt?: Box }) {
  return (
    <FormRow>
      <Field name="hours">
        <FieldLabel>
          <LocaleHours.Hours />
        </FieldLabel>
        <Input inputMode="decimal" autoComplete="off" defaultValue={hours} autoFocus={opensAt === 'hours'} />
        <FieldError />
      </Field>
      <Field name="minutes">
        <FieldLabel>
          <LocaleHours.Minutes />
        </FieldLabel>
        <Input inputMode="numeric" autoComplete="off" defaultValue={minutes} autoFocus={opensAt === 'minutes'} />
        <FieldError />
      </Field>
    </FormRow>
  )
}

/** Take somebody to a box that something is wrong with, to the end of what is in it. */
export const goToBox = (form: HTMLFormElement | null, box: string | undefined): (() => void) | undefined => {
  const there = box ? form?.elements.namedItem(box) : undefined
  if (!(there instanceof HTMLInputElement || there instanceof HTMLTextAreaElement)) return undefined
  // Base UI goes there too, just after this, and selects all of it: the next key they press would be all that is left.
  const frame = requestAnimationFrame(() => {
    there.focus()
    // A date and a time have no end to go to.
    if (there.type === 'text' || there.type === 'textarea') there.setSelectionRange(there.value.length, there.value.length)
  })
  return () => cancelAnimationFrame(frame)
}
