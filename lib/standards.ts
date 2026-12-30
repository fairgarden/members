/**
 * What this service asks of the organization's documents, each question by the
 * standard that a policy there answers. Everything goes by this list: what is
 * asked, what a delivered policy has to have in it, and what a policy that is
 * shown says it is for. Another question is added here, and nowhere else.
 */
export const STANDARDS = {
  admit: 'membership.fairgarden.org/policies/joining',
  confirm: 'membership.fairgarden.org/policies/confirming',
  applicants: 'membership.fairgarden.org/policies/applicants',
  start: 'membership.fairgarden.org/policies/starting-status',
  founders: 'membership.fairgarden.org/policies/founding-members',
  application: 'membership.fairgarden.org/policies/application',
  list: 'membership.fairgarden.org/policies/member-list',
  share: 'membership.fairgarden.org/policies/contribution',
  monthlyShare: 'membership.fairgarden.org/policies/monthly-contribution',
  dues: 'membership.fairgarden.org/policies/dues',
  duesPayment: 'membership.fairgarden.org/policies/dues-payment',
  duesTiming: 'membership.fairgarden.org/policies/dues-timing',
  duesCollection: 'membership.fairgarden.org/policies/dues-collection',
  duesProration: 'membership.fairgarden.org/policies/dues-proration',
  duesRelief: 'membership.fairgarden.org/policies/dues-relief',
  keepDues: 'membership.fairgarden.org/policies/dues-keeping',
  goodStanding: 'membership.fairgarden.org/policies/good-standing',
  renewal: 'membership.fairgarden.org/policies/renewal',
  seats: 'authorities.fairgarden.org/policies/seats',
  bodies: 'authorities.fairgarden.org/policies/bodies',
  positions: 'authorities.fairgarden.org/policies/positions',
  onCommittee: 'membership.fairgarden.org/policies/committee-membership',
  voting: 'membership.fairgarden.org/policies/voting',
  suspending: 'membership.fairgarden.org/policies/sanctions',
  suspendingAtOnce: 'membership.fairgarden.org/policies/emergency-suspension',
  expelling: 'membership.fairgarden.org/policies/expulsion',
  kindOfMember: 'membership.fairgarden.org/policies/tier',
  quorum: 'meetings.fairgarden.org/policies/quorum',
  deciding: 'meetings.fairgarden.org/policies/deciding',
  administer: 'procedure.fairgarden.org/policies/administering',
} as const

/** Each as the package that answers it, by its path: `org/fairgarden/membership/policies/joining`. */
export const PACKAGES: readonly string[] = Object.values(STANDARDS).map((standard) => `org/fairgarden/${standard.split('.')[0]}/policies/${standard.split('/').pop()}`)
