import { Button } from '@fairgarden/design/actions/button'
import { Link } from '@fairgarden/members/lib/link'
import { Page, Stack } from '@fairgarden/members/lib/ui/Page'
import { LocaleList } from '../_locales'

/** The same whether there never was such a member, or their membership is on hold: that is only for whoever may let people in to know. */
export default function NobodyHere() {
  return (
    <Page title={<LocaleList.NobodyHere />} lede={<LocaleList.NobodyHereNote />}>
      <Stack row>
        <Button render={<Link href="/list" />} nativeButton={false}>
          <LocaleList.SeeMemberList />
        </Button>
      </Stack>
    </Page>
  )
}
