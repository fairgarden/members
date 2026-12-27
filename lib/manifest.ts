import type { MetadataRoute } from 'next'
import { getDirection } from '@fairgarden/design/utils/direction'
import { builtBrand } from '@fairgarden/distribution/brand'
import type { Brand, LogoImage } from './brand.ts'
import { GROUND_COLORS } from './ground.ts'
import { href, type Place } from './href.ts'
import { indicators } from './indicators.ts'
import { procedureUrl } from './policy-deliveries.ts'
import type { Site } from './site.ts'

/**
 * What this site is as an app of a phone or a computer: this service's first
 * page, by the organization's name and with its mark. A browser that puts it there asks for no worker of its own, and there
 * is none: nothing of anybody's is kept on the device.
 */

/**
 * Its icons, drawn as the app is built, from the logo that is built in (see
 * `brand.ts`). How much of each the mark takes: a phone cuts one to its own
 * shape, and leaves a circle four fifths as wide as it is.
 */
export const ICONS = {
  192: { size: 192, share: 0.76, isCut: false },
  512: { size: 512, share: 0.76, isCut: false },
  any: { size: 512, share: 0.58, isCut: true },
  apple: { size: 180, share: 0.7, isCut: true },
} as const
export type Icon = keyof typeof ICONS
export const isIcon = (value: string): value is `${Icon}` => Object.hasOwn(ICONS, value)

/** The organization's own mark, or else this service's: undefined where the build was given none, and nothing is drawn. */
export const markBuiltIn = (service: string): LogoImage | undefined => builtBrand('')?.logo?.light ?? builtBrand(service)?.logo?.light

const iconHref = (icon: Icon, place: Place) => href(`/manifest/icons/${icon}`, { tenant: place.tenant })

/** For Apple's phones, which read no icon in a manifest. */
export const appleIcon = (service: string, place: Place): string | undefined => (markBuiltIn(service) ? iconHref('apple', place) : undefined)

const iconsOf = (service: string, brand: Brand | undefined, place: Place): MetadataRoute.Manifest['icons'] => {
  if (markBuiltIn(service)) {
    return [
      ...([192, 512] as const).map((icon) => ({ src: iconHref(icon, place), sizes: `${icon}x${icon}`, type: 'image/png', purpose: 'any' as const })),
      { src: iconHref('any', place), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ]
  }
  // A deployment of many sites is built with nobody's: a browser takes the logo as it is.
  const logo = brand?.logo?.light
  if (!logo) return []
  const isDrawn = new URL(logo.url, 'http://members').pathname.endsWith('.svg')
  return [{ src: logo.url, sizes: isDrawn ? 'any' : `${logo.width}x${logo.height}`, type: isDrawn ? 'image/svg+xml' : 'image/png' }]
}

/** Where the organization's account and its documents are at this address too, all of it is in the window it opens. Where another service is somewhere else, the window says so itself. */
const scopeOf = (site: Site): string => {
  const { origin } = new URL(site.url)
  return [site.issuer, procedureUrl(site)].some((url) => url !== undefined && new URL(url).origin === origin) ? '/' : site.basePath || '/'
}

export const manifestOf = (site: Site, { service, brand, locale, words }: { service: string; brand: Brand | undefined; locale: string; words: { name: string; about: string; log: string; code: string; list: string } }): MetadataRoute.Manifest => {
  // The one address there is of the first page: which language it is in is the browser's to say, as on every page.
  const home: Place = { tenant: site.segment, locale: indicators.defaultLocale }
  const start = site.basePath || '/'
  return {
    id: start,
    name: brand?.name ?? words.name,
    description: words.about,
    lang: locale,
    dir: getDirection(locale),
    start_url: start,
    scope: scopeOf(site),
    display: 'standalone',
    background_color: GROUND_COLORS.light,
    theme_color: GROUND_COLORS.light,
    icons: iconsOf(service, brand, home),
    shortcuts: [
      { name: words.log, url: href('/hours#log-hours', home) },
      { name: words.code, url: href('/tag', home) },
      { name: words.list, url: href('/list', home) },
    ],
  }
}
