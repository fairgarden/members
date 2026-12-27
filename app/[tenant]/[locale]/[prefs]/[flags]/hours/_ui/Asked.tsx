import type { ReactNode } from 'react'
import { Alert } from '@fairgarden/design/feedback/alert'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { lengthIn } from '@fairgarden/members/lib/hours-written'
import type { ShareAsk } from '@fairgarden/members/lib/shares'
import { Note, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { PolicyNote } from '@fairgarden/members/lib/ui/PolicyNote'
import { RequirementState } from '@fairgarden/members/lib/ui/Requirements'
import { LocaleHours } from '../_locales'
import styles from './hours.module.css'
import { ShareMeter } from './ShareMeter'

/** What the documents ask of a member in a year and in a month, or undefined where that can't be told now. */
export interface Share {
  year: ShareAsk[] | undefined
  month: ShareAsk[] | undefined
}

const isKept = ({ state }: ShareAsk) => state !== 'unkept'

/** In the documents' words, or that they give none: for a no, or for all of the hours they ask for. */
const Words = ({ id, words, state }: Pick<ShareAsk, 'words' | 'state'> & { id?: string }) =>
  words === null ? (
    <p id={id}>
      {state === 'left' || state === 'unkept' ? <LocaleHours.NoReason /> : <LocaleHours.HoursAsked />}
    </p>
  ) : (
    <p id={id} dir="auto">
      {words}
    </p>
  )

/** Those that go by hours, each in the documents' words: done or still to do, and how far along. */
async function Some({ of, title, asks, locale }: { of: string; title: ReactNode; asks: readonly ShareAsk[]; locale: string }) {
  if (asks.length === 0) return null
  const soFar = ({ minutes, needed }: NonNullable<ShareAsk['hours']>, room: 'long' | 'narrow') => {
    const done = lengthIn(locale, minutes, room)
    return needed === undefined ? LocaleHours.SoFarAlone.text({ done }) : LocaleHours.SoFar.text({ done, needed: lengthIn(locale, needed, room) })
  }
  const said = await Promise.all(asks.map(async ({ hours }) => hours && { shown: await soFar(hours, 'narrow'), read: await soFar(hours, 'long') }))
  return (
    <Stack tight>
      <h3 className={type.typeFieldLabel}>{title}</h3>
      <ul className={`${styles.listed} ${styles.asks}`}>
        {asks.map(({ id, words, state, hours, unkept }, index) => (
          <li key={`${id} ${index}`}>
            <div className={styles.withState}>
              <Words id={`${of}-${index}`} words={words} state={state} />
              {/* Where it can't be told here, nothing is said, in as much room. */}
              <div className={styles.state}>{state === 'met' || state === 'left' ? <RequirementState met={state === 'met'} /> : null}</div>
            </div>
            {hours?.needed ? <ShareMeter minutes={hours.minutes} needed={hours.needed} {...said[index]!} labelledBy={`${of}-${index}`} /> : hours ? <Note>{said[index]!.shown}</Note> : null}
            {state === 'over' ? (
              <Note>
                <LocaleHours.Over />
              </Note>
            ) : null}
            {/* What it also goes by, or how long it takes does. Its room is kept where it does not turn on that for now, so that nothing moves as hours are logged. */}
            {state === 'depends' || unkept.length > 0 ? (
              <div {...(state === 'depends' || (state === 'left' && hours && hours.needed === undefined) ? {} : { className: styles.unsaid, 'aria-hidden': true })}>
                <Note>{unkept.length > 0 ? <LocaleHours.DependsOn facts={new Intl.ListFormat(locale, { type: 'unit' }).format(unkept)} /> : <LocaleHours.DependsOnSomething />}</Note>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </Stack>
  )
}

/** How somebody's hours stand against what the documents ask. Nothing where they ask nothing: the hours are over it by themselves. */
export function Asked({ year, month, locale, isTheirs = false }: Share & { locale: string; /** Of a member other than whoever is reading. */ isTheirs?: boolean }) {
  if (!year || !month) return <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<LocaleHours.Unchecked />} />
  const unkept = [...year, ...month].filter((ask) => !isKept(ask))
  if (year.length + month.length === 0) return null
  return (
    <Section title={<LocaleHours.WhatIsAsked />}>
      <Some of="year" title={<Locale.ThisYear />} asks={year.filter(isKept)} locale={locale} />
      <Some of="month" title={<Locale.ThisMonth />} asks={month.filter(isKept)} locale={locale} />
      {unkept.length > 0 ? (
        <Stack tight>
          <h3 className={type.typeFieldLabel}>
            <LocaleHours.NotKept />
          </h3>
          <Note>{isTheirs ? <LocaleHours.NotKeptNoteTheirs /> : <LocaleHours.NotKeptNote />}</Note>
          <ul className={styles.listed}>
            {unkept.map(({ id, words, state }, index) => (
              // One of a year can go by the same name as one of a month.
              <li key={`${id} ${index}`}>
                <Words words={words} state={state} />
              </li>
            ))}
          </ul>
        </Stack>
      ) : null}
      <PolicyNote>
        <LocaleHours.WhoAsks />
      </PolicyNote>
    </Section>
  )
}
