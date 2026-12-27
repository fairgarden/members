import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { RecordPage } from '../../../_ui/RecordPage'

type Params = PageProps['params'] & Promise<{ id: string; year: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.VolunteerHours.text() }
}

/** The same in an earlier year. */
export default async function MemberYearPage({ params }: { params: Params }) {
  const { id, year } = await params
  return <RecordPage params={params} id={id} year={year} />
}
