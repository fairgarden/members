import type { ReactNode } from 'react'
import type { PickedWay } from '@fairgarden/members/lib/dues'
import { isSameWay, PRESENT_WAY, type KeptWay } from '@fairgarden/members/lib/dues-ways'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import { Note } from '@fairgarden/members/lib/ui/Page'
import { LocaleDues } from '../_locales'
import { choose } from '../actions'
import { WayForm } from './WayForm'
import { WayComesTo, WayName } from './Ways'

/** The way somebody pays a year's dues by: said where there is no other, or where it is not theirs to change any more, and picked otherwise. One that the documents don't offer any longer stays among them for whoever is on it. */
export function HowTheyPay({ ways, way, picked, joinedAt, year, id, whose, isRecorded, place, path, asks }: { /** The ways there are now. */ ways: readonly KeptWay[]; way: KeptWay | undefined; picked: PickedWay | undefined; joinedAt: Date; year: number; /** Whose they are, for whoever keeps the record; null for one's own. */ id: string | null; whose: string; /** Something is recorded of the year, and whoever is looking keeps no record. */ isRecorded: boolean; place: Place; path: string; asks: ReactNode }) {
  const locale = place.locale ?? 'en'
  const by = picked && !(id === null && picked.isOwn) && picked.by.name !== null ? <LocaleDues.PickedBy name={picked.by.name} day={dayIn(locale, picked.at.toISOString().slice(0, 10))} /> : null
  const isOffered = way === undefined || ways.some((one) => isSameWay(one, way))
  // Theirs comes to what it did as they took it.
  const choices = [...ways.map((one) => ({ value: one.id, one: way && isSameWay(one, way) ? way : one })), ...(isOffered ? [] : [{ value: PRESENT_WAY, one: way }])]
  const only = (
    <>
      {way ? (
        <>
          <p>
            <WayName way={way} locale={locale} />
          </p>
          <Note>
            <WayComesTo way={way} year={year} joinedAt={joinedAt} locale={locale} />
          </Note>
        </>
      ) : null}
      {by ? <Note>{by}</Note> : null}
      {choices.length > 1 ? (
        <Note>
          <LocaleDues.AskToChange />
        </Note>
      ) : null}
    </>
  )
  if (choices.length === 1) return only
  return (
    <>
      {by && !isRecorded ? <Note>{by}</Note> : null}
      <WayForm
        instead={isRecorded ? only : undefined}
        action={choose.bind(null, place, id, year)}
        name={`of ${id ?? 'mine'} ${year}`}
        year={year}
        locale={locale}
        whose={whose}
        way={way ? choices.find(({ one }) => one === way)!.value : ''}
        drawn={picked?.way.id ?? ''}
        asks={asks}
        choices={choices.map(({ value, one }) => ({ value, label: <WayName way={one} locale={locale} />, note: <WayComesTo way={one} year={year} joinedAt={joinedAt} locale={locale} /> }))}
        signIn={signInHref(place, path)}
        again={href(path, place)}
      />
    </>
  )
}
