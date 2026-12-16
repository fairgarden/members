import { render } from 'react-email'
import { PaymentFailed } from '@fairgarden/members/emails/payment-failed'
import { sampleDeclinedGift, sampleDonor, sampleOrganization } from '../../../(lib)/emails/samples'

export const dynamic = 'force-static'

/** The PaymentFailed email with the sample data, as the HTML a mail client receives. */
export async function GET() {
  const html = await render(<PaymentFailed organization={sampleOrganization} donor={sampleDonor} {...sampleDeclinedGift} />)
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
