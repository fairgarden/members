import { beginSignIn } from '@fairgarden/members/lib/auth'
import { homeSaying } from '@fairgarden/members/lib/href'
import { saveFlow } from '@fairgarden/members/lib/session'
import { resolveSite } from '@fairgarden/members/lib/site'

type Params = { params: Promise<{ tenant: string }> }

// Off to the site's id service to sign in; it comes back to /auth/callback.
// `?consent` asks the person again what to share.
export const GET = async (request: Request, { params }: Params) => {
  const site = resolveSite((await params).tenant, request.headers)
  if (!site) return new Response('Not found', { status: 404 })
  const query = new URL(request.url).searchParams
  const asked = query.get('returnTo')
  const returnTo = asked?.startsWith('/') && !asked.startsWith('//') ? asked : '/'
  try {
    const { url, flow } = await beginSignIn(site, returnTo, { consent: query.has('consent') })
    await saveFlow(site, flow)
    return Response.redirect(url, 303)
  } catch (error) {
    console.error('[members] the id service could not be asked to sign somebody in', error)
    return Response.redirect(homeSaying(site, 'unreachable', returnTo), 303)
  }
}
