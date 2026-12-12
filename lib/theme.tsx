'use client'

import { Fieldset, FieldsetLegend } from '@fairgarden/design/forms/fieldset'
import { Skeleton } from '@fairgarden/design/feedback/skeleton'
import { Radio } from '@fairgarden/design/forms/radio'
import { RadioGroup } from '@fairgarden/design/forms/radio-group'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { usePref } from './link.ts'

const SYSTEM = 'system'

/**
 * Sets the `theme` preference.
 *
 * The cookie decides which prerendered variant the next request is rewritten
 * to, so choosing a theme refreshes the route rather than toggling a class:
 * the page that comes back already has `data-theme` on `<html>`. `cover` is for
 * a page that is not there yet: the choice would refresh the one before.
 */
export default function ThemeToggle({ cover = false }: { cover?: boolean }) {
  const [theme, setTheme] = usePref('theme')
  const label = useText(Locale.Theme)
  const choices = (
    <RadioGroup
      aria-label={label}
      value={theme ?? SYSTEM}
      onValueChange={(value) =>
        setTheme(value === SYSTEM ? undefined : (value as 'light' | 'dark'))
      }
    >
      <Radio value={SYSTEM}>
        <Locale.ThemeSystem />
      </Radio>
      <Radio value="light">
        <Locale.ThemeLight />
      </Radio>
      <Radio value="dark">
        <Locale.ThemeDark />
      </Radio>
    </RadioGroup>
  )

  return (
    <Fieldset>
      <FieldsetLegend>{label}</FieldsetLegend>
      {cover ? <Skeleton>{choices}</Skeleton> : choices}
    </Fieldset>
  )
}
