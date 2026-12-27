import type { ReactElement } from 'react'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Gender } from '@fairgarden/members/lib/gender'
import type { Done, From, Happening, People } from '@fairgarden/members/lib/home'
import { dayIn, isolated, lengthIn, listIn } from '@fairgarden/members/lib/hours-written'
import { EventRow, ServiceMark } from '@fairgarden/members/lib/ui/Events'
import { Portrait } from '@fairgarden/members/lib/ui/Portrait'

/** Some members: “Kofi, Oswald, and 8 others”. Null for one alone who gave no name. */
const named = async ({ names, others }: People, locale: string): Promise<string | null> => {
  if (names.length + others === 1) return names[0] ?? null
  return listIn(locale, [...names.map(isolated), ...(others > 0 ? [await Locale.Others.text({ others })] : [])])
}

/** What was done, as whoever did it wrote it down. */
const Says = ({ done: { who, what, minutes, isLoggedFor }, locale, gender }: { done: Done; locale: string; gender: Gender }) => {
  if (who) return <Locale.Volunteered what={what} people={who.names.length + who.others} />
  const length = lengthIn(locale, minutes ?? 0)
  return isLoggedFor ? <Locale.LoggedForYou length={length} what={what} /> : <Locale.YouLogged length={length} what={what} gender={gender} />
}

/** Who is reading, for what is their own. */
interface Reader {
  name: string | null
  gender: Gender
}

const rowOfDone = async (key: string, done: Done, locale: string, { name, gender }: Reader) => {
  const [who, others] = await Promise.all([done.who && named(done.who, locale), done.with && named(done.with, locale)])
  return (
    <EventRow
      key={key}
      avatar={<Portrait name={done.who ? (done.who.names[0] ?? null) : name} size="sm" />}
      actor={done.who ? <bdi>{who ?? <Locale.AnotherMember />}</bdi> : undefined}
      under={
        <>
          <time dateTime={done.day}>{dayIn(locale, done.day)}</time>
          {done.with ? (
            <>
              {' · '}
              {others === null ? <Locale.TogetherWithAnother /> : <Locale.TogetherWith people={done.with.names.length + done.with.others} name={others} />}
            </>
          ) : null}
        </>
      }
    >
      <Says done={done} locale={locale} gender={gender} />
    </EventRow>
  )
}

/** Something that has another service to go to, by its mark. */
const rowOfRules = (key: string, day: string, from: From | null, locale: string) => (
  <EventRow
    key={key}
    avatar={from ? <ServiceMark {...from} /> : undefined}
    way={from ? { href: from.url, words: <bdi>{from.name}</bdi>, isElsewhere: true } : undefined}
    under={<time dateTime={day}>{dayIn(locale, day)}</time>}
  >
    <Locale.RulesChanged />
  </EventRow>
)

/** A line for each thing that happened, for a list of events. */
export const rowsOf = (all: readonly Happening[], locale: string, reader: Reader): Promise<ReactElement[]> =>
  Promise.all(all.map((one, index) => (one.is === 'done' ? rowOfDone(`done-${index}`, one.done, locale, reader) : rowOfRules(`from-${index}`, one.day, one.from, locale))))
