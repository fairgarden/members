import type { Metadata } from 'next'
import { Button } from '@fairgarden/design/actions/button'
import { IndexRow, IndexRowMeta, IndexRows, IndexRowsList } from '@fairgarden/design/content/index-rows'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { refer } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/actions'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import { referralsOf } from '@fairgarden/members/lib/members'
import { Page } from '@fairgarden/members/lib/ui/Page'
import { PolicyNote } from '@fairgarden/members/lib/ui/PolicyNote'
import styles from './referrals.module.css'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.ReferSomeone.text() }
}

/** A member's referral links: each one lets one person join with them as referrer. */
export default async function ReferralsPage({ params, searchParams }: PageProps) {
  const { site, place, member } = await memberOf({ params, searchParams }, '/referrals')
  const links = (await referralsOf(site.tenant, member.sub)).filter(
    (referral) => !referral.usedBy && referral.expiresAt > new Date()
  )
  return (
    <Page title={<Locale.ReferSomeone />}>
      <PolicyNote>
        <Locale.ReferNote />
      </PolicyNote>
      <form action={refer.bind(null, place)}>
        <Button type="submit">
          <Locale.CreateReferral />
        </Button>
      </form>
      {/* After the button, so it stays where it is however many there are. The newest is right under it. */}
      {links.length > 0 ? (
        <IndexRows kind="article" render={<div />}>
          <IndexRowsList id="referrals">
            {links.map((referral) => (
              <IndexRow key={referral.id}>
                <span dir="ltr" className={`${type.typeData} ${styles.url}`}>{`${site.url}/?referral=${referral.id}`}</span>
                <IndexRowMeta>
                  <Locale.ReferralUntil day={dayIn(place.locale ?? 'en', referral.expiresAt)} />
                </IndexRowMeta>
              </IndexRow>
            ))}
          </IndexRowsList>
        </IndexRows>
      ) : null}
    </Page>
  )
}
