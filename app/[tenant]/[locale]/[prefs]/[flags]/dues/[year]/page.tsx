import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { DuesPage } from '../_ui/DuesPage'

type Props = PageProps<{ year: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Dues.text() }
}

/** A member's own dues in an earlier year. */
export default async function DuesYearRoute({ params, searchParams }: Props) {
  const { year } = await params
  return <DuesPage params={params} searchParams={searchParams} year={year} />
}
