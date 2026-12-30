import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { EveryonePage } from '../_ui/EveryonePage'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.EveryonesHours.text() }
}

/** Everybody's volunteer hours this year. */
export default function EveryoneNowPage({ params, searchParams }: PageProps) {
  return <EveryonePage params={params} searchParams={searchParams} />
}
