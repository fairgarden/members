'use client'

import { Avatar, AvatarFallback, type AvatarSize } from '@fairgarden/design/feedback/avatar'
import { Icon } from '@fairgarden/design/foundations/icon'
import { initialsOf } from '@fairgarden/members/lib/initials'
import { useLocale } from '@fairgarden/members/lib/link'

/** Somebody's initials, beside their name, which says who it is: nothing to hear. */
export function Portrait({ name, size }: { name: string | null; size?: AvatarSize }) {
  const initials = initialsOf(name ?? '', useLocale())
  return (
    <Avatar size={size} aria-hidden="true">
      <AvatarFallback>{initials || <Icon name="person" size="tag" />}</AvatarFallback>
    </Avatar>
  )
}
