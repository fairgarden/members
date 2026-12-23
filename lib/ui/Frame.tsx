'use client'

import { useState, useTransition, type ReactNode } from 'react'
import { useRouter, useSelectedLayoutSegments } from 'next/navigation'
import { ToastProvider } from '@fairgarden/design/feedback/toast'
import { NavigationBar } from '@fairgarden/design/navigation/navigation-bar'
import { SidebarNav, type SidebarNavItem } from '@fairgarden/design/navigation/sidebar-nav'
import { DocsLayout, DocsLayoutDrawer } from '@fairgarden/design/page/docs-layout'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Brand } from '@fairgarden/members/lib/brand'
import { Link, useHref } from '@fairgarden/members/lib/link'
import { useThemeOnPage } from '@fairgarden/members/lib/theme'
import { AccountMenu, type AccountLinks } from './AccountMenu'
import { BrandMark } from './BrandMark'
import { PageSkeleton, type KnownMember } from './PageSkeleton'
import styles from './frame.module.css'

/** The sidebar: a member's pages, the applicants' and the advisors' for whoever may let people in, and what they are asked for whoever looks after that. */
const useNavigation = (confirms: boolean, administers: boolean): SidebarNavItem[] => {
  const applicants = { title: useText(Locale.Applicants), href: '/applicants' }
  const advisors = { title: useText(Locale.Advisors), href: '/advisors' }
  const applicationForm = { title: useText(Locale.ApplicationForm), href: '/application-form' }
  return [
    {
      title: useText(Locale.Members),
      items: [
        { title: useText(Locale.Membership), href: '/' },
        { title: useText(Locale.YourProfile), href: '/profile' },
        { title: useText(Locale.ReferSomeone), href: '/referrals' },
        ...(confirms ? [applicants, advisors] : []),
        ...(administers ? [applicationForm] : []),
        { title: useText(Locale.Policy), href: '/policy' },
      ],
    },
  ]
}

/**
 * The bar over every page, the one at its foot that says something was done,
 * and for a member the sidebar beside it. Someone
 * who is not one yet has one thing to do here, signing in or joining, and
 * gets it in a column in the middle.
 */
export function Frame({
  brand,
  account,
  member,
  confirms = false,
  administers = false,
  children,
}: {
  brand: Brand | undefined
  /** Null when nobody is signed in. */
  account: AccountLinks | null
  /** Null for someone who is not one. */
  member: KnownMember | null
  /** They may say what applicants have done. */
  confirms?: boolean
  /** They look after what this service goes by. */
  administers?: boolean
  children: ReactNode
}) {
  // From the route, not the address: a rewrite makes those two, and only the
  // browser knows the second.
  const page = `/${(useSelectedLayoutSegments() ?? []).join('/')}`
  const navigation = useNavigation(confirms, administers)
  useThemeOnPage()
  const items = navigation.flatMap(({ items }) => items ?? [])
  const isListed = (path: string) => member !== null && items.some(({ href }) => href === path)
  // A page under one of them, as an applicant's is, has the sidebar too, at the one it is under.
  const under = items.find(({ href }) => href && href !== '/' && page.startsWith(`${href}/`))?.href
  const listed = isListed(page) || (member !== null && under !== undefined)
  // Each page is made for whoever asks, so there is a wait for the server
  // between them. It is spent on the page that was asked for, not the last
  // one. Not in a `loading.tsx`: with one, a page has answered before it can
  // send someone to sign in.
  const router = useRouter()
  const toHref = useHref()
  const [moving, startMoving] = useTransition()
  const [next, setNext] = useState(page)
  const shown = moving ? next : page
  const members = useText(Locale.Members)
  const menu = useText(Locale.Menu)
  const notifications = useText(Locale.Notifications)
  const renderLink = (href: string) => (
    <Link
      href={href}
      onNavigate={(event) => {
        if (!isListed(page) || !isListed(href) || (href === page && !moving)) return
        event.preventDefault()
        // On the way there already.
        if (href === shown) return
        // Back to the page they are on counts too: it calls off the other.
        setNext(href)
        startMoving(() => router.push(toHref(href)))
      }}
    />
  )
  const name = brand ? `${brand.name} ${members}` : members
  const home = useText(Locale.SiteHome, { name })

  return (
    <ToastProvider
      label={notifications}
      closeLabel={<Locale.Close />}
      statusLabels={{
        info: <Locale.StatusInformation />,
        success: <Locale.StatusSuccess />,
        warning: <Locale.StatusWarning />,
        danger: <Locale.StatusError />,
      }}
    >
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
                <DocsLayoutDrawer label={menu} closeLabel={<Locale.Close />} />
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
              currentPath={shown === page ? (under ?? page) : shown}
              renderLink={renderLink}
            />
          ) : undefined
        }
      >
        <div className={listed ? styles.page : styles.step}>
          {member && shown !== page ? <PageSkeleton page={shown} member={member} /> : children}
        </div>
      </DocsLayout>
    </ToastProvider>
  )
}
