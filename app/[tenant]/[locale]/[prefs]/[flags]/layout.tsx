import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import { unstable_rethrow } from 'next/navigation'
// Before any component: it says which of their cascade layers comes first.
import '@fairgarden/design/utils/global.css'
import '@fairgarden/design/utils/fonts'
import { Ground } from '@fairgarden/design/foundations/ground'
import { ClientProvider } from '@fairgarden/design/utils/ClientProvider'
import { DocumentHead } from '@fairgarden/design/utils/document'
import { isAdministrator } from '@fairgarden/members/lib/administrator'
import { areCommittees } from '@fairgarden/members/lib/committees-here'
import { getConfig } from '@fairgarden/members/lib/config'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { GROUND } from '@fairgarden/members/lib/ground'
import { appleIcon } from '@fairgarden/members/lib/manifest'
import { NOTHING_WAITS, waitsFor } from '@fairgarden/members/lib/waits'
import { href, idHref, type Place } from '@fairgarden/members/lib/href'
import { indicators } from '@fairgarden/members/lib/indicators'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { calledBy } from '@fairgarden/members/lib/listing'
import { duesHere, isKeeper } from '@fairgarden/members/lib/keeper'
import { hasTag } from '@fairgarden/members/lib/meetings'
import { brandOf } from '@fairgarden/members/lib/site-brand'
import { Frame } from '@fairgarden/members/lib/ui/Frame'
import { nameOf } from '@fairgarden/members/lib/members'
import { inStanding } from '@fairgarden/members/lib/standing'
import { Trouble } from '@fairgarden/members/lib/ui/Trouble'
import { viewerOf, type Viewer } from '@fairgarden/members/lib/viewer'

import { Locale, LocaleProvider } from './_locales'
import { happenedLately } from './events/_ui/happened'

/** Who is looking: undefined where that cannot be looked up, which is said in place of every page. */
const whoLooks = (tenant: string): Promise<Viewer | undefined> =>
  viewerOf(tenant).catch((error: unknown) => {
    // A site there is none of is no failure. Anything else is logged as the page fails, which goes by the same.
    unstable_rethrow(error)
    return undefined
  })

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string; locale: string }>
}): Promise<Metadata> {
  const { tenant, locale } = await params
  const viewer = await whoLooks(tenant)
  const brand = viewer && (await brandOf(viewer.site, { tenant, locale }))
  const members = await Locale.Members.text()
  const title = brand ? `${brand.name} ${members}` : members
  const apple = appleIcon(getConfig().clientId, { tenant })
  return {
    // Each page under it says which it is.
    title: { default: title, template: `%s · ${title}` },
    description: await Locale.MembersDescription.text(),
    // What it is among a device's apps: see `lib/manifest.ts`.
    manifest: href(`/manifest/${locale}`, { tenant }),
    appleWebApp: { capable: true, title: brand?.name ?? members },
    ...(apple ? { icons: { apple } } : {}),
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

/**
 * The root layout sits below all four segments, as id's does, so the theme
 * can go on <html>, where the design system reads it: `data-theme` forces a
 * mode, and leaving it off follows the OS.
 */
export default indicators.layout(async ({ children, params, locale, prefs }) => {
  const place: Place = { tenant: String(params.tenant), locale }
  // The ground is on <html> too, for what is outside the body: the gutter
  // the scrollbar has to itself, and past the end of the page.
  const whole = (frame: ReactNode) => (
    <LocaleProvider.Html locale={locale} data-theme={prefs.theme} data-ground={GROUND} data-scroll-behavior="smooth">
      <head>
        {/* Text is as large as the device is set to make it, Apple's included. */}
        <DocumentHead />
      </head>
      <Ground preset={GROUND} render={<body />}>
        <ClientProvider locale={locale}>{frame}</ClientProvider>
      </Ground>
    </LocaleProvider.Html>
  )

  const viewer = await whoLooks(place.tenant)
  if (!viewer) {
    return whole(
      <Frame brand={undefined} account={null} member={null}>
        <Trouble />
      </Frame>
    )
  }
  const { site, session, member } = viewer
  const [confirms, administers, { isOpen: seesList }, dues, keepsDues, waits, lately, hasCommittees] = await Promise.all([
    isConfirmer(place.tenant),
    isAdministrator(place.tenant),
    listAccess(place.tenant),
    duesHere(place.tenant),
    isKeeper(place.tenant),
    waitsFor(place.tenant),
    happenedLately(place.tenant, locale),
    areCommittees(place.tenant),
  ])
  return whole(
    <Frame
      brand={await brandOf(site, place)}
      member={
        member
          ? { name: nameOf(member), id: member.id, goesBy: calledBy(member), status: member.status, joinedAt: member.joinedAt, roles: member.roles, confirms, seesList, hasCommittees, hasTag: inStanding(member) && hasTag(member), showsWork: member.showsWork, owes: dues !== undefined, keepsDues, waits: waits ?? NOTHING_WAITS, happened: lately?.length ?? 0 }
          : null
      }
      administers={administers}
      account={
        session
          ? {
              name: (member && calledBy(member)) ?? session.name,
              email: session.email ?? null,
              refers: member !== undefined,
              services: idHref(site.issuer, '', locale),
              account: idHref(site.issuer, '/account', locale),
              signOut: href('/auth/logout', place),
            }
          : null
      }
    >
      {children}
    </Frame>
  )
})
