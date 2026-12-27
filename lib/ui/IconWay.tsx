'use client'

import { Button } from '@fairgarden/design/actions/button'
import { Tooltip, TooltipPopup, TooltipTrigger } from '@fairgarden/design/overlays/tooltip'
import { Link } from '@fairgarden/members/lib/link'
import styles from './icon-way.module.css'

/**
 * A pencil on paper, and a code to scan: Material Symbols Rounded's
 * `edit_square` and `qr_code_2`, at the weight the design system draws its
 * other glyphs of this size in. It has neither of them to ask `Icon` for.
 */
const GLYPHS = {
  write: 'M182.15-114.02q-27.6 0-47.86-20.27-20.27-20.26-20.27-47.86v-595.7q0-27.7 20.27-48.03 20.26-20.34 47.86-20.34h322.72q17.15 0 25.73 10.63 8.57 10.62 8.57 23.36 0 12.75-8.64 23.57-8.64 10.81-25.42 10.81H182.15v595.7h595.7v-325.72q0-16.79 10.62-25.43 10.62-8.63 23.37-8.63 12.75 0 23.56 8.63 10.82 8.64 10.82 25.43v325.72q0 27.6-20.34 47.86-20.33 20.27-48.03 20.27h-595.7ZM480-480Zm-122.87 88.8v-111.65q0-14.06 5.6-26.8t15.03-22.18l358.74-358.5q10.2-10.19 22.64-14.79 12.44-4.6 25.12-4.6 12.41 0 25.29 5.1 12.87 5.1 23.43 15.29l75.35 76.11q10.04 10.4 15.33 22.68 5.3 12.28 5.3 25.12 0 12.84-5.18 25.98-5.19 13.15-15.45 23.42l-356.5 358.5q-9.44 9.43-22.18 14.91t-26.8 5.48H391.2q-14.43 0-24.25-9.82t-9.82-24.25Zm508.48-394.04L784-866.61l81.61 81.37Zm-443.7 363.33h82.37l251.33-251.33-41.48-40.8-41.65-40.57-250.57 249.33v83.37Zm292.22-292.13-41.65-40.57 41.65 40.57 41.48 40.8-41.48-40.8Z',
  code: 'M524.07-103.5v-84.06h84.3v84.06h-84.3ZM440-187.56v-208.37h84.07v208.37H440ZM771-313.3V-480h84.07v166.7H771ZM686.93-480v-84.07H771V-480h-84.07Zm-499.37 84.07V-480h84.31v84.07h-84.31ZM103.5-480v-84.07h84.06V-480H103.5ZM480-772.44v-84.06h84.07v84.06H480ZM159-659.8h141.43V-801H159v141.2Zm-55.5 21.35v-183.99q0-14.42 9.82-24.24 9.82-9.82 24.24-9.82h184.31q14.42 0 24.24 9.82 9.82 9.82 9.82 24.24v183.99q0 14.74-9.82 24.56-9.82 9.82-24.24 9.82H137.56q-14.42 0-24.24-9.82-9.82-9.82-9.82-24.56ZM159-159h141.43v-141.43H159V-159Zm-55.5 21.44v-184.31q0-14.42 9.82-24.24 9.82-9.82 24.24-9.82h184.31q14.42 0 24.24 9.82 9.82 9.82 9.82 24.24v184.31q0 14.42-9.82 24.24-9.82 9.82-24.24 9.82H137.56q-14.42 0-24.24-9.82-9.82-9.82-9.82-24.24ZM659.8-659.8H801V-801H659.8v141.2Zm-55.73 21.35v-183.99q0-14.42 9.82-24.24 9.82-9.82 24.56-9.82h183.99q14.42 0 24.24 9.82 9.82 9.82 9.82 24.24v183.99q0 14.74-9.82 24.56-9.82 9.82-24.24 9.82H638.45q-14.74 0-24.56-9.82-9.82-9.82-9.82-24.56ZM689.8-103.5v-125.55h-82.87v-84.25H771v125.74h84.07v84.06H689.8ZM524.07-395.93V-480h162.86v84.07H524.07Zm-168.14 0V-480h-84.06v-84.07h252.2V-480H440v84.07h-84.07Zm40-208.14v-168.37H480v85.51h84.07v82.86H395.93ZM200.43-701v-58.8H259v58.8h-58.57Zm0 500.57V-259H259v58.57h-58.57ZM701-701v-58.8h58.8v58.8H701Z',
}

/** A way on that is a picture alone, with its words for whoever hears the page, or points at it. */
export const IconWay = ({ icon, href, words, framed = false }: { icon: keyof typeof GLYPHS; href: string; words: string; /** Drawn as a button, where it is by itself on a page. */ framed?: boolean }) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <Button variant={framed ? 'outline' : 'text'} size={framed ? 'md' : 'sm'} className={framed ? styles.way : `${styles.way} ${styles.bare}`} aria-label={words} render={<Link href={href} />} nativeButton={false}>
          <svg className={styles.glyph} viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true" focusable="false">
            <path d={GLYPHS[icon]} />
          </svg>
        </Button>
      }
    />
    <TooltipPopup side="bottom">{words}</TooltipPopup>
  </Tooltip>
)
