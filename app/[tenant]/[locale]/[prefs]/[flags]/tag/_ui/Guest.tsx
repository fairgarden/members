import type { ReactNode } from 'react'
import type { Brand } from '@fairgarden/members/lib/brand'
import { PolicyNote } from '@fairgarden/members/lib/ui/PolicyNote'
import { Page } from '@fairgarden/members/lib/ui/Page'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'

/** A member's page as anybody at all sees it: what they go by, the organization, and what it is to join. There is no more of them in it. */
export function Guest({ name, brand, isPart = false, language, children }: { name: string; brand: Brand | undefined; /** Under a page's own title, to show what others see. */ isPart?: boolean; /** To read it in another. */ language?: ReactNode; children?: ReactNode }) {
  const says = brand ? <Locale.GuestLede name={name} organization={brand.name} /> : <Locale.GuestLedeHere name={name} />
  const joining = (
    <PolicyNote>
      <Locale.WhoMayJoin />
    </PolicyNote>
  )
  if (isPart) {
    return (
      <>
        <p>{says}</p>
        {joining}
      </>
    )
  }
  return (
    <Page eyebrow={brand ? <bdi>{brand.name}</bdi> : undefined} title={<bdi>{name}</bdi>} lede={says}>
      {children}
      {joining}
      {language}
    </Page>
  )
}
