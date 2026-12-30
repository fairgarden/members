import { after } from 'next/server'
import { arrive } from '@fairgarden/members/lib/arrival'
import { completeSignIn } from '@fairgarden/members/lib/auth'
import { beganJustNow, pageIn } from '@fairgarden/members/lib/flow-state'
import { homeSaying, href } from '@fairgarden/members/lib/href'
import { withoutValues } from '@fairgarden/members/lib/log'
import { sayMet } from '@fairgarden/members/lib/meetings'
import { rememberSignIn } from '@fairgarden/members/lib/people'
import { nowVerified, openOrganization } from '@fairgarden/members/lib/organization'
import { rememberPerson, shownLanguage } from '@fairgarden/members/lib/remember'
import { currentSession, forgetWanted, keepForAgain, saveCame, startSession, takeFlow } from '@fairgarden/members/lib/session'
import { finishShowing, SHOWING, tellOfShowing } from '@fairgarden/members/lib/shown'
import { tellAfter } from '@fairgarden/members/lib/signals'
import { resolveSite } from '@fairgarden/members/lib/site'

type Params = { params: Promise<{ tenant: string }> }

// Back from the site's id service: check what it sent, and start a session
// on this site.
export const GET = async (request: Request, { params }: Params) => {
  const { tenant } = await params
  const site = resolveSite(tenant, request.headers)
  if (!site) return new Response('Not found', { status: 404 })
  const { origin } = new URL(site.url)
  const { search, searchParams: query } = new URL(request.url)
  const state = query.get('state') ?? ''
  const page = pageIn(state)

  // Home, which says what went wrong, whatever page they were on the way to:
  // that one would send them to sign in again, and so round and round.
  const failed = async (error: string) => {
    await keepForAgain(site, page)
    return Response.redirect(homeSaying(site, error, page), 303)
  }

  const flow = await takeFlow(site, state)
  if (!flow) {
    // They are in by now, from another tab.
    const session = await currentSession(site).catch((error: unknown) => void console.error('[members] who is signed in could not be looked up', withoutValues(error)))
    if (session) {
      // What they chose to show is at the id service, and came back with nobody here to know it for theirs.
      if (page === SHOWING && !query.has('error')) await tellOfShowing(site, 'unfinished')
      return Response.redirect(`${origin}${href(page, { tenant, locale: await shownLanguage() })}`, 303)
    }
    return failed(beganJustNow(state) ? 'not_kept' : 'expired')
  }
  // Not to sign in, as the sealed cookie says and nothing that came back can.
  if (flow.asks === 'shown') return Response.redirect(await finishShowing(site, { tenant, locale: flow.locale ?? (await shownLanguage()), search, flow }), 303)
  // Most often, the person cancelled signing in.
  if (query.has('error')) return failed(query.get('error')!)

  try {
    const { came, told, idToken, preferences, organizer } = await completeSignIn(site, search, flow)
    const known = await rememberSignIn(site.tenant, came, told)
    // It was ended while they were on the way here.
    if (!known) return failed('ended_meanwhile')
    const { isMember } = known
    const session = { ...came, ...known.has, idToken }
    if (organizer) {
      await openOrganization(site.tenant, session.sub)
      await nowVerified(site.tenant, session)
    }
    // Somebody who was one before there were accounts is one again, once it is them; and one who has joined since has what the list says of them.
    const arrived = await arrive(site, { ...session, tenant: site.tenant }, { isMember })
    after(() => tellAfter(site))
    // Whatever they chose to show is here with this.
    await tellOfShowing(site, undefined)
    await startSession(site, session, { isMember: isMember || arrived !== undefined })
    await saveCame(site)
    await forgetWanted(site)
    // Whom they signed in to say they met. A member needs nobody to bring them: to them it is that member's page, where they were, which also says to anybody else why it can't be said now.
    const { met } = flow
    const isSaid = met !== undefined && !isMember && !arrived && (await sayMet(site.tenant, session, met))
    // Back where they started, in the language they read: the id service may
    // have just asked them.
    const locale = await rememberPerson(site, preferences)
    return Response.redirect(`${origin}${href(isSaid ? '/' : page, { tenant, locale })}`, 303)
  } catch (error) {
    console.error('[members] sign-in failed', withoutValues(error))
    return failed('sign_in_failed')
  }
}
