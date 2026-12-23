import { arrive } from '@fairgarden/members/lib/arrival'
import { completeSignIn } from '@fairgarden/members/lib/auth'
import { href } from '@fairgarden/members/lib/href'
import { refreshMember } from '@fairgarden/members/lib/members'
import { nowVerified, openOrganization } from '@fairgarden/members/lib/organization'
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

  // Home, which says what went wrong, whatever page they were on the way to: a
  // member's own would send someone signed out to sign in again, and so round
  // and round. A referral link they came by still counts.
  const failed = (error: string) => {
    const referral = new URL(flow.returnTo, url).searchParams.get('referral')
    const search = new URLSearchParams({ ...(referral ? { referral } : {}), error })
    return Response.redirect(`${url}/?${search}`, 303)
  }

  const query = new URLSearchParams(search)
  // Most often, the person cancelled signing in.
  if (query.has('error')) return failed(query.get('error')!)

  try {
    const { session, preferences, organizer } = await completeSignIn(site, search, flow)
    if (organizer) {
      await openOrganization(site.tenant, session.sub)
      await nowVerified(site.tenant, session)
    }
    // Somebody who was one before there were accounts is one again, once it is them; and one who has joined since has what the list says of them.
    const isMember = (await refreshMember(site.tenant, session.sub, session)) !== undefined
    await arrive(site, { ...session, tenant: site.tenant }, { isMember })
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
