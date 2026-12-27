import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import { GROUND_COLORS } from '@fairgarden/members/lib/ground'
import { indicators } from '@fairgarden/members/lib/indicators'
import { ICONS, isIcon, markBuiltIn } from '@fairgarden/members/lib/manifest'

/**
 * The organization's mark as a device shows it among its apps: see
 * `lib/manifest.ts`. Drawn once, as the app is built, by which time the logo is
 * a file of its own in `public/`: see `withBrand`. With no logo built in there
 * are none.
 */
export const dynamic = 'force-static'
export const dynamicParams = false

const SERVICE = process.env.FG_MEMBERS_CLIENT_ID?.trim() || 'members'

export const generateStaticParams = () => (markBuiltIn(SERVICE) ? indicators.tenant.generateStaticParams().flatMap((params) => Object.keys(ICONS).map((icon) => ({ ...params, icon }))) : [])

type Params = { params: Promise<{ tenant: string; icon: string }> }

export const GET = async (_: Request, { params }: Params) => {
  const { icon } = await params
  const mark = markBuiltIn(SERVICE)
  if (!mark || !isIcon(icon)) return new Response('Not found', { status: 404 })
  const { size, share, isCut } = ICONS[icon]
  const file = await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), 'public', mark.url))
  const drawn = `data:image/${mark.url.endsWith('.svg') ? 'svg+xml' : 'png'};base64,${file.toString('base64')}`
  const scale = (size * share) / Math.max(mark.width, mark.height)
  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: GROUND_COLORS.light, borderRadius: isCut ? 0 : size * 0.22 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn here, and never on a page */}
        <img src={drawn} width={Math.round(mark.width * scale)} height={Math.round(mark.height * scale)} alt="" />
      </div>
    ),
    { width: size, height: size }
  )
}
