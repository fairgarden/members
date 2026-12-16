import * as React from 'react'

import { Text } from '@fairgarden/design/email/text'
import { formatMoney, type Locale, type Organization } from './Organization'
import { Group } from './parts'

/** What a donor received in return for a contribution (a dinner, a gift): the quid pro quo disclosure. */
export interface GoodsAndServices {
  /** What they received, completing "In exchange for this contribution you received …": "two dinner tickets". */
  description: string
  /** A good-faith estimate of its fair-market value, in the email's currency. */
  value: number
}

/** Props for TaxStatement: the organization, the contribution and what was given for it. */
export interface TaxStatementProps extends Locale {
  /** The organization: its legal name, tax standing and tax identifier. */
  organization: Organization
  /** The contribution: with `goodsAndServices`, the deductible amount is this less their value. */
  amount?: number
  /**
   * What the donor received in return. Omitted, the statement says no goods
   * or services were provided.
   */
  goodsAndServices?: GoodsAndServices
  /** The statement covers several contributions (a giving statement): "these contributions". Default `false`. */
  plural?: boolean
  /** More lines after the statement, each a `Text` (a regional receipt note, a signature line). */
  children?: React.ReactNode
}

/**
 * The tax statement a receipt carries, in `type-caption`: "*legal name* is
 * *tax status* (EIN …)", then "No goods or services were provided in
 * exchange for this contribution", or the disclosure of what was, with its
 * good-faith fair-market value and the deductible amount (in the United
 * States the IRS asks for it on any gift over $75 given partly for goods
 * or services).
 */
export function TaxStatement(props: TaxStatementProps) {
  const { organization, amount, goodsAndServices, plural = false, children } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  const name = organization.legalName ?? organization.name
  const status = organization.taxStatus ?? 'a 501(c)(3) tax-exempt organization'
  const taxId = organization.taxId ? ` (${organization.taxIdLabel ?? 'EIN'} ${organization.taxId})` : ''
  const contribution = plural ? 'these contributions' : 'this contribution'

  let exchange: React.ReactNode
  if (goodsAndServices) {
    const deductible = amount != null ? Math.max(amount - goodsAndServices.value, 0) : null
    exchange = (
      <>
        In exchange for {contribution} you received {goodsAndServices.description}, with an estimated fair-market value of{' '}
        {formatMoney(goodsAndServices.value, locale)}.
        {deductible != null ? <> The tax-deductible amount of your {plural ? 'contributions' : 'contribution'} is {formatMoney(deductible, locale)}.</> : null}
      </>
    )
  } else {
    exchange = <>No goods or services were provided in exchange for {contribution}.</>
  }

  return (
    <Group gap={2}>
      <Text type="caption">
        {name} is {status}
        {taxId}.
      </Text>
      <Text type="caption">{exchange}</Text>
      {children}
    </Group>
  )
}
