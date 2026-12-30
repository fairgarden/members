import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { DuesPage } from './_ui/DuesPage'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Dues.text() }
}

/** A member's own dues this year: what they are, by when, and what is recorded. */
export default async function DuesRoute({ params, searchParams }: PageProps) {
  return <DuesPage params={params} searchParams={searchParams} />
}
