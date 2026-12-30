import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { StatusPage } from './_ui/StatusPage'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.YourStatus.text() }
}

/** What a member is here, and what changed of it, for them. */
export default async function StatusRoute({ params, searchParams }: PageProps) {
  return <StatusPage params={params} searchParams={searchParams} />
}
