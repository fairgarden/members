import { formattingLocale } from '@fairgarden/localization/locale'
import { FIRST_YEAR, latin, wordsOf } from './hours-written.ts'

/** What is written of dues, and how it is read. Free of anything that only runs on the server. */

/** Nothing, which also puts right what was recorded of the wrong member; some or all of it; something else that was agreed; or nothing asked of them. */
export const DUES_STATES = ['paid', 'part', 'arranged', 'waived', 'none'] as const
export type DuesState = (typeof DUES_STATES)[number]
export const isDuesState = (value: unknown): value is DuesState => (DUES_STATES as readonly unknown[]).includes(value)

export const LONGEST_AMOUNT = 60
export const LONGEST_HOW = 120
export const LONGEST_ASK = 500

export interface Amount {
  thousandths: number
  /** Null where it is a number alone, and the documents name no currency. */
  currency: string | null
}

/** What a currency goes by, beside its own three letters. A dollar sign alone is of whichever dollars the organization counts in, which are the first of them here where it says no more, and is written as the sign again. */
const SIGNS: Record<string, string> = { AU$: 'AUD', CA$: 'CAD', HK$: 'HKD', MX$: 'MXN', NT$: 'TWD', NZ$: 'NZD', US$: 'USD', A$: 'AUD', C$: 'CAD', R$: 'BRL', S$: 'SGD', $: 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '￥': 'JPY', '₹': 'INR', '₩': 'KRW', '₽': 'RUB', '৳': 'BDT', '₨': 'PKR', '₱': 'PHP', '₦': 'NGN', zł: 'PLN' }
const SIGN = Object.keys(SIGNS).map((sign) => sign.replace('$', '\\$')).join('|')
const CODES: ReadonlySet<string> = new Set(Intl.supportedValuesOf('currency'))
/** So much, with what it is of before it, after it, or both: “US$ 20”, “20 dollars”, “$20 CAD”. */
const MONEY = new RegExp(`^(${SIGN}|[\\p{L}\\p{M}]+)?\\s*(\\d[\\d.,’' ]*)\\s*(${SIGN}|[\\p{L}\\p{M}]+)?$`, 'u')

const signOf = (currency: string, currencyDisplay: 'symbol' | 'narrowSymbol', locale = 'en'): string => new Intl.NumberFormat(formattingLocale(locale), { style: 'currency', currency, currencyDisplay }).formatToParts(1).find(({ type }) => type === 'currency')?.value ?? currency
/** Dollars, or pesos and reais: whatever is written with the sign. */
const hasTheSign = (currency: string): boolean => signOf(currency, 'narrowSymbol').includes('$')

/** What a language calls a currency, a word at a time: “US dollars” is known by its dollars. Two letters, as those of “US”, are no name. */
const isCalled = (currency: string, word: string, locale: string): boolean =>
  ['en', locale].some((language) =>
    [1, 2, 5, 100].some((many) =>
      new Intl.NumberFormat(language, { style: 'currency', currency, currencyDisplay: 'name', maximumFractionDigits: 0 })
        .formatToParts(many)
        .flatMap(({ type, value }) => (type === 'currency' ? value.toLocaleLowerCase(language).split(/\s+/) : []))
        .some((one) => one === word.toLocaleLowerCase(language) && (one.length > 2 || !/^\p{Script=Latin}+$/u.test(one)))
    )
  )

/** What there is to read in something: each way it can be, and whether it can be no other. None where it is words. */
interface Found<What> {
  each: What[]
  isSure: boolean
}
const sure = <What>(one: What): Found<What> => ({ each: [one], isSure: true })
const either = <What>(...some: What[]): Found<What> => ({ each: [...new Set(some)], isSure: false })

/** Which currency a word or a sign beside a number is: `own` is what the documents count in. */
const currenciesIn = (named: string, own: string | null, locale: string): Found<string | null> => {
  const sign = SIGNS[named]
  if (named === '$' && own !== null && own !== 'USD' && hasTheSign(own)) return either(own, 'USD')
  if (sign) return sure(sign)
  const code = named.toUpperCase()
  if (CODES.has(code)) {
    if (code === own || (own === null && named === code)) return sure(code)
    // “20 all” is all of it, or so many lek.
    return own === null ? either(code) : either(own, code)
  }
  if (isCalled(own ?? 'USD', named, locale)) return sure(own ?? 'USD')
  // The money, or a weight: “20 pounds”.
  return either(...[...new Set(Object.values(SIGNS))].filter((currency) => isCalled(currency, named, locale)))
}

/** The number it is, in thousandths: `1,234.50` and `1.234,50` alike, as a last part of one or two digits is not thousands. One of three can be, and is so where the page's language would write them that way. */
const numbersIn = (written: string, locale: string): Found<number> => {
  const of = (whole: string, part = '') => Number(whole.replace(/\D/g, '')) * 1000 + Number(part.padEnd(3, '0'))
  const apart = /^(\d+) (\d{1,2})$/.exec(written)
  if (apart) return either(of(apart[1], apart[2]), of(written))
  const [, first, mark, last] = /^(\d{1,3})([.,])(\d{3})$/.exec(written) ?? []
  const group = new Intl.NumberFormat(formattingLocale(locale)).formatToParts(1_234_567).find(({ type }) => type === 'group')?.value
  if (mark && (first === '0' || latin(group ?? ',').replace('٬', ',') !== mark)) return either(of(first, last), of(first + last))
  const [, whole, part] = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(written.replace(/(?<=^\d{1,3}(?:([ ’'])\d{3}(?:\1\d{3})*)?)[ ’'](?=\d{3}(?!\d))/g, '')) ?? []
  if (!/^\d{1,12}$/.test(whole) && !/^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(whole)) return either()
  return Number.isSafeInteger(of(whole, part)) ? sure(of(whole, part)) : either()
}

/**
 * Every way that an amount reads as so much of a currency: none for one that
 * is words, as “two mornings of digging” is. Where it isn't sure, whoever
 * wrote it says which they mean. `currency` is what the documents count in,
 * and what a number alone is of; `locale` is the page's.
 */
export const readingsIn = (written: string, currency: string | null = null, locale = 'en'): Found<Amount> => {
  const [, before, digits, after] = MONEY.exec(latin(written).replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/٫/g, '.').replace(/٬/g, ',').trim()) ?? []
  if (!digits) return either()
  const [one, other] = [before, after].flatMap((named) => (named ? [currenciesIn(named, currency, locale)] : []))
  // “$20 CAD”: the sign says that they are dollars, and the letters which.
  const code = before === '$' && after ? after.toUpperCase() : ''
  const which = CODES.has(code) && hasTheSign(code) ? sure(code) : !other ? (one ?? sure(currency)) : one.isSure && other.isSure && one.each[0] === other.each[0] ? one : either<string | null>()
  const numbers = numbersIn(digits.trim(), locale)
  return { each: numbers.each.flatMap((thousandths) => which.each.map((named) => ({ thousandths, currency: named }))), isSure: numbers.isSure && which.isSure }
}

/** The one amount it can be, and undefined where it is words, or could be another. */
export const amountIn = (...written: Parameters<typeof readingsIn>): Amount | undefined => {
  const { each, isSure } = readingsIn(...written)
  return isSure ? each[0] : undefined
}

/** The one currency that some words have an amount in: what the organization counts in. None where there is no such, or more than one. */
export const currencyIn = (words: string): string | null => {
  const found = [...words.matchAll(new RegExp(`(${SIGN}|\\b[A-Z]{3})?\\s*\\d(?:[\\d.,’' ]*\\d)?\\s*(${SIGN}|[A-Z]{3}\\b)?`, 'g'))].flatMap(([, before, after]) => {
    const [one, other] = [before, after].map((named) => (named ? (SIGNS[named] ?? (CODES.has(named) ? named : null)) : null))
    return before === '$' && other && hasTheSign(other) ? [other] : [one, other]
  })
  const [first, ...others] = new Set(found.filter((one) => one !== null))
  return first && others.length === 0 ? first : null
}

/** As the language writes money: with the sign alone, or where that would be other dollars than they are, with whose. */
export const moneyIn = (locale: string, { thousandths, currency }: Amount): string =>
  new Intl.NumberFormat(formattingLocale(locale), {
    ...(currency ? { style: 'currency', currency, currencyDisplay: currency !== 'USD' && signOf(currency, 'narrowSymbol', locale) === '$' ? 'symbol' : 'narrowSymbol' } : {}),
    ...(thousandths % 1000 === 0 ? { minimumFractionDigits: 0 } : {}),
  }).format(thousandths / 1000)

/** What a way to read an amount is sent as; and that it is none of them, and only what it says: of that amount alone, and not of what is in the box by then. */
export const readAs = ({ thousandths, currency }: Amount): string => `${thousandths} ${currency ?? ''}`.trim()
export const asWords = (amount: string): string => `words ${amount}`

/** Everything of one currency together, in the order they first come in. */
export const sumsOf = (amounts: readonly Amount[]): Amount[] => {
  const sums = new Map<string | null, number>()
  for (const { currency, thousandths } of amounts) sums.set(currency, (sums.get(currency) ?? 0) + thousandths)
  return [...sums].map(([currency, thousandths]) => ({ currency, thousandths }))
}

/** What somebody wrote in the form of a record. */
export interface TypedDues {
  /** What it is for: `year`, or months by their number. Empty where that isn't asked. */
  for: string[]
  state: string
  amount: string
  /** How they mean it, where it can be read in more than one way: see `readAs`. */
  meant?: string
  day: string
  how: string
}

export interface WrittenDues {
  /** The months it is for, January as 1: null for the whole year. */
  months: number[] | null
  state: DuesState
  /** As they wrote it; and beside it what it reads as, where that is a number. */
  amount: string | null
  thousandths: number | null
  currency: string | null
  day: string | null
  how: string | null
}

export type DuesBox = keyof TypedDues
export type DuesWrong = 'missing' | 'unread' | 'unsure' | 'long-ago' | 'future' | 'too-long'
export type DuesWrongs = Partial<Record<DuesBox, DuesWrong>>

/** What they wrote, read: or what is wrong with it, with every way to read an amount that has more than one. `latest` is what `latestFor` says, `currency` what the documents count in, and `locale` the page's. `parts` are the months it can be for; with none, it is for the whole year. */
export const duesIn = (typed: TypedDues, latest: string, currency: string | null, parts: readonly number[] = [], locale = 'en'): { dues: WrittenDues } | { wrong: DuesWrongs; readings?: Amount[] } => {
  const [amount, how, day] = [wordsOf(typed.amount), wordsOf(typed.how), typed.day.trim()]
  const { state } = typed
  const isDay = /^\d{4}-\d\d-\d\d$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day)
  const months = parts.length === 0 || typed.for.includes('year') ? null : parts.filter((month) => typed.for.includes(String(month)))
  const { each, isSure } = readingsIn(amount, currency, locale)
  const meant = isSure ? each[0] : each.find((one) => readAs(one) === typed.meant)
  const isUnsure = !meant && each.length > 0 && typed.meant !== asWords(amount)
  const wrong: DuesWrongs = {
    ...(months?.length === 0 ? { for: 'missing' as const } : {}),
    ...(isDuesState(state) ? {} : { state: 'missing' as const }),
    ...(amount.length > LONGEST_AMOUNT ? { amount: 'too-long' as const } : isUnsure ? { amount: 'unsure' as const } : {}),
    ...(how.length > LONGEST_HOW ? { how: 'too-long' as const } : {}),
    ...(day === '' ? {} : !isDay ? { day: 'unread' as const } : Number(day.slice(0, 4)) < FIRST_YEAR ? { day: 'long-ago' as const } : day > latest.slice(0, 10) ? { day: 'future' as const } : {}),
  }
  if (Object.keys(wrong).length > 0 || !isDuesState(state)) return { wrong, ...(isUnsure ? { readings: each } : {}) }
  return { dues: { months, state, amount: amount || null, day: day || null, how: how || null, ...(meant ?? { thousandths: null, currency: null }) } }
}
