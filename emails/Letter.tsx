import { Button } from '@fairgarden/design/email/button'
import { Quote, QuoteText } from '@fairgarden/design/email/quote'
import { Section } from '@fairgarden/design/email/section'
import { Stack } from '@fairgarden/design/email/stack'
import { Text } from '@fairgarden/design/email/text'
import { MembersEmail, type MembersEmailProps } from './MembersEmail'

export interface LetterProps extends MembersEmailProps {
  heading: string
  paragraphs: readonly string[]
  /** What another member wrote with it, and who that is. */
  from?: { line: string | null; who: string | null }
  link: { url: string; label: string }
  /** What becomes of an answer to it. */
  note: string
}

/** Something about their membership, in a few words, that leads to the page with the rest of it. */
export function Letter({ heading, paragraphs, from, link, note, ...frame }: LetterProps) {
  return (
    <MembersEmail {...frame} title={heading}>
      <Section density="compact" gap={6}>
        <Text type="h2" as="h1">
          {heading}
        </Text>
        <Stack gap={4}>
          {paragraphs.map((paragraph, place) => (
            <Text key={place}>{paragraph}</Text>
          ))}
        </Stack>
        {from?.line ? (
          <Quote kind="block">
            <QuoteText>
              <span dir="auto">{from.line}</span>
            </QuoteText>
          </Quote>
        ) : null}
        {from?.who ? <Text>{from.who}</Text> : null}
        <Button variant="solid" size="lg" href={link.url}>
          {link.label}
        </Button>
        <Text type="small" muted>
          {note}
        </Text>
      </Section>
    </MembersEmail>
  )
}
