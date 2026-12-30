import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { RecordPage } from '../../_ui/RecordPage'

type Props = PageProps<{ id: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.VolunteerHours.text() }
}

/** A member's volunteer hours this year, for whoever may let people in. */
export default async function MemberHoursPage({ params, searchParams }: Props) {
  return <RecordPage params={params} searchParams={searchParams} id={(await params).id} />
}
