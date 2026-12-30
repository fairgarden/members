import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { MemberDuesPage } from '../../_ui/MemberDuesPage'

type Props = PageProps<{ id: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Dues.text() }
}

/** A member's dues this year, for whoever keeps the record. */
export default async function DuesMemberIdRoute({ params, searchParams }: Props) {
  const { id } = await params
  return <MemberDuesPage params={params} searchParams={searchParams} id={id} />
}
