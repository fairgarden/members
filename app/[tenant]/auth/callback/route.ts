import { completeSignIn } from '@fairgarden/members/lib/auth'
import { href } from '@fairgarden/members/lib/href'
import { refreshMember } from '@fairgarden/members/lib/members'
import { rememberPerson } from '@fairgarden/members/lib/remember'
import { startSession, takeFlow } from '@fairgarden/members/lib/session'
import { resolveSite } from '@fairgarden/members/lib/site'

type Params = { params: Promise<{ tenant: string }> }

// Back from the site's id service: check what it sent, and start a session
// on this site.
export const GET = async (request: Request, { params }: Params) => {
  const { tenant } = await params
  const site = resolveSite(tenant, request.headers)
  if (!site) return new Response('Not found', { status: 404 })
  const { url } = site
  const search = new URL(request.url).search
  const flow = await takeFlow(site)
  if (!flow) return Response.redirect(`${url}/?error=expired`, 303)

  // Back where they started — a referral link, say — with what went wrong.
  const failed = (error: string) => {
    const back = new URL(`${url}${flow.returnTo}`)
    back.searchParams.set('error', error)
    return Response.redirect(back.href, 303)
  }

  const query = new URLSearchParams(search)
  // Most often, the person cancelled signing in.
  if (query.has('error')) return failed(query.get('error')!)

  try {
    const { session, preferences } = await completeSignIn(site, search, flow)
    await refreshMember(site.tenant, session.sub, session)
    await startSession(site, session)
    // Back where they started, in the language they read: the id service may
    // have just asked them.
    const locale = await rememberPerson(site, preferences)
    const { origin } = new URL(url)
    return Response.redirect(`${origin}${href(flow.returnTo, { tenant, locale })}`, 303)
  } catch (error) {
    console.error('[members] sign-in failed', error)
    return failed('sign_in_failed')
  }
}
