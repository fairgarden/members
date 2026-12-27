import { getConfig } from '@fairgarden/members/lib/config'
import { indicators } from '@fairgarden/members/lib/indicators'
import { manifestOf } from '@fairgarden/members/lib/manifest'
import { resolveSite } from '@fairgarden/members/lib/site'
import { brandOf } from '@fairgarden/members/lib/site-brand'
import { LocaleManifest } from '../_locales'

type Params = { params: Promise<{ tenant: string; locale: string }> }

/** What this site is among a device's apps, in a language: see `lib/manifest.ts`. Beside the pages, as signing in is: it is the same whoever asks. */
export const GET = async (request: Request, { params }: Params) => {
  const { tenant, locale } = await params
  const site = resolveSite(tenant, request.headers)
  if (!site || !indicators.isLocale(locale)) return new Response('Not found', { status: 404 })
  const [name, about, log, code, list] = await Promise.all([LocaleManifest.Members, LocaleManifest.About, LocaleManifest.LogHours, LocaleManifest.ShowYourCode, LocaleManifest.MemberList].map((message) => message.text(undefined, { locale })))
  const service = getConfig().clientId
  const manifest = manifestOf(site, { service, brand: await brandOf(site, { tenant, locale }), locale, words: { name, about, log, code, list } })
  return Response.json(manifest, { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=3600' } })
}
