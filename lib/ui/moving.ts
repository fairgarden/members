'use client'

import { createContext } from 'react'

/**
 * How the frame is told that somebody followed a link: it goes there itself,
 * with something standing in for the page that is on its way, and says so. It
 * leaves alone whatever it has nothing to stand in for, which goes as links do.
 */
export const MovingContext = createContext<((href: string) => boolean) | undefined>(undefined)
