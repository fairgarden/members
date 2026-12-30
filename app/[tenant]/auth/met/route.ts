import { after } from 'next/server'
import { beginSignIn } from '@fairgarden/members/lib/auth'
import { homeSaying, href } from '@fairgarden/members/lib/href'
import { withoutValues } from '@fairgarden/members/lib/log'
import { sayMet } from '@fairgarden/members/lib/meetings'
import { currentSession, keepForAgain, saveFlow } from '@fairgarden/members/lib/session'
import { tellAfter } from '@fairgarden/members/lib/signals'
import { resolveSite } from '@fairgarden/members/lib/site'
import { pathOf, usernameIn } from '@fairgarden/members/lib/username'
import { memberHere } from '@fairgarden/members/lib/viewer'

type Params = { params: Promise<{ tenant: string }> }

// Somebody at the address on a member's name tag says that they met. Signed
// in, it is kept, and that member is asked; not yet, it goes along with the
// sign-in this begins, sealed, and is said once that is over: see
// /auth/callback. An ordinary form, the same with JavaScript or without. Only
// from this service's own pages.
export const POST = async (request: Request, { params }: Params) => {
  const { tenant } = await params
  const site = resolveSite(tenant, request.headers)
  if (!site) return new Response('Not found', { status: 404 })
  const { origin } = new URL(site.url)
  const from = request.headers.get('origin')
  if (from && from !== origin) return new Response('Say so from this service.', { status: 403 })
  const form = await request.formData()
  // In the language of the page it is on.
  const place = { tenant, locale: String(form.get('locale') ?? '') }
  const to = (path: string) => Response.redirect(`${origin}${href(path, place)}`, 303)

  const met = usernameIn(String(form.get('address') ?? ''))
  if (!met) return to('/')
  try {
    const session = await currentSession(site)
    if (session) {
      // The list of members may have a place for them.
      after(() => tellAfter(site))
      const isSaid = !(await memberHere(site, session)) && (await sayMet(site.tenant, session, met))
      // Their page says why not.
      return to(isSaid ? '/' : pathOf(met))
    }
  } catch (error) {
    console.error('[members] that somebody met a member could not be kept', withoutValues(error))
    return to(pathOf(met))
  }
  try {
    const { url, flow } = await beginSignIn(site, pathOf(met), { met })
    await saveFlow(site, flow)
    return Response.redirect(url, 303)
  } catch (error) {
    console.error('[members] the id service could not be asked to sign somebody in', withoutValues(error))
    await keepForAgain(site, pathOf(met))
    return Response.redirect(homeSaying(site, 'unreachable', '/'), 303)
  }
}
