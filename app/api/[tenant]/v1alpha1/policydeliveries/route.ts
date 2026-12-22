import { takeDelivery } from '@fairgarden/members/lib/policy-deliveries'

/** Long enough for procedure to compile the policy meanwhile. */
export const maxDuration = 60

// Procedure says here which version of the organization's policy is in force:
// see lib/policy-deliveries.ts.
export const POST = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) =>
  takeDelivery(request, (await params).tenant)
