'use client'

import {
  AccountMenu as Menu,
  AccountMenuAction,
  AccountMenuLink,
  AccountMenuLinks,
  AccountMenuPreference,
  AccountMenuPreferences,
} from '@fairgarden/design/navigation/account-menu'
import { Select } from '@fairgarden/design/forms/select'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LANGUAGE_OPTIONS, type LanguageTag } from '@fairgarden/members/lib/languages'
import { Link, useLocale, useSetLocale } from '@fairgarden/members/lib/link'
import { forgetBegun } from './begun'
import { ThemeChoice } from './ThemeChoice'
import styles from './account-menu.module.css'

/** Who is signed in, and where each thing about them is: all of it but the membership is the id service's. */
export interface AccountLinks {
  name: string | null
  email: string | null
  /** They can give somebody a link to join by. */
  refers: boolean
  services: string
  account: string
  signOut: string
}

/** The language this browser shows the site in. */
function LanguageChoice() {
  const locale = useLocale()
  const setLocale = useSetLocale()
  return (
    <AccountMenuPreference label={<Locale.Language />}>
      <Select<LanguageTag>
        variant="underline"
        items={LANGUAGE_OPTIONS}
        value={locale}
        onValueChange={(next) => {
          if (next) setLocale(next)
        }}
      />
    </AccountMenuPreference>
  )
}

/** Its ways on. Nothing of what they had begun is for whoever comes next. */
const Ways = ({ refers, services, account, signOut }: Omit<AccountLinks, 'name' | 'email'>) => (
  <AccountMenuLinks onSubmit={forgetBegun}>
    {refers ? (
      <AccountMenuLink render={<Link href="/referrals" />}>
        <Locale.ReferSomeone />
      </AccountMenuLink>
    ) : null}
    <AccountMenuLink href={services}>
      <Locale.YourServices />
    </AccountMenuLink>
    <AccountMenuLink href={account}>
      <Locale.YourAccount />
    </AccountMenuLink>
    <AccountMenuAction action={signOut}>
      <Locale.SignOut />
    </AccountMenuAction>
  </AccountMenuLinks>
)

/** Who is signed in, their account, the way out, and how this browser shows the site, from every page. */
export const AccountMenu = ({ name, email, ...ways }: AccountLinks) => (
  <Menu label={useText(Locale.AccountMenu)} name={name ?? undefined} detail={email ?? undefined}>
    <Ways {...ways} />
    <AccountMenuPreferences>
      <LanguageChoice />
      <ThemeChoice />
    </AccountMenuPreferences>
  </Menu>
)

/** The same ways on where there is no JavaScript to open it, under the sidebar's. */
export const AccountWays = (ways: Omit<AccountLinks, 'name' | 'email'>) => (
  <nav className={styles.unopened} aria-label={useText(Locale.AccountMenu)}>
    <Ways {...ways} />
  </nav>
)
