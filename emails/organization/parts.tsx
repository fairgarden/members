import * as React from 'react'

import { Image } from '@fairgarden/design/email/image'
import { Link } from '@fairgarden/design/email/link'
import { List } from '@fairgarden/design/email/list'
import { Profile, ProfileDetails, ProfileName, ProfileRole } from '@fairgarden/design/email/profile'
import { Quote, QuoteAttribution, QuoteName, QuotePortrait, QuoteRole, QuoteText } from '@fairgarden/design/email/quote'
import { Stack, type StackGap } from '@fairgarden/design/email/stack'
import { Text } from '@fairgarden/design/email/text'

/*
 * Small pieces the templates share, composed from the email components
 * alone: a tight group inside a Section, prose paragraphs, a bulleted list,
 * a hero's photo, a testimonial, the sign-off and contact links.
 */

/** Props for Group: the gap and alignment of its Stack. */
export interface GroupProps {
  /** The space between the children, a `--size-px-*` step. Default `2` (8 px). */
  gap?: StackGap
  /** The children's alignment. Default `start`. */
  align?: 'start' | 'center'
  children?: React.ReactNode
}

/**
 * A tight group inside a Section (an eyebrow over its heading, a label over
 * its value): a Stack with an 8 px gap, one row of the Section's stack, so
 * the Section's gap falls around it, not inside it.
 */
export function Group(props: GroupProps) {
  const { gap = 2, align, children } = props
  return (
    <Stack gap={gap} align={align}>
      {children}
    </Stack>
  )
}

/** Props for Prose: the paragraphs. */
export interface ProseProps {
  /** A string, an array of strings (a paragraph each) or `Text` elements, which pass through. */
  children?: React.ReactNode
}

/**
 * Prose for a template's slot: each string becomes a `type-body` paragraph
 * (a Text), and elements pass through, so a slot takes plain strings from a
 * CMS or `Text` elements with links and emphasis.
 */
export function Prose(props: ProseProps) {
  const items = React.Children.toArray(props.children)
  return <>{items.map((item, index) => (typeof item === 'string' || typeof item === 'number' ? <Text key={index}>{item}</Text> : item))}</>
}

/** Props for BulletList: the items. */
export interface BulletListProps {
  /** One string or inline content per item. */
  items: readonly React.ReactNode[]
}

/** A bulleted list of short items in `type-body-ui` (what to bring, what's included): the email List. */
export function BulletList(props: BulletListProps) {
  return <List type="bodyUi">{props.items}</List>
}

/** Who signs an email. */
export interface Signature {
  /** The closing line. Default "With gratitude,". */
  closing?: string
  /** The name of the person (or team) signing. */
  name: string
  /** Their role, under the name: "Executive Director". */
  title?: string
}

/** Props for SignOff: the signature. */
export interface SignOffProps {
  signature: Signature
}

/**
 * The sign-off: the closing in `type-body`, then the signer as a bio
 * Profile without a portrait: the name in `type-itemhead` over the role in
 * `type-label` caps.
 */
export function SignOff(props: SignOffProps) {
  const { closing = 'With gratitude,', name, title } = props.signature
  return (
    <Group gap={2}>
      <Text>{closing}</Text>
      <Profile kind="bio">
        <ProfileDetails>
          <ProfileName as="p">{name}</ProfileName>
          {title ? <ProfileRole>{title}</ProfileRole> : null}
        </ProfileDetails>
      </Profile>
    </Group>
  )
}

/** A photo for an email. */
export interface ImageSource {
  /** An absolute URL the client can fetch; crop it at the source to the shape it shows in. */
  src: string
  /** What the photo shows, for readers who can't see it; empty (`''`) when it only decorates. */
  alt: string
  /** Its width in px at the email's full column (552). Default 552. */
  width?: number
  /** Its height in px at that width. Default: two thirds of the width (3:2). */
  height?: number
}

/**
 * A photo as the email Image a Hero takes for its `photo`: at its width and
 * height (552 × 368 by default, the column's full width at 3:2), which the
 * Hero fills the column with in the photo frame's corners.
 */
export function heroPhoto(image: ImageSource): React.ReactElement {
  const { src, alt, width = 552, height = Math.round((width * 2) / 3) } = image
  return <Image src={src} alt={alt} width={width} height={height} />
}

/** A quotation from a real person: never fabricate or anonymize one. */
export interface Testimonial {
  /** Their words, up to about 40 words, without quote marks. */
  text: string
  /** Who said it. */
  name: string
  /** Their role or relation: "Pantry guest and volunteer". */
  role?: string
  /** Their photo, cropped to a circle beside the name. */
  portrait?: { src: string; alt?: string }
}

/** Props for TestimonialQuote: the testimonial and the build. */
export interface TestimonialQuoteProps {
  testimonial: Testimonial
  /** `band` (default): centered, alone on its ground. `framed`: in its outline with the open-quote glyph. */
  kind?: 'band' | 'framed'
}

/** A testimonial as an email Quote: the words in curly quotes, then the name, role and portrait. */
export function TestimonialQuote(props: TestimonialQuoteProps) {
  const { testimonial, kind = 'band' } = props
  return (
    <Quote kind={kind}>
      <QuoteText>{kind === 'band' ? `\u201C${testimonial.text}\u201D` : testimonial.text}</QuoteText>
      <QuoteAttribution>
        {testimonial.portrait ? <QuotePortrait src={testimonial.portrait.src} alt={testimonial.portrait.alt} /> : null}
        <QuoteName>{testimonial.name}</QuoteName>
        {testimonial.role ? <QuoteRole>{testimonial.role}</QuoteRole> : null}
      </QuoteAttribution>
    </Quote>
  )
}

/** A phone number that never breaks across lines: no-break spaces and hyphens. */
export function unbroken(phone: string): string {
  return phone.replace(/ /g, '\u00A0').replace(/-/g, '\u2011')
}

/** A `tel:` link for a phone number as it reads: "(541) 555-0142" → `tel:5415550142`. */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}

/** Props for ContactLinks: the address, the number and what joins them. */
export interface ContactLinksProps {
  /** An email address, linked with `mailto:`. */
  email?: string
  /** A phone number as it reads, linked with `tel:` and kept on one line. */
  phone?: string
  /** What sits between the two. Default " or ". */
  joiner?: string
}

/** An email address and a phone number as inline links, for a sentence or a contact line. */
export function ContactLinks(props: ContactLinksProps) {
  const { email, phone, joiner = ' or ' } = props
  return (
    <>
      {email ? <Link href={`mailto:${email}`}>{email}</Link> : null}
      {email && phone ? joiner : null}
      {phone ? <Link href={telHref(phone)}>{unbroken(phone)}</Link> : null}
    </>
  )
}
