import * as React from 'react'

import { Alert } from '@fairgarden/design/email/alert'
import { Button } from '@fairgarden/design/email/button'
import { Hero } from '@fairgarden/design/email/hero'
import { Section } from '@fairgarden/design/email/section'
import { Text } from '@fairgarden/design/email/text'
import {
  ContactLinks,
  OrganizationEmail,
  Prose,
  SignOff,
  capitalize,
  formatDate,
  formatMoney,
  frequencyAdjective,
  frequencyEvery,
  type Frequency,
  type Locale,
  type Person,
  type Signature,
  type TemplateProps,
} from '../organization'

/** Props for PaymentFailed: the donor, the failed charge, what happens next and the prose to override. */
export interface PaymentFailedProps extends TemplateProps {
  /** The donor, greeted by `greetingName`. */
  donor: Person
  /** The gift's amount, in `currency`. */
  amount: number
  /** How often the gift repeats. Default `monthly`. */
  frequency?: Frequency
  /** The day the charge failed: `2026-12-01` or a Date. */
  failedDate: string | Date
  /** The payment method that failed: "Visa ending in 4242". */
  paymentMethod?: string
  /** Why it failed, in plain words, as a sentence: "The card has expired." */
  failureReason?: string
  /**
   * The day the charge will be tried again. Omitted, there is no retry: the
   * gift is paused until the donor updates their payment method, and the
   * alert turns from warning to danger.
   */
  retryDate?: string | Date
  /** Where the donor updates their payment method: the "Update Payment Method" button. */
  updateUrl: string
  /** The heading, the email's one h1. Default "Your *frequency* gift didn't go through". */
  heading?: string
  /** The reassurance under the button, as a string, strings (a paragraph each) or `Text` elements. Default: it takes a minute, nothing else changes. */
  message?: React.ReactNode
  /** The sign-off. Default "Thank you," from "Everyone at *organization*"; `null` for none. */
  signature?: Signature | null
}

/**
 * A recurring gift's charge failed: the heading, an Alert saying what went
 * wrong (a warning while a retry is scheduled, danger once the gift is
 * paused), what happens next, the solid "Update Payment Method" button, a
 * reassurance with the organization's contact, the sign-off and the footer
 * for transactional email.
 */
export function PaymentFailed(props: PaymentFailedProps) {
  const { organization, donor, amount, frequency = 'monthly', failedDate, paymentMethod, failureReason, retryDate, updateUrl } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  const money = formatMoney(amount, locale)
  const adjective = frequencyAdjective(frequency)
  const greeting = donor.greetingName ?? donor.name
  const signature = props.signature === undefined ? { closing: 'Thank you,', name: `Everyone at ${organization.name}` } : props.signature

  return (
    <OrganizationEmail
      {...props}
      kind="transactional"
      preview={props.preview ?? `We couldn’t process your ${adjective} gift of ${money}. Updating your payment method takes a minute.`}
      reason={props.reason ?? `You’re receiving this email because you give a ${adjective} gift to ${organization.name}.`}
    >
      <Section gap={5}>
        <Hero
          wayfinding={`${capitalize(adjective)} gift`}
          title={props.heading ?? `Your ${adjective} gift didn’t go through`}
          lede={
            <>
              {greeting}, thank you for giving {frequencyEvery(frequency)}. We ran into a problem with your gift of {money} on{' '}
              {formatDate(failedDate, locale)}, and it&rsquo;s quick to fix.
            </>
          }
        />
        <Alert status={retryDate ? 'warning' : 'danger'} title="Payment declined.">
          {paymentMethod ? <>We couldn&rsquo;t charge your {paymentMethod}. </> : null}
          {failureReason ? <>{failureReason} </> : null}
          {retryDate
            ? <>We&rsquo;ll try again on {formatDate(retryDate, locale)}; update your payment method before then to keep your gift going.</>
            : <>Your {adjective} gift is paused until you update your payment method.</>}
        </Alert>
        <Button href={updateUrl} variant="solid" size="xl">
          Update Payment Method
        </Button>
        {props.message != null ? (
          <Prose>{props.message}</Prose>
        ) : (
          <Text>
            It only takes a minute, and nothing else about your gift changes. If you&rsquo;d rather stop or pause your gift, you can do
            that on the same page.
          </Text>
        )}
        {organization.email || organization.phone ? (
          <Text type="bodyUi">
            Questions? We&rsquo;re happy to help: <ContactLinks email={organization.email} phone={organization.phone} />.
          </Text>
        ) : null}
        {signature ? <SignOff signature={signature} /> : null}
      </Section>
    </OrganizationEmail>
  )
}
