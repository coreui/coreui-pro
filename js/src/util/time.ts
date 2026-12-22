export type AmPm = 'am' | 'pm'

export type FormattedPartial = {
  label: string
  value: number
  hours?: number[]
}

export type LocalizedTimePartials = {
  listOfHours: FormattedPartial[]
  listOfMinutes: FormattedPartial[]
  listOfSeconds: FormattedPartial[]
  hour12: boolean
}

export type PartialFilter = boolean | number[] | ((value: number) => boolean)

/**
 * Converts an hour on the 12-hour clock to the 24-hour clock.
 *
 * @param abbr - The lowercase day period, `'am'` or `'pm'`
 * @param hour - The hour on the 12-hour clock, 1 to 12
 * @returns The hour on the 24-hour clock
 */
export const convert12hTo24h = (abbr: string, hour: number): number => (hour % 12) + (abbr === 'pm' ? 12 : 0)

/**
 * Converts an hour on the 24-hour clock to the 12-hour clock.
 *
 * @param hour - The hour on the 24-hour clock, 0 to 23
 * @returns The hour on the 12-hour clock, 1 to 12
 */
export const convert24hTo12h = (hour: number): number => hour % 12 || 12

/**
 * Converts a time value to a `Date`. A `Date` is copied, and a string such as
 * `'14:30'` or `'2:30 PM'` is read on 1 January 1970.
 *
 * @param time - The time as a `Date` or a string
 * @returns The time as a new `Date`, or `null` for an empty value
 */
export const convertTimeToDate = (time: Date | string | null | undefined): Date | null =>
  time ? (time instanceof Date ? new Date(time) : new Date(`1970-01-01 ${time}`)) : null

/**
 * Labels hour, minute or second values the way a locale writes that part of
 * a time.
 *
 * @param values - The values to label
 * @param locale - The locale to format with
 * @param partial - Which part of the time the values are
 * @param hour12 - Whether hours use the 12-hour cycle
 * @returns The values with their localized labels, in the given order
 */
const formatTimePartials = (values: number[], locale: string, partial: 'hour' | 'minute' | 'second', hour12: boolean): FormattedPartial[] => {
  const formatter = new Intl.DateTimeFormat(locale, {
    hour: shouldUseTwoDigitHour(locale) ? '2-digit' : 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: hour12 ? 'h12' : 'h23'
  })

  return values.map(value => {
    const [hour, minute, second] = ['hour', 'minute', 'second'].map(name => (name === partial ? value : 0))

    return {
      value,
      label: formatter.formatToParts(new Date(2020, 0, 1, hour, minute, second)).find(part => part.type === partial)?.value || ''
    }
  })
}

/**
 * Picks the values a part of a time selection offers.
 *
 * @param filter - A non-empty array of the values to keep, a function that keeps a value when it returns `true`, or anything else to keep every value
 * @param values - Every value of the part
 * @returns The values to offer
 */
export const pickValues = (filter: PartialFilter, values: number[]): number[] =>
  Array.isArray(filter) && filter.length > 0 ?
    filter :
    values.filter(value => typeof filter !== 'function' || filter(value))

/**
 * Tells whether hours use the 12-hour clock.
 *
 * @param locale - The locale that decides the clock when `ampm` is `'auto'`
 * @param ampm - `true` for the 12-hour clock, `false` for the 24-hour clock, `'auto'` to follow the locale
 * @returns `true` for the 12-hour clock
 */
const usesHour12 = (locale: string, ampm: 'auto' | boolean): boolean => (ampm === 'auto' ? isAmPm(locale) : ampm)

/**
 * Lists the localized hours, minutes and seconds a time selection offers.
 * For each part, a non-empty array lists exactly those values, a function
 * keeps the values for which it returns `true`, and anything else lists every
 * value. Hours are always 0 to 23, whatever the cycle: on the 12-hour cycle
 * each listed hour carries in `hours` the 24-hour values it stands for, one
 * when only the morning or only the afternoon is allowed, both when either is.
 *
 * @param locale - The locale to format with
 * @param ampm - `true` for the 12-hour cycle, `false` for the 24-hour cycle, `'auto'` to follow the locale
 * @param hours - The hours to list, 0 to 23
 * @param minutes - The minutes to list
 * @param seconds - The seconds to list
 * @returns The labelled hours, minutes and seconds, and whether hours use the 12-hour cycle
 */
export const getLocalizedTimePartials = (
  locale: string,
  ampm: 'auto' | boolean = 'auto',
  hours: PartialFilter = [],
  minutes: PartialFilter = [],
  seconds: PartialFilter = []
): LocalizedTimePartials => {
  const hour12 = usesHour12(locale, ampm)
  const cycle = Array.from({ length: 24 }, (_, i) => (hour12 ? (i + 1) % 24 : i))
  const sixty = Array.from({ length: 60 }, (_, i) => i)
  const hourValues = new Map<number, number[]>()

  for (const hour of new Set(pickValues(hours, cycle))) {
    const value = hour12 ? convert24hTo12h(hour) : hour
    hourValues.set(value, [...(hourValues.get(value) ?? []), hour])
  }

  return {
    listOfHours: formatTimePartials([...hourValues.keys()], locale, 'hour', hour12)
      .map(partial => ({ ...partial, hours: hourValues.get(partial.value) })),
    listOfMinutes: formatTimePartials(pickValues(minutes, sixty), locale, 'minute', hour12),
    listOfSeconds: formatTimePartials(pickValues(seconds, sixty), locale, 'second', hour12),
    hour12
  }
}

/**
 * Tells whether a locale writes times with an `AM`/`PM` marker.
 *
 * @param locale - The locale to check
 * @returns `true` when the locale's time format carries the marker
 */
export const isAmPm = (locale: string): boolean =>
  ['am', 'AM', 'pm', 'PM'].some(el =>
    new Date().toLocaleString(locale).includes(el)
  )

/**
 * Tells whether a value of a time selection part leaves its whole span outside
 * the limits: the hour, minute or second set on the day and time of `date`.
 * Given the minutes an hour offers, or the seconds a minute offers, the value
 * is outside when every one of them is.
 *
 * @param date - The date that gives the day and the parts the value is not for
 * @param part - The part the value is for
 * @param value - The value, with hours on the 24-hour clock
 * @param limits - The earliest and the latest date allowed, each `null` without one
 * @param limits.max - The latest date allowed
 * @param limits.min - The earliest date allowed
 * @param offered - The minutes of an hour or the seconds of a minute the selection offers
 * @returns `true` when no moment of the span lies between the limits
 */
export const isTimeOutsideLimits = (date: Date, part: 'hours' | 'minutes' | 'seconds', value: number, { max, min }: { max: Date | null, min: Date | null }, offered: number[] = []): boolean => {
  const start = new Date(date)
  const end = new Date(date)

  if (part === 'hours') {
    start.setHours(value, 0, 0, 0)
    end.setHours(value, 59, 59, 999)
  }

  if (part === 'minutes') {
    start.setMinutes(value, 0, 0)
    end.setMinutes(value, 59, 999)
  }

  if (part === 'seconds') {
    start.setSeconds(value, 0)
    end.setSeconds(value, 999)
  }

  if (offered.length > 0 && (part === 'hours' || part === 'minutes')) {
    return offered.every(inner => isTimeOutsideLimits(start, part === 'hours' ? 'minutes' : 'seconds', inner, { max, min }))
  }

  return Boolean((min && end < min) || (max && start > max))
}

/**
 * Tells whether a locale pads a single-digit hour with a leading zero
 * (`07:05` rather than `7:05`), so hour labels can follow it.
 *
 * @param locale - The locale to check
 * @returns `true` when the locale writes the hour with two digits
 */
const shouldUseTwoDigitHour = (locale: string): boolean => {
  const d = new Date(2020, 0, 1, 7, 5, 7)
  const formatted = d.toLocaleTimeString(locale)

  return formatted.startsWith('0')
}
