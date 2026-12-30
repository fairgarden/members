import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { ChangePage } from '../../_ui/ChangePage'

type Props = PageProps<{ id: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.YourStatus.text() }
}

/** Changing what a member is here, for whoever may let people in. */
export default async function StatusMemberIdRoute({ params, searchParams }: Props) {
  const { id } = await params
  return <ChangePage params={params} searchParams={searchParams} id={id} />
}
