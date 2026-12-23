import { assignRoles } from '@fairgarden/members/lib/role-assignments'

// Whoever runs the deployment says here what somebody is to the organization:
// see lib/role-assignments.ts. The tenant comes after `/api`, as for every API.
export const POST = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) =>
  assignRoles(request, (await params).tenant)
