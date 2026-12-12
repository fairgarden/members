import * as React from 'react'

import { Button } from '@fairgarden/design/email/button'
import { Columns } from '@fairgarden/design/email/columns'
import { Ground } from '@fairgarden/design/email/ground'
import { Hero } from '@fairgarden/design/email/hero'
import { Link } from '@fairgarden/design/email/link'
import { Profile, ProfileDetails, ProfileLinks, ProfileName, ProfileRole } from '@fairgarden/design/email/profile'
import { Section } from '@fairgarden/design/email/section'
import { Text } from '@fairgarden/design/email/text'
import {
  BulletList,
  EventDetails,
  Group,
  OrganizationEmail,
  Prose,
  SignOff,
  formatDate,
  telHref,
  unbroken,
  type EventTime,
  type Locale,
  type Person,
  type Place,
  type Signature,
  type TemplateProps,
} from '../organization'

/** The person volunteers turn to about a shift. */
export interface Coordinator {
  /** Their name. */
  name: string
  /** Their role: "Volunteer Coordinator". */
  title?: string
  /** Their email address. */
  email?: string
  /** Their phone number, as it should read. */
  phone?: string
}

/** Props for VolunteerShift: the kind, the volunteer, the shift and the prose to override. */
export interface VolunteerShiftProps extends TemplateProps {
  /** `confirmation` (default): sent on sign-up. `reminder`: sent a day or two before the shift. */
  kind?: 'confirmation' | 'reminder'
  /** The volunteer, greeted by `greetingName`. */
  volunteer: Person
  /** The role they signed up for, in sentence case: "Trail crew". */
  role: string
  /** What the role involves, a sentence or two. */
  roleDescription?: React.ReactNode
  /** When the shift starts and ends, in its own time zone. */
  time: EventTime
  /** A line under the hours: "Please arrive 10 minutes early to sign in." */
  timeNote?: React.ReactNode
  /** Where to report: the place, its address, a map link and a note (where to park, where to check in). */
  place: Place
  /** What to bring, a short phrase each. */
  bring?: readonly React.ReactNode[]
  /** What to wear, a short phrase each. */
  wear?: readonly React.ReactNode[]
  /** Who to contact with questions. */
  coordinator?: Coordinator
  /** Where the volunteer cancels or swaps the shift: the "Can't Make It?" button. */
  cancelUrl: string
  /** An iCalendar (`.ics`) file for the shift: the "Add to Calendar" link. */
  calendarUrl?: string
  /** The heading, the email's one h1. Default "Thanks for signing up, *greeting name*", or for a reminder "See you *weekday*, *greeting name*". */
  heading?: string
  /** The message under the lead, as a string, strings (a paragraph each) or `Text` elements. */
  message?: React.ReactNode
  /** The sign-off. Default "Thank you for your time," from "Everyone at *organization*"; `null` for none. */
  signature?: Signature | null
}

/**
 * A volunteer shift's confirmation or reminder: the heading and lead, the
 * role, when and where (with the check-in note and directions) and "Add to
 * Calendar", then on a white band what to bring and wear and the
 * coordinator's contact, then "Can't Make It?", the sign-off and the footer
 * for transactional email.
 */
export function VolunteerShift(props: VolunteerShiftProps) {
  const { organization, kind = 'confirmation', volunteer, role, roleDescription, time, timeNote, place, bring = [], wear = [], coordinator, cancelUrl, calendarUrl } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  const greeting = volunteer.greetingName ?? volunteer.name
  const signature = props.signature === undefined ? { closing: 'Thank you for your time,', name: `Everyone at ${organization.name}` } : props.signature
  const day = formatDate(time.start, locale, { weekday: 'long', month: 'long', day: 'numeric', timeZone: time.timeZone })
  const weekday = formatDate(time.start, locale, { weekday: 'long', timeZone: time.timeZone })
  const reminder = kind === 'reminder'

  const lists = [
    bring.length > 0 ? (
      <Group key="bring" gap={3}>
        <Text type="itemhead" as="h2">
          What to bring
        </Text>
        <BulletList items={bring} />
      </Group>
    ) : null,
    wear.length > 0 ? (
      <Group key="wear" gap={3}>
        <Text type="itemhead" as="h2">
          What to wear
        </Text>
        <BulletList items={wear} />
      </Group>
    ) : null,
  ].filter(Boolean)

  return (
    <OrganizationEmail
      {...props}
      kind="transactional"
      preview={props.preview ?? (reminder ? `Your volunteer shift is ${day}. Here are the details.` : `You’re signed up to volunteer on ${day}. Thank you!`)}
      reason={props.reason ?? `You’re receiving this email because you signed up to volunteer with ${organization.name}.`}
    >
      <Section gap={5}>
        <Hero
          wayfinding={reminder ? 'Shift reminder' : 'Shift confirmed'}
          title={props.heading ?? (reminder ? `See you ${weekday}, ${greeting}` : `Thanks for signing up, ${greeting}`)}
          lede={
            reminder ? (
              <>Your volunteer shift is coming up on {day}. Here&rsquo;s a quick reminder of the details.</>
            ) : (
              <>You&rsquo;re on the volunteer schedule for {day}. Here&rsquo;s everything you need to know.</>
            )
          }
        />
        <Prose>{props.message}</Prose>
      </Section>
      <Section padding="bottom" gap={7}>
        <Group gap={2}>
          <Text type="label" as="h2" tone="muted">
            Your role
          </Text>
          <Text type="subhead">{role}</Text>
          {roleDescription ? <Text type="bodyUi">{roleDescription}</Text> : null}
        </Group>
        <EventDetails time={time} timeNote={timeNote} place={place} {...locale} />
        {calendarUrl ? (
          <Link kind="standalone" href={calendarUrl}>
            Add to Calendar
          </Link>
        ) : null}
      </Section>
      {lists.length > 0 || coordinator ? (
        <Ground preset="white">
          <Section gap={7}>
            {lists.length === 2 ? <Columns gap={5}>{lists}</Columns> : lists}
            {coordinator ? (
              <Group gap={3}>
                <Text type="itemhead" as="h2">
                  Questions?
                </Text>
                <Text type="bodyUi">Your coordinator is happy to help.</Text>
                <Profile kind="bio">
                  <ProfileDetails>
                    <ProfileName>{coordinator.name}</ProfileName>
                    {coordinator.title ? <ProfileRole>{coordinator.title}</ProfileRole> : null}
                    {coordinator.email || coordinator.phone ? (
                      <ProfileLinks>
                        {coordinator.email ? <Link href={`mailto:${coordinator.email}`}>{coordinator.email}</Link> : null}
                        {coordinator.phone ? <Link href={telHref(coordinator.phone)}>{unbroken(coordinator.phone)}</Link> : null}
                      </ProfileLinks>
                    ) : null}
                  </ProfileDetails>
                </Profile>
              </Group>
            ) : null}
          </Section>
        </Ground>
      ) : null}
      <Section gap={5}>
        <Group gap={3}>
          <Text type="itemhead" as="h2">
            Plans changed?
          </Text>
          <Text type="bodyUi">Let us know as soon as you can, so we can find someone to cover your shift.</Text>
          <Button href={cancelUrl}>Can&rsquo;t Make It?</Button>
        </Group>
        {signature ? <SignOff signature={signature} /> : null}
      </Section>
    </OrganizationEmail>
  )
}
