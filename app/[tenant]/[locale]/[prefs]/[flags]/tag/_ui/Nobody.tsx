import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { Link } from '@fairgarden/members/lib/link'
import { LanguageSwitch } from '@fairgarden/members/lib/ui/LanguageSwitch'
import { Page, Stack } from '@fairgarden/members/lib/ui/Page'

/**
 * At an address that leads to nobody. The same words whether nobody ever went
 * by it, their membership is on hold, or it is not a name: which of those is
 * not said. Not by Next's `notFound`: as of 16.5, the page that sends is
 * empty until its scripts have run. So its status is 200, and its page tells
 * search engines to leave it out.
 */
export function Nobody() {
  return (
    <Page title={<Locale.Nobody />} lede={<Locale.NobodyNote />}>
      <Stack row>
        <Button render={<Link href="/" />} nativeButton={false}>
          <Locale.GoToMembers />
        </Button>
      </Stack>
      <LanguageSwitch />
    </Page>
  )
}
