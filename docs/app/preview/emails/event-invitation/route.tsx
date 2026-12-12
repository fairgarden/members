import { render } from 'react-email'
import { EventInvitation } from '@fairgarden/members/emails/event-invitation'
import { sampleDirector, sampleDonor, sampleInvitation, sampleOrganization } from '../../../(lib)/emails/samples'

export const dynamic = 'force-static'

/** The EventInvitation email with the sample data, as the HTML a mail client receives. */
export async function GET() {
  const html = await render(<EventInvitation organization={sampleOrganization} recipient={sampleDonor} signature={sampleDirector} {...sampleInvitation} />)
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
