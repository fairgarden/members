import * as React from 'react'

import { Button } from '@fairgarden/design/email/button'
import { Ground } from '@fairgarden/design/email/ground'
import { Hero } from '@fairgarden/design/email/hero'
import { Link } from '@fairgarden/design/email/link'
import { Section } from '@fairgarden/design/email/section'
import { SpecList, SpecListItem } from '@fairgarden/design/email/spec-list'
import { Table, TableBody, TableCell, TableFoot, TableHead, TableHeaderCell, TableRow } from '@fairgarden/design/email/table'
import { Text } from '@fairgarden/design/email/text'
import {
  BulletList,
  EventDetails,
  Group,
  OrganizationEmail,
  Prose,
  SignOff,
  countOf,
  TaxStatement,
  formatMoney,
  type EventTime,
  type Locale,
  type Person,
  type Place,
  type Signature,
  type TemplateProps,
} from '../organization'

/** One line of an order: a ticket type, how many and the price. */
export interface Ticket {
  /** The ticket type: "General admission". */
  type: string
  /** How many of it. */
  quantity: number
  /** The price of one, in `currency`; `0` for a free ticket. */
  price: number
  /**
   * The fair-market value of what one ticket buys (the dinner): the rest of
   * the price is a tax-deductible contribution, which the tax statement
   * discloses. Omitted, the ticket has no deductible portion.
   */
  fairMarketValue?: number
}

/** Props for EventRegistration: the registrant, the event, the tickets and the prose to override. */
export interface EventRegistrationProps extends TemplateProps {
  /** Who registered: greeted by `greetingName`. */
  registrant: Person
  /** The event's name. */
  title: string
  /** When it happens, in its own time zone. */
  time: EventTime
  /** A line under the hours: "Doors open at 5:30 PM". */
  timeNote?: React.ReactNode
  /** Where it happens: the venue, its address and a map link. */
  place?: Place
  /** The registration's confirmation number, shown large for check-in. */
  confirmationNumber: string
  /** The order, one line per ticket type: a table with the total. */
  tickets: readonly Ticket[]
  /** How it was paid: "Visa ending in 4242". */
  paymentMethod?: string
  /** What to bring, a short phrase each: a bulleted list. */
  bring?: readonly React.ReactNode[]
  /** An iCalendar (`.ics`) file for the event: the "Add to Calendar" link. */
  calendarUrl?: string
  /** Where the registrant changes or cancels: the "Manage Your Registration" button. */
  manageUrl?: string
  /** The cancellation and refund policy, a sentence or two, above that button. */
  cancellationPolicy?: React.ReactNode
  /** The heading, the email's one h1. Default "You're registered, *greeting name*". */
  heading?: string
  /** The message under the heading, as a string, strings (a paragraph each) or `Text` elements. Default: a thank-you for registering for the event. */
  message?: React.ReactNode
  /** The sign-off. Default "See you soon," from "Everyone at *organization*"; `null` for none. */
  signature?: Signature | null
}

/**
 * The confirmation of an event registration: the heading and thank-you,
 * the confirmation number large, when and where with "Add to Calendar",
 * then on a white band the tickets (type, price, quantity, amount, total),
 * the payment method and, when a ticket's price is partly a contribution,
 * the tax statement disclosing the fair-market value; then what to bring,
 * the cancellation policy with "Manage Your Registration", the sign-off and
 * the footer for transactional email.
 */
export function EventRegistration(props: EventRegistrationProps) {
  const { organization, registrant, title, time, timeNote, place, confirmationNumber, tickets, paymentMethod, bring = [], calendarUrl, manageUrl, cancellationPolicy } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  const greeting = registrant.greetingName ?? registrant.name
  const signature = props.signature === undefined ? { closing: 'See you soon,', name: `Everyone at ${organization.name}` } : props.signature
  const total = tickets.reduce((sum, ticket) => sum + ticket.price * ticket.quantity, 0)
  const count = tickets.reduce((sum, ticket) => sum + ticket.quantity, 0)
  const cents = tickets.some((ticket) => !Number.isInteger(ticket.price))
  const money = (amount: number) => (amount === 0 ? 'Free' : formatMoney(amount, locale, { cents }))

  // The tickets whose price is partly a contribution: one disclosure for all of them.
  const deductible = tickets.filter((ticket) => ticket.fairMarketValue != null && ticket.fairMarketValue < ticket.price)
  const contributed = deductible.reduce((sum, ticket) => sum + ticket.price * ticket.quantity, 0)
  const value = deductible.reduce((sum, ticket) => sum + (ticket.fairMarketValue ?? 0) * ticket.quantity, 0)
  const deductibleCount = deductible.reduce((sum, ticket) => sum + ticket.quantity, 0)

  return (
    <OrganizationEmail
      {...props}
      kind="transactional"
      preview={props.preview ?? `You’re registered for ${title}. Your confirmation number is ${confirmationNumber}.`}
      reason={props.reason ?? `You’re receiving this email because you registered for ${title}.`}
    >
      <Section gap={5}>
        <Hero
          wayfinding="Registration confirmed"
          title={props.heading ?? `You’re registered, ${greeting}`}
          lede={
            <>
              Thank you for registering for {title}. We can&rsquo;t wait to see you there.
            </>
          }
        />
        <Prose>{props.message}</Prose>
        <Group gap={1}>
          <Text type="label" tone="muted">
            Confirmation number
          </Text>
          <Text type="readout">{confirmationNumber}</Text>
        </Group>
      </Section>
      <Section padding="bottom" gap={7}>
        <EventDetails time={time} timeNote={timeNote} place={place} {...locale} />
        {calendarUrl ? (
          <Link kind="standalone" href={calendarUrl}>
            Add to Calendar
          </Link>
        ) : null}
      </Section>
      <Ground preset="white">
        <Section gap={5}>
          <Text type="itemhead" as="h2">
            {count === 1 ? 'Your ticket' : 'Your tickets'}
          </Text>
          <Table strategy="fit" density="compact">
            <TableHead>
              <TableRow>
                <TableHeaderCell>Ticket</TableHeaderCell>
                <TableHeaderCell numeric>Price</TableHeaderCell>
                <TableHeaderCell numeric>Qty</TableHeaderCell>
                <TableHeaderCell numeric>Amount</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {tickets.map((ticket) => (
                <TableRow key={ticket.type}>
                  <TableHeaderCell>{ticket.type}</TableHeaderCell>
                  <TableCell numeric>{money(ticket.price)}</TableCell>
                  <TableCell numeric>{ticket.quantity}</TableCell>
                  <TableCell numeric>{money(ticket.price * ticket.quantity)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFoot>
              <TableRow>
                <TableHeaderCell colSpan={3}>Total</TableHeaderCell>
                <TableCell numeric>{money(total)}</TableCell>
              </TableRow>
            </TableFoot>
          </Table>
          {paymentMethod && total > 0 ? (
            <SpecList>
              <SpecListItem label="Paid with">{paymentMethod}</SpecListItem>
            </SpecList>
          ) : null}
          {deductible.length > 0 ? (
            <TaxStatement
              organization={organization}
              amount={contributed}
              goodsAndServices={{ description: `${countOf(deductibleCount, 'ticket')} to ${title}`, value }}
              {...locale}
            />
          ) : null}
        </Section>
      </Ground>
      <Section gap={7}>
        {bring.length > 0 ? (
          <Group gap={3}>
            <Text type="itemhead" as="h2">
              What to bring
            </Text>
            <BulletList items={bring} />
          </Group>
        ) : null}
        {manageUrl || cancellationPolicy ? (
          <Group gap={3}>
            <Text type="itemhead" as="h2">
              Need to change your plans?
            </Text>
            {cancellationPolicy ? <Text type="bodyUi">{cancellationPolicy}</Text> : null}
            {manageUrl ? <Button href={manageUrl}>Manage Your Registration</Button> : null}
          </Group>
        ) : null}
        {signature ? <SignOff signature={signature} /> : null}
      </Section>
    </OrganizationEmail>
  )
}
