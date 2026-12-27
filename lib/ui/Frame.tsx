'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import { useRouter, useSelectedLayoutSegments } from 'next/navigation'
import { ToastProvider } from '@fairgarden/design/feedback/toast'
import { NavigationBar } from '@fairgarden/design/navigation/navigation-bar'
import { SidebarNav, type SidebarNavItem } from '@fairgarden/design/navigation/sidebar-nav'
import { AppLayout, AppLayoutDrawer } from '@fairgarden/design/page/app-layout'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Brand } from '@fairgarden/members/lib/brand'
import { Link, useHref } from '@fairgarden/members/lib/link'
import { inStanding } from '@fairgarden/members/lib/standing'
import { useThemeOnPage } from '@fairgarden/members/lib/theme'
import { AccountMenu, type AccountLinks } from './AccountMenu'
import { BrandMark } from './BrandMark'
import { MovingContext } from './moving'
import { hasSkeleton, isPersons, PageSkeleton, type KnownMember } from './PageSkeleton'

/** The sidebar: a member's pages, their volunteer hours among them, the list of them and their friends for whoever may see it, their name tag, the applicants' and the advisors' for whoever may let people in, and what they are asked for whoever looks after that. */
const useNavigation = ({ lists, isOnHold, confirms, administers }: { lists: boolean; isOnHold: boolean; confirms: boolean; administers: boolean }): SidebarNavItem[] => {
  const list = { title: useText(Locale.MemberList), href: '/list' }
  const friends = { title: useText(Locale.Friends), href: '/friends' }
  const nameTag = { title: useText(Locale.NameTag), href: '/tag' }
  const applicants = { title: useText(Locale.Applicants), href: '/applicants' }
  const advisors = { title: useText(Locale.Advisors), href: '/advisors' }
  const applicationForm = { title: useText(Locale.ApplicationForm), href: '/application-form' }
  return [
    {
      title: useText(Locale.Members),
      items: [
        { title: useText(Locale.Membership), href: '/' },
        ...(lists ? [list] : []),
        { title: useText(Locale.YourProfile), href: '/profile' },
        { title: useText(Locale.VolunteerHours), href: '/hours' },
        ...(lists ? [friends] : []),
        ...(isOnHold ? [] : [nameTag]),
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
 * and for a member the sidebar beside it. Someone who is not one yet has one
 * thing to do here, signing in or joining, and gets it in a column in the middle.
 */
export function Frame({
  brand,
  account,
  member,
  administers = false,
  children,
}: {
  brand: Brand | undefined
  /** Null when nobody is signed in. */
  account: AccountLinks | null
  /** Null for someone who is not one. */
  member: KnownMember | null
  /** They look after what this service goes by. */
  administers?: boolean
  children: ReactNode
}) {
  // From the route, not the address: a rewrite makes those two, and only the
  // browser knows the second.
  const page = `/${(useSelectedLayoutSegments() ?? []).join('/')}`
  const navigation = useNavigation({ lists: member?.seesList === true, isOnHold: member !== null && !inStanding(member), confirms: member?.confirms === true, administers })
  useThemeOnPage()
  const listed = navigation.flatMap(({ items }) => items ?? []).map(({ href }) => href)
  // A page under one of them, as an applicant's is, is at the one it is under. What none of them lists is found from the
  // first; and their own page in the list, for somebody who does not see that, from their profile.
  const listedFor = (path: string) => listed.find((href) => href && href !== '/' && (path === href || path.startsWith(`${href}/`))) ?? (path.startsWith('/tags') ? '/tag' : isPersons(path) ? (listed.includes('/list') ? '/list' : path.startsWith('/list/') ? '/profile' : '/') : '/')
  // Each page is made for whoever asks, so there is a wait for the server
  // between them. It is spent on the page that was asked for, not the last
  // one. Not in a `loading.tsx`: with one, a page has answered before it can
  // send someone to sign in.
  const router = useRouter()
  const toHref = useHref()
  const [moving, startMoving] = useTransition()
  const [next, setNext] = useState(page)
  const shown = moving ? next : page
  // Read by every link on the page, and so the same from one drawing to the next.
  const at = useRef({ page, going: undefined as string | undefined })
  // Next leaves the window where it is when the new page is short enough to be seen from there: what stood in for it was at the top.
  useLayoutEffect(() => {
    if (at.current.going !== undefined) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [page])
  useEffect(() => {
    at.current = { page, going: moving ? next : undefined }
  }, [page, moving, next])
  const goTo = useCallback(
    (href: string) => {
      const { page: here, going } = at.current
      // On the way there already.
      if (href === going) return true
      // Back to the page they are on counts too: it calls off the other.
      if (!hasSkeleton(href) || (href === here && going === undefined)) return false
      setNext(href)
      startMoving(() => router.push(toHref(href)))
      return true
    },
    [router, toHref]
  )
  const members = useText(Locale.Members)
  const menu = useText(Locale.Menu)
  const notifications = useText(Locale.Notifications)
  const renderLink = (href: string) => <Link href={href} />
  const name = brand ? `${brand.name} ${members}` : members
  const home = useText(Locale.SiteHome, { name })

  return (
    <MovingContext value={member ? goTo : undefined}>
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
        <AppLayout
          width={member ? 'text' : 'step'}
          skipLabel={<Locale.SkipToContent />}
          header={
            <NavigationBar
              wide
              skipLabel={null}
              logo={<BrandMark logo={brand?.logo} name={name} />}
              logoLabel={home}
              renderLink={renderLink}
              search={account ? <AccountMenu {...account} /> : undefined}
              drawer={member ? <AppLayoutDrawer label={menu} closeLabel={<Locale.Close />} /> : undefined}
            />
          }
          sidebar={member ? <SidebarNav label={members} items={navigation} currentPath={listedFor(shown)} renderLink={renderLink} /> : undefined}
          pending={member && shown !== page ? <PageSkeleton page={shown} member={member} /> : undefined}
        >
          {children}
        </AppLayout>
      </ToastProvider>
    </MovingContext>
  )
}
