import { render } from 'react-email'
import { VolunteerShift } from '@fairgarden/members/emails/volunteer-shift'
import { sampleDonor, sampleOrganization, sampleShift } from '../../../(lib)/emails/samples'

export const dynamic = 'force-static'

/** The VolunteerShift email with the sample data, as the HTML a mail client receives. */
export async function GET() {
  const html = await render(<VolunteerShift organization={sampleOrganization} volunteer={sampleDonor} {...sampleShift} />)
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
