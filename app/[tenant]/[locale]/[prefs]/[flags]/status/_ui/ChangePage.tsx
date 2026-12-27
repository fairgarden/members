import { redirect } from 'next/navigation'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { confirmerOf } from '@fairgarden/members/lib/confirmer'
import { memberById } from '@fairgarden/members/lib/hours'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { calledBy } from '@fairgarden/members/lib/listing'
import { isAnswer, type PageProps } from '@fairgarden/members/lib/member-page'
import { broughtByEach, rolesHere, saidOf, standingKey } from '@fairgarden/members/lib/membership'
import { Page } from '@fairgarden/members/lib/ui/Page'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { LocaleStatus } from '../_locales'
import { change } from '../actions'
import { ChangeForm } from './ChangeForm'
import { OwnNote } from './OwnNote'
import { Rights } from './Rights'

/** Change what a member is here, for whoever may let people in. Their own is somebody else's to change. */
export async function ChangePage({ params, id }: { params: PageProps['params']; id: string }) {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  const path = `/status/member/${encodeURIComponent(id)}`
  // Their session ended while they wrote: every word of it is still there, and nothing of the member's.
  const [{ session }, isSent] = await Promise.all([viewerOf(tenant), isAnswer()])
  const found = !session && isSent ? undefined : await confirmerOf(params, path)
  const theirs = found && (await memberById(found.site.tenant, id))
  if (found && !theirs) redirect(href('/', place))
  const own = found && theirs?.sub === found.member.sub ? found : undefined
  const name = theirs ? calledBy(theirs) : null
  const offered = found && !own ? await broughtByEach(found.site, await rolesHere(found.site, locale)) : []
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
          roles={theirs?.roles ?? []}
          offered={offered.map(({ role, rights }) => ({ role, note: rights.length > 0 ? <Rights rights={rights} /> : undefined }))}
          noted={saidOf(offered)}
          drawn={theirs ? standingKey(theirs) : ''}
          signIn={signInHref(place, path)}
          again={href(path, place)}
        />
      )}
    </Page>
  )
}
