/** Reading what was picked in a form that `Choices` drew. Free of imports: the browser reads it too. */

/** What the browser's own boxes go by, which stand in for the design system's where there is no JavaScript: see `lib/ui/Choices.tsx`. */
export const plainName = (name: string): string => `${name}.plain`

/** What was picked under a name: by the browser's own boxes where the form had them, and by the design system's otherwise. */
export const chosenIn = (form: FormData, name: string): string[] => {
  const plain = plainName(name)
  return form.getAll(form.has(plain) ? plain : name).filter((value) => typeof value === 'string' && value !== '') as string[]
}

/** Whether the form asked it at all: a question that has something picked from the start always sends one. */
export const isAsked = (form: FormData, name: string): boolean => form.has(name) || form.has(plainName(name))
