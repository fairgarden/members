import type { Message } from '@fairgarden/localization'
import { indicators } from '@fairgarden/members/lib/indicators'
import { DEFAULT_LANGUAGE } from '@fairgarden/members/lib/languages'
import type { Say, Word } from '@fairgarden/members/lib/meeting-actions'
import { LocaleApiV1alpha1 as Words } from './_locales'

const PLAIN = {
  'accept-applicant': Words.AcceptApplicant,
  'put-on-hold': Words.PutOnHold,
  'take-off-hold': Words.TakeOffHold,
  'end-membership': Words.EndMembership,
  'change-tier': Words.ChangeTier,
  who: Words.Who,
  why: Words.Why,
  until: Words.Until,
  'status-now': Words.StatusNow,
  active: Words.Active,
  probationary: Words.Probationary,
  yes: Words.Yes,
  no: Words.No,
  'no-name': Words.NoName,
  'not-theirs': Words.NotTheirs,
  'vote-not-counted': Words.VoteNotCounted,
  'not-carried': Words.NotCarried,
  'not-waiting': Words.NotWaiting,
  'still-changing': Words.StillChanging,
  'address-unproven': Words.AddressUnproven,
  'not-a-member': Words.NotAMember,
  'is-suspended': Words.IsSuspended,
  'has-ended': Words.HasEnded,
  'changed-since': Words.ChangedSince,
  'cannot-be-undone': Words.CannotBeUndone,
  'already-so': Words.AlreadySo,
  waits: Words.Waits,
  'nobody-left': Words.NobodyLeft,
  'nobody-left-ended': Words.NobodyLeftEnded,
  'nobody-left-then': Words.NobodyLeftThen,
} satisfies Record<Exclude<Word, 'documents-say-no' | 'not-all-said'>, Message<Record<never, never>>>

/** What there is to say to another service, in the language that it asks for: people read it there. */
export const sayIn = (request: Request): Say => {
  const locale = indicators.negotiate(request.headers.get('accept-language')) ?? DEFAULT_LANGUAGE
  const listed = (all: string | readonly string[] = []) => (typeof all === 'string' ? all : new Intl.ListFormat(locale).format(all))
  return (word, args = {}) => {
    if (word === 'documents-say-no') return Words.DocumentsSayNo.text({ reasons: listed(args.reasons) }, { locale })
    if (word === 'not-all-said') return Words.NotAllSaid.text({ what: listed(args.what) }, { locale })
    return PLAIN[word].text(undefined, { locale })
  }
}
