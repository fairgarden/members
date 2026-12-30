import { takeCommitteeResult } from '@fairgarden/members/lib/committee-results'
import { tellOnceAnswered } from '@fairgarden/members/lib/site-request'
import { sayIn } from '../_words'

// Meetings says what one decided of who is on a committee: see lib/committee-results.ts.
export const POST = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) => {
  const { tenant } = await params
  const response = await takeCommitteeResult(request, tenant, sayIn(request))
  if (response.ok) tellOnceAnswered(request, tenant)
  return response
}
