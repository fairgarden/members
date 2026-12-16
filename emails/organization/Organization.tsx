import * as React from 'react'

import { Lockup } from '@fairgarden/design/email/lockup'

/*
 * What every template says about the organization that sends it: its
 * masthead, its footer and, for receipts, its tax standing. Pass one
 * `Organization` to every template.
 */

export interface Organization {
  /** The name readers know, in the masthead and the footer. */
  name: string
  /** The registered name, on receipts, when it differs from `name`. */
  legalName?: string
  /**
   * The mark, at an absolute URL (an image the client can fetch), shown
   * 40 px tall beside the name, on a round plate of the ground's light ink
   * in dark scopes, as the web lockup does.
   */
  logo?: { src: string; alt?: string }
  /** The website, linked from the footer. */
  website: string
  /** The postal address, a line each: anti-spam law (CAN-SPAM, CASL) wants it in every bulk email. */
  address: readonly string[]
  /** A reply-to address for questions, shown in the footer. */
  email?: string
  /** A phone number, shown in the footer. */
  phone?: string
  /** The tax identifier printed on receipts (the EIN in the United States). */
  taxId?: string
  /** What the tax identifier is called on receipts. Default "EIN". */
  taxIdLabel?: string
  /**
   * The organization's tax standing, completing "*legal name* is …" on
   * receipts. Default "a 501(c)(3) tax-exempt organization".
   */
  taxStatus?: string
  /** Where readers manage their email: required for bulk email. */
  preferencesUrl?: string
  /** One-click unsubscribe. */
  unsubscribeUrl?: string
  /** The privacy policy. */
  privacyUrl?: string
}

/** Money and dates are formatted for the reader's locale. */
export interface Locale {
  /** A BCP 47 locale for numbers and dates. Default `en-US`. */
  locale?: string
  /** An ISO 4217 currency. Default `USD`. */
  currency?: string
}

/**
 * An amount of money, in the locale and currency; whole amounts without
 * cents. `cents` keeps the currency's minor digits on every amount, for a
 * column of figures that must align.
 */
export function formatMoney(amount: number, { locale = 'en-US', currency = 'USD' }: Locale = {}, { cents = false }: { cents?: boolean } = {}): string {
  const whole = Number.isInteger(amount) && !cents
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : null),
  }).format(amount)
}

/** A date as a Date: a calendar date (`2026-12-09`) at midnight UTC, any other string as `Date` parses it. */
function toDate(date: string | Date): Date {
  return typeof date === 'string' ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00Z` : date) : date
}

/** A calendar date (`2026-12-09` or a Date), long, in the locale; read in UTC so a server's zone never moves it. */
export function formatDate(date: string | Date, { locale = 'en-US' }: Locale = {}, options: Intl.DateTimeFormatOptions = { dateStyle: 'long' }): string {
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options }).format(toDate(date))
}

/** When something happens: its start, its end and the time zone it is read in. */
export interface EventTime {
  /** The start, an ISO 8601 date and time with its offset (`2026-12-12T18:00:00-08:00`) or a Date. */
  start: string | Date
  /** The end, on the same day; omitted, only the start time shows. */
  end?: string | Date
  /** The IANA time zone the times are shown in, the event's own (`America/Los_Angeles`). */
  timeZone: string
  /** The zone as words, after the times ("Pacific Time"). Default: the locale's short name ("PST"). */
  timeZoneLabel?: string
}

/** The day of an event, in its own time zone: "Saturday, December 12, 2026". */
export function formatEventDate(time: EventTime, { locale = 'en-US' }: Locale = {}): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: time.timeZone }).format(toDate(time.start))
}

/** The hours of an event, in its own time zone, with the zone: "6:00 – 9:00 PM PST", or "6:00 PM Pacific Time". */
export function formatEventTime(time: EventTime, { locale = 'en-US' }: Locale = {}): string {
  const options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', timeZone: time.timeZone }
  const format = new Intl.DateTimeFormat(locale, time.timeZoneLabel ? options : { ...options, timeZoneName: 'short' })
  const start = toDate(time.start)
  const hours = time.end ? format.formatRange(start, toDate(time.end)) : format.format(start)
  return time.timeZoneLabel ? `${hours} ${time.timeZoneLabel}` : hours
}

/** How often a recurring gift is charged. */
export type Frequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly'

/** "monthly", "annual": the frequency before a noun ("your monthly gift"). */
export function frequencyAdjective(frequency: Frequency): string {
  return { weekly: 'weekly', monthly: 'monthly', quarterly: 'quarterly', yearly: 'annual' }[frequency]
}

/** "every month", "every year": the frequency after a verb ("giving every month"). */
export function frequencyEvery(frequency: Frequency): string {
  return { weekly: 'every week', monthly: 'every month', quarterly: 'every quarter', yearly: 'every year' }[frequency]
}

/** "a month", "a year": the frequency after an amount ("$25 a month"). */
export function frequencyPhrase(frequency: Frequency): string {
  return { weekly: 'a week', monthly: 'a month', quarterly: 'a quarter', yearly: 'a year' }[frequency]
}

/** The first letter in capitals: "Monthly" from "monthly". */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** A count in words up to nine, else in figures: "four gifts", "12 gifts". */
export function countOf(count: number, singular: string, plural = `${singular}s`): string {
  const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
  return `${count >= 0 && count < 10 && Number.isInteger(count) ? words[count] : count.toLocaleString('en-US')} ${count === 1 ? singular : plural}`
}

/** The reader an email is for. */
export interface Person {
  /** The full name, as on a receipt or a registration. */
  name: string
  /** The name to greet them by, a first or preferred name. Default `name`. */
  greetingName?: string
}

/** The organization's lockup at the head of an email and in its footer: the email Lockup. */
export function Masthead(props: { organization: Organization }) {
  const { organization } = props
  return <Lockup name={organization.name} logo={organization.logo} />
}
