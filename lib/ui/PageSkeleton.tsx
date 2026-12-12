'use client'

import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Skeleton, SkeletonGroup } from '@fairgarden/design/feedback/skeleton'
import { Tag } from '@fairgarden/design/feedback/tag'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { ProfileForm } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/ProfileForm'
import ThemeToggle from '@fairgarden/members/lib/theme'
import { LanguageSwitch } from './LanguageSwitch'
import { Note, Page, Section, Stack } from './Page'

/**
 * What the frame knows of a member from the start. It is here for lines that
 * wrap: a long name takes two on a phone, and nobody could guess which.
 */
export interface KnownMember {
  name: string | null
  joinedAt: Date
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
  '/': ({ name, joinedAt }) => (
    <Page title={<Locale.Membership />} lede={name}>
      <Loading>
        <Stack row>
          <Tag>
            <Skeleton width="8ch" />
          </Tag>
        </Stack>
      </Loading>
      <Note>
        <Locale.MemberSince joined={joinedAt} />
      </Note>
      <Section title={<Locale.YourAccount />}>
        <Note>
          <Locale.YourAccountNote />
        </Note>
        {/* Not a group of its own: one says "Loading…" for the page. */}
        <Stack row>{covered(<Locale.ManageAccount />)}</Stack>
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
  // Known, all of it, but made of controls that act on the page they are on,
  // which is still the last one.
  '/appearance': () => (
    <Page title={<Locale.Appearance />}>
      <Loading>
        <LanguageSwitch signedIn cover />
        <ThemeToggle cover />
      </Loading>
    </Page>
  ),
}

/** The page at one of the sidebar's addresses, on its way. */
export const PageSkeleton = ({ page, member }: { page: string; member: KnownMember }) => SKELETONS[page]?.(member)
