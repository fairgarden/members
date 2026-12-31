import { redirect } from 'next/navigation'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { confirmerOf } from '@fairgarden/members/lib/confirmer'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import { keeperOf } from '@fairgarden/members/lib/keeper'
import { Link } from '@fairgarden/members/lib/link'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { reminderSays } from '@fairgarden/members/lib/reminder-says'
import { isAbout, type ReminderWords } from '@fairgarden/members/lib/reminder-written'
import { leftOf, remindedLately } from '@fairgarden/members/lib/reminders'
import { deliveryUrl } from '@fairgarden/members/lib/site'
import { Page } from '@fairgarden/members/lib/ui/Page'
import { LocaleReminders } from '../_locales'
import { remind } from '../actions'
import { RemindForm } from './RemindForm'

/** Remind members of the hours or the dues they have left, for whoever keeps those: a line on their first page, and an email where a service delivers those. */
export async function RemindPage({ params, searchParams, about }: PageProps & { about: string }) {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  if (!isAbout(about)) redirect(href('/', place))
  const path = `/reminders/${about}`
  const { site, member } = about === 'dues' ? await keeperOf({ params, searchParams }, path) : await confirmerOf({ params, searchParams }, path)
  const [people, lately] = await Promise.all([leftOf(site, member, about, locale), remindedLately(site.tenant, about)])
  const says = (words: ReminderWords) => reminderSays({ about, words, isBegun: false })
  const isEmailed = deliveryUrl(site) !== undefined
  return (
    <Page
      eyebrow={<TextLink render={<Link href={`/${about}/everyone`} />}>{about === 'dues' ? <Locale.EveryonesDues /> : <Locale.EveryonesHours />}</TextLink>}
      title={about === 'dues' ? <LocaleReminders.RemindOfDues /> : <LocaleReminders.RemindOfHours />}
      lede={isEmailed ? <LocaleReminders.RemindLedeEmailed /> : <LocaleReminders.RemindLede />}
    >
      <RemindForm
        action={remind.bind(null, place, about)}
        about={about}
        whose={member.id}
        says={{ gentle: says('gentle'), talk: says('talk'), thanks: says('thanks') }}
        isEmailed={isEmailed}
        notes={[
          ...(people.some(({ isForThemToSay }) => isForThemToSay) ? [about === 'dues' ? <LocaleReminders.NoMonth key="when" /> : <LocaleReminders.YearNotOver key="when" />] : []),
          ...(about === 'dues' && people.some(({ isBegun }) => isBegun) ? [<LocaleReminders.SomeWrittenDown key="some" />] : []),
        ]}
        people={people.map(({ id, name }) => {
          const at = lately.get(id)
          return { id, name, reminded: at ? dayIn(locale, at.toISOString().slice(0, 10)) : null }
        })}
        signIn={signInHref(place, path)}
        again={href(path, place)}
      />
    </Page>
  )
}
