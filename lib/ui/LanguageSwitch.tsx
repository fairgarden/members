'use client'

import { Skeleton } from '@fairgarden/design/feedback/skeleton'
import { Field, FieldDescription, FieldLabel } from '@fairgarden/design/forms/field'
import { Select } from '@fairgarden/design/forms/select'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LANGUAGES, type LanguageTag } from '@fairgarden/members/lib/languages'
import { useLocale, useSetLocale } from '@fairgarden/members/lib/link'

const OPTIONS = LANGUAGES.map(({ locale, name }) => ({ value: locale as LanguageTag, label: name }))

/**
 * Shows the page in another language, on this browser alone: to let someone
 * beside you read it, say. The one a person prefers is in their account, and
 * this leaves it as it is.
 */
export function LanguageSwitch({
  signedIn = false,
  cover = false,
}: {
  signedIn?: boolean
  /** Covers the choice, on a page that is not there yet: it would be made on the one before. */
  cover?: boolean
}) {
  const locale = useLocale()
  const setLocale = useSetLocale()
  const select = (
    <Select<LanguageTag>
      items={OPTIONS}
      value={locale}
      onValueChange={(next) => {
        if (next) setLocale(next)
      }}
    />
  )
  return (
    <Field>
      <FieldLabel nativeLabel={false}>
        <Locale.Language />
      </FieldLabel>
      {cover ? <Skeleton>{select}</Skeleton> : select}
      {signedIn ? (
        <FieldDescription>
          <Locale.LanguageNote />
        </FieldDescription>
      ) : null}
    </Field>
  )
}
