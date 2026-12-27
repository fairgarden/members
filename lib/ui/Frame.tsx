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
import { hasSkeleton, PageSkeleton, type KnownMember } from './PageSkeleton'
import { listedFor } from './places'

/** What of the sidebar's there is for whoever is looking. */
interface Offered {
  /** They may see the list of members. */
  lists: boolean
  isOnHold: boolean
  /** The documents speak of dues. */
  owes: boolean
  /** They may let people in, and look after what comes of that. */
  confirms: boolean
  /** They keep the record of dues. */
  keepsDues: boolean
  /** They look after what this service goes by. */
  administers: boolean
}

/**
 * The sidebar: what is a member's own, who else there is, and, for whoever has
 * any, what the organization leaves them to do for it. Most have none, and
 * nothing is said of it.
 */
const useNavigation = ({ lists, isOnHold, owes, confirms, keepsDues, administers }: Offered): SidebarNavItem[] => {
  const [yours, people, duties] = [useText(Locale.NavYours), useText(Locale.NavPeople), useText(Locale.NavDuties)]
  const dues = { title: useText(Locale.Dues), href: '/dues' }
  const nameTag = { title: useText(Locale.NameTag), href: '/tag' }
  const list = { title: useText(Locale.MemberList), href: '/list' }
  const friends = { title: useText(Locale.Friends), href: '/friends' }
  const applicants = { title: useText(Locale.Applicants), href: '/applicants' }
  const everyonesHours = { title: useText(Locale.EveryonesHours), href: '/hours/everyone' }
  const everyonesDues = { title: useText(Locale.EveryonesDues), href: '/dues/everyone' }
  const advisors = { title: useText(Locale.Advisors), href: '/advisors' }
  const applicationForm = { title: useText(Locale.ApplicationForm), href: '/application-form' }
  const theirs = [...(confirms ? [applicants, everyonesHours] : []), ...(keepsDues ? [everyonesDues] : []), ...(confirms ? [advisors] : []), ...(administers ? [applicationForm] : [])]
  return [
    {
      title: yours,
      items: [
        { title: useText(Locale.Membership), href: '/' },
        { title: useText(Locale.YourProfile), href: '/profile' },
        ...(isOnHold ? [] : [nameTag]),
        { title: useText(Locale.VolunteerHours), href: '/hours' },
        ...(owes ? [dues] : []),
        { title: useText(Locale.Policy), href: '/policy' },
      ],
    },
    { title: people, items: [...(lists ? [list, friends] : []), { title: useText(Locale.ReferSomeone), href: '/referrals' }] },
    ...(theirs.length > 0 ? [{ title: duties, items: theirs }] : []),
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
  const navigation = useNavigation({ lists: member?.seesList === true, isOnHold: member !== null && !inStanding(member), owes: Boolean(member?.dues), confirms: member?.confirms === true, keepsDues: member?.keepsDues === true, administers })
  useThemeOnPage()
  const listed = navigation.flatMap(({ items }) => items ?? []).flatMap(({ href }) => href ?? [])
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
          sidebar={member ? <SidebarNav label={members} items={navigation} currentPath={listedFor(shown, listed)} renderLink={renderLink} /> : undefined}
          pending={member && shown !== page ? <PageSkeleton page={shown} member={member} /> : undefined}
        >
          {children}
        </AppLayout>
      </ToastProvider>
    </MovingContext>
  )
}
