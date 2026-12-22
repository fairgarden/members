import { bundleShared } from '@fairgarden/members/lib/policy'
import { resolveSite } from '@fairgarden/members/lib/site'

const failure = (code: number, reason: string, message: string) =>
  Response.json({ apiVersion: 'v1', kind: 'Status', metadata: {}, status: 'Failure', code, reason, message }, { status: code, headers: { 'Cache-Control': 'no-store' } })

// The rules members decides by, for anyone to check a decision with an opa of
// their own: `current`, or the revision in force.
export const GET = async (request: Request, { params }: { params: Promise<{ tenant: string; name: string }> }) => {
  const { tenant, name } = await params
  const site = resolveSite(tenant, request.headers)
  if (!site) return failure(404, 'NotFound', 'There is no such site.')
  let found
  try {
    found = await bundleShared(site)
  } catch (error) {
    console.error('[members] the policy could not be read', error)
    return failure(503, 'ServiceUnavailable', 'The policy could not be read. Nothing it decides can be done until it can.')
  }
  if (!found) return failure(404, 'NotFound', 'No bundle decides here, so there is none to download.')
  const { revision, file } = found
  if (name !== 'current' && name !== revision) return failure(404, 'NotFound', `Only the policy in force can be downloaded, and that is revision ${revision}.`)
  return new Response(file as Uint8Array<ArrayBuffer>, {
    headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/gzip', 'Content-Disposition': `attachment; filename="policy-${revision}.tar.gz"` },
  })
}
