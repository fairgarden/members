import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { HoursPage } from '../_ui/HoursPage'

type Props = PageProps<{ year: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.VolunteerHours.text() }
}

/** A member's volunteer hours in a year, by its address: `/hours/2025`. */
export default async function YearPage({ params, searchParams }: Props) {
  return <HoursPage params={params} searchParams={searchParams} year={(await params).year} />
}
