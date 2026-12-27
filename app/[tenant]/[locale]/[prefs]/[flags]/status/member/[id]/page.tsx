import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { ChangePage } from '../../_ui/ChangePage'

type Params = PageProps['params'] & Promise<{ id: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.YourStatus.text() }
}

/** Changing what a member is here, for whoever may let people in. */
export default async function StatusMemberIdRoute({ params }: { params: Params }) {
  const { id } = await params
  return <ChangePage params={params} id={id} />
}
