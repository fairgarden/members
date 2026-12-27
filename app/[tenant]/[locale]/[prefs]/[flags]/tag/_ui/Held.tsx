import { Link as TextLink } from '@fairgarden/design/actions/link'
import { qrOf } from '@fairgarden/members/lib/qr'
import { CopyAddress } from './CopyAddress'
import styles from './held.module.css'

/** An address as it is read and typed, rather than as it is sent. */
const inWords = (address: string): string => decodeURI(address).replace(/^https?:\/\//, '')

/** Where a member's code leads, to hold up to somebody or send them: the code, large, the address in words, and a way to copy it. Black on white, whatever the page is: that is what a camera looks for. */
export function Held({ address }: { address: string }) {
  const { across, path } = qrOf(address)
  return (
    <>
      {/* The address is in words under it: nothing to hear. */}
      <svg viewBox={`0 0 ${across} ${across}`} className={styles.code} aria-hidden="true" shapeRendering="crispEdges" data-qr>
        <rect width={across} height={across} fill="#fff" />
        <path d={path} fill="#000" />
      </svg>
      <p className={styles.address}>
        <TextLink href={address}>
          <bdi dir="ltr">{inWords(address)}</bdi>
        </TextLink>
      </p>
      <CopyAddress address={address} />
    </>
  )
}
