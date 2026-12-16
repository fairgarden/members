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
  capitalize,
  SignOff,
  TaxStatement,
  formatDate,
  formatMoney,
  frequencyAdjective,
  type Frequency,
  type GoodsAndServices,
  type Locale,
  type Person,
  type Signature,
  type TemplateProps,
} from '../organization'

/** A tribute gift: made in memory or in honor of someone. */
export interface Dedication {
  /** `memory`: "In loving memory of"; `honor`: "In honor of". */
  kind: 'memory' | 'honor'
  /** The person remembered or honored. */
  name: string
  /** Who was told of the gift (a family, a friend), for the line "We've let … know about your gift." */
  notified?: string
}

/** Props for DonationReceipt: the donor, the gift and its receipt, and the prose to override. */
export interface DonationReceiptProps extends TemplateProps {
  /** The donor: greeted by `greetingName`, named on the receipt by `name`. */
  donor: Person
  /** The gift's amount, in `currency`. */
  amount: number
  /** The day the gift was received: `2026-12-09` or a Date. */
  date: string | Date
  /** The receipt's number, unique to it. */
  receiptNumber: string
  /** How it was paid: "Visa ending in 4242". */
  paymentMethod?: string
  /** The fund or campaign the gift is designated to: "Spring Appeal". Keep it short: it sits on one line. */
  designation?: string
  /** For a gift in a recurring series, how often it repeats; omitted, a one-time gift. */
  frequency?: Frequency
  /** Where the donor manages a recurring gift: a "Manage Your Gift" button under the receipt. */
  manageUrl?: string
  /** A tribute: the gift was made in memory or in honor of someone. */
  dedication?: Dedication
  /**
   * What the donor received in return (a dinner, a gift), with its
   * fair-market value: the tax statement then discloses it and the
   * deductible amount. Omitted, it says no goods or services were provided.
   */
  goodsAndServices?: GoodsAndServices
  /** The heading, the email's one h1. Default "Thank you, *greeting name*". */
  heading?: string
  /**
   * The thank-you under the heading, as a string, strings (a paragraph each) or `Text` elements.
   * Default: two warm sentences and a note to keep the receipt.
   */
  message?: React.ReactNode
  /** The sign-off. Default "With gratitude," from "Everyone at *organization*"; `null` for none. */
  signature?: Signature | null
}

/**
 * A thank-you and tax receipt for a gift, one-time or recurring: the
 * masthead, the thank-you with an optional tribute and the sign-off, then
 * the receipt (who gave, the amount, date, frequency, designation, payment
 * method and receipt number in a leader list) with the tax statement, and
 * the footer for transactional email.
 */
export function DonationReceipt(props: DonationReceiptProps) {
  const { organization, donor, amount, date, receiptNumber, paymentMethod, designation, frequency, manageUrl, dedication, goodsAndServices } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  const money = formatMoney(amount, locale)
  const day = formatDate(date, locale)
  const gift = frequency ? `${frequencyAdjective(frequency)} gift` : 'gift'
  const greeting = donor.greetingName ?? donor.name
  const signature = props.signature === undefined ? { name: `Everyone at ${organization.name}` } : props.signature

  return (
    <OrganizationEmail
      {...props}
      kind="transactional"
      preview={props.preview ?? `Thank you for your ${gift} of ${money} to ${organization.name}. Here is your receipt.`}
      reason={props.reason ?? `You’re receiving this receipt because you made a gift to ${organization.name}.`}
    >
      <Section gap={5}>
        <Hero
          wayfinding={frequency ? `${capitalize(frequencyAdjective(frequency))} gift receipt` : 'Donation receipt'}
          title={props.heading ?? `Thank you, ${greeting}`}
          lede={
            <>
              Your {gift} of {money} arrived on {day}. We&rsquo;re so grateful you chose to give.
            </>
          }
        />
        {props.message != null ? (
          <Prose>{props.message}</Prose>
        ) : (
          <Text>
            {frequency
              ? 'Steady gifts like yours let us plan ahead and keep our work going all year. '
              : 'Gifts like yours are what make our work possible. '}
            This email is your official receipt: please keep it for your tax records.
          </Text>
        )}
        {dedication ? (
          <Group gap={3}>
            <Group gap={1}>
              <Text type="eyebrow" tone="muted">
                {dedication.kind === 'memory' ? 'In loving memory of' : 'In honor of'}
              </Text>
              <Text type="kicker" as="p">
                {dedication.name}
              </Text>
            </Group>
            {dedication.notified ? <Text type="bodyUi">We&rsquo;ve let {dedication.notified} know about your gift.</Text> : null}
          </Group>
        ) : null}
        {signature ? <SignOff signature={signature} /> : null}
      </Section>
      <Ground preset="white">
        <Section gap={5}>
          <Text type="itemhead" as="h2">
            Your receipt
          </Text>
          <SpecList>
            <SpecListItem label="Received from">{donor.name}</SpecListItem>
            <SpecListItem label="Amount">{money}</SpecListItem>
            <SpecListItem label="Date">{day}</SpecListItem>
            {frequency ? <SpecListItem label="Frequency">{capitalize(frequencyAdjective(frequency))}</SpecListItem> : null}
            {designation ? <SpecListItem label="Designation">{designation}</SpecListItem> : null}
            {paymentMethod ? <SpecListItem label="Payment method">{paymentMethod}</SpecListItem> : null}
            <SpecListItem label="Receipt number">{receiptNumber}</SpecListItem>
          </SpecList>
          <TaxStatement organization={organization} amount={amount} goodsAndServices={goodsAndServices} {...locale} />
          {frequency && manageUrl ? <Button href={manageUrl}>Manage Your Gift</Button> : null}
        </Section>
      </Ground>
    </OrganizationEmail>
  )
}
