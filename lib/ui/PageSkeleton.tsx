'use client'

import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Skeleton, SkeletonGroup } from '@fairgarden/design/feedback/skeleton'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { ProfileForm } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/ProfileForm'
import type { Member } from '@fairgarden/members/lib/members'
import { MembershipFacts } from './MembershipFacts'
import { Note, Page, Section, Stack } from './Page'

/** What the frame knows of a member from the start, so a page that says it need not wait to. */
export interface KnownMember extends Pick<Member, 'status' | 'joinedAt' | 'roles'> {
  name: string | null
}

const Loading = ({ children }: { children: ReactNode }) => (
  <SkeletonGroup label={<Locale.Loading />}>{children}</SkeletonGroup>
)

/** What covers a button whose words are known, at its size. */
const covered = (words: ReactNode) => (
  <Skeleton shape="round">
    <Button>{words}</Button>
  </Skeleton>
)

/**
 * Each of a member's pages as it will be, while the server makes it: what is
 * the same for everyone, and a Skeleton for what is theirs. A page changed is
 * changed here too: `e2e/members.spec.ts` measures one against the other.
 */
const SKELETONS: Record<string, (member: KnownMember) => ReactNode> = {
  '/': ({ name, ...membership }) => (
    <Page title={<Locale.Membership />} lede={name}>
      <MembershipFacts {...membership} />
      <Note>
        <Locale.MembershipNote />
      </Note>
      <Section title={<Locale.YourAccount />}>
        <Note>
          <Locale.YourAccountNote />
        </Note>
        <Loading>
          <Stack row>{covered(<Locale.ManageAccount />)}</Stack>
        </Loading>
      </Section>
    </Page>
  ),
  '/profile': () => (
    <Page title={<Locale.YourProfile />}>
      <Loading>
        <ProfileForm waiting />
      </Loading>
    </Page>
  ),
  '/referrals': () => (
    <Page title={<Locale.ReferSomeone />}>
      <Note>
        <Locale.ReferNote /> <Locale.ReadThePolicy />
      </Note>
      <Loading>
        <Stack row>{covered(<Locale.CreateReferral />)}</Stack>
      </Loading>
    </Page>
  ),
  // However many there are.
  '/applicants': () => (
    <Page title={<Locale.Applicants />} lede={<Skeleton width="44ch" />}>
      <Loading>
        {['18ch', '24ch', '14ch'].map((name) => (
          <Skeleton key={name} width={name} />
        ))}
      </Loading>
    </Page>
  ),
  '/advisors': () => (
    <Page title={<Locale.Advisors />} lede={<Locale.AdvisorsNote />}>
      <Loading>
        <Skeleton width="28ch" />
      </Loading>
    </Page>
  ),
  '/application-form': () => (
    <Page title={<Locale.ApplicationForm />}>
      <Loading>
        {['36ch', '44ch', '30ch'].map((question) => (
          <Skeleton key={question} width={question} />
        ))}
      </Loading>
    </Page>
  ),
  // Each organization's are its own, and as long as they are.
  '/policy': () => (
    <Page title={<Locale.Policy />} lede={<Locale.TermsLede />}>
      <Loading>
        {['22ch', '28ch', '18ch'].map((title) => (
          <Section key={title} title={<Skeleton width={title} />}>
            <Skeleton />
            <Skeleton width="72%" />
          </Section>
        ))}
      </Loading>
    </Page>
  ),
}

/** The page at one of the sidebar's addresses, on its way. */
export const PageSkeleton = ({ page, member }: { page: string; member: KnownMember }) => SKELETONS[page]?.(member)
