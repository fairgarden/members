import type { Metadata } from 'next'
// Before any component: it says which of their cascade layers comes first.
import '@fairgarden/design/utils/global.css'
import '@fairgarden/design/utils/fonts'
import { Ground } from '@fairgarden/design/foundations/ground'
import { ClientProvider } from '@fairgarden/design/utils/ClientProvider'
import { DocumentHead } from '@fairgarden/design/utils/document'
import { isAdministrator } from '@fairgarden/members/lib/administrator'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { isAskedByFriend } from '@fairgarden/members/lib/friends'
import { countAsked } from '@fairgarden/members/lib/hours'
import { href, idHref, type Place } from '@fairgarden/members/lib/href'
import { indicators } from '@fairgarden/members/lib/indicators'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { calledBy } from '@fairgarden/members/lib/listing'
import { duesStandOf } from '@fairgarden/members/lib/dues'
import { shownOf } from '@fairgarden/members/lib/dues-ways'
import { dayNow, yearOf } from '@fairgarden/members/lib/hours-written'
import { duesHere, isKeeper } from '@fairgarden/members/lib/keeper'
import { remindersFor } from '@fairgarden/members/lib/reminders'
import { claimedOf, metBy, nameToAnybody } from '@fairgarden/members/lib/meetings'
import { brandOf } from '@fairgarden/members/lib/site-brand'
import { Frame } from '@fairgarden/members/lib/ui/Frame'
import { nameOf } from '@fairgarden/members/lib/members'
import { inStanding } from '@fairgarden/members/lib/standing'
import { viewerOf } from '@fairgarden/members/lib/viewer'

import { Locale, LocaleProvider } from './_locales'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string; locale: string }>
}): Promise<Metadata> {
  const { tenant, locale } = await params
  const { site } = await viewerOf(tenant)
  const brand = await brandOf(site, { tenant, locale })
  const members = await Locale.Members.text()
  const title = brand ? `${brand.name} ${members}` : members
  return {
    // Each page under it says which it is.
    title: { default: title, template: `%s · ${title}` },
    description: await Locale.MembersDescription.text(),
  }
}

/**
 * The design system's viewport: as wide as the device, at `initial-scale=1`,
 * so a page that runs wider than the screen in large text scrolls sideways
 * rather than zooming out and undoing the reader's text size.
 */
export { viewport } from '@fairgarden/design/utils/document'

// Every locale, theme and flag combination, for the one tenant a deployment
// serves when it serves one. The pages read the session cookie, so each
// renders on request all the same; this names the variants there are.
export const generateStaticParams = indicators.generateStaticParams

// Who is signed in decides the frame and everything in it, so every request
// renders afresh: serving many tenants, no variant is built ahead for Next to
// learn that from.
export const dynamic = 'force-dynamic'

/** Every page is on this one: what tells this app from the others on its site. */
const GROUND = 'heather'

/**
 * The root layout sits below all four segments, as id's does, so the theme
 * can go on <html>, where the design system reads it: `data-theme` forces a
 * mode, and leaving it off follows the OS.
 */
export default indicators.layout(async ({ children, params, locale, prefs }) => {
  const place: Place = { tenant: String(params.tenant), locale }
  const { site, session, member } = await viewerOf(place.tenant)
  const answers = member && inStanding(member) ? member : undefined
  const [confirms, administers, { isOpen: seesList }, asked, claimed, met, dues, keepsDues, reminders] = await Promise.all([
    isConfirmer(place.tenant),
    isAdministrator(place.tenant),
    listAccess(place.tenant),
    answers ? countAsked(site.tenant, answers.sub) : 0,
    answers ? claimedOf(site.tenant, answers.sub) : [],
    member ? metBy(site.tenant, member.sub) : [],
    duesHere(place.tenant).then(async (said) => (said && member ? shownOf((await duesStandOf(site.tenant, member, said)).stand) : null)),
    isKeeper(place.tenant),
    answers ? remindersFor(site, answers) : [],
  ])
  const isFriendAsking = answers && seesList ? await isAskedByFriend(site.tenant, answers.sub) : false
  return (
    // The ground is on <html> too, for what is outside the body: the gutter
    // the scrollbar has to itself, and past the end of the page.
    <LocaleProvider.Html locale={locale} data-theme={prefs.theme} data-ground={GROUND} data-scroll-behavior="smooth">
      <head>
        {/* Text is as large as the device is set to make it, Apple's included. */}
        <DocumentHead />
      </head>
      <Ground preset={GROUND} render={<body />}>
        <ClientProvider locale={locale}>
          <Frame
            brand={await brandOf(site, place)}
            member={
              member
                ? { name: nameOf(member), id: member.id, goesBy: calledBy(member), status: member.status, joinedAt: member.joinedAt, roles: member.roles, confirms, seesList, isAsked: asked > 0, claimed, isFriendAsking, met: met.filter(({ isConfirmed }) => !isConfirmed), hasTag: member.username !== null && nameToAnybody(member) !== null, dues, keepsDues, reminders }
                : null
            }
            administers={administers}
            account={
              session
                ? {
                    who: session.email ?? session.name ?? (member ? nameOf(member) : null),
                    services: idHref(site.issuer, '', locale),
                    account: idHref(site.issuer, '/account', locale),
                    signOut: href('/auth/logout', place),
                  }
                : null
            }
          >
            {children}
          </Frame>
        </ClientProvider>
      </Ground>
    </LocaleProvider.Html>
  )
})
