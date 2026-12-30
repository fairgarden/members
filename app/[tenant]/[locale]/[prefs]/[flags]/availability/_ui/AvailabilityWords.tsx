import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'

/** Who sees what a member says here, over the form: before they say anything. */
export const AvailabilityWords = ({ isOnHold }: { isOnHold: boolean }) => (
  <p>
    <Locale.WhenFreeSeen />
    {isOnHold ? (
      <>
        {' '}
        <Locale.WhenFreeOnHold />
      </>
    ) : null}
  </p>
)
