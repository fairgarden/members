import { arrive } from '@fairgarden/members/lib/arrival'
import { completeSignIn } from '@fairgarden/members/lib/auth'
import { homeSaying, href } from '@fairgarden/members/lib/href'
import { sayMet } from '@fairgarden/members/lib/meetings'
import { refreshMember } from '@fairgarden/members/lib/members'
import { nowVerified, openOrganization } from '@fairgarden/members/lib/organization'
import { rememberPerson, shownLanguage } from '@fairgarden/members/lib/remember'
import { startSession, takeFlow } from '@fairgarden/members/lib/session'
import { finishShowing, tellOfShowing } from '@fairgarden/members/lib/shown'
import { resolveSite } from '@fairgarden/members/lib/site'
import { pathOf } from '@fairgarden/members/lib/username'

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
  // Not to sign in, as the sealed cookie says and nothing that came back can.
  if (flow.asks === 'shown') return Response.redirect(await finishShowing(site, { tenant, locale: flow.locale ?? (await shownLanguage()), search, flow }), 303)

  // Home, which says what went wrong, whatever page they were on the way to: a
  // member's own would send someone signed out to sign in again, and so round
  // and round. A referral link they came by still counts.
  const failed = (error: string) => Response.redirect(homeSaying(site, error, flow.returnTo), 303)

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
    const arrived = await arrive(site, { ...session, tenant: site.tenant }, { isMember })
    // Whatever they chose to show is here with this.
    await tellOfShowing(site, undefined)
    await startSession(site, session, { isMember: isMember || arrived !== undefined })
    // Whom they signed in to say they met. A member needs nobody to bring them: to them it is that member's page, which also says to anybody else why it can't be said now.
    const { met } = flow
    const isSaid = met !== undefined && !isMember && !arrived && (await sayMet(site.tenant, session, met))
    const returnTo = met === undefined || isSaid ? flow.returnTo : pathOf(met)
    // Back where they started, in the language they read: the id service may
    // have just asked them.
    const locale = await rememberPerson(site, preferences)
    const { origin } = new URL(url)
    return Response.redirect(`${origin}${href(returnTo, { tenant, locale })}`, 303)
  } catch (error) {
    console.error('[members] sign-in failed', error)
    return failed('sign_in_failed')
  }
}
