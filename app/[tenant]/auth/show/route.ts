import { beginShowing } from '@fairgarden/members/lib/auth'
import { withoutValues } from '@fairgarden/members/lib/log'
import { shownLanguage } from '@fairgarden/members/lib/remember'
import { languageLeft, profileAt, SHOWING, tellOfShowing } from '@fairgarden/members/lib/shown'
import { currentSession, saveFlow } from '@fairgarden/members/lib/session'
import { resolveSite } from '@fairgarden/members/lib/site'

type Params = { params: Promise<{ tenant: string }> }

// Off to the site's id service with one question: whether other members may be
// shown their address and their number. It comes back to /auth/callback, as
// signing in does, which this is not: with nobody signed in here, or an id
// service that does not know the question, their profile says what there is to.
export const GET = async (request: Request, { params }: Params) => {
  const { tenant } = await params
  const site = resolveSite(tenant, request.headers)
  if (!site) return new Response('Not found', { status: 404 })
  const locale = languageLeft(site, tenant, request.headers.get('referer')) ?? (await shownLanguage())
  const profile = profileAt(site, { tenant, locale })
  try {
    if (!(await currentSession(site))) return Response.redirect(profile, 303)
    const begun = await beginShowing(site, { returnTo: SHOWING, locale })
    if (!begun) return Response.redirect(profile, 303)
    await saveFlow(site, begun.flow)
    return Response.redirect(begun.url, 303)
  } catch (error) {
    console.error('[members] the id service could not be asked what to show the other members', withoutValues(error))
    await tellOfShowing(site, 'unreachable')
    return Response.redirect(profile, 303)
  }
}
