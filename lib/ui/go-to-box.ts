'use client'

/** Take somebody to a box that something is wrong with, to the end of what is in it; or, of answers to pick from, to the one that is picked, or else the first. */
export const goToBox = (form: HTMLFormElement | null, box: string | undefined): (() => void) | undefined => {
  const found = box ? form?.elements.namedItem(box) : undefined
  const there = found instanceof RadioNodeList ? ([...found].find((one) => one instanceof HTMLInputElement && one.checked) ?? found[0]) : found
  if (!(there instanceof HTMLInputElement || there instanceof HTMLTextAreaElement)) return undefined
  // Base UI goes there too, just after this, and selects all of it: the next key they press would be all that is left.
  const frame = requestAnimationFrame(() => {
    there.focus()
    // A date and a time have no end to go to.
    if (there.type === 'text' || there.type === 'textarea') there.setSelectionRange(there.value.length, there.value.length)
  })
  return () => cancelAnimationFrame(frame)
}
