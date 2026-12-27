'use client'

import type { ReactNode } from 'react'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { NotTaken } from '@fairgarden/members/lib/opened'

/** Why a member's form was not taken, with what there is to do about it. */
export function Refused({
  error,
  says,
  signIn,
  again,
  isRead = true,
}: {
  error: NotTaken | 'wrong' | 'changed'
  /** Of the last two, what the form itself says of it. */
  says?: ReactNode
  /** Where to sign in again, and where this page is. */
  signIn: string
  again: string
  /** Read out as it comes; not where somebody is taken to the box it is about, which says it. */
  isRead?: boolean
}) {
  return (
    <Alert {...(isRead ? {} : { role: 'group' })} status="danger" statusLabel={<Locale.StatusError />} title={<Locale.SaveFailed />}>
      {error === 'someone-else' ? (
        <>
          <Locale.SomeoneElse />{' '}
          <a href={again}>
            <Locale.LoadAgain />
          </a>
        </>
      ) : error === 'signed-out' ? (
        <>
          <Locale.SignedOut />{' '}
          {/* Beside this page, not in its place: what they wrote is on it. */}
          <a href={signIn} target="_blank">
            <Locale.SignInNewTab />
          </a>
        </>
      ) : error === 'outdated' ? (
        <Locale.Outdated />
      ) : error === 'not-sent' ? (
        <Locale.NotSent />
      ) : error === 'failed' ? (
        <Locale.Failed />
      ) : (
        says
      )}
    </Alert>
  )
}
