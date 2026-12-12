import * as React from 'react'

import { Card, CardBody, CardFooter, CardKicker, CardMedia, CardMeta, CardTitle, CardTitleLink } from '@fairgarden/design/email/card'
import { Columns } from '@fairgarden/design/email/columns'
import { Image } from '@fairgarden/design/email/image'
import { CTABlock, type CTAAction } from '@fairgarden/design/email/cta-block'
import { Ground } from '@fairgarden/design/email/ground'
import { Hero } from '@fairgarden/design/email/hero'
import { IndexRow, IndexRowMeta, IndexRows, IndexRowsFooter, IndexRowsHeader, IndexRowsList, IndexRowTitle, IndexRowTitleLink } from '@fairgarden/design/email/index-rows'
import { Link } from '@fairgarden/design/email/link'
import { Section } from '@fairgarden/design/email/section'
import { SectionHeader } from '@fairgarden/design/email/section-header'
import { Stat, StatBlock } from '@fairgarden/design/email/stat'
import {
  OrganizationEmail,
  Prose,
  SignOff,
  TestimonialQuote,
  formatDate,
  formatEventTime,
  type BulkTemplateProps,
  type PageGroundPreset,
  type EventTime,
  type ImageSource,
  type Locale,
  type Signature,
  type Testimonial,
} from '../organization'

/** One story in a newsletter. */
export interface Story {
  /** The headline, linked to the story. */
  title: string
  /** The full story online. */
  href: string
  /** Two to four lines on what happened. */
  summary?: React.ReactNode
  /** The category, in sentence case: "Conservation". */
  kicker?: string
  /** The date and place, joined by "·": "December 3 · Heron Bend". */
  meta?: string
  /** The story's photo, 3:2. In the two-up grid it shows 264 px wide. */
  image?: ImageSource
}

/** One impact number. */
export interface NewsletterStat {
  /** The caps label above the figure, in sentence case: "Trees planted". */
  label: string
  /** The figure, with locale separators and a stated rounding: "1,240", "15,000+". */
  value: string
  /** The unit after the figure: "acres". */
  unit?: string
  /** A qualifier under it: "since January". */
  qualifier?: string
  /** Where the number comes from: "Planting log, November 2026". */
  source?: string
}

/** One upcoming event. */
export interface NewsletterEvent {
  /** Its name, linked to its page. */
  title: string
  /** Its page: details and registration. */
  href: string
  /** When it happens, in its own time zone. */
  time: EventTime
  /** Where: "Mill Road trailhead". */
  place?: string
}

/** The closing call to action. */
export interface NewsletterCTA {
  /** The kicker over the headline. */
  kicker?: string
  /** The headline, at most four lines. */
  headline: string
  /** A support line, at most 45 characters a line. */
  support?: string
  /** The solid action. */
  action: CTAAction
  /** An outline twin. */
  secondaryAction?: CTAAction
}

/** Props for Newsletter: the issue, its stories, numbers, quote, events and call to action. */
export interface NewsletterProps extends BulkTemplateProps {
  /** The issue's name, in the eyebrow: "Winter 2026", "Issue 14". */
  issue?: string
  /** The issue's date, in the eyebrow after its name: `2026-12-09` or a Date. */
  date?: string | Date
  /** The issue's headline, the email's one h1. */
  headline: string
  /** A short letter under the headline, as a string, strings (a paragraph each) or `Text` elements. */
  intro?: React.ReactNode
  /** Who signs the letter. Default: no sign-off. */
  signature?: Signature | null
  /** The lead story: a faced card across the column. */
  lead?: Story
  /** The impact numbers' heading. Default "By the numbers". */
  statsHeading?: string
  /** One to four impact numbers, on a white band. */
  stats?: readonly NewsletterStat[]
  /** The stories' heading. Default "More news". */
  storiesHeading?: string
  /** More stories, two by two (one column on phones). */
  stories?: readonly Story[]
  /** A testimonial, on a band of `accentGround`. */
  quote?: Testimonial
  /** The band behind the quote: a pastel. Default `meadow`. */
  accentGround?: PageGroundPreset
  /** The events' heading. Default "Coming up". */
  eventsHeading?: string
  /** Upcoming events, a short list. */
  events?: readonly NewsletterEvent[]
  /** Every event: the "See all events" link. */
  eventsUrl?: string
  /** The closing call to action, on a forest field. */
  cta?: NewsletterCTA
}

/** A story card: the photo, kicker, linked title, meta, summary and its "Read the Story" link. */
function StoryCard(props: { story: Story; lead?: boolean }) {
  const { story, lead = false } = props
  const width = lead ? 550 : 264
  const height = Math.round((width * 2) / 3)
  return (
    <Card faced={lead}>
      {story.image ? (
        <CardMedia>
          <Image src={story.image.src} alt={story.image.alt} width={width} height={height} />
        </CardMedia>
      ) : null}
      {story.kicker ? <CardKicker>{story.kicker}</CardKicker> : null}
      <CardTitle as={lead ? 'h2' : undefined}>
        <CardTitleLink href={story.href}>{story.title}</CardTitleLink>
      </CardTitle>
      {story.meta ? <CardMeta>{story.meta}</CardMeta> : null}
      {story.summary ? <CardBody>{story.summary}</CardBody> : null}
      {lead ? (
        <CardFooter>
          <Link kind="standalone" href={story.href}>
            Read the Story
          </Link>
        </CardFooter>
      ) : null}
    </Card>
  )
}

/**
 * An impact newsletter: the masthead, the issue and headline with a short
 * letter, the lead story as a faced card, the impact numbers on a white
 * band, more stories two by two, a testimonial on a pastel band, upcoming
 * events, a closing call to action on a forest field and the footer for
 * bulk email (with unsubscribe). Every part but the headline is optional.
 */
export function Newsletter(props: NewsletterProps) {
  const { organization, issue, date, headline, intro, signature, lead, stats = [], stories = [], quote, accentGround = 'meadow', events = [], eventsUrl, cta } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  const eyebrow = [issue, date != null ? formatDate(date, locale, { month: 'long', year: 'numeric' }) : null].filter(Boolean).join(' · ')
  const pairs: Story[][] = []
  stories.forEach((story, index) => (index % 2 === 0 ? pairs.push([story]) : pairs[pairs.length - 1].push(story)))

  return (
    <OrganizationEmail
      {...props}
      kind="bulk"
      preview={props.preview ?? (lead ? `${headline}: ${lead.title}` : headline)}
      reason={props.reason ?? `You’re receiving this newsletter because you signed up for news from ${organization.name}.`}
    >
      <Section gap={5}>
        <Hero wayfinding={eyebrow || undefined} title={headline} />
        <Prose>{intro}</Prose>
        {signature ? <SignOff signature={signature} /> : null}
        {lead ? <StoryCard story={lead} lead /> : null}
      </Section>
      {stats.length > 0 ? (
        <Ground preset="white">
          <Section gap={5}>
            <SectionHeader heading={props.statsHeading ?? 'By the numbers'} />
            <StatBlock>
              {stats.slice(0, 4).map((stat) => (
                <Stat key={stat.label} label={stat.label} value={stat.value} unit={stat.unit} qualifier={stat.qualifier} source={stat.source} />
              ))}
            </StatBlock>
          </Section>
        </Ground>
      ) : null}
      {pairs.length > 0 ? (
        <Section gap={7}>
          <SectionHeader heading={props.storiesHeading ?? 'More news'} />
          {pairs.map((pair, index) => (
            <Columns key={index} count={2}>
              <StoryCard story={pair[0]} />
              {pair[1] ? <StoryCard story={pair[1]} /> : null}
            </Columns>
          ))}
        </Section>
      ) : null}
      {quote ? (
        <Ground preset={accentGround}>
          <Section>
            <TestimonialQuote testimonial={quote} />
          </Section>
        </Ground>
      ) : null}
      {events.length > 0 ? (
        <Section>
          <IndexRows kind="event">
            <IndexRowsHeader>
              <SectionHeader heading={props.eventsHeading ?? 'Coming up'} />
            </IndexRowsHeader>
            <IndexRowsList>
              {events.map((event, index) => (
                <IndexRow key={index} date={formatDate(event.time.start, locale, { weekday: 'short', month: 'short', day: 'numeric', timeZone: event.time.timeZone })}>
                  <IndexRowTitle>
                    <IndexRowTitleLink href={event.href}>{event.title}</IndexRowTitleLink>
                  </IndexRowTitle>
                  <IndexRowMeta>{[event.place, formatEventTime(event.time, locale)].filter(Boolean).join(' · ')}</IndexRowMeta>
                </IndexRow>
              ))}
            </IndexRowsList>
            {eventsUrl ? (
              <IndexRowsFooter>
                <Link kind="standalone" href={eventsUrl}>
                  See all events
                </Link>
              </IndexRowsFooter>
            ) : null}
          </IndexRows>
        </Section>
      ) : null}
      {cta ? (
        <Section padding={events.length > 0 ? 'bottom' : 'both'}>
          <CTABlock kind="deep" field="forest" kicker={cta.kicker} headline={cta.headline} support={cta.support} action={cta.action} secondaryAction={cta.secondaryAction} />
        </Section>
      ) : null}
    </OrganizationEmail>
  )
}
