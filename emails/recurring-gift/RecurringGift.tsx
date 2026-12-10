import * as React from 'react'

import { Button } from '@fairgarden/design/email/button'
import { Ground } from '@fairgarden/design/email/ground'
import { Hero } from '@fairgarden/design/email/hero'
import { Section } from '@fairgarden/design/email/section'
import { SpecList, SpecListItem } from '@fairgarden/design/email/spec-list'
import { Text } from '@fairgarden/design/email/text'
import {
  Group,
  OrganizationEmail,
  Prose,
  SignOff,
  capitalize,
  formatDate,
  formatMoney,
  frequencyAdjective,
  frequencyEvery,
  frequencyPhrase,
  type Frequency,
  type Locale,
  type Person,
  type Signature,
  type TemplateProps,
} from '../organization'

/** Props for RecurringGift: the donor, the gift's schedule and payment, and the prose to override. */
export interface RecurringGiftProps extends TemplateProps {
  /** The donor, greeted by `greetingName`. */
  donor: Person
  /** Each gift's amount, in `currency`. */
  amount: number
  /** How often it repeats. Default `monthly`. */
  frequency?: Frequency
  /** The day of the first gift, when it has been made: `2026-12-01` or a Date. */
  startDate?: string | Date
  /** The day of the next gift. */
  nextDate: string | Date
  /** How it is paid: "Visa ending in 4242". */
  paymentMethod?: string
  /** The fund it is designated to: "Where needed most". Keep it short: it sits on one line. */
  designation?: string
  /** The gift's reference, for questions: "RLT-R-20418". */
  reference?: string
  /** Where the donor changes the amount or card, pauses or stops the gift: the "Manage Your Gift" button. */
  manageUrl: string
  /** One line on what the gift does, as a highlight: "$25 a month plants 300 native seedlings a year." */
  impact?: React.ReactNode
  /** The heading, the email's one h1. Default "Thank you for giving every month, *greeting name*". */
  heading?: string
  /** The message under the lead, as a string, strings (a paragraph each) or `Text` elements. Default: a sentence on why recurring gifts matter. */
  message?: React.ReactNode
  /** The sign-off. Default "With gratitude," from "Everyone at *organization*"; `null` for none. */
  signature?: Signature | null
}

/**
 * The confirmation that a recurring gift is set up: the thank-you with the
 * amount and next gift date, an optional impact line, the sign-off, then
 * the gift's details in a leader list and the "Manage Your Gift" button,
 * and the footer for transactional email. Each charge sends its own
 * DonationReceipt.
 */
export function RecurringGift(props: RecurringGiftProps) {
  const { organization, donor, amount, frequency = 'monthly', startDate, nextDate, paymentMethod, designation, reference, manageUrl, impact } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  const money = formatMoney(amount, locale)
  const adjective = frequencyAdjective(frequency)
  const greeting = donor.greetingName ?? donor.name
  const signature = props.signature === undefined ? { name: `Everyone at ${organization.name}` } : props.signature

  return (
    <OrganizationEmail
      {...props}
      kind="transactional"
      preview={props.preview ?? `Your ${adjective} gift of ${money} to ${organization.name} is set up. Thank you!`}
      reason={props.reason ?? `You’re receiving this email because you set up a ${adjective} gift to ${organization.name}.`}
    >
      <Section gap={5}>
        <Hero
          wayfinding={`${capitalize(adjective)} gift confirmed`}
          title={props.heading ?? `Thank you for giving ${frequencyEvery(frequency)}, ${greeting}`}
          lede={`Your ${adjective} gift of ${money} is all set. Your next gift will be on ${formatDate(nextDate, locale)}.`}
        />
        {props.message != null ? (
          <Prose>{props.message}</Prose>
        ) : (
          <Text>
            Recurring gifts like yours are the steadiest support we have: they let us plan ahead and keep our promises to the people
            and places we serve.
          </Text>
        )}
        {impact ? (
          <Group gap={2}>
            <Text type="eyebrow" tone="muted">
              What your gift does
            </Text>
            <Text type="quote">{impact}</Text>
          </Group>
        ) : null}
        {signature ? <SignOff signature={signature} /> : null}
      </Section>
      <Ground preset="white">
        <Section gap={5}>
          <Text type="itemhead" as="h2">
            Your {adjective} gift
          </Text>
          <SpecList>
            <SpecListItem label="Amount">
              {money} {frequencyPhrase(frequency)}
            </SpecListItem>
            {startDate ? <SpecListItem label="First gift">{formatDate(startDate, locale)}</SpecListItem> : null}
            <SpecListItem label="Next gift">{formatDate(nextDate, locale)}</SpecListItem>
            {designation ? <SpecListItem label="Designation">{designation}</SpecListItem> : null}
            {paymentMethod ? <SpecListItem label="Payment method">{paymentMethod}</SpecListItem> : null}
            {reference ? <SpecListItem label="Reference">{reference}</SpecListItem> : null}
          </SpecList>
          <Text type="bodyUi">
            We&rsquo;ll email you a receipt for each gift. You can change the amount, update your payment method, or pause or stop
            your gift at any time.
          </Text>
          <Button href={manageUrl}>Manage Your Gift</Button>
        </Section>
      </Ground>
    </OrganizationEmail>
  )
}
