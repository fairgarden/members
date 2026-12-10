import * as React from 'react'

import { Alert } from '@fairgarden/design/email/alert'
import { Badge } from '@fairgarden/design/email/badge'
import { Button } from '@fairgarden/design/email/button'
import { Ground } from '@fairgarden/design/email/ground'
import { Hero } from '@fairgarden/design/email/hero'
import { Section } from '@fairgarden/design/email/section'
import { SpecGrid, SpecGridItem } from '@fairgarden/design/email/spec-grid'
import { Text } from '@fairgarden/design/email/text'
import {
  BulletList,
  Group,
  OrganizationEmail,
  Prose,
  SignOff,
  formatDate,
  formatMoney,
  type BulkTemplateProps,
  type Locale,
  type Person,
  type Signature,
} from '../organization'

/** Where a membership stands on the day the email is sent. */
export type MembershipStatus = 'active' | 'expiring' | 'expired'

/** Props for MembershipRenewal: the member, the membership, the renewal and the prose to override. */
export interface MembershipRenewalProps extends BulkTemplateProps {
  /** The member: greeted by `greetingName`, named on the card by `name`. */
  member: Person
  /** The membership level, in title case: "Steward". */
  level: string
  /** The day the membership ends: `2026-12-31` or a Date. */
  expiresOn: string | Date
  /** The day (or the year) they first joined. */
  memberSince?: string | Date | number
  /** Their member number. */
  memberId?: string
  /** What renewing costs, in `currency`. */
  price: number
  /** How long a renewal lasts, after "for": "one year" (default), "two years". */
  term?: string
  /** The renewal page: the solid "Renew Membership" button. */
  renewUrl: string
  /** What membership brings, a short phrase each: a bulleted list. */
  benefits?: readonly React.ReactNode[]
  /**
   * Where the membership stands. Default: from `expiresOn` and `asOf`,
   * `expired` after it, `expiring` within `soonDays` of it, else `active`.
   */
  status?: MembershipStatus
  /** The day the email is sent, for the status. Default: now. */
  asOf?: string | Date
  /** How many days before `expiresOn` a membership counts as expiring. Default `30`. */
  soonDays?: number
  /** The heading, the email's one h1. Default: by status, "Your membership ends soon", "Your membership has expired" or "It's time to renew, *greeting name*". */
  heading?: string
  /** The message under the lead, as a string, strings (a paragraph each) or `Text` elements. */
  message?: React.ReactNode
  /** The sign-off. Default "With gratitude," from "Everyone at *organization*"; `null` for none. */
  signature?: Signature | null
}

const day = 24 * 60 * 60 * 1000

/** The calendar day of a date, in UTC days since the epoch. */
function utcDay(date: string | Date): number {
  const value = typeof date === 'string' ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00Z` : date) : date
  return Math.floor(value.getTime() / day)
}

/**
 * A membership renewal reminder: the heading by status (ending soon,
 * expired or due), a lead thanking the member, an Alert when the membership
 * is ending or has ended, then the membership card on a forest field (the
 * status Badge, the member's name, a grid of level, member since, expiry and
 * number, the renewal price and the solid "Renew Membership" button), the member
 * benefits, the sign-off and the footer for bulk email (with unsubscribe).
 */
export function MembershipRenewal(props: MembershipRenewalProps) {
  const { organization, member, level, expiresOn, memberSince, memberId, price, term = 'one year', renewUrl, benefits = [], asOf = new Date(), soonDays = 30 } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  const greeting = member.greetingName ?? member.name
  const signature = props.signature === undefined ? { name: `Everyone at ${organization.name}` } : props.signature
  const daysLeft = utcDay(expiresOn) - utcDay(asOf)
  const status: MembershipStatus = props.status ?? (daysLeft < 0 ? 'expired' : daysLeft <= soonDays ? 'expiring' : 'active')
  const expiry = formatDate(expiresOn, locale)
  const since = memberSince == null ? null : typeof memberSince === 'number' ? String(memberSince) : formatDate(memberSince, locale, { year: 'numeric' })
  const money = formatMoney(price, locale)

  const heading = {
    expiring: 'Your membership ends soon',
    expired: 'Your membership has expired',
    active: `It’s time to renew, ${greeting}`,
  }[status]
  const badge = {
    expiring: <Badge status="warning">Ends soon</Badge>,
    expired: <Badge status="danger">Expired</Badge>,
    active: <Badge status="success">Active</Badge>,
  }[status]

  return (
    <OrganizationEmail
      {...props}
      kind="bulk"
      preview={props.preview ?? (status === 'expired' ? `Your ${level} membership expired on ${expiry}. Renew to restore your benefits.` : `Your ${level} membership ends on ${expiry}. Renew to keep your benefits.`)}
      reason={props.reason ?? `You’re receiving this email because you’re a member of ${organization.name}.`}
    >
      <Section gap={5}>
        <Hero
          wayfinding="Membership renewal"
          title={props.heading ?? heading}
          lede={
            <>
              {greeting}, thank you for being a {level} member{since ? ` since ${since}` : ''}.
              {status === 'active' ? <> Your membership ends on {expiry}, and renewing now keeps it going without a break.</> : null}
            </>
          }
        />
        {status === 'expiring' ? (
          <Alert status="warning" title="Ending soon.">
            Your membership ends on {expiry}. Renew by then to keep your benefits without a break.
          </Alert>
        ) : null}
        {status === 'expired' ? (
          <Alert status="danger" title="Expired.">
            Your membership ended on {expiry}, and your benefits are paused. Renew today to restore them; we&rsquo;d love to have you back.
          </Alert>
        ) : null}
        <Prose>{props.message}</Prose>
      </Section>
      <Section padding="bottom">
        <Ground kind="field" preset="forest">
          <Group gap={5}>
            <Group gap={3}>
              {badge}
              <Group gap={1}>
                <Text type="eyebrow" as="h2">
                  Your membership
                </Text>
                <Text type="itemhead" as="p">
                  {member.name}
                </Text>
              </Group>
            </Group>
            <SpecGrid>
              <SpecGridItem label="Level">{level}</SpecGridItem>
              {since ? <SpecGridItem label="Member since">{since}</SpecGridItem> : null}
              <SpecGridItem label={status === 'expired' ? 'Expired' : 'Expires'}>{expiry}</SpecGridItem>
              {memberId ? <SpecGridItem label="Member number">{memberId}</SpecGridItem> : null}
            </SpecGrid>
            <Text type="bodyUi">
              Renewing is {money} for {term} at the {level} level.
            </Text>
            <Button href={renewUrl} variant="solid" size="lg">
              Renew Membership
            </Button>
          </Group>
        </Ground>
      </Section>
      <Section padding="bottom" gap={5}>
        {benefits.length > 0 ? (
          <Group gap={3}>
            <Text type="itemhead" as="h2">
              Your member benefits
            </Text>
            <BulletList items={benefits} />
          </Group>
        ) : null}
        {signature ? <SignOff signature={signature} /> : null}
      </Section>
    </OrganizationEmail>
  )
}
