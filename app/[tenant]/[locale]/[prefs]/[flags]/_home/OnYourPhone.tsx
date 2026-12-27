'use client'

import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import type from '@fairgarden/design/utils/type.module.css'
import { Folded } from '@fairgarden/members/lib/ui/Folded'
import { install, useInstalling } from '@fairgarden/members/lib/ui/installing'
import { Stack } from '@fairgarden/members/lib/ui/Page'
import { Locale } from '../_locales'
import styles from './home.module.css'

const Way = ({ on, children }: { on: ReactNode; children: ReactNode }) => (
  <Stack tight>
    <h3 className={type.typeFieldLabel}>{on}</h3>
    <p>{children}</p>
  </Stack>
)

/**
 * At the foot of the first page: how to put this among the apps of a phone or
 * a computer. Not in the one that is there already, nor on paper. The button is
 * the last thing on the page: when the browser makes up its mind to offer it,
 * and when it has done it, nothing else moves.
 */
export function OnYourPhone() {
  const installing = useInstalling()
  return (
    <div className={styles.phone}>
      <Folded name={<Locale.OnYourPhone />}>
        <Stack>
          <p>
            <Locale.OnYourPhoneNote />
          </p>
          <Way on={<Locale.OnIphone />}>
            <Locale.OnIphoneHow />
          </Way>
          <Way on={<Locale.OnAndroid />}>
            <Locale.OnAndroidHow />
          </Way>
          <Way on={<Locale.OnComputer />}>
            <Locale.OnComputerHow />
          </Way>
          {/* There from the offer on, so that what comes of it is read out. */}
          {installing !== 'silent' ? <div role="status">{installing === 'done' ? <Locale.Installed /> : null}</div> : null}
          {installing === 'offered' ? (
            <Stack row>
              <Button onClick={() => void install()}>
                <Locale.Install />
              </Button>
            </Stack>
          ) : null}
        </Stack>
      </Folded>
    </div>
  )
}
