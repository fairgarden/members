import { render } from 'react-email'
import { plainTextOptions } from '@fairgarden/design/email/email'
import { Locale } from '@fairgarden/members/app/_locales'
import { Letter, type LetterProps } from '@fairgarden/members/emails/Letter'
import type { Email } from './delivering.ts'
import { askOf } from './dues.ts'
import type { Row } from './emails.ts'
import { LOG_ID, yearNow } from './hours-written.ts'
import { href } from './href.ts'
import { indicators } from './indicators.ts'
import { DEFAULT_LANGUAGE, type LanguageTag } from './languages.ts'
import { findApplication, findMember, type Member } from './members.ts'
import { localeOf } from './people.ts'
import { REMINDS } from './reminder-says.tsx'
import type { Reminder } from './reminder-written.ts'
import { remindersFor } from './reminders.ts'
import { brandOf } from './site-brand.ts'
import type { Site } from './site.ts'

/**
 * What each email this service sends says, in the language of whoever gets it.
 * How it looks is in `emails/`, made of the design system's email components.
 *
 * Whoever looks after deliveries can read every one of them, and they may be
 * nobody who may know the rest. So it says that a status changed, and not to
 * what; that there is an answer, and not which. What it leads to does.
 */

/** How long a reminder can wait to go with whatever else somebody gets, before it goes by itself. */
const REMINDER_DAYS = 14
/** And after that, how long it is tried for. */
const TRIED_FOR_DAYS = 3
const inDays = (from: Date, days: number) => new Date(from.getTime() + days * 24 * 60 * 60_000)

interface Written {
  subject: string
  /** What its first line says: an inbox shows that too. */
  paragraphs: string[]
  from?: LetterProps['from']
  /** A page of this app's, and what the button to it says. */
  leads: { to: string; label: string }
  as: Pick<Email, 'category' | 'readBy' | 'expiresAt' | 'tags'> & { mailbox: string; digest?: string }
}

type Words = { locale: LanguageTag }

const welcome = async (name: string, words: Words): Promise<Written> => {
  const [subject, intro, how, label] = await Promise.all([Locale.WelcomeSubject.text({ name }, words), Locale.WelcomeIntro.text({ name }, words), Locale.WelcomeHow.text(undefined, words), Locale.GoSignIn.text(undefined, words)])
  return { subject, paragraphs: [intro, how], leads: { to: '/', label }, as: { mailbox: 'membership', tags: ['Membership'] } }
}

const turnedDown = async (name: string, words: Words): Promise<Written> => {
  const [subject, intro, label] = await Promise.all([Locale.AnswerSubject.text({ name }, words), Locale.AnswerIntro.text({ name }, words), Locale.ReadAnswer.text(undefined, words)])
  return { subject, paragraphs: [intro], leads: { to: '/', label }, as: { mailbox: 'membership', tags: ['Membership'] } }
}

const membership = async (name: string, words: Words): Promise<Written> => {
  const [subject, intro, where, label] = await Promise.all([Locale.MembershipSubject.text({ name }, words), Locale.MembershipIntro.text(undefined, words), Locale.MembershipWhere.text(undefined, words), Locale.GoSeeStatus.text(undefined, words)])
  return { subject, paragraphs: [intro, where], leads: { to: '/status', label }, as: { mailbox: 'membership', tags: ['Membership'] } }
}

const duesAnswer = async (of: number, words: Words): Promise<Written> => {
  const year = String(of)
  const [subject, intro, label] = await Promise.all([Locale.DuesAnswerSubject.text({ year }, words), Locale.DuesAnswerIntro.text({ year }, words), Locale.SeeDues.text(undefined, words)])
  return { subject, paragraphs: [intro], leads: { to: of === yearNow() ? '/dues' : `/dues/${of}`, label }, as: { mailbox: 'dues', tags: ['Dues'] } }
}

const reminder = async ({ about, words: which, isBegun, line, by, sentAt }: Reminder, words: Words): Promise<Written> => {
  const year = String(yearNow())
  const isDues = about === 'dues'
  const [subject, says, who, label] = await Promise.all([
    (isDues ? Locale.DuesReminderSubject : Locale.HoursReminderSubject).text({ year }, words),
    REMINDS[about][which][isBegun ? 'some' : 'none'].text(undefined, words),
    by === null ? null : Locale.ReminderFrom.text({ name: by }, words),
    (isDues ? Locale.SeeDues : Locale.GoLogYourHours).text(undefined, words),
  ])
  return {
    subject,
    paragraphs: [says],
    from: { line, who },
    leads: { to: isDues ? '/dues' : `/hours#${LOG_ID}`, label },
    as: { mailbox: about, category: 'Required', digest: says, readBy: inDays(sentAt, REMINDER_DAYS), expiresAt: inDays(sentAt, REMINDER_DAYS + TRIED_FOR_DAYS), tags: ['Reminder', isDues ? 'Dues' : 'Hours'] },
  }
}

/** What an email says, by what it is about. Undefined where it is not so any more: they took it back, left, or did it since. */
const written = async (site: Site, { sub, about }: Pick<Row, 'sub' | 'about'>, member: Member | undefined, name: string, words: Words): Promise<Written | undefined> => {
  if (about.what === 'turned-down') return !member && (await findApplication(site.tenant, sub))?.declinedAt ? turnedDown(name, words) : undefined
  if (!member) return undefined
  if (about.what === 'welcome') return welcome(name, words)
  if (about.what === 'membership') return membership(name, words)
  // They wrote again since: that has no answer yet.
  if (about.what === 'dues') return (await askOf(site.tenant, sub, about.year)) ? undefined : duesAnswer(about.year, words)
  const theirs = (await remindersFor(site, member)).find(({ id }) => id === about.reminder)
  return theirs && reminder(theirs, words)
}

/** A name that ends in a full stop, as “Inc.” does, has no other after it at the end of a sentence. */
const oneStop = (sentence: string): string => sentence.replace(/(?<!\.)\.(\u2069?)\.(?=\s|$)/g, '.$1')

/** The email to send about something, or undefined where there is none to send by now. */
export const emailFor = async (site: Site, row: Pick<Row, 'sub' | 'about'>): Promise<Email | undefined> => {
  const [member, read] = await Promise.all([findMember(site.tenant, row.sub), localeOf(site.tenant, row.sub)])
  const locale: LanguageTag = indicators.isLocale(read) ? (read as LanguageTag) : DEFAULT_LANGUAGE
  const place = { tenant: site.segment, locale }
  const name = (await brandOf(site, place))?.name ?? site.tenant
  const says = await written(site, row, member, name, { locale })
  if (!says) return undefined
  const { subject, leads, as } = says
  const paragraphs = says.paragraphs.map(oneStop)
  const from = says.from && { ...says.from, who: says.from.who && oneStop(says.from.who) }
  const { mailbox, digest, ...others } = as
  const at = (path: string) => `${new URL(site.url).origin}${href(path, place)}`
  const url = at(leads.to)
  const letter = { site: { name, url: at('/') }, locale, heading: subject, paragraphs, from, link: { url, label: leads.label }, note: oneStop(await Locale.AnswerThis.text({ name }, { locale })) }
  return {
    from: { mailbox },
    subject,
    html: await render(<Letter {...letter} preview={paragraphs[0]} />),
    text: await render(<Letter {...letter} />, { plainText: true, htmlToTextOptions: plainTextOptions }),
    ...others,
    ...(digest ? { digest: { summary: digest, url } } : {}),
  }
}
