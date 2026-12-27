'use client'

import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { yearIn } from '@fairgarden/members/lib/hours-written'
import { LocaleDues } from '../_locales'

/** That a form was taken: with the year it was kept for, where another has begun since it was opened. */
export const Taken = ({ year, shown, locale }: { year: number | undefined; /** The year of the page. */ shown: number; locale: string }) => (
  <Alert status="success" statusLabel={<Locale.StatusSuccess />} title={year === undefined || year === shown ? <Locale.Saved /> : <LocaleDues.SavedFor year={yearIn(locale, year)} />} />
)
