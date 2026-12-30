import { redirect } from 'next/navigation'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { confirmerOf } from '@fairgarden/members/lib/confirmer'
import { memberById } from '@fairgarden/members/lib/hours'
import { isolated, listIn } from '@fairgarden/members/lib/hours-written'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { calledBy } from '@fairgarden/members/lib/listing'
import { isAnswer, type PageProps } from '@fairgarden/members/lib/member-page'
import { committeesOffered, saidOf, standingKey, type CommitteeOffered } from '@fairgarden/members/lib/membership'
import { Page } from '@fairgarden/members/lib/ui/Page'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { LocaleStatus } from '../_locales'
import { change } from '../actions'
import { ChangeForm } from './ChangeForm'
import { OwnNote } from './OwnNote'
import { Positions } from './Positions'
import { Rights } from './Rights'

/** Change a member's status and committees, for whoever may let people in, with their positions to read. Their own is somebody else's to change. */
export async function ChangePage({ params, searchParams, id }: PageProps & { id: string }) {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  const path = `/status/member/${encodeURIComponent(id)}`
  // Their session ended while they wrote: every word of it is still there, and nothing of the member's.
  const [{ session }, isSent] = await Promise.all([viewerOf(tenant), isAnswer()])
  const found = !session && isSent ? undefined : await confirmerOf({ params, searchParams }, path)
  const theirs = found && (await memberById(found.site.tenant, id))
  if (found && !theirs) redirect(href('/', place))
  const own = found && theirs?.sub === found.member.sub ? found : undefined
  const name = theirs ? calledBy(theirs) : null
  const all = found && !own ? await committeesOffered(found.site, theirs, locale) : []
  // Nobody is put on one that is called as an office, by this form or any other way.
  const isPicked = ({ isOn, isOffice }: CommitteeOffered) => isOn || !isOffice
  const [committees, offices] = [all.filter(isPicked), all.filter((one) => !isPicked(one))]
  return (
    <Page
      eyebrow={
        <TextLink render={<Link href={`/list/${id}`} />}>{!theirs || name === null ? <Locale.NoName /> : <bdi>{name}</bdi>}</TextLink>
      }
      title={<Locale.ChangeStatus />}
      lede={own ? <OwnNote site={own.site} sub={own.member.sub} locale={locale} /> : <LocaleStatus.ChangeLede />}
    >
      {own ? null : (
        <ChangeForm
          action={change.bind(null, place, id)}
          name={id}
          whose={found?.member.id ?? null}
          status={theirs?.status ?? ''}
          on={committees.filter(({ isOn }) => isOn).map((one) => one.id)}
          committees={committees.map(({ id: goesBy, name: called, rights }) => ({ id: goesBy, name: called, note: rights.length > 0 ? <Rights rights={rights} /> : undefined }))}
          left={offices.length > 0 ? <LocaleStatus.NotOffered names={isolated(listIn(locale, offices.map((one) => one.name)))} /> : undefined}
          noted={saidOf(committees)}
          drawn={theirs ? standingKey(theirs) : ''}
          signIn={signInHref(place, path)}
          again={href(path, place)}
        />
      )}
      {found && theirs && !own ? <Positions site={found.site} member={theirs} locale={locale} confirms /> : null}
    </Page>
  )
}
