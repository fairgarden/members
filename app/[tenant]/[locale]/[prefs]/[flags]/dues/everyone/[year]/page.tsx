import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { EveryonePage } from '../../_ui/EveryonePage'

type Params = PageProps['params'] & Promise<{ year: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.EveryonesDues.text() }
}

/** Everybody's dues in an earlier year. */
export default async function DuesEveryoneYearRoute({ params }: { params: Params }) {
  const { year } = await params
  return <EveryonePage params={params} year={year} />
}
