import type { AppealProps } from '@fairgarden/members/emails/appeal'
import type { DonationReceiptProps } from '@fairgarden/members/emails/donation-receipt'
import type { EventInvitationProps } from '@fairgarden/members/emails/event-invitation'
import type { EventRegistrationProps } from '@fairgarden/members/emails/event-registration'
import type { GivingStatementProps } from '@fairgarden/members/emails/giving-statement'
import type { MembershipRenewalProps } from '@fairgarden/members/emails/membership-renewal'
import type { NewsletterProps } from '@fairgarden/members/emails/newsletter'
import type { EventTime, ImageSource, Organization, Person, Place, Signature } from '@fairgarden/members/emails/organization'
import type { PaymentFailedProps } from '@fairgarden/members/emails/payment-failed'
import type { RecurringGiftProps } from '@fairgarden/members/emails/recurring-gift'
import type { VolunteerShiftProps } from '@fairgarden/members/emails/volunteer-shift'

/*
 * The sample data the email previews (app/preview/emails) render with: a
 * made-up land trust and its supporters. It lives with the docs, never in
 * emails/, whose templates take everything they show as props.
 */

/** The sending organization in every preview. */
export const sampleOrganization: Organization = {
  name: 'Riverbend Land Trust',
  legalName: 'Riverbend Land Trust, Inc.',
  website: 'https://riverbend.example.org',
  address: ['12 Mill Road', 'Riverbend, OR 97000'],
  email: 'hello@riverbend.example.org',
  phone: '(541) 555-0142',
  taxId: '93-1234567',
  preferencesUrl: 'https://riverbend.example.org/email/preferences',
  unsubscribeUrl: 'https://riverbend.example.org/email/unsubscribe',
  privacyUrl: 'https://riverbend.example.org/privacy',
}

const site = sampleOrganization.website

/** A photo from Unsplash, cropped at the source to `width` × `height` (served at twice that). */
function photo(id: string, alt: string, width = 552, height = Math.round((width * 2) / 3)): ImageSource {
  return { src: `https://images.unsplash.com/photo-${id}?w=${width * 2}&h=${height * 2}&fit=crop`, alt, width, height }
}

/** The reader of the previews: a long-time donor, member and volunteer. */
export const sampleDonor: Person = {
  name: 'Maya Ortiz',
  greetingName: 'Maya',
}

/** Who signs the previews' letters. */
export const sampleDirector: Signature = {
  name: 'Dana Whitfield',
  title: 'Executive Director',
}

/** A one-time gift in memory of a neighbor. */
export const sampleTributeGift = {
  amount: 250,
  date: '2026-12-09',
  receiptNumber: 'RLT-2026-004213',
  paymentMethod: 'Visa ending in 4242',
  designation: 'Where needed most',
  dedication: { kind: 'memory', name: 'Ruth Alvarez', notified: 'the Alvarez family' },
} satisfies Partial<DonationReceiptProps>

/** A monthly gift, just set up. */
export const sampleMonthlyGift = {
  amount: 25,
  frequency: 'monthly',
  startDate: '2026-12-09',
  nextDate: '2027-01-09',
  paymentMethod: 'Visa ending in 4242',
  designation: 'Stewardship fund',
  reference: 'RLT-R-20418',
  manageUrl: `${site}/account/giving`,
  impact: 'Your $25 a month plants 300 native seedlings along the river every year.',
} satisfies Partial<RecurringGiftProps>

/** A monthly gift whose card has expired, with a retry scheduled. */
export const sampleDeclinedGift = {
  amount: 25,
  frequency: 'monthly',
  failedDate: '2026-12-09',
  paymentMethod: 'Visa ending in 4242',
  failureReason: 'The card has expired.',
  retryDate: '2026-12-16',
  updateUrl: `${site}/account/payment`,
} satisfies Partial<PaymentFailedProps>

/** A year of gifts, one with a dinner in return. */
export const sampleGivingYear = {
  year: 2026,
  gifts: [
    { date: '2026-01-15', designation: 'Winter stewardship', amount: 100 },
    { date: '2026-04-22', designation: 'Earth Day match', amount: 250 },
    {
      date: '2026-09-12',
      designation: 'Harvest Dinner',
      amount: 200,
      goodsAndServices: { description: 'two dinner tickets', value: 70 },
    },
    { date: '2026-12-09', designation: 'Where needed most', amount: 250 },
  ],
  pdfUrl: `${site}/account/statements/2026.pdf`,
} satisfies Partial<GivingStatementProps>

/** The year-end appeal, with a match and a neighbor's words. */
export const sampleAppeal = {
  campaign: 'Year-end appeal',
  headline: 'Help us keep Heron Bend wild, forever',
  image: photo('1441974231531-c6227db76b6e', 'Morning light through tall trees on the Heron Bend trail'),
  story: [
    'For thirty years, the woods at Heron Bend have been open to anyone who wanted to walk them. This spring, the land came up for sale.',
    'We have until December 31 to raise the last $50,000 that protects all 212 acres from development: the heron rookery, the river frontage and the trail your family may already know by heart.',
    'A gift today, of any size, keeps Heron Bend the way it is, for good.',
  ],
  progress: { raised: 32400, goal: 50000, donors: 412, deadline: '2026-12-31' },
  giveUrl: `${site}/give/heron-bend`,
  amounts: [
    { amount: 50, href: `${site}/give/heron-bend?amount=50` },
    { amount: 100, href: `${site}/give/heron-bend?amount=100` },
    { amount: 250, href: `${site}/give/heron-bend?amount=250` },
  ],
  match: { matcher: 'the Alder Foundation', limit: 10000, deadline: '2026-12-31' },
  quote: {
    text: 'The first time I saw a heron lift off the river here, I stopped and stayed an hour. I want my grandkids to have that hour too.',
    name: 'Walt Hendricks',
    role: 'Neighbor and donor since 2009',
  },
  signature: sampleDirector,
  postscript: 'Every gift made by December 31 is matched, so yours goes twice as far.',
} satisfies Partial<AppealProps>

/** The winter supper: its time, in Pacific Time, and its barn. */
export const sampleSupperTime: EventTime = {
  start: '2027-01-16T17:30:00-08:00',
  end: '2027-01-16T21:00:00-08:00',
  timeZone: 'America/Los_Angeles',
}

/** Where the winter supper is held. */
export const sampleFarm: Place = {
  name: 'Heron Bend Farm',
  address: ['4410 River Road', 'Riverbend, OR 97000'],
  mapUrl: 'https://maps.example.org/?q=4410+River+Road+Riverbend+OR',
  note: 'Free parking in the lower field.',
}

/** The invitation to the winter supper. */
export const sampleInvitation = {
  title: 'Winter Supper at Heron Bend Farm',
  image: photo('1528605248644-14dd04022da1', 'Guests talking and laughing around a long dinner table'),
  time: sampleSupperTime,
  timeNote: 'Doors open at 5:00 PM.',
  place: sampleFarm,
  description: [
    'Join us in the big barn for a slow supper of food grown on land you helped protect, cooked by Chef Lena Park of Alder & Ash.',
    'After dessert, hear what’s next for Heron Bend from the people who walk it every day.',
  ],
  details: [
    { label: 'Tickets', value: '$75 per guest' },
    { label: 'Dress', value: 'Warm and casual' },
    { label: 'Access', value: 'Step-free entrance' },
  ],
  rsvpYesUrl: `${site}/events/winter-supper/rsvp?reply=yes`,
  rsvpNoUrl: `${site}/events/winter-supper/rsvp?reply=no`,
  rsvpBy: '2027-01-08',
  calendarUrl: `${site}/events/winter-supper.ics`,
} satisfies Partial<EventInvitationProps>

/** Two tickets to the winter supper, each partly a contribution. */
export const sampleRegistration = {
  title: 'Winter Supper at Heron Bend Farm',
  time: sampleSupperTime,
  timeNote: 'Doors open at 5:00 PM.',
  place: sampleFarm,
  confirmationNumber: 'WS27-0412',
  tickets: [{ type: 'Supper ticket', quantity: 2, price: 75, fairMarketValue: 40 }],
  paymentMethod: 'Visa ending in 4242',
  bring: [
    'Your confirmation number, on your phone or printed',
    'A warm layer: the barn is heated, the path from parking isn’t',
    'A flashlight for the walk back to your car',
  ],
  calendarUrl: `${site}/events/winter-supper.ics`,
  manageUrl: `${site}/account/registrations/WS27-0412`,
  cancellationPolicy: 'Cancel by January 9 for a full refund. After that, we’re glad to transfer your tickets to a friend.',
} satisfies Partial<EventRegistrationProps>

/** A trail crew shift, the reminder sent two days before. */
export const sampleShift = {
  kind: 'reminder',
  role: 'Trail crew',
  roleDescription: 'Clearing winter blowdown and resurfacing the lower loop of the Heron Bend trail.',
  time: { start: '2026-12-12T09:00:00-08:00', end: '2026-12-12T12:00:00-08:00', timeZone: 'America/Los_Angeles' },
  timeNote: 'Please arrive 10 minutes early to sign in.',
  place: {
    name: 'Mill Road trailhead',
    address: ['Mill Road at Cedar Lane', 'Riverbend, OR 97000'],
    mapUrl: 'https://maps.example.org/?q=Mill+Road+trailhead+Riverbend+OR',
    note: 'Park along the road; the crew tent is by the kiosk.',
  },
  bring: ['A full water bottle', 'A snack for the break', 'Work gloves, if you have them'],
  wear: ['Sturdy boots', 'Long pants', 'Layers and a rain jacket'],
  coordinator: { name: 'Luis Romero', title: 'Volunteer Coordinator', email: 'volunteer@riverbend.example.org', phone: '(541) 555-0177' },
  cancelUrl: `${site}/volunteer/shifts/2026-12-12-trail-crew/cancel`,
  calendarUrl: `${site}/volunteer/shifts/2026-12-12-trail-crew.ics`,
} satisfies Partial<VolunteerShiftProps>

/** A Steward membership ending this month. */
export const sampleMembership = {
  level: 'Steward',
  expiresOn: '2026-12-31',
  memberSince: 2021,
  memberId: 'RLT-M-08812',
  price: 60,
  renewUrl: `${site}/membership/renew`,
  benefits: [
    'Guided walks every month, free',
    'Early registration for events',
    '10% off at the native plant sale',
    'Riverbend Field Notes, in print, four times a year',
  ],
  asOf: '2026-12-09',
} satisfies Partial<MembershipRenewalProps>

/** The winter issue of the newsletter. */
export const sampleNewsletter = {
  issue: 'Field Notes',
  date: '2026-12-09',
  headline: 'A winter of firsts at Heron Bend',
  intro:
    'This fall, neighbors like you protected a river forever, planted more trees than ever and opened a library of seeds. Here’s what you made happen.',
  signature: sampleDirector,
  lead: {
    title: 'Heron Bend is protected, forever',
    href: `${site}/news/heron-bend-protected`,
    kicker: 'Conservation',
    meta: 'December 3 · Heron Bend',
    summary:
      'The conservation easement is signed: 212 acres of woods, wetland and river frontage will never be developed, and the trail stays open to everyone.',
    image: photo('1542601906990-b4d3fb778b09', 'Two hands holding a fern seedling above the forest floor', 550),
  },
  stats: [
    { label: 'Acres protected', value: '1,240', qualifier: 'across 14 properties' },
    { label: 'Trees planted', value: '9,800', qualifier: 'since January' },
    { label: 'Volunteer hours', value: '6,300' },
    { label: 'Miles of trail', value: '42', qualifier: 'open to all' },
  ],
  stories: [
    {
      title: 'Our nursery’s busiest fall',
      href: `${site}/news/nursery-fall`,
      meta: 'November 18 · Mill Road nursery',
      summary: 'Volunteers potted 4,000 native seedlings for spring planting.',
      image: photo('1523348837708-15d4a09cfac2', 'Rows of seedlings in black nursery pots', 264),
    },
    {
      title: 'The seed library opens',
      href: `${site}/news/seed-library`,
      meta: 'November 2 · Mill Road barn',
      summary: 'Borrow native seeds, grow them at home and bring some back.',
      image: photo('1416879595882-3373a0480b5b', 'A trowel resting in a tray of dark potting soil', 264),
    },
  ],
  quote: {
    text: 'I walked these trails as a kid. Now my daughter and I plant trees along the same river on Saturday mornings.',
    name: 'Ana Ruiz',
    role: 'Volunteer since 2019',
  },
  events: [
    {
      title: 'Winter bird count',
      href: `${site}/events/bird-count`,
      time: { start: '2026-12-19T08:00:00-08:00', end: '2026-12-19T11:00:00-08:00', timeZone: 'America/Los_Angeles' },
      place: 'Heron Bend overlook',
    },
    {
      title: 'Winter Supper at Heron Bend Farm',
      href: `${site}/events/winter-supper`,
      time: sampleSupperTime,
      place: 'Heron Bend Farm',
    },
  ],
  eventsUrl: `${site}/events`,
  cta: {
    kicker: 'Monthly stewards',
    headline: 'Care for the land all year',
    support: '$15 a month keeps a mile of trail clear.',
    action: { label: 'Give Monthly', href: `${site}/give/monthly` },
    secondaryAction: { label: 'Learn More', href: `${site}/stewards` },
  },
} satisfies Partial<NewsletterProps>
