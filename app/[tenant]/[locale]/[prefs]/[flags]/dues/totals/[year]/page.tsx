import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { TotalsPage } from '../../_ui/TotalsPage'

type Props = PageProps<{ year: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Dues.text() }
}

/** What an earlier year's dues came to, without a name. */
export default async function DuesTotalsYearRoute({ params, searchParams }: Props) {
  const { year } = await params
  return <TotalsPage params={params} searchParams={searchParams} year={year} />
}
