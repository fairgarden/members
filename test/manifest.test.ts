import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LANGUAGE_TAGS } from '@fairgarden/members/lib/languages'
import type { Site } from '@fairgarden/members/lib/site'
import { ROOT } from './helpers/database'

const logoAt = (url: string, width = 40, height = 40) => ({ light: { url, width, height }, dark: null })
const BRAND = { name: 'One', names: { ar: 'واحد' }, site: logoAt('/brand/site.svg'), services: { members: logoAt('/brand/members.svg') } }
const words = { name: 'Members', about: 'About', log: 'Log Hours', code: 'Show Your Code', list: 'Member list' }
const siteAt = (url: string, issuer: string, more: Partial<Site> = {}) => {
  const { origin, pathname } = new URL(url)
  return { tenant: 'one.test', segment: 'host~one.test', url, base: origin, basePath: pathname === '/' ? '' : pathname, issuer, single: true, inPath: false, ...more } as Site
}
const BESIDE = siteAt('https://one.test/members', 'https://one.test/id')
const APART = siteAt('https://members.one.test/', 'https://id.one.test')

const load = async (brand?: unknown) => {
  vi.stubEnv('FG_BRAND', brand ? JSON.stringify(brand) : '')
  return import('@fairgarden/members/lib/manifest')
}

beforeEach(() => vi.resetModules())
afterEach(() => vi.unstubAllEnvs())

describe('what a site is among the apps of a device', () => {
  it('goes by the organization’s name, in the page’s language and its direction, and opens the first page in no language of its own', async () => {
    const { manifestOf } = await load(BRAND)
    const manifest = manifestOf(APART, { service: 'members', brand: { name: 'واحد', logo: null }, locale: 'ar', words })
    expect(manifest).toMatchObject({ name: 'واحد', lang: 'ar', dir: 'rtl', id: '/', start_url: '/', display: 'standalone' })
    expect(manifest.shortcuts).toEqual([
      { name: 'Log Hours', url: '/hours#log-hours' },
      { name: 'Show Your Code', url: '/tag' },
      { name: 'Member list', url: '/list' },
    ])
    expect(manifestOf(APART, { service: 'members', brand: undefined, locale: 'en', words }).name).toBe('Members')
  })

  it('has every service in it where they are at one address, and itself alone where they are not', async () => {
    const { manifestOf } = await load(BRAND)
    const scopeOf = (site: Site) => manifestOf(site, { service: 'members', brand: undefined, locale: 'en', words })
    expect(scopeOf(BESIDE)).toMatchObject({ id: '/members', start_url: '/members', scope: '/' })
    expect(scopeOf(APART).scope).toBe('/')
    expect(scopeOf(siteAt('https://one.test/members', 'https://id.one.test')).scope).toBe('/members')
    vi.stubEnv('FG_MEMBERS_PROCEDURE_URL', 'https://one.test/procedure')
    expect(scopeOf(siteAt('https://one.test/members', 'https://id.one.test')).scope).toBe('/')
    // What it opens is in its scope, or a browser takes neither.
    for (const site of [BESIDE, APART]) expect(scopeOf(site).start_url!.startsWith(scopeOf(site).scope!)).toBe(true)
  })

  it('has the organization’s mark, or else this service’s, in every size and one to cut', async () => {
    const { appleIcon, manifestOf, markBuiltIn, ICONS } = await load(BRAND)
    const { icons } = manifestOf(APART, { service: 'members', brand: undefined, locale: 'en', words })
    expect(icons).toEqual([
      { src: '/manifest/icons/192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/manifest/icons/512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/manifest/icons/any', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ])
    expect(markBuiltIn('members')?.url).toBe('/brand/site.svg')
    expect(appleIcon('members', { tenant: 'host~one.test' })).toBe('/manifest/icons/apple')
    expect(ICONS.apple.size).toBe(180)
    // The corners of a square mark stay in what a phone leaves of an icon it cuts: a circle, four fifths as wide.
    expect(ICONS.any.share * Math.SQRT2).toBeLessThan(0.83)
    vi.resetModules()
    expect((await load({ ...BRAND, site: null })).markBuiltIn('members')?.url).toBe('/brand/members.svg')
  })

  it('has the logo as it is where the build was given none, as one of many sites', async () => {
    const { appleIcon, manifestOf } = await load()
    const iconsOf = (logo: ReturnType<typeof logoAt> | null) => manifestOf(APART, { service: 'members', brand: { name: 'One', logo }, locale: 'en', words }).icons
    expect(iconsOf(logoAt('/brand/0.svg'))).toEqual([{ src: '/brand/0.svg', sizes: 'any', type: 'image/svg+xml' }])
    expect(iconsOf(logoAt('https://id.test/brand/0.png', 300, 200))).toEqual([{ src: 'https://id.test/brand/0.png', sizes: '300x200', type: 'image/png' }])
    expect(iconsOf(null)).toEqual([])
    expect(appleIcon('members', { tenant: 'host~one.test' })).toBeUndefined()
  })

  it('has no question in any address of it', async () => {
    const { manifestOf } = await load(BRAND)
    for (const site of [BESIDE, APART]) expect(JSON.stringify(manifestOf(site, { service: 'members', brand: undefined, locale: 'en', words }))).not.toContain('?')
  })
})

describe.each(LANGUAGE_TAGS)('the words of it in %s', (language) => {
  const wordsIn = (folder: string) => {
    const lines = readFileSync(path.join(ROOT, 'app/[tenant]', folder, `_locales/${language}.ftl`), 'utf8').matchAll(/^([a-z-]+) = (.+)$/gm)
    return Object.fromEntries([...lines].map(([, key, value]) => [key, value]))
  }
  it('are what the pages it leads to have for the same', () => {
    const [here, pages] = [wordsIn('manifest'), wordsIn('[locale]/[prefs]/[flags]')]
    expect(here).toEqual({ members: pages.members, about: pages['members-description'], 'log-hours': pages['go-log-hours'], 'show-your-code': pages['show-your-code'], 'member-list': pages['member-list'] })
  })
})
