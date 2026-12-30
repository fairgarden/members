import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { TotalsPage } from '../_ui/TotalsPage'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Dues.text() }
}

/** What this year's dues come to, without a name, for whoever keeps the record. */
export default async function DuesTotalsRoute({ params, searchParams }: PageProps) {
  return <TotalsPage params={params} searchParams={searchParams} />
}
