'use client'

import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { IconWay } from './IconWay'

/** Beside one's own name: the way to the code on one's name tag, to hold up. */
export const CodeWay = () => <IconWay icon="code" href="/tag" words={useText(Locale.ShowYourCode)} framed />
