import { render } from 'react-email'
import { Newsletter } from '@fairgarden/members/emails/newsletter'
import { sampleNewsletter, sampleOrganization } from '../../../(lib)/emails/samples'

export const dynamic = 'force-static'

/** The Newsletter email with the sample data, as the HTML a mail client receives. */
export async function GET() {
  const html = await render(<Newsletter organization={sampleOrganization} {...sampleNewsletter} />)
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
