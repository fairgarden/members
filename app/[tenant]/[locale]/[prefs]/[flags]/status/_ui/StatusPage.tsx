import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import { changesOf, goodStandingOf } from '@fairgarden/members/lib/membership'
import { rolesHeldIn } from '@fairgarden/members/lib/members'
import { isNobodyLeft, renewalSaid } from '@fairgarden/members/lib/policy'
import { MembershipFacts } from '@fairgarden/members/lib/ui/MembershipFacts'
import { Note, Page, Section } from '@fairgarden/members/lib/ui/Page'
import { PolicyNote } from '@fairgarden/members/lib/ui/PolicyNote'
import { LocaleStatus } from '../_locales'
import { Changes, GoodStanding } from './Kept'
import { OwnNote } from './OwnNote'
import { Positions } from './Positions'
import styles from './status.module.css'

/** What a member is here, for them: how they stand by the documents, when that is renewed, and each time it was changed. Somebody whose membership is on hold reads why. */
export async function StatusPage({ params, searchParams }: PageProps) {
  const { site, member } = await memberOf({ params, searchParams }, '/status')
  const { tenant, locale } = await params
  const [asks, renewal, changes, confirms] = await Promise.all([goodStandingOf(site, member, true), renewalSaid(site), changesOf(site.tenant, member.sub), isConfirmer(tenant)])
  // Somebody who can is told what that takes: see `OwnNote`.
  const nobody = !confirms && (await isNobodyLeft(site, await rolesHeldIn(site.tenant)))
  return (
    <Page title={<Locale.YourStatus />} lede={<Locale.YourStatusLede />}>
      <MembershipFacts status={member.status} joinedAt={member.joinedAt} roles={member.roles} />
      <Note>{confirms ? <OwnNote site={site} sub={member.sub} locale={locale} /> : <LocaleStatus.MembershipNote />}</Note>
      {nobody ? (
        <Note>
          <LocaleStatus.NobodyCan />
        </Note>
      ) : null}
      <Positions site={site} member={member} locale={locale} confirms={confirms} />
      <Changes changes={changes} locale={locale} isTheirs />
      <GoodStanding asks={asks} locale={locale} isTheirs />
      {renewal.length > 0 ? (
        <Section title={<LocaleStatus.Renewal />}>
          {renewal.map((words) => (
            <p key={words} dir="auto" className={styles.words}>
              {words}
            </p>
          ))}
          <PolicyNote>
            <LocaleStatus.RenewalNote />
          </PolicyNote>
        </Section>
      ) : null}
    </Page>
  )
}
