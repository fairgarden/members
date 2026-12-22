import * as React from 'react'

import { Button } from '@fairgarden/design/email/button'
import { Ground } from '@fairgarden/design/email/ground'
import { Hero } from '@fairgarden/design/email/hero'
import { Inline } from '@fairgarden/design/email/inline'
import { Link } from '@fairgarden/design/email/link'
import { Section } from '@fairgarden/design/email/section'
import { SpecGridItem } from '@fairgarden/design/email/spec-grid'
import { Text } from '@fairgarden/design/email/text'
import {
  EventDetails,
  Group,
  OrganizationEmail,
  Prose,
  SignOff,
  formatDate,
  heroPhoto,
  type BulkTemplateProps,
  type EventTime,
  type ImageSource,
  type Locale,
  type Person,
  type Place,
  type Signature,
} from '../organization'

/** A short fact about an event: "Cost" — "Free". */
export interface EventFact {
  /** The label, in sentence case: "Cost", "Dress", "Accessibility". */
  label: string
  /** The value, a short phrase: "Free", "Casual". */
  value: string
}

/** Props for EventInvitation: the event, the reply links and the prose to override. */
export interface EventInvitationProps extends BulkTemplateProps {
  /** The reader, greeted by `greetingName` in the lead; omitted, the lead greets no one by name. */
  recipient?: Person
  /** The eyebrow over the title. Default "You're invited". */
  eyebrow?: string
  /** The event's name, the email's one h1. */
  title: string
  /** The hero's photo, below the title and welcome, 552 × 368 (3:2) by default. */
  image?: ImageSource
  /** When it happens, in its own time zone: the date, the hours and the zone. */
  time: EventTime
  /** A line under the hours: "Doors open at 5:30 PM". */
  timeNote?: React.ReactNode
  /** Where it happens: the venue, its address and a map link. */
  place?: Place
  /** What the event is and why to come, as a string, strings (a paragraph each) or `Text` elements. */
  description: React.ReactNode
  /** Short facts, as more cells of the when-and-where grid: cost, dress, accessibility. */
  details?: readonly EventFact[]
  /** The "I'll Be There" reply link. */
  rsvpYesUrl: string
  /** The "Can't Make It" reply link. */
  rsvpNoUrl?: string
  /** The day replies are due: `2026-11-30` or a Date. */
  rsvpBy?: string | Date
  /** An iCalendar (`.ics`) file for the event: the "Add to Calendar" link. */
  calendarUrl?: string
  /** The sign-off. Default "We hope to see you there," from "Everyone at *organization*"; `null` for none. */
  signature?: Signature | null
}

/**
 * An invitation to an event: the masthead, the hero (the eyebrow, title
 * and welcome, over an optional photo) and the description, then on a
 * white band a grid of when and where (with the time zone, address and
 * directions) and the short facts, and the "Add to Calendar" link, then
 * the reply: "I'll Be There" and "Can't Make It" side by side, and the
 * footer for bulk email (with unsubscribe).
 */
export function EventInvitation(props: EventInvitationProps) {
  const { organization, recipient, eyebrow = 'You’re invited', title, image, time, timeNote, place, description, details = [], rsvpYesUrl, rsvpNoUrl, rsvpBy, calendarUrl } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  const signature = props.signature === undefined ? { closing: 'We hope to see you there,', name: `Everyone at ${organization.name}` } : props.signature
  const welcome = recipient ? `${recipient.greetingName ?? recipient.name}, we’d love for you to join us.` : 'We’d love for you to join us.'

  return (
    <OrganizationEmail
      {...props}
      kind="bulk"
      preview={props.preview ?? `You’re invited: ${title}, ${formatDate(time.start, locale, { month: 'long', day: 'numeric', timeZone: time.timeZone })}.`}
      reason={props.reason ?? `You’re receiving this invitation because you’re on ${organization.name}’s email list.`}
    >
      <Section gap={5}>
        {image ? (
          <Hero kind="split" wayfinding={eyebrow} title={title} lede={welcome} photo={heroPhoto(image)} />
        ) : (
          <Hero wayfinding={eyebrow} title={title} lede={welcome} />
        )}
        <Prose>{description}</Prose>
      </Section>
      <Ground preset="white">
        <Section gap={7}>
          <EventDetails time={time} timeNote={timeNote} place={place} {...locale}>
            {details.map((fact) => (
              <SpecGridItem key={fact.label} label={fact.label}>
                {fact.value}
              </SpecGridItem>
            ))}
          </EventDetails>
          {calendarUrl ? (
            <Link kind="standalone" href={calendarUrl}>
              Add to Calendar
            </Link>
          ) : null}
        </Section>
      </Ground>
      <Section gap={5}>
        <Group gap={2}>
          <Text type="itemhead" as="h2">
            Will you join us?
          </Text>
          {rsvpBy ? <Text type="bodyUi">Please let us know by {formatDate(rsvpBy, locale)}.</Text> : null}
        </Group>
        <Inline stack>
          <Button href={rsvpYesUrl} variant="solid" size="lg">
            I&rsquo;ll Be There
          </Button>
          {rsvpNoUrl ? (
            <Button href={rsvpNoUrl} size="lg">
              Can&rsquo;t Make It
            </Button>
          ) : null}
        </Inline>
        {signature ? <SignOff signature={signature} /> : null}
      </Section>
    </OrganizationEmail>
  )
}
