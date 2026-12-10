import { completeSignIn } from '@fairgarden/members/lib/auth'
import { refreshMember } from '@fairgarden/members/lib/members'
import { startSession, takeFlow } from '@fairgarden/members/lib/session'
import { resolveSite } from '@fairgarden/members/lib/site'

type Params = { params: Promise<{ tenant: string }> }

// Back from the site's id service: check what it sent, and start a session
// on this site.
export const GET = async (request: Request, { params }: Params) => {
  const site = resolveSite((await params).tenant, request.headers)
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
    const session = await completeSignIn(site, search, flow)
    // Membership is kept by email address; without it there is nothing to keep.
    if (!session.email) return failed('email_needed')
    await refreshMember(site.tenant, session.sub, session.email, session.name)
    await startSession(site, session)
    return Response.redirect(`${url}${flow.returnTo}`, 303)
  } catch (error) {
    console.error('[members] sign-in failed', error)
    return failed('sign_in_failed')
  }
}
