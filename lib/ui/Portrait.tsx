'use client'

import { Avatar, AvatarFallback, type AvatarSize } from '@fairgarden/design/feedback/avatar'
import { initialsOf } from '@fairgarden/members/lib/initials'
import { useLocale } from '@fairgarden/members/lib/link'
import { PersonGlyph } from './PersonGlyph'

/** Somebody's initials, beside their name, which says who it is: nothing to hear. */
export function Portrait({ name, size }: { name: string | null; size?: AvatarSize }) {
  const initials = initialsOf(name ?? '', useLocale())
  return (
    <Avatar size={size} aria-hidden="true">
      <AvatarFallback>{initials || <PersonGlyph />}</AvatarFallback>
    </Avatar>
  )
}
