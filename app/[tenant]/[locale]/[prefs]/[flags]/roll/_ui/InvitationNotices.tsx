import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'

/** A count in an address, which anybody could have written. */
export const countIn = (value: string | undefined): number | undefined => (value && /^\d{1,4}$/.test(value) ? Number(value) : undefined)

/** How inviting everyone went. */
export function SentNotice({ sent, failed }: { sent?: string; failed?: string }) {
  const [went, stayed] = [countIn(sent), countIn(failed)]
  return (
    <>
      {went ? <Alert status="success" statusLabel={<Locale.StatusSuccess />} title={<Locale.InvitedPeople sent={went} />} /> : null}
      {stayed ? <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<Locale.NotInvited failed={stayed} />} /> : null}
    </>
  )
}
