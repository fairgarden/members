import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { RemindPage } from '../_ui/RemindPage'

type Props = PageProps<{ about: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Members.text() }
}

/** Reminding members of their hours or their dues, for whoever keeps those. */
export default async function RemindersAboutRoute({ params, searchParams }: Props) {
  const { about } = await params
  return <RemindPage params={params} searchParams={searchParams} about={about} />
}
