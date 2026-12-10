import * as React from 'react'

import { Email, type EmailProps, type PrintMode } from '@fairgarden/design/email/email'
import { Footer, type FooterContactItem, type FooterLegalLink } from '@fairgarden/design/email/footer'
import { Section } from '@fairgarden/design/email/section'
import { Masthead, type Locale, type Organization } from './Organization'
import { telHref } from './parts'

/*
 * The frame every template shares: the Email, the organization's masthead
 * at its head and its footer, on the night band, at its foot, with the
 * postal address and the links the law asks of each kind of email.
 */

/** A page ground an email takes: `paper`, `white` or a pastel (Email's `ground`). */
export type PageGroundPreset = NonNullable<EmailProps['ground']>

/** The props every template takes. */
export interface TemplateProps extends Locale {
  /** The organization that sends the email: its masthead, its footer and, on receipts, its tax standing. */
  organization: Organization
  /**
   * The line an inbox shows after the subject, up to 200 characters, and the
   * plain-text version's first line (where clients such as Thunderbird read
   * their preview). Default: a sentence from the email.
   */
  preview?: string
  /** The email's language, for screen readers and hyphenation. Default: `locale`, else `en`. */
  lang?: string
  /** The page ground: `paper` (default), `white` or a pastel (`tide`, `meadow`, `pollen`, `apricot`, `rose`, `heather`). */
  ground?: PageGroundPreset
  /** Where the webfonts are fetched from (Email's `fontOrigin`): an npm mirror; `null` for the system faces. Default jsDelivr. */
  fontOrigin?: string | null
  /**
   * How it prints (Email's `print`), from a mail client or to post as a
   * letter: `mono` (default) black and white, or `color`. The rendered
   * html element's `data-print` carries it, so it can be switched after.
   */
  print?: PrintMode
  /** The footer's colophon: why the reader got this email. Default: a line for the template. */
  reason?: React.ReactNode
  /** The reader's own manage-preferences link, in place of the organization's `preferencesUrl`. */
  preferencesUrl?: string
}

/** The props of a bulk (marketing) template, which must carry an unsubscribe link. */
export interface BulkTemplateProps extends TemplateProps {
  /**
   * The reader's own one-click unsubscribe link, in place of the
   * organization's `unsubscribeUrl`. A bulk email must have one: the
   * template throws without either.
   */
  unsubscribeUrl?: string
}

/** Props for OrganizationEmail: the template's props, its kind, preview, colophon and bands. */
export interface OrganizationEmailProps extends BulkTemplateProps {
  /**
   * `bulk` (appeals, newsletters, invitations, renewals) shows the
   * unsubscribe link beside manage preferences, and throws without one or
   * without a postal address. `transactional` (default: receipts,
   * confirmations) shows manage preferences only.
   */
  kind?: 'bulk' | 'transactional'
  /** The preview line. */
  preview: string
  /** The email's bands: Sections and Grounds. */
  children?: React.ReactNode
}

/** "riverbend.example.org" from "https://riverbend.example.org/". */
function bareUrl(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

/**
 * An email from the organization: the Email (its language, ground and
 * fonts) with the masthead at its head and the footer at its foot. The
 * footer sits on the night band: the lockup, the postal address, the email,
 * phone and website, the legal links and the colophon saying why the reader
 * got it. Bulk email carries the unsubscribe link (CAN-SPAM, CASL); every
 * email carries the address and, given, the preferences and privacy links.
 */
export function OrganizationEmail(props: OrganizationEmailProps) {
  const { organization, kind = 'transactional', preview, lang, locale, ground, fontOrigin, print, reason, children } = props
  const preferencesUrl = props.preferencesUrl ?? organization.preferencesUrl
  const unsubscribeUrl = props.unsubscribeUrl ?? organization.unsubscribeUrl
  if (kind === 'bulk' && !unsubscribeUrl) {
    throw new Error(`@fairgarden/members emails: bulk email from ${organization.name} needs an unsubscribe link: set organization.unsubscribeUrl or pass unsubscribeUrl.`)
  }
  if (kind === 'bulk' && organization.address.length === 0) {
    throw new Error(`@fairgarden/members emails: bulk email from ${organization.name} needs the organization’s postal address.`)
  }

  const contact: FooterContactItem[] = [
    ...(organization.email ? [{ value: organization.email, href: `mailto:${organization.email}` }] : []),
    ...(organization.phone ? [{ value: organization.phone, href: telHref(organization.phone) }] : []),
    { value: bareUrl(organization.website), href: organization.website },
  ]
  const legal: FooterLegalLink[] = [
    ...(preferencesUrl ? [{ label: 'Manage email preferences', href: preferencesUrl }] : []),
    ...(kind === 'bulk' && unsubscribeUrl ? [{ label: 'Unsubscribe', href: unsubscribeUrl }] : []),
    ...(organization.privacyUrl ? [{ label: 'Privacy policy', href: organization.privacyUrl }] : []),
  ]

  return (
    <Email preview={preview} lang={lang ?? locale ?? 'en'} ground={ground} fontOrigin={fontOrigin} print={print}>
      <Section density="compact" padding="top">
        <Masthead organization={organization} />
      </Section>
      {children}
      <Footer
        brand={<Masthead organization={organization} />}
        address={organization.address}
        contact={contact}
        legal={legal}
        copyright={`© ${new Date().getUTCFullYear()} ${organization.legalName ?? organization.name}`}
        colophon={reason}
      />
    </Email>
  )
}
