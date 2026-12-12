'use client'

import { Fieldset, FieldsetLegend } from '@fairgarden/design/forms/fieldset'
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
 * the page that comes back already has `data-theme` on `<html>`.
 */
export default function ThemeToggle() {
  const [theme, setTheme] = usePref('theme')
  const label = useText(Locale.Theme)

  return (
    <Fieldset>
      <FieldsetLegend>{label}</FieldsetLegend>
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
    </Fieldset>
  )
}
