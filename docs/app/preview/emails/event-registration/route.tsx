import { render } from 'react-email'
import { EventRegistration } from '@fairgarden/members/emails/event-registration'
import { sampleDonor, sampleOrganization, sampleRegistration } from '../../../(lib)/emails/samples'

export const dynamic = 'force-static'

/** The EventRegistration email with the sample data, as the HTML a mail client receives. */
export async function GET() {
  const html = await render(<EventRegistration organization={sampleOrganization} registrant={sampleDonor} {...sampleRegistration} />)
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
