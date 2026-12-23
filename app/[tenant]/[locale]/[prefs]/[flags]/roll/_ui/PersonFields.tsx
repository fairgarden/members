import { Field, FieldDescription, FieldLabel } from '@fairgarden/design/forms/field'
import { Input } from '@fairgarden/design/forms/input'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LocaleRoll } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/roll/_locales'
import { LONGEST } from '@fairgarden/members/lib/member-list'
import type { Listed } from '@fairgarden/members/lib/organization'

/**
 * What is known of somebody on the list. `personIn` in `roll/actions.ts` reads
 * it back. Once the organization is set up, only who they are is left to put
 * right: see `correct` in `organization.ts`.
 */
export function PersonFields({ person, whoOnly = false }: { person?: Pick<Listed, 'name' | 'email' | 'roles' | 'since'>; whoOnly?: boolean }) {
  return (
    <>
      <Field name="name">
        <FieldLabel>
          <LocaleRoll.Name />
        </FieldLabel>
        <Input required maxLength={LONGEST} autoComplete="off" defaultValue={person?.name} />
      </Field>
      <Field name="email">
        <FieldLabel marker={<Locale.Optional />}>
          <LocaleRoll.Email />
        </FieldLabel>
        <Input type="email" autoComplete="off" defaultValue={person?.email ?? ''} />
      </Field>
      {whoOnly ? null : (
        <>
          <Field name="roles">
            <FieldLabel marker={<Locale.Optional />}>
              <LocaleRoll.Roles />
            </FieldLabel>
            <Input autoComplete="off" defaultValue={person?.roles.join(', ')} />
            <FieldDescription>
              <LocaleRoll.RolesNote />
            </FieldDescription>
          </Field>
          <Field name="since">
            <FieldLabel marker={<Locale.Optional />}>
              <LocaleRoll.Since />
            </FieldLabel>
            <Input type="date" chars={12} defaultValue={person?.since?.toISOString().slice(0, 10)} />
          </Field>
        </>
      )}
    </>
  )
}
