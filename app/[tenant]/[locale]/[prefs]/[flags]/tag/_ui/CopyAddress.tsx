'use client'

import { Button } from '@fairgarden/design/actions/button'
import { useToastManager } from '@fairgarden/design/feedback/toast'
import { LocaleTag } from '../_locales'
import styles from './held.module.css'

/** Copy the address of a member's page. It takes JavaScript, and is not there without. */
export function CopyAddress({ address }: { address: string }) {
  const { add } = useToastManager()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address)
      add({ id: 'copied', status: 'success', title: <LocaleTag.AddressCopied /> })
    } catch {
      add({ id: 'copied', status: 'warning', title: <LocaleTag.AddressNotCopied /> })
    }
  }
  return (
    <div className={styles.scripted}>
      <Button onClick={copy}>
        <LocaleTag.CopyAddress />
      </Button>
    </div>
  )
}
