'use client'

import { useRef } from 'react'
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from '@fairgarden/design/overlays/menu'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import styles from './account-menu.module.css'

/** Who is signed in, and where each thing about them is: all of it but the membership is the id service's. */
export interface AccountLinks {
  who: string | null
  services: string
  account: string
  signOut: string
}

/** Who is signed in, their account, and the way out, from every page. */
export function AccountMenu({ who, services, account, signOut }: AccountLinks) {
  const leaving = useRef<HTMLFormElement>(null)
  return (
    <>
      <Menu>
        <MenuTrigger variant="outline" size="sm">
          <Locale.AccountMenu />
        </MenuTrigger>
        <MenuPopup>
          <MenuGroup>
            {who ? <MenuGroupLabel className={styles.who}>{who}</MenuGroupLabel> : null}
            <MenuItem className={styles.link} render={<a href={services} />}>
              <Locale.YourServices />
            </MenuItem>
            <MenuItem className={styles.link} render={<a href={account} />}>
              <Locale.YourAccount />
            </MenuItem>
          </MenuGroup>
          <MenuSeparator />
          <MenuItem onClick={() => leaving.current?.requestSubmit()}>
            <Locale.SignOut />
          </MenuItem>
        </MenuPopup>
      </Menu>
      {/* Outside the menu, which is gone from the page before it would send. */}
      <form ref={leaving} method="post" action={signOut} hidden />
    </>
  )
}
