import { after } from 'next/server'
import { assignRoles } from '@fairgarden/members/lib/role-assignments'
import { tellAfter } from '@fairgarden/members/lib/signals'
import { resolveSite } from '@fairgarden/members/lib/site'

// Whoever runs the deployment says here what somebody is to the organization:
// see lib/role-assignments.ts. The tenant comes after `/api`, as for every API.
export const POST = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) => {
  const { tenant } = await params
  const site = resolveSite(tenant, request.headers)
  if (site) after(() => tellAfter(site))
  return assignRoles(request, tenant)
}
