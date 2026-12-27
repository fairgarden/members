'use client'

import type { ReactNode } from 'react'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { HoursState } from '../actions'
import { LocaleHours } from '../_locales'

/** Why a form was not taken, with what there is to do about it. */
export function HoursRefused({
  error,
  says,
  signIn,
  again,
  isRead = true,
}: {
  error: NonNullable<HoursState['error']>
  /** Of `wrong` and `changed`, what the form itself says of it. */
  says?: ReactNode
  /** Where to sign in again, and where this page is. */
  signIn: string
  again: string
  /** Read out as it comes; not where somebody is taken to the box it is about, which says it. */
  isRead?: boolean
}) {
  return (
    <Alert {...(isRead ? {} : { role: 'group' })} status="danger" statusLabel={<Locale.StatusError />} title={<Locale.SaveFailed />}>
      {error === 'wrong' || error === 'changed' ? (
        says
      ) : error === 'someone-else' ? (
        <>
          <Locale.SomeoneElse />{' '}
          <a href={again}>
            <Locale.LoadAgain />
          </a>
        </>
      ) : error === 'gone' ? (
        <LocaleHours.Gone />
      ) : error === 'sent-before' ? (
        <LocaleHours.SentBefore />
      ) : error === 'on-hold' ? (
        <LocaleHours.OnHold />
      ) : error === 'theirs-on-hold' ? (
        <LocaleHours.TheirsOnHold />
      ) : error === 'not-sent' ? (
        <Locale.NotSent />
      ) : error === 'failed' ? (
        <Locale.Failed />
      ) : error === 'outdated' ? (
        <Locale.Outdated />
      ) : (
        <>
          <Locale.SignedOut />{' '}
          {/* Beside this page, not in its place: what they wrote is on it. */}
          <a href={signIn} target="_blank">
            <Locale.SignInNewTab />
          </a>
        </>
      )}
    </Alert>
  )
}
