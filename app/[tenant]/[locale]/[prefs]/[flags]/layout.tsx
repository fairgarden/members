import type { Metadata, Viewport } from 'next'
// Before any component: it says which of their cascade layers comes first.
import '@fairgarden/design/utils/global.css'
import '@fairgarden/design/utils/fonts'
import { Ground } from '@fairgarden/design/foundations/ground'
import { ClientProvider } from '@fairgarden/design/utils/ClientProvider'
import { href, idHref, type Place } from '@fairgarden/members/lib/href'
import { indicators } from '@fairgarden/members/lib/indicators'
import { brandOf } from '@fairgarden/members/lib/site-brand'
import { Frame } from '@fairgarden/members/lib/ui/Frame'
import { nameOf } from '@fairgarden/members/lib/members'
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
 * As wide as the device. Next's default `initial-scale=1` is left out, as MDN
 * advises: it matters only to a page wider than the screen, which none is.
 */
export const viewport: Viewport = { width: 'device-width', initialScale: undefined }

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
  return (
    // The ground is on <html> too, for what is outside the body: the gutter
    // the scrollbar has to itself, and past the end of the page.
    <LocaleProvider.Html locale={locale} data-theme={prefs.theme} data-ground={GROUND} data-scroll-behavior="smooth">
      <head>
        {/*
         * Text is as large as the OS or browser is set to make it: the design
         * system sizes it in rem, off a root left at the browser's size. Here
         * rather than in the metadata, which can stream into <body> after the
         * page is first laid out.
         */}
        <meta name="text-scale" content="scale" />
      </head>
      <Ground preset={GROUND} render={<body />}>
        <ClientProvider locale={locale}>
          <Frame
            brand={await brandOf(site, place)}
            member={
              member
                ? { name: nameOf(member), status: member.status, joinedAt: member.joinedAt, roles: member.roles }
                : null
            }
            account={
              session
                ? {
                    who: session.email ?? session.name,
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
