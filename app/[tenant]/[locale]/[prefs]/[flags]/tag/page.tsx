import type { Metadata } from 'next'
import { Button } from '@fairgarden/design/actions/button'
import { Alert } from '@fairgarden/design/feedback/alert'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { monthIn } from '@fairgarden/members/lib/hours-written'
import { idHref } from '@fairgarden/members/lib/href'
import { nameToAnybody } from '@fairgarden/members/lib/meetings'
import { memberInStanding, type PageProps } from '@fairgarden/members/lib/member-page'
import { brandOf } from '@fairgarden/members/lib/site-brand'
import { Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { pathOf } from '@fairgarden/members/lib/username'
import { LocaleTag } from './_locales'
import { Guest } from './_ui/Guest'
import { Held } from './_ui/Held'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.NameTag.text() }
}

/** What is on a member's own name tag, on a screen: their code, to hold up to somebody or to send them its address, the name they go by, since when they are a member, and what somebody they bring in sees there. The tag to wear is made by whoever checks people's details, in the id service. */
export default async function TagPage({ params, searchParams }: PageProps) {
  const { site, place, member } = await memberInStanding({ params, searchParams }, '/tag')
  const [name, brand] = [nameToAnybody(member), await brandOf(site, place)]
  // The id service has yet to answer that they are a member, and says their address with it.
  const isComing = !member.username && member.toldIdAt === null
  return (
    // Without an address there is no code to say anything of.
    <Page title={<Locale.NameTag />} lede={name && member.username ? <Locale.NameTagLede /> : undefined}>
      {name && member.username ? (
        <>
          <Stack>
            {/* One for every language: whoever scans it reads the page in their own. */}
            <Held address={`${site.url}${pathOf(member.username)}`} />
          </Stack>
          <Stack tight>
            <h2 className={type.typeSubhead}>
              <bdi>{name}</bdi>
            </h2>
            <p>
              <LocaleTag.Since month={monthIn(place.locale ?? 'en', member.joinedAt)} />
            </p>
          </Stack>
          <Section title={<LocaleTag.WhatTheySee />}>
            <Guest name={name} brand={brand} isPart />
          </Section>
          <p>
            <LocaleTag.ToWear />
          </p>
        </>
      ) : (
        <>
          <Alert status="info" statusLabel={<Locale.StatusInformation />} title={<LocaleTag.NoAddress />}>
            {isComing ? <LocaleTag.AddressComing /> : <LocaleTag.NoAddressNote />}
          </Alert>
          {isComing ? null : (
            <Stack row>
              <Button render={<a href={idHref(site.issuer, '/account', place.locale)} />} nativeButton={false}>
                <Locale.GoToAccount />
              </Button>
            </Stack>
          )}
        </>
      )}
    </Page>
  )
}
