'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { TimeField } from '@fairgarden/design/forms/date-field'
import { Fieldset, FieldsetLegend } from '@fairgarden/design/forms/fieldset'
import { adding, BLANK_TIME, boxOf, DAYS, dayNamed, DO, isBlank, MOST_TIMES, OTHER, PART_NAMES, PARTED_NAMES, PARTS, PURPOSE_BOX, usualBox, without, type Part, type Parted, type SetOf, type TypedTime, type TypedTimes, type Wrong, type Wrongs } from '@fairgarden/members/lib/availability-written'
import { clockIn } from '@fairgarden/members/lib/hours-written'
import { useLocale } from '@fairgarden/members/lib/link'
import { Choices, Needs } from '@fairgarden/members/lib/ui/Choices'
import { Folded } from '@fairgarden/members/lib/ui/Folded'
import { goToBox } from '@fairgarden/members/lib/ui/go-to-box'
import { Note } from '@fairgarden/members/lib/ui/Page'
import { useScripted } from '@fairgarden/members/lib/ui/scripted'
import { LocaleAvailability } from '../_locales'
import styles from './availability.module.css'

const PARTED_LABELS: Record<Parted, React.ReactNode> = { weekday: <LocaleAvailability.Weekdays />, saturday: <DayLabel day="saturday" />, sunday: <DayLabel day="sunday" /> }
const PART_LABELS: Record<Part, React.ReactNode> = { mornings: <LocaleAvailability.Mornings />, afternoons: <LocaleAvailability.Afternoons />, evenings: <LocaleAvailability.Evenings /> }

/** Half past or on the hour, in seconds. */
const HALF_HOUR = 30 * 60
/** A time as somebody writes one, in what there is to do about a box. */
const EXAMPLE = '18:30'

/** A day of the week as a label begins, whether or not its language writes it with a capital. */
function DayLabel({ day }: { day: (typeof DAYS)[number] }) {
  const locale = useLocale()
  const [first, ...rest] = dayNamed(locale, day)
  return `${first.toLocaleUpperCase(locale)}${rest.join('')}`
}

type Fix = 'say' | 'purpose' | 'day' | 'time' | 'half-hour' | 'later'
export const fixOf = (box: string, why: Wrong): Fix => {
  if (box === PURPOSE_BOX) return 'purpose'
  const [name] = (box.startsWith(OTHER) ? box.slice(OTHER.length) : box).split('-')
  return name === 'usual' ? 'say' : name === 'days' ? 'day' : why === 'before' ? 'later' : why === 'half-hour' ? why : 'time'
}

/** What to do about a box that can't be taken as it is. */
export function WhatToDo({ fix }: { fix: Fix }) {
  const example = clockIn(useLocale(), EXAMPLE)
  return {
    say: <LocaleAvailability.NothingSaid />,
    purpose: <LocaleAvailability.PurposesMissing />,
    day: <LocaleAvailability.DaysMissing />,
    time: <LocaleAvailability.TimeMissing example={example} />,
    'half-hour': <LocaleAvailability.HalfHour example={example} />,
    later: <LocaleAvailability.UntilBefore />,
  }[fix]
}

/** One of the times somebody writes down, with what tells it from the others as they come and go. */
interface Row {
  id: number
  time: TypedTime
}

/** There is always one to fill in. */
const rowsOf = ({ times }: TypedTimes): Row[] => (times.length > 0 ? times : [BLANK_TIME]).map((time, id) => ({ id, time }))

/**
 * One set of times: what most people say with one touch, and the exact times
 * under it for whoever wants to. There are two of these in the form of
 * somebody who has other times for volunteering than for meetings, and `of`
 * is what the boxes of each begin with.
 */
export function TimesQuestions({
  of,
  asks,
  typed,
  hasKept,
  wrong,
  opensAt,
  onRows,
  onRemoved,
}: {
  of: SetOf
  /** The question over them. */
  asks: React.ReactNode
  /** What it is filled in with to begin with. */
  typed: TypedTimes
  /** Some of the exact times are saved, and so there is something in them, since this was drawn. */
  hasKept: boolean
  wrong: Wrongs
  /** The box to be at as the page opens. */
  opensAt?: string
  /** There is another time now, or one less. */
  onRows: () => void
  /** One is taken away, and each box after it is another's now. */
  onRemoved: () => void
}) {
  const locale = useLocale()
  const scripted = useScripted()
  const all = useRef<HTMLDivElement>(null)
  const adds = useRef<HTMLButtonElement>(null)
  const [rows, setRows] = useState<Row[]>(() => rowsOf(typed))
  useEffect(onRows, [onRows, rows])

  /** Where to be once times have come or gone. */
  const [goTo, setGoTo] = useState<{ nth: number }>()
  useEffect(() => {
    if (!goTo) return undefined
    const box = boxOf(of, 'days', goTo.nth)
    const form = all.current?.closest('form') ?? null
    if (form?.elements.namedItem(box)) return goToBox(form, box)
    adds.current?.focus()
    return undefined
  }, [goTo, of])

  const addTime = () => {
    setRows((was) => [...was, { id: Math.max(...was.map(({ id }) => id)) + 1, time: BLANK_TIME }])
    setGoTo({ nth: rows.length })
  }
  const removeTime = (gone: number) => {
    setRows((was) => {
      const left = was.filter(({ id }) => id !== gone)
      return left.length > 0 ? left : [{ id: gone + 1, time: BLANK_TIME }]
    })
    onRemoved()
    setGoTo({ nth: rows.findIndex(({ id }) => id === gone) })
  }

  const says = (box: string) => (wrong[box] ? <WhatToDo fix={fixOf(box, wrong[box])} /> : undefined)
  const [usual, needs] = [usualBox(of), `${of}usual-needs`]
  const [morning, evening, night] = [clockIn(locale, PARTS.mornings.from), clockIn(locale, PARTS.afternoons.to), clockIn(locale, PARTS.evenings.to)]
  /** With JavaScript these are done here; without, the server draws the form anew. */
  const doing = (did: string, done: () => void) => (scripted ? ({ type: 'button', onClick: done } as const) : ({ type: 'submit', name: DO, value: did, formNoValidate: true } as const))
  return (
    <Fieldset aria-describedby={wrong[usual] ? `${of}usual-note ${needs}` : `${of}usual-note`}>
      <FieldsetLegend>{asks}</FieldsetLegend>
      <div id={`${of}usual-note`}>
        <Note>
          <LocaleAvailability.PartsOfADay morning={morning} evening={evening} night={night} />
        </Note>
      </div>
      {wrong[usual] ? <Needs id={needs}>{says(usual)}</Needs> : null}
      {PARTED_NAMES.map((days, index) => (
        <Choices
          key={days}
          id={`${of}usual-${days}`}
          name={usual}
          kind="several"
          laid="many"
          asks={PARTED_LABELS[days]}
          needsAt={wrong[usual] && needs}
          opens={opensAt === usual && index === 0}
          chosen={typed.usual}
          choices={PART_NAMES.map((part) => ({ value: `${days}-${part}`, label: PART_LABELS[part] }))}
        />
      ))}
      <Folded name={<LocaleAvailability.ExactTimes />} isOpen={rows.some(({ time }) => !isBlank(time))}>
        <div ref={all} className={styles.times}>
          <Note>
            <LocaleAvailability.ExactTimesNote />
          </Note>
          {rows.map(({ id, time }, nth) => (
            <Fieldset key={id}>
              <FieldsetLegend>
                <LocaleAvailability.Time nth={nth + 1} />
              </FieldsetLegend>
              <Choices
                id={`${of}days-of-${id}`}
                name={boxOf(of, 'days', nth)}
                kind="several"
                laid="many"
                asks={<LocaleAvailability.WhichDays />}
                needs={says(boxOf(of, 'days', nth))}
                opens={opensAt === boxOf(of, 'days', nth)}
                chosen={time.days}
                choices={DAYS.map((day) => ({ value: day, label: <DayLabel day={day} /> }))}
              />
              <div className={styles.pair}>
                {(['from', 'to'] as const).map((end) => (
                  <TimeField
                    key={end}
                    label={end === 'from' ? <LocaleAvailability.From /> : <LocaleAvailability.Until />}
                    name={boxOf(of, end, nth)}
                    step={HALF_HOUR}
                    defaultValue={time[end]}
                    error={says(boxOf(of, end, nth))}
                    limitError={<WhatToDo fix="half-hour" />}
                    autoFocus={opensAt === boxOf(of, end, nth)}
                  />
                ))}
              </div>
              {rows.length > 1 || hasKept || !isBlank(time) ? (
                <div>
                  <Button variant="text" {...doing(without(of, nth), () => removeTime(id))}>
                    <LocaleAvailability.RemoveTime nth={nth + 1} />
                  </Button>
                </div>
              ) : null}
            </Fieldset>
          ))}
          {rows.length < MOST_TIMES ? (
            <div>
              <Button ref={adds} {...doing(adding(of), addTime)}>
                <LocaleAvailability.AddTime />
              </Button>
            </div>
          ) : null}
        </div>
      </Folded>
    </Fieldset>
  )
}
