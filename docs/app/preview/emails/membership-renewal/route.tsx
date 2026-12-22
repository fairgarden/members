import { render } from 'react-email'
import { MembershipRenewal } from '@fairgarden/members/emails/membership-renewal'
import { sampleDonor, sampleMembership, sampleOrganization } from '../../../(lib)/emails/samples'

export const dynamic = 'force-static'

/** The MembershipRenewal email with the sample data, as the HTML a mail client receives. */
export async function GET() {
  const html = await render(<MembershipRenewal organization={sampleOrganization} member={sampleDonor} {...sampleMembership} />)
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
