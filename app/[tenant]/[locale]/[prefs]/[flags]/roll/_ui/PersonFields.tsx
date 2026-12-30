import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LocaleRoll } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/roll/_locales'
import { LONGEST } from '@fairgarden/members/lib/member-list'
import type { Listed } from '@fairgarden/members/lib/organization'
import { wordsOfListed } from '@fairgarden/members/lib/positions'
import { KeptField } from '@fairgarden/members/lib/ui/KeptForm'

/**
 * What is known of somebody on the list. `personIn` in `roll/actions.ts` reads
 * it back. Once the organization is set up, only who they are is left to put
 * right: see `correct` in `organization.ts`.
 */
export function PersonFields({ person, whoOnly = false }: { person?: Pick<Listed, 'name' | 'email' | 'roles' | 'positions' | 'since'>; whoOnly?: boolean }) {
  return (
    <>
      <KeptField name="name" label={<LocaleRoll.Name />} required maxLength={LONGEST} defaultValue={person?.name} />
      <KeptField name="email" label={<LocaleRoll.Email />} marker={<Locale.Optional />} type="email" defaultValue={person?.email ?? ''} says={{ unread: <Locale.AddressUnread />, taken: <LocaleRoll.AddressTaken /> }} />
      {whoOnly ? null : (
        <>
          <KeptField name="roles" label={<LocaleRoll.Roles />} marker={<Locale.Optional />} note={<LocaleRoll.RolesNote />} defaultValue={person ? wordsOfListed(person).join(', ') : undefined} />
          <KeptField name="since" label={<LocaleRoll.Since />} marker={<Locale.Optional />} type="date" chars={12} defaultValue={person?.since?.toISOString().slice(0, 10)} />
        </>
      )}
    </>
  )
}
