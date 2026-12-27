import { encode } from 'uqr'

/**
 * An address as a QR code, drawn here: one path in a square, dark on light
 * with the light edge that a camera finds it by. At the level with the most to
 * spare: common readers still read most with 15% of the face worn off, away
 * from the corners they find it by. (The 30% that level is known for is of
 * what is written in it, not of what is seen.)
 */
export interface QrCode {
  /** How many squares it is across, its edge included. */
  across: number
  /** The dark ones, as an SVG path. */
  path: string
}

/** The light around it: the standard asks for four squares. */
const EDGE = 4

export const qrOf = (address: string): QrCode => {
  const { data, size } = encode(address, { ecc: 'H', border: EDGE })
  // A row at a time, dark squares beside each other as one: no line shows between them.
  const path = data
    .flatMap((row, y) => [...row.map((dark) => (dark ? '#' : ' ')).join('').matchAll(/#+/g)].map(({ 0: { length }, index }) => `M${index} ${y}h${length}v1h-${length}z`))
    .join('')
  return { across: size, path }
}
