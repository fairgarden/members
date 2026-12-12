'use client'

import { useState, type ReactNode } from 'react'
import { useSelectedLayoutSegments } from 'next/navigation'
import { NavigationBar } from '@fairgarden/design/navigation/navigation-bar'
import { SidebarNav, type SidebarNavItem } from '@fairgarden/design/navigation/sidebar-nav'
import { DocsLayout, DocsLayoutDrawer } from '@fairgarden/design/page/docs-layout'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Brand } from '@fairgarden/members/lib/brand'
import { Link } from '@fairgarden/members/lib/link'
import { AccountMenu, type AccountLinks } from './AccountMenu'
import { BrandMark } from './BrandMark'
import styles from './frame.module.css'

/** The sidebar: a member's pages. */
const useNavigation = (): SidebarNavItem[] => [
  {
    title: useText(Locale.Members),
    items: [
      { title: useText(Locale.Membership), href: '/' },
      { title: useText(Locale.YourProfile), href: '/profile' },
      { title: useText(Locale.ReferSomeone), href: '/referrals' },
      { title: useText(Locale.Appearance), href: '/appearance' },
    ],
  },
]

/**
 * The bar over every page, and for a member the sidebar beside it. Someone
 * who is not one yet has one thing to do here, signing in or joining, and
 * gets it in a column in the middle.
 */
export function Frame({
  brand,
  account,
  member,
  children,
}: {
  brand: Brand | undefined
  /** Null when nobody is signed in. */
  account: AccountLinks | null
  member: boolean
  children: ReactNode
}) {
  // From the route, not the address: a rewrite makes those two, and only the
  // browser knows the second.
  const page = `/${(useSelectedLayoutSegments() ?? []).join('/')}`
  const navigation = useNavigation()
  const listed = member && navigation.some(({ items }) => items?.some(({ href }) => href === page))
  const members = useText(Locale.Members)
  const menu = useText(Locale.Menu)
  // The frame stays as pages change under it, so the drawer has to be closed
  // when a link in it is followed: the current page's too, which changes nothing.
  const [drawerOpen, setDrawerOpen] = useState(false)
  const renderLink = (href: string) => <Link href={href} onClick={() => setDrawerOpen(false)} />
  const name = brand ? `${brand.name} ${members}` : members
  const home = useText(Locale.SiteHome, { name })

  return (
    <DocsLayout
      skipLabel={<Locale.SkipToContent />}
      header={
        <NavigationBar
          wide
          skipLabel={null}
          logo={<BrandMark logo={brand?.logo} name={name} />}
          logoLabel={home}
          renderLink={renderLink}
          search={account ? <AccountMenu {...account} /> : undefined}
          drawer={
            listed ? (
              <DocsLayoutDrawer
                label={menu}
                closeLabel={<Locale.Close />}
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
              />
            ) : undefined
          }
        />
      }
      sidebar={
        listed ? (
          <SidebarNav
            className={styles.sidebar}
            label={members}
            items={navigation}
            currentPath={page}
            renderLink={renderLink}
          />
        ) : undefined
      }
    >
      <div className={listed ? styles.page : styles.step}>{children}</div>
    </DocsLayout>
  )
}
