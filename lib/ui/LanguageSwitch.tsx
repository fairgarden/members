'use client'

import { Field, FieldDescription, FieldLabel } from '@fairgarden/design/forms/field'
import { Select } from '@fairgarden/design/forms/select'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LANGUAGE_OPTIONS, type LanguageTag } from '@fairgarden/members/lib/languages'
import { useLocale, useSetLocale } from '@fairgarden/members/lib/link'

/**
 * Shows the page in another language, on this browser alone: to let someone
 * beside you read it, say. The one a person prefers is in their account, and
 * this leaves it as it is. A member has it in the account menu; someone on
 * the way to being one may not know to look there, so it is on the page.
 */
export function LanguageSwitch({ signedIn = false }: { signedIn?: boolean }) {
  const locale = useLocale()
  const setLocale = useSetLocale()
  return (
    <Field>
      <FieldLabel nativeLabel={false}>
        <Locale.Language />
      </FieldLabel>
      <Select<LanguageTag>
        items={LANGUAGE_OPTIONS}
        value={locale}
        onValueChange={(next) => {
          if (next) setLocale(next)
        }}
      />
      {signedIn ? (
        <FieldDescription>
          <Locale.LanguageNote />
        </FieldDescription>
      ) : null}
    </Field>
  )
}
