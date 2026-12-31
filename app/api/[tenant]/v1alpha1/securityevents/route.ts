import { takeEvent } from '@fairgarden/members/lib/security-events'
import { tellOnceAnswered } from '@fairgarden/members/lib/site-request'

// The id service, saying what has changed of somebody: see lib/security-events.ts.
export const POST = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) => {
  const { tenant } = await params
  const response = await takeEvent(request, tenant)
  if (response.ok) tellOnceAnswered(request, tenant)
  return response
}
