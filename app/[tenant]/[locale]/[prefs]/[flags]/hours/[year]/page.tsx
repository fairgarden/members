import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { HoursPage } from '../_ui/HoursPage'

type Params = PageProps['params'] & Promise<{ year: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.VolunteerHours.text() }
}

/** A member's volunteer hours in a year, by its address: `/hours/2025`. */
export default async function YearPage({ params }: { params: Params }) {
  return <HoursPage params={params} year={(await params).year} />
}
