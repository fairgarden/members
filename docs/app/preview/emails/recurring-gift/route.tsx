import { render } from 'react-email'
import { RecurringGift } from '@fairgarden/members/emails/recurring-gift'
import { sampleDonor, sampleMonthlyGift, sampleOrganization } from '../../../(lib)/emails/samples'

export const dynamic = 'force-static'

/** The RecurringGift email with the sample data, as the HTML a mail client receives. */
export async function GET() {
  const html = await render(<RecurringGift organization={sampleOrganization} donor={sampleDonor} {...sampleMonthlyGift} />)
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
