import { render } from 'react-email'
import { Appeal } from '@fairgarden/members/emails/appeal'
import { sampleAppeal, sampleDonor, sampleOrganization } from '../../../(lib)/emails/samples'

export const dynamic = 'force-static'

/** The Appeal email with the sample data, as the HTML a mail client receives. */
export async function GET() {
  const html = await render(<Appeal organization={sampleOrganization} recipient={sampleDonor} {...sampleAppeal} />)
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
