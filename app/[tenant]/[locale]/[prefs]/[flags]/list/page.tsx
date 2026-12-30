import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { href } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { listingFor } from '@fairgarden/members/lib/listing'
import { memberInStanding, type PageProps } from '@fairgarden/members/lib/member-page'
import { Page, Stack } from '@fairgarden/members/lib/ui/Page'
import { LocaleList } from './_locales'
import { Closed } from './_ui/Closed'
import { ListNote, MemberList } from './_ui/MemberList'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.MemberList.text() }
}

/**
 * One of its pages. A link to one is not followed ahead of time: Next, as of
 * 16.5, then goes to the address and leaves the names there that it had.
 */
const pageAt = (page: number) => (page > 1 ? `/list?${new URLSearchParams({ page: String(page) })}` : '/list')

/** Everybody who is a member, for each other: as far as the organization's documents have it so. */
export default async function ListPage({ params, searchParams }: PageProps & { searchParams: Promise<{ page?: string }> }) {
  const { site, place, member } = await memberInStanding({ params, searchParams }, '/list')
  const { page: at } = await searchParams
  const page = at && /^[1-9]\d{0,3}$/.test(at) ? Number(at) : 1
  const { locale } = await params
  const [confirms, { isOpen, reasons }] = await Promise.all([isConfirmer(place.tenant), listAccess(place.tenant)])
  if (!isOpen) return <Closed reasons={reasons} />
  const listing = await listingFor(site.tenant, { sub: member.sub, confirms, seesList: true }, locale, page)
  // Past the end, where somebody had a link to it from before.
  if (page > listing.last) redirect(href(pageAt(listing.last), place))
  return (
    <Page title={<Locale.MemberList />}>
      <ListNote confirms={confirms} />
      <MemberList {...listing} isPart={listing.last > 1} />
      {listing.last > 1 ? (
        <Stack row>
          {page > 1 ? (
            <Button render={<Link href={pageAt(page - 1)} prefetch={false} />} nativeButton={false}>
              <LocaleList.Previous />
            </Button>
          ) : null}
          {page < listing.last ? (
            <Button render={<Link href={pageAt(page + 1)} prefetch={false} />} nativeButton={false}>
              <LocaleList.More />
            </Button>
          ) : null}
        </Stack>
      ) : null}
    </Page>
  )
}
