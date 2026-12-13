import { publishedKeys } from '@fairgarden/members/lib/client-keys'
import { resolveSite } from '@fairgarden/members/lib/site'

type Params = { params: Promise<{ tenant: string }> }

/**
 * The keys this site's id service knows members by, as a JWK Set. Not to be
 * kept by anything in between: the id service keeps it for a minute itself.
 */
export const GET = async (request: Request, { params }: Params) => {
  const site = resolveSite((await params).tenant, request.headers)
  if (!site) return new Response('Not found', { status: 404 })
  return Response.json({ keys: await publishedKeys(site.tenant) }, { headers: { 'Cache-Control': 'no-store' } })
}
