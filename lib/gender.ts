/**
 * A person's gender, as the id service shares it, when they do: for a message
 * to agree with. Only these three ever go in the cookie, as each is a copy of
 * every page. The id service is the only place to change it.
 */
export const GENDERS = ['male', 'female', 'other'] as const
export type Gender = (typeof GENDERS)[number]

/** Which of the three it says; `other` for anything else another id service may. */
export const genderOf = (gender: string | null | undefined): Gender | undefined => {
  if (!gender) return undefined
  return gender === 'male' || gender === 'female' ? gender : 'other'
}
