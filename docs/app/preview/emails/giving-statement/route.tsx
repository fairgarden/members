import { render } from 'react-email'
import { GivingStatement } from '@fairgarden/members/emails/giving-statement'
import { sampleDonor, sampleGivingYear, sampleOrganization } from '../../../(lib)/emails/samples'

export const dynamic = 'force-static'

/** The GivingStatement email with the sample data, as the HTML a mail client receives. */
export async function GET() {
  const html = await render(<GivingStatement organization={sampleOrganization} donor={sampleDonor} {...sampleGivingYear} />)
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
