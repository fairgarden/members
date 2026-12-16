import * as React from 'react'

import { Button } from '@fairgarden/design/email/button'
import { Ground } from '@fairgarden/design/email/ground'
import { Hero } from '@fairgarden/design/email/hero'
import { Section } from '@fairgarden/design/email/section'
import { Table, TableBody, TableCaption, TableCell, TableFoot, TableHead, TableHeaderCell, TableRow } from '@fairgarden/design/email/table'
import { Text } from '@fairgarden/design/email/text'
import {
  OrganizationEmail,
  Prose,
  SignOff,
  countOf,
  TaxStatement,
  formatDate,
  formatMoney,
  type GoodsAndServices,
  type Locale,
  type Person,
  type Signature,
  type TemplateProps,
} from '../organization'

/** One gift on a giving statement. */
export interface StatementGift {
  /** The day it was received: `2026-03-14` or a Date. */
  date: string | Date
  /** The fund or campaign it was designated to; omitted, "—" (defined in the table's notes). */
  designation?: string
  /** Its amount, in `currency`. */
  amount: number
  /** What the donor received in return for this gift, with its fair-market value: noted under the table and in the tax statement. */
  goodsAndServices?: GoodsAndServices
}

/** Props for GivingStatement: the donor, the year and its gifts, the PDF and the prose to override. */
export interface GivingStatementProps extends TemplateProps {
  /** The donor: greeted by `greetingName`, named on the statement by `name`. */
  donor: Person
  /** The tax year the statement covers: `2026`. */
  year: number
  /** Every gift that year, in date order. */
  gifts: readonly StatementGift[]
  /** A PDF of the statement, for the donor's records: the "Download Your Statement" button. */
  pdfUrl?: string
  /** The heading, the email's one h1. Default "Your *year* giving statement". */
  heading?: string
  /** The message under the lead, as a string, strings (a paragraph each) or `Text` elements. Default: a thank-you for the year and a note on the statement. */
  message?: React.ReactNode
  /** The sign-off. Default "With gratitude," from "Everyone at *organization*"; `null` for none. */
  signature?: Signature | null
}

/** "(a)", "(b)" … the letter of a table note. */
function noteMark(index: number): string {
  return `(${String.fromCharCode(97 + index)})`
}

/**
 * A year-end giving statement for the donor's taxes: the thank-you with the
 * year's total and an optional PDF download, the sign-off, then a table of
 * the year's gifts (date, designation, amount) with the total, notes for
 * any gift given partly for goods or services, and the tax statement, and
 * the footer for transactional email.
 */
export function GivingStatement(props: GivingStatementProps) {
  const { organization, donor, year, gifts, pdfUrl } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  const total = gifts.reduce((sum, gift) => sum + gift.amount, 0)
  const money = formatMoney(total, locale)
  // The table's figures align: every amount with cents when any has them.
  const cents = gifts.some((gift) => !Number.isInteger(gift.amount))
  const greeting = donor.greetingName ?? donor.name
  const signature = props.signature === undefined ? { name: `Everyone at ${organization.name}` } : props.signature
  const count = countOf(gifts.length, 'gift')

  // Gifts given partly for goods or services: lettered notes, and one disclosure for the year.
  const exchanged = gifts.filter((gift) => gift.goodsAndServices)
  const exchangedValue = exchanged.reduce((sum, gift) => sum + (gift.goodsAndServices?.value ?? 0), 0)
  const mark = (gift: StatementGift) => (gift.goodsAndServices ? ` ${noteMark(exchanged.indexOf(gift))}` : '')
  const notes = [
    ...exchanged.map(
      (gift, index) =>
        `${noteMark(index)} For your gift on ${formatDate(gift.date, locale)} you received ${gift.goodsAndServices?.description}, valued at ${formatMoney(gift.goodsAndServices?.value ?? 0, locale)}.`
    ),
    ...(gifts.some((gift) => !gift.designation) ? ['— Not designated to a fund.'] : []),
  ]

  return (
    <OrganizationEmail
      {...props}
      kind="transactional"
      preview={props.preview ?? `In ${year} you gave ${money} to ${organization.name}. Here is your statement for your tax records.`}
      reason={props.reason ?? `You’re receiving this statement because you gave to ${organization.name} in ${year}.`}
    >
      <Section gap={5}>
        <Hero
          wayfinding="Giving statement"
          title={props.heading ?? `Your ${year} giving statement`}
          lede={`${greeting}, in ${year} you gave ${money} in ${count} to ${organization.name}. Thank you for a generous year.`}
        />
        {props.message != null ? (
          <Prose>{props.message}</Prose>
        ) : (
          <Text>
            Every gift you made this year is listed below, for your tax records. Please keep this statement with them, and let us know if
            anything looks wrong.
          </Text>
        )}
        {pdfUrl ? <Button href={pdfUrl}>Download Your Statement</Button> : null}
        {signature ? <SignOff signature={signature} /> : null}
      </Section>
      <Ground preset="white">
        <Section gap={5}>
          <Table strategy="fit" notes={notes.length > 0 ? notes : undefined}>
            <TableCaption>
              Gifts from {donor.name} in {year}
            </TableCaption>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Date</TableHeaderCell>
                <TableHeaderCell>Designation</TableHeaderCell>
                <TableHeaderCell numeric>Amount</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {gifts.map((gift, index) => (
                <TableRow key={index}>
                  <TableHeaderCell>{formatDate(gift.date, locale, { month: 'short', day: 'numeric' })}</TableHeaderCell>
                  <TableCell>
                    {gift.designation ?? '—'}
                    {mark(gift)}
                  </TableCell>
                  <TableCell numeric>{formatMoney(gift.amount, locale, { cents })}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFoot>
              <TableRow>
                <TableHeaderCell colSpan={2}>Total</TableHeaderCell>
                <TableCell numeric>{formatMoney(total, locale, { cents })}</TableCell>
              </TableRow>
            </TableFoot>
          </Table>
          <TaxStatement
            organization={organization}
            amount={total}
            goodsAndServices={exchanged.length > 0 ? { description: 'the goods or services noted above', value: exchangedValue } : undefined}
            plural
            {...locale}
          />
        </Section>
      </Ground>
    </OrganizationEmail>
  )
}
