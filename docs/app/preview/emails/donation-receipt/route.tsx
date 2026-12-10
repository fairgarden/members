import { render } from 'react-email'
import { DonationReceipt } from '@fairgarden/members/emails/donation-receipt'
import { sampleDirector, sampleDonor, sampleOrganization, sampleTributeGift } from '../../../(lib)/emails/samples'

export const dynamic = 'force-static'

/** The DonationReceipt email with the sample data, as the HTML a mail client receives. */
export async function GET() {
  const html = await render(<DonationReceipt organization={sampleOrganization} donor={sampleDonor} signature={sampleDirector} {...sampleTributeGift} />)
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
