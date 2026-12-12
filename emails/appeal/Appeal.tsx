import * as React from 'react'

import { Button } from '@fairgarden/design/email/button'
import { CTABlock } from '@fairgarden/design/email/cta-block'
import { Ground } from '@fairgarden/design/email/ground'
import { Hero } from '@fairgarden/design/email/hero'
import { Inline } from '@fairgarden/design/email/inline'
import { Meter } from '@fairgarden/design/email/meter'
import { Section } from '@fairgarden/design/email/section'
import { Text } from '@fairgarden/design/email/text'
import {
  Group,
  OrganizationEmail,
  Prose,
  SignOff,
  TestimonialQuote,
  capitalize,
  formatDate,
  formatMoney,
  heroPhoto,
  type BulkTemplateProps,
  type PageGroundPreset,
  type ImageSource,
  type Locale,
  type Person,
  type Signature,
  type Testimonial,
} from '../organization'

/** A suggested gift: its amount and the giving page that starts at it. */
export interface SuggestedAmount {
  /** The amount, in `currency`: the button reads "Give $50". */
  amount: number
  /** The giving page with this amount chosen. */
  href: string
}

/** The campaign's progress toward its goal. */
export interface AppealProgress {
  /** Raised so far, in `currency`. */
  raised: number
  /** The goal, in `currency`. */
  goal: number
  /** How many people have given so far. */
  donors?: number
  /** The day the campaign closes: `2026-12-31` or a Date. */
  deadline?: string | Date
}

/** A matching gift: a donor who matches what readers give. */
export interface AppealMatch {
  /** Who matches: "the Alder Foundation". */
  matcher: string
  /** The most they match, in `currency`. */
  limit?: number
  /** The day the match ends: `2026-12-31` or a Date. */
  deadline?: string | Date
  /** Where the match's action goes. Default: `giveUrl`. */
  href?: string
  /** The kicker over the headline. Default "Your gift, doubled". */
  kicker?: string
  /** The headline. Default "Double your gift today". */
  headline?: string
  /** The support line. Default: who matches, how much and until when. */
  support?: React.ReactNode
  /** The action's label, a verb and an object in title case. Default "Double Your Gift". */
  label?: string
}

/** Props for Appeal: the campaign's story, progress, match, quote and actions. */
export interface AppealProps extends BulkTemplateProps {
  /** The reader, greeted "Dear *greeting name*,"; omitted, the letter opens without a salutation. */
  recipient?: Person
  /** The campaign's name, the eyebrow over the headline: "Year-End Appeal". */
  campaign?: string
  /** The headline, the email's one h1. */
  headline: string
  /** The hero's photo, below the headline, 552 × 368 (3:2) by default. */
  image?: ImageSource
  /** The salutation. Default "Dear *greeting name*," when there is a recipient. */
  salutation?: string
  /** The story: the appeal's letter, as a string, strings (a paragraph each) or `Text` elements. */
  story: React.ReactNode
  /** The campaign's progress toward its goal: a Meter of what's raised. */
  progress?: AppealProgress
  /** The giving page: the solid "Give Today" button. */
  giveUrl: string
  /** The main button's label, a verb and an object in title case. Default "Give Today". */
  giveLabel?: string
  /** Suggested gifts, as outline buttons beside the main one ("Give $50"): two or three. */
  amounts?: readonly SuggestedAmount[]
  /** A matching gift: a campaign field (CTABlock) after the actions. */
  match?: AppealMatch
  /** A testimonial from someone the work reaches, on a band of `accentGround`. */
  quote?: Testimonial
  /** The band behind the quote: a pastel. Default `meadow`. */
  accentGround?: PageGroundPreset
  /** The sign-off. Default "With gratitude," from "Everyone at *organization*"; `null` for none. */
  signature?: Signature | null
  /** A postscript after the sign-off, as a string or inline content: "P.S." is added. */
  postscript?: React.ReactNode
}

/**
 * A fundraising appeal: the masthead, the hero (the campaign eyebrow and
 * headline, over an optional photo), the salutation and story, a Meter of progress
 * toward the goal, the solid "Give Today" button with suggested amounts,
 * then an optional matching-gift CTA on its campaign field, a testimonial
 * on a pastel band, the sign-off and a postscript, and the footer for bulk
 * email (with unsubscribe).
 */
export function Appeal(props: AppealProps) {
  const { organization, recipient, campaign, headline, image, story, progress, giveUrl, giveLabel = 'Give Today', amounts = [], match, quote, accentGround = 'meadow', postscript } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  const salutation = props.salutation ?? (recipient ? `Dear ${recipient.greetingName ?? recipient.name},` : null)
  const signature = props.signature === undefined ? { name: `Everyone at ${organization.name}` } : props.signature

  const progressNode = progress
    ? (() => {
        const raised = formatMoney(progress.raised, locale)
        const goal = formatMoney(progress.goal, locale)
        const met = progress.raised >= progress.goal
        const notes = [
          progress.donors != null ? `${progress.donors.toLocaleString(props.locale ?? 'en-US')} ${progress.donors === 1 ? 'person has' : 'people have'} given so far.` : null,
          progress.deadline != null ? `The campaign closes on ${formatDate(progress.deadline, locale)}.` : null,
        ].filter(Boolean)
        return (
          <Group gap={3}>
            <Meter
              label="Raised so far"
              value={Math.min(progress.raised, progress.goal)}
              max={progress.goal}
              formatValue={() => `${raised} of ${goal}`}
              status={met ? 'success' : undefined}
              statusText={met ? 'Goal met' : undefined}
            />
            {notes.length > 0 ? (
              <Text type="caption" tone="muted">
                {notes.join(' ')}
              </Text>
            ) : null}
          </Group>
        )
      })()
    : null

  const matchNode = match
    ? (() => {
        const limit = match.limit != null ? `, up to ${formatMoney(match.limit, locale)}` : ''
        const until = match.deadline != null ? `, until ${formatDate(match.deadline, locale)}` : ''
        return (
          <CTABlock
            kind="saturated"
            field="amber"
            kicker={match.kicker ?? 'Your gift, doubled'}
            headline={match.headline ?? 'Double your gift today'}
            support={match.support ?? `${capitalize(match.matcher)} will match every gift, dollar for dollar${limit}${until}.`}
            action={{ label: match.label ?? 'Double Your Gift', href: match.href ?? giveUrl }}
          />
        )
      })()
    : null

  return (
    <OrganizationEmail
      {...props}
      kind="bulk"
      preview={props.preview ?? headline}
      reason={props.reason ?? `You’re receiving this email because you support ${organization.name} or joined our email list.`}
    >
      <Section gap={5}>
        {image ? (
          <Hero kind="split" wayfinding={campaign} title={headline} photo={heroPhoto(image)} />
        ) : (
          <Hero wayfinding={campaign} title={headline} />
        )}
        {salutation ? <Text>{salutation}</Text> : null}
        <Prose>{story}</Prose>
        {progressNode}
        <Group gap={3}>
          {amounts.length > 0 ? (
            <Inline stack>
              {amounts.map((suggested) => (
                <Button key={suggested.href} href={suggested.href}>
                  Give {formatMoney(suggested.amount, locale)}
                </Button>
              ))}
            </Inline>
          ) : null}
          <Button href={giveUrl} variant="solid" size="lg">
            {giveLabel}
          </Button>
        </Group>
      </Section>
      {matchNode ? (
        <Section padding="bottom">
          {matchNode}
        </Section>
      ) : null}
      {quote ? (
        <Ground preset={accentGround}>
          <Section>
            <TestimonialQuote testimonial={quote} />
          </Section>
        </Ground>
      ) : null}
      {signature || postscript ? (
        <Section gap={5}>
          {signature ? <SignOff signature={signature} /> : null}
          {postscript ? (
            <Text runIn="P.S.">{postscript}</Text>
          ) : null}
        </Section>
      ) : null}
    </OrganizationEmail>
  )
}
