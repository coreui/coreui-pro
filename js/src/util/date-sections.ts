/**
 * --------------------------------------------------------------------------
 * CoreUI PRO util/date-sections.js
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import {
  constrainDate, convertToDateObject, createDate, type DisabledDate, getDateOfISOWeek, getDaysInMonth, getISOWeekNumberAndYear, getWeekLabel, hasShortcutModifier, isCellDisabled, parseYearSmart, type PeriodTypes, removeTimeFromDate, type SelectionTypes
} from './calendar.js'
import { convert12hTo24h, convert24hTo12h, type PartialFilter, pickValues } from './time.js'

export {
  getDateOfISOWeek, getDaysInMonth, getWeekLabel, hasShortcutModifier
} from './calendar.js'

export type EditableSectionType = 'day' | 'week' | 'month' | 'quarter' | 'year' | 'hour' | 'minute' | 'second' | 'meridiem'

export type EditableSection = {
  type: EditableSectionType
  length: number
  padded: boolean
  value: number | null
  cycle?: 'h12' | 'h23'
  names?: string[]
  placeholder?: string
  referenceYear?: number
  valueYear?: number
}

export type LiteralSection = {
  type: 'literal'
  value: string
}

export type DateSection = EditableSection | LiteralSection

export type SectionInputType = 'date' | 'datetime' | 'time'

export type DateLimitError = 'disabledDate' | 'invalidDate' | 'maxDate' | 'minDate' | null

/**
 * Tells an editable section from a literal.
 *
 * @param section - The section to check
 * @returns `true` for an editable section, `false` for a literal
 */
export const isEditableSection = (section: DateSection): section is EditableSection => section.type !== 'literal'

const TOKEN_TYPES: Record<string, EditableSectionType> = {
  d: 'day',
  D: 'day',
  w: 'week',
  M: 'month',
  q: 'quarter',
  Q: 'quarter',
  y: 'year',
  Y: 'year',
  H: 'hour',
  h: 'hour',
  m: 'minute',
  s: 'second',
  A: 'meridiem',
  a: 'meridiem'
}

const QUARTER_NAMES = ['Q1', 'Q2', 'Q3', 'Q4']

/**
 * Lists a locale's month names in the grammatical form used inside a full
 * date (Polish genitive "lipca", not the standalone "lipiec").
 *
 * @param locale - The locale to use
 * @param width - The width of the names
 * @returns The twelve month names
 */
export const getFormatMonthNames = (locale: string, width: 'long' | 'short'): string[] => {
  const formatter = new Intl.DateTimeFormat(locale, {
    calendar: 'gregory', year: 'numeric', month: width, day: 'numeric'
  })

  return Array.from({ length: 12 }, (_, index) =>
    formatter.formatToParts(new Date(2000, index, 15)).find(part => part.type === 'month')!.value)
}

/**
 * Lists a locale's day period names, such as `['AM', 'PM']`.
 *
 * @param locale - The locale to use
 * @returns The morning and the evening name
 */
export const getDayPeriodNames = (locale: string): string[] => {
  const formatter = new Intl.DateTimeFormat(locale, { hour: 'numeric', hour12: true })

  return [new Date(2000, 0, 1, 9), new Date(2000, 0, 1, 21)].map(date => {
    const part = formatter.formatToParts(date).find(({ type }) => type === 'dayPeriod')
    return part ? part.value : (date.getHours() < 12 ? 'AM' : 'PM')
  })
}

/**
 * Creates an empty editable section for a format token.
 *
 * @param char - The token character, such as `d`, `M`, `H` or `a`
 * @param tokenLength - How many times the character repeats, such as 2 for `dd` or 4 for `yyyy`
 * @param locale - The locale that names months and day periods
 * @param monthNames - Month names to use instead of the locale's
 * @returns The section
 */
const createSection = (char: string, tokenLength: number, locale = 'default', monthNames: string[] | null = null): EditableSection => {
  const type = TOKEN_TYPES[char]

  if (type === 'year') {
    return {
      type, length: tokenLength <= 2 ? 2 : 4, padded: true, value: null
    }
  }

  if (type === 'month' && tokenLength >= 3) {
    const names = monthNames || getFormatMonthNames(locale, tokenLength === 3 ? 'short' : 'long')

    return {
      type, length: 2, padded: true, value: null, names, placeholder: 'M'.repeat(tokenLength)
    }
  }

  if (type === 'hour') {
    return {
      type, length: 2, cycle: char === 'H' ? 'h23' : 'h12', padded: tokenLength > 1, value: null, placeholder: char.repeat(2)
    }
  }

  if (type === 'minute' || type === 'second') {
    return {
      type, length: 2, padded: tokenLength > 1, value: null, placeholder: char.repeat(2)
    }
  }

  if (type === 'meridiem') {
    return {
      type, length: 2, padded: true, value: null, names: getDayPeriodNames(locale), placeholder: char === 'a' ? 'am' : 'AM'
    }
  }

  if (type === 'quarter') {
    if (tokenLength >= 3) {
      return {
        type, length: 1, padded: false, value: null, names: QUARTER_NAMES, placeholder: 'Q'.repeat(tokenLength)
      }
    }

    return {
      type, length: 1, padded: tokenLength > 1, value: null
    }
  }

  return {
    type, length: 2, padded: tokenLength > 1, value: null
  }
}

/**
 * Gives the range of values a section accepts; a two-digit year can be 0.
 *
 * @param section - The section, or an object with its `type` and, for hours, its `cycle`, for years, its `length`
 * @returns The inclusive bounds
 */
export const getSectionBounds = (section: Pick<EditableSection, 'type' | 'cycle'> & { length?: number }): { min: number, max: number } => {
  switch (section.type) {
    case 'day': {
      return { min: 1, max: 31 }
    }

    case 'week': {
      return { min: 1, max: 53 }
    }

    case 'month': {
      return { min: 1, max: 12 }
    }

    case 'quarter': {
      return { min: 1, max: 4 }
    }

    case 'hour': {
      return section.cycle === 'h12' ? { min: 1, max: 12 } : { min: 0, max: 23 }
    }

    case 'minute':
    case 'second': {
      return { min: 0, max: 59 }
    }

    case 'meridiem': {
      return { min: 1, max: 2 }
    }

    default: {
      return { min: section.length === 2 ? 0 : 1, max: 9999 }
    }
  }
}

/**
 * Parses a format string into sections and literals. Both dayjs/moment
 * tokens (`DD.MM.YYYY`) and date-fns/Unicode tokens (`dd.MM.yyyy`) work,
 * including text months (`MMM`, `MMMM`) and time tokens (`HH`/`H` for the
 * 24-hour clock, `hh`/`h` for the 12-hour clock, `mm`, `ss`, `A`/`a`); any other
 * character is a literal. Text in single quotes is always a literal, even token
 * letters (`'Week' ww` renders "Week 29"), and a doubled quote (`''`) writes the
 * quote itself.
 *
 * @param format - The format string
 * @param locale - The locale that names months and day periods
 * @param monthNames - Month names to use instead of the locale's
 * @returns The sections and literals, in order
 */
export const getSectionsFromFormat = (format: string, locale = 'default', monthNames: string[] | null = null): DateSection[] => {
  const sections: DateSection[] = []
  let literal = ''
  let index = 0

  while (index < format.length) {
    const char = format[index]

    if (char === '\'') {
      if (format[index + 1] === '\'') {
        literal += '\''
        index += 2
        continue
      }

      index++

      while (index < format.length) {
        if (format[index] === '\'' && format[index + 1] !== '\'') {
          index++
          break
        }

        literal += format[index]
        index += format[index] === '\'' ? 2 : 1
      }

      continue
    }

    if (TOKEN_TYPES[char]) {
      if (literal) {
        sections.push({ type: 'literal', value: literal })
        literal = ''
      }

      let length = 1
      while (index + length < format.length && format[index + length] === char) {
        length++
      }

      sections.push(createSection(char, length, locale, monthNames))
      index += length
      continue
    }

    literal += char
    index++
  }

  if (literal) {
    sections.push({ type: 'literal', value: literal })
  }

  return sections
}

const PART_TOKENS: Record<string, string> = {
  year: 'y',
  month: 'M',
  day: 'd',
  minute: 'm',
  second: 's',
  dayPeriod: 'A'
}

/**
 * Maps the parts of a formatted reference date to sections and literals.
 *
 * @param formatter - The formatter whose parts are read
 * @param locale - The locale that names months and day periods
 * @returns The sections and literals, in order
 */
const getSectionsFromParts = (formatter: Intl.DateTimeFormat, locale: string): DateSection[] => {
  const { hourCycle } = formatter.resolvedOptions()
  const hourChar = hourCycle === 'h11' || hourCycle === 'h12' ? 'h' : 'H'
  const sections: DateSection[] = []

  for (const part of formatter.formatToParts(new Date(2018, 11, 24, 15, 45, 35))) {
    const char = part.type === 'hour' ? hourChar : PART_TOKENS[part.type]

    if (char) {
      sections.push(createSection(char, part.type === 'year' ? 4 : 2, locale))
      continue
    }

    const previous = sections[sections.length - 1]
    if (previous && previous.type === 'literal') {
      previous.value += part.value
      continue
    }

    sections.push({ type: 'literal', value: part.value })
  }

  return sections
}

/**
 * Derives the sections of a locale's numeric date format.
 *
 * @param locale - The locale to use
 * @returns The sections and literals, in order
 */
export const getSectionsFromLocale = (locale: string): DateSection[] =>
  getSectionsFromParts(new Intl.DateTimeFormat(locale, {
    calendar: 'gregory',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }), locale)

/**
 * Derives the week mask of a locale the way the native week input shows it
 * ("Week 29, 2026"): the localized label, the ISO week number and the ISO
 * week-numbering year.
 *
 * @param locale - The locale to use
 * @returns The sections and literals, in order
 */
export const getWeekSectionsFromLocale = (locale: string): DateSection[] =>
  getSectionsFromFormat(`'${getWeekLabel(locale).replaceAll('\'', '\'\'')}' ww, yyyy`, locale)

/**
 * Derives the sections of a locale's time format.
 *
 * @param locale - The locale to use
 * @param seconds - Whether the time has a seconds section
 * @returns The sections and literals, in order
 */
export const getTimeSectionsFromLocale = (locale: string, seconds = false): DateSection[] =>
  getSectionsFromParts(new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: seconds ? '2-digit' : undefined
  }), locale)

/**
 * Derives the sections of a locale's date and time format.
 *
 * @param locale - The locale to use
 * @param seconds - Whether the time has a seconds section
 * @returns The sections and literals, in order
 */
export const getDateTimeSectionsFromLocale = (locale: string, seconds = false): DateSection[] =>
  getSectionsFromParts(new Intl.DateTimeFormat(locale, {
    calendar: 'gregory',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: seconds ? '2-digit' : undefined
  }), locale)

export type SectionFormat = ((locale: string) => DateSection[]) | string | null

export type TimeEntry = {
  day: Date | null
  hours: number | null
  isDayImpossible: boolean
  isDayStarted: boolean
  meridiem: 'am' | 'pm' | null
  minutes: number | null
  seconds: number | null
}

export type SectionEntry = { draft: string, value: number, completed: boolean }

const FORMAT_BY_SELECTION_TYPE: Record<string, SectionFormat> = {
  month: 'MM/yyyy',
  quarter: 'QQQ yyyy',
  week: getWeekSectionsFromLocale,
  year: 'yyyy'
}

/**
 * Resolves the field format of a picker: an explicit format wins, and every
 * selection type other than `day` gets a mask of its own unit.
 *
 * @param format - The `format` option, `null` or `undefined` when it is not set
 * @param selectionType - The `selectionType` option
 * @returns The format, or `null` for the locale's day mask
 */
export const getPickerFormat = (format: SectionFormat | undefined, selectionType: SelectionTypes = 'day'): SectionFormat =>
  format || FORMAT_BY_SELECTION_TYPE[selectionType] || null

/**
 * Resolves the sections of the `format` option.
 *
 * @param format - A token string, a function returning sections, or `null` or `undefined` for the locale's layout
 * @param locale - The locale that names months and day periods and derives the layout without a format
 * @param monthNames - Month names to use instead of the locale's
 * @param includeTime - Whether the locale's layout carries the time; `{ seconds }` also decides the seconds section
 * @param referenceYear - The year an empty field without a year section works in, or `null` for the current year
 * @returns The sections and literals, in order
 */
export const getSectionLayout = (format: SectionFormat | undefined, locale: string, monthNames: string[] | null = null, includeTime: boolean | { seconds: boolean } = false, referenceYear: number | null = null): DateSection[] => {
  if (!format) {
    return includeTime ?
      getDateTimeSectionsFromLocale(locale, typeof includeTime === 'object' ? includeTime.seconds : true) :
      getSectionsFromLocale(locale)
  }

  return setSectionYears(typeof format === 'function' ? format(locale) : getSectionsFromFormat(format, locale, monthNames), { referenceYear: referenceYear ?? undefined })
}

/**
 * Writes the years a field without a year section works in, the year of its
 * value and the one an empty field takes; the values stay.
 *
 * @param sections - The sections and literals of a field
 * @param years - The years to write; one that is left out stays, and `undefined` removes it
 * @returns The sections with the years
 */
export const setSectionYears = (sections: DateSection[], years: Pick<EditableSection, 'referenceYear' | 'valueYear'>): DateSection[] =>
  sections.map(section => (isEditableSection(section) ? { ...section, ...years } : section))

/**
 * Reads the year of the value a field without a year section holds. It stays
 * while a section is typed over or missing, and goes with the last value.
 *
 * @param sections - The sections and literals of a field
 * @returns The full year, the ISO week-numbering year in a layout with a week, or `undefined` for a field without a value and for one with a year section
 */
export const getValueYear = (sections: DateSection[]): number | undefined =>
  sections.find(isEditableSection)?.valueYear

/**
 * Reads the year a field works in: its year section, else the year of the
 * value it holds, else its reference year.
 *
 * @param sections - The sections and literals of a field
 * @returns The full year, or `null` while it is unknown
 */
export const getLayoutYear = (sections: DateSection[]): number | null => {
  const editable = sections.filter(isEditableSection)
  const yearSection = editable.find(section => section.type === 'year')

  return yearSection ? getFullYearFromSection(yearSection) : getValueYear(sections) ?? editable[0]?.referenceYear ?? null
}

/**
 * Gives today in the reference year of a field, for a picker that holds no
 * date; 29 February becomes 1 March in a common year.
 *
 * @param referenceYear - The year, or `null` for the current year
 * @returns The current moment in that year
 */
export const getReferenceToday = (referenceYear: number | null = null): Date => {
  const today = new Date()
  today.setFullYear(referenceYear ?? today.getFullYear())

  return today
}

/**
 * Reads the hour cycle of a layout.
 *
 * @param layout - The sections and literals of a field
 * @returns `'h12'` or `'h23'`, or `undefined` for a layout without hours
 */
export const getHourCycle = (layout: DateSection[]): EditableSection['cycle'] =>
  layout.find((section): section is EditableSection => section.type === 'hour')?.cycle

/**
 * Tells whether a key press types its character into a section: one character
 * with no Alt, Control or Meta held. A character such a press composes, as
 * AltGr or Option do, reaches the section through `beforeinput` instead, and a
 * key event without a key, such as the ones autofill sends, types nothing.
 *
 * @param event - The key press
 * @returns `true` for a typed character
 */
export const isTypedKey = (event: Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'key' | 'metaKey'>): boolean =>
  event.key?.length === 1 && !hasShortcutModifier(event)

/**
 * Applies a typed digit to a section: digits add up while the value is still
 * ambiguous and start over when it would exceed the bounds or follow typed
 * letters. A digit that
 * cannot start a value is ignored: one above the upper bound, or, in a
 * section whose values all have one digit, one below its minimum.
 *
 * @param section - The section being typed into
 * @param draft - The digits typed into the section so far
 * @param digit - The digit just typed
 * @returns The next draft, the value, and whether the section is complete, or `null` for a digit the section ignores
 */
export const applyDigitToSection = (section: EditableSection, draft: string, digit: string): SectionEntry | null => {
  const { max, min } = getSectionBounds(section)
  const typed = Number.parseInt(digit, 10)

  if (typed > max || (max < 10 && typed < min)) {
    return null
  }

  const length = section.type === 'year' ? section.length : 2
  let next = `${/^\d+$/.test(draft) ? draft : ''}${digit}`.slice(-length)

  if (Number.parseInt(next, 10) > max) {
    next = digit
  }

  const value = Number.parseInt(next, 10)

  return {
    draft: next,
    value,
    completed: next.length >= length || value * 10 > max
  }
}

/**
 * Applies a typed letter to a text section (month names, day periods) by
 * matching the start of its names: "m" picks March, and "may" then switches to
 * May; the section is complete when a single name is left. A letter that
 * matches no name starts the draft over.
 *
 * @param section - The text section being typed into
 * @param draft - The letters typed into the section so far
 * @param letter - The letter just typed
 * @returns The next draft, the value and whether the section is complete, or `null` when no name matches
 */
export const applyLetterToSection = (section: EditableSection, draft: string, letter: string): SectionEntry | null => {
  if (!section.names) {
    return null
  }

  const names = section.names.map(name => name.toLowerCase())
  let next = `${draft || ''}${letter}`.toLowerCase()
  let matches = names.filter(name => name.startsWith(next))

  if (matches.length === 0) {
    next = letter.toLowerCase()
    matches = names.filter(name => name.startsWith(next))
  }

  if (matches.length === 0) {
    return null
  }

  return {
    draft: next,
    value: names.indexOf(matches[0]) + 1,
    completed: matches.length === 1
  }
}

/**
 * Steps a section value up or down, wrapping around within its bounds;
 * the year clamps instead, and a two-digit one steps from its full year. An
 * empty section starts at its minimum when stepping up and at its maximum when
 * stepping down, and an empty year starts at the current year. A value above the
 * upper bound steps down to the bound and up to the minimum.
 *
 * @param section - The section to step
 * @param delta - The signed step
 * @param max - The upper bound, such as the day count of the selected month
 * @returns The next value
 */
export const getIncrementedSectionValue = (section: EditableSection, delta: number, max: number = getSectionBounds(section).max): number => {
  const { min } = getSectionBounds(section)

  if (section.value === null) {
    if (section.type === 'year') {
      return new Date().getFullYear()
    }

    return delta > 0 ? min : max
  }

  if (section.type === 'year') {
    return Math.min(Math.max(getFullYearFromSection(section)! + delta, min), max)
  }

  if (section.value > max) {
    return delta > 0 ? min : max
  }

  const range = max - min + 1
  return ((((section.value - min + delta) % range) + range) % range) + min
}

/**
 * Counts the ISO weeks of a week-numbering year.
 *
 * @param year - The full week-numbering year
 * @returns 52 or 53
 */
export const getISOWeeksInYear = (year: number): number => {
  return getISOWeekNumberAndYear(createDate(year, 11, 28)).weekNumber
}

/**
 * Gives the last week of the year a field works in, where the arrow keys of the
 * week section turn around, and 53 while its year section is empty. The section
 * takes a typed 53 in any year.
 *
 * @param sections - The sections and literals of a field
 * @returns The number of weeks in the year
 */
export const getWeekSectionMax = (sections: DateSection[]): number => {
  const year = getBoundYear(sections)

  return year === null ? getSectionBounds({ type: 'week' }).max : getISOWeeksInYear(year)
}

/**
 * Gives the last day of the selected month, where the arrow keys of the day
 * section turn around: 31 while the month is unknown, and 29 for February while
 * the year section is empty. The section takes a typed 31 in any month.
 *
 * @param sections - The sections and literals of a field
 * @returns The number of days in the selected month
 */
export const getDaySectionMax = (sections: DateSection[]): number => {
  const month = sections.filter(isEditableSection).find(section => section.type === 'month')?.value

  return month ? getDaysInMonth(getBoundYear(sections) ?? 2000, month) : getSectionBounds({ type: 'day' }).max
}

/**
 * Gives the value at which the arrow keys of a section turn around next to the
 * other sections. A typed day or week can be above it.
 *
 * @param sections - The sections and literals of a field
 * @param section - The section to bound
 * @returns The day count of the month, the week count of the year, or the fixed bound of any other section
 */
export const getSectionMax = (sections: DateSection[], section: EditableSection): number =>
  (section.type === 'day' ? getDaySectionMax(sections) : (section.type === 'week' ? getWeekSectionMax(sections) : getSectionBounds(section).max))

/**
 * Reads the full year of a year section, expanding a two-digit value to the
 * nearest fitting century.
 *
 * @param section - The year section
 * @returns The full year, or `null` for an empty section
 */
export const getFullYearFromSection = (section: EditableSection): number | null => {
  if (section.value === null) {
    return null
  }

  if (section.length === 2 && section.value < 100) {
    return parseYearSmart(String(section.value).padStart(2, '0'))
  }

  return section.value
}

/**
 * Tells whether every section of a field is filled and the only one below its
 * minimum is a year before year 1, for which the sections build no date.
 *
 * @param sections - The sections and literals of a field
 * @returns `true` for a filled field whose only section below its minimum is a year below 1
 */
export const isBeforeYearOne = (sections: DateSection[]): boolean => {
  const year = sections.filter(isEditableSection).find(section => section.type === 'year')

  return year !== undefined && (getFullYearFromSection(year) ?? 1) < 1 && isEntryComplete(sections.filter(section => section !== year))
}

/**
 * Tells whether a section belongs to the date part of a layout.
 *
 * @param section - The section or literal
 * @returns `true` for a day, a week, a month, a quarter or a year
 */
const isDateSection = ({ type }: DateSection): boolean => ['day', 'week', 'month', 'quarter', 'year'].includes(type)

/**
 * Reads the year a filled field works in, the current one while a layout
 * without a year section knows none, and 1970 for a layout without a date part.
 *
 * @param sections - The sections and literals of a field
 * @returns The full year
 */
const getEntryYear = (sections: DateSection[]): number =>
  sections.some(isDateSection) ?
    getLayoutYear(sections) ?? getLayoutYear(setSectionsFromDate(sections, new Date())) as number :
    1970

/**
 * Reads the year that bounds the day and the week of a field: its year section,
 * or in a layout without one the year its entry is going to work in.
 *
 * @param sections - The sections and literals of a field
 * @returns The full year, or `null` while the year section is empty
 */
const getBoundYear = (sections: DateSection[]): number | null =>
  (sections.some(({ type }) => type === 'year') ? getLayoutYear(sections) : getEntryYear(sections))

/**
 * Tells whether every section of a field has a value that is not below its
 * minimum, such as a day of `0` before its second digit.
 *
 * @param sections - The sections and literals of a field
 * @returns `true` for a finished entry, also one of a date that does not exist
 */
const isEntryComplete = (sections: DateSection[]): boolean =>
  sections.every(section => !isEditableSection(section) || (section.value !== null && section.value >= getSectionBounds(section).min))

/**
 * Tells whether the date part of a field is finished and names a date that does
 * not exist, such as 31 April, 29 February of a common year or week 53 of a
 * short one, while the time next to it can still be empty, or whether the whole
 * entry is finished and names an hour the clocks skip on that day.
 *
 * @param sections - The sections and literals of a field
 * @returns `true` when every section of the date part, or of the field, is filled and they build no date
 */
export const isImpossibleDate = (sections: DateSection[]): boolean =>
  [sections.filter(isDateSection), sections].some(part => isEntryComplete(part) && getDateFromSections(part) === null)

/**
 * Builds a date from filled sections. A week section gives the Monday of the
 * ISO week (the year section then holds the ISO week-numbering year), and a
 * quarter section the first day of the quarter. A layout without a year takes
 * the year of its value or its reference year, else the current year; one
 * without a date part gets 1 January 1970, and one without a time part gets
 * midnight.
 *
 * @param sections - The sections and literals of a field
 * @returns The date, or `null` while any section is empty or below its minimum and for a day, a week or an hour that does not exist
 */
export const getDateFromSections = (sections: DateSection[]): Date | null => {
  if (!isEntryComplete(sections)) {
    return null
  }

  const values: Record<string, any> = Object.fromEntries(sections.filter(isEditableSection).map(({ type, value }) => [type, value]))
  const { day = 1, hour = 0, meridiem, minute = 0, quarter = 1, second = 0, week } = values
  const { month = ((quarter - 1) * 3) + 1 } = values
  const year = getEntryYear(sections)
  const date = week ? getDateOfISOWeek(year, week) : createDate(year, month - 1, day)

  date.setHours(getHourCycle(sections) === 'h12' ? convert12hTo24h(meridiem === 2 ? 'pm' : 'am', hour) : hour, minute, second, 0)
  return formatDateWithin(sections, date) === formatSections(sections) ? date : null
}

/**
 * Reads the time a field shows without its date part, for a field that has no
 * date to read it from. In an unfinished time the empty sections count from the
 * start of the day, and an empty AM/PM is PM when the hour is offered only then.
 *
 * @param sections - The sections and literals of a field
 * @param hours - The hours the picker offers, as in its `hours` option
 * @returns The time on 1 January 1970, or `null` while the layout has no time or every section of it is empty
 */
export const getTimeFromSections = (sections: DateSection[], hours: PartialFilter | null = null): Date | null => {
  const time = sections.filter(isEditableSection).filter(section => !isDateSection(section))
  const hour = (time.find(section => section.type === 'hour')?.value ?? 0) % 12
  const isOffered = (value: number) => pickValues(hours ?? true, [value]).includes(value)
  const isPm = !isOffered(hour) && isOffered(hour + 12)

  return time.every(section => section.value === null) ?
    null :
    getDateFromSections(time.map(section => ({
      ...section,
      value: section.value ?? (section.cycle === 'h12' ? 12 : getSectionBounds(section).min + Number(isPm && section.type === 'meridiem'))
    })))
}

/**
 * Reads what a field with a time holds while its entry is unfinished: the day,
 * once its date part is finished and names a date that exists, and each section
 * of the time on its own.
 *
 * @param sections - The sections and literals of a field
 * @returns The day at midnight and the sections of the time, each `null` while it is missing, whether the date part names a date that does not exist, and whether any section of it has a value
 */
export const getTimeEntry = (sections: DateSection[]): TimeEntry => {
  const date = sections.filter(isDateSection)
  const { hour, meridiem, minute, second } = Object.fromEntries(sections.filter(isEditableSection).map(({ type, value }) => [type, value]))

  return {
    day: date.length > 0 ? getDateFromSections(date) : null,
    hours: hour ?? null,
    isDayImpossible: isImpossibleDate(date),
    isDayStarted: date.some(section => section.value !== null),
    meridiem: meridiem ? (meridiem === 2 ? 'pm' : 'am') : null,
    minutes: minute ?? null,
    seconds: second ?? null
  }
}

/**
 * Reads a date as the entry of a field that holds it.
 *
 * @param date - The date to read
 * @param hour12 - Whether hours use the 12-hour clock
 * @returns The date as the day, and each part of its time
 */
export const getTimeEntryFromDate = (date: Date, hour12: boolean): TimeEntry => ({
  day: date,
  hours: hour12 ? convert24hTo12h(date.getHours()) : date.getHours(),
  isDayImpossible: false,
  isDayStarted: true,
  meridiem: date.getHours() < 12 ? 'am' : 'pm',
  minutes: date.getMinutes(),
  seconds: date.getSeconds()
})

/**
 * Fills the time part of a copy of the sections and leaves the date part as it is.
 *
 * @param sections - The sections and literals of a field
 * @param time - The time to read
 * @returns The filled sections
 */
export const setSectionsFromTime = (sections: DateSection[], time: Date): DateSection[] => {
  const filled = setSectionsFromDate(sections, time)

  return sections.map((section, index) => (isEditableSection(section) && !isDateSection(section) ? { ...section, value: filled[index].value as number } : section))
}

/**
 * Fills a copy of the sections with the values of a date. In a layout with a
 * week section the year is the ISO week-numbering year, which can differ from
 * the calendar year around 1 January. A layout without a year section keeps the
 * year of the date next to its values, and forgets it with the date.
 *
 * @param sections - The sections and literals of a field
 * @param date - The date to read, or `null` to empty the sections
 * @returns The filled sections
 */
export const setSectionsFromDate = (sections: DateSection[], date: Date | null): DateSection[] => {
  const types = new Set(sections.map(section => section.type))
  const weekInfo = date && types.has('week') ? getISOWeekNumberAndYear(date) : null
  const year = weekInfo ? weekInfo.year : date?.getFullYear()
  const valueYear = types.has('year') ? undefined : year
  const values: Partial<Record<EditableSectionType, number>> = date ?
    {
      day: date.getDate(),
      week: weekInfo?.weekNumber,
      month: date.getMonth() + 1,
      quarter: Math.floor(date.getMonth() / 3) + 1,
      year,
      hour: date.getHours(),
      minute: date.getMinutes(),
      second: date.getSeconds(),
      meridiem: date.getHours() >= 12 ? 2 : 1
    } :
    {}

  return sections.map(section => (isEditableSection(section) ?
    {
      ...section,
      value: (section.cycle === 'h12' && date ? convert24hTo12h(date.getHours()) : values[section.type]) ?? null,
      valueYear
    } :
    section))
}

/**
 * Finishes an entry in a layout without a year section: stores the year the
 * first finished entry works in, also one of a date that does not exist, and
 * forgets it once no section has a value.
 *
 * @param sections - The sections and literals of a field
 * @returns The finished sections
 */
export const settleSections = (sections: DateSection[]): DateSection[] => {
  const editable = sections.filter(isEditableSection)

  if (editable.every(section => section.value === null)) {
    return setSectionYears(sections, { valueYear: undefined })
  }

  return isEntryComplete(sections) && !getValueYear(sections) && !editable.some(section => section.type === 'year') ?
    setSectionYears(sections, { valueYear: getEntryYear(sections) }) :
    sections
}

/**
 * Writes a section value for display: padded with zeros when the section is
 * padded, cut to two digits for a two-digit year, and as its name in a text
 * section.
 *
 * @param section - The section to write
 * @param placeholder - What an empty section shows
 * @returns The text of the section
 */
export const formatSectionValue = (section: EditableSection, placeholder = ''): string => {
  if (section.value === null) {
    return placeholder
  }

  if (section.names) {
    return section.names[section.value - 1]
  }

  const value = section.type === 'year' && section.length === 2 ? section.value % 100 : section.value

  return section.padded === false ? String(value) : String(value).padStart(section.length, '0')
}

/**
 * Writes what a section announces as its value: `Empty` without a value, the
 * name of the value in a text section, the Gregorian month name for a numeric
 * month, the full year for a year, else the number.
 *
 * @param section - The section to announce
 * @param locale - The locale the field is written in
 * @returns The value text, e.g. `Empty`, `September`, `PM` or `2026`
 */
export const getSectionValueText = (section: EditableSection, locale?: string): string => {
  if (section.value === null) {
    return 'Empty'
  }

  if (section.names) {
    return section.names[section.value - 1]
  }

  if (section.type === 'month' && section.value > 0) {
    return new Intl.DateTimeFormat(locale, { calendar: 'gregory', month: 'long' }).format(new Date(2000, section.value - 1, 15))
  }

  return String(section.type === 'year' ? getFullYearFromSection(section) : section.value)
}

/**
 * Writes the sections and literals as the masked text of a field.
 *
 * @param sections - The sections and literals of a field
 * @returns The masked text
 */
export const formatSections = (sections: DateSection[]): string =>
  sections.map(section => (section.type === 'literal' ? section.value : formatSectionValue(section))).join('')

/**
 * Reads pasted text into a copy of the sections by matching names (months,
 * day periods) and then groups of digits to the editable sections in order.
 * Only a year section takes a group longer than two digits.
 *
 * @param text - The pasted text
 * @param sections - The sections and literals of a field
 * @returns The filled sections, or `null` when the text does not fit the layout
 */
export const getSectionsFromString = (text: string, sections: DateSection[]): DateSection[] | null => {
  let normalizedText = text

  for (const section of sections) {
    if (!isEditableSection(section) || !section.names) {
      continue
    }

    const lowerText = normalizedText.toLowerCase()
    const names = section.names.toSorted((a, b) => b.length - a.length)
    const match = names.find(name => lowerText.includes(name.toLowerCase()))

    if (!match) {
      continue
    }

    const index = lowerText.indexOf(match.toLowerCase())
    normalizedText = `${normalizedText.slice(0, index)} ${section.names.indexOf(match) + 1} ${normalizedText.slice(index + match.length)}`
  }

  const digitGroups = normalizedText.match(/\d+/g)
  const editableCount = sections.filter(section => section.type !== 'literal').length

  if (!digitGroups || digitGroups.length !== editableCount) {
    return null
  }

  let groupIndex = 0
  const next: DateSection[] = []

  for (const section of sections) {
    if (section.type === 'literal') {
      next.push(section)
      continue
    }

    const group = digitGroups[groupIndex++]
    const value = Number.parseInt(group, 10)
    const { min, max } = getSectionBounds(section)

    if (value < min || value > max || (section.type !== 'year' && group.length > 2)) {
      return null
    }

    next.push({ ...section, value })
  }

  return next
}

/**
 * Reads pasted text into the sections: with the page's parser when there is
 * one, else by the mask, else as a date of the locale. A date from the page's
 * parser brings its year. The year of a date read as text of the locale counts
 * only when the text has it in four digits, or one next to it, which a time zone
 * in the text can move it from, since the reader makes one up otherwise; without
 * it the entry keeps its year.
 *
 * @param text - The pasted text
 * @param sections - The sections and literals of a field
 * @param locale - The locale that reads localized date strings
 * @param parse - The `inputDateParse` option
 * @returns The filled sections, or `null` when the text holds no date
 */
export const getSectionsFromPaste = (text: string, sections: DateSection[], locale: string, parse?: ((text: string) => Date | null | undefined) | null): DateSection[] | null => {
  const parsed = parse ? null : getSectionsFromString(text, sections)
  const date = parsed ? null : (parse ? parse(text) : convertToDateObject(text, 'day', locale))

  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return parsed
  }

  const next = setSectionsFromDate(sections, date)

  return parse || [-1, 0, 1].some(offset => text.includes(String(date.getFullYear() + offset))) ?
    next :
    setSectionYears(next, { valueYear: getValueYear(sections) })
}

/**
 * Converts the value a date or time field is given to a `Date`. A time field
 * also reads time-only strings such as `'14:30'` or `'2:05 pm'` on 1 January
 * 1970, and gives `null` for a time no clock shows, such as `'24:00'` or
 * `'13:30 pm'`; a date and time field reads the time with the date before
 * trying the date alone.
 *
 * @param value - The value as a `Date` or a string
 * @param type - The kind of field
 * @param locale - The locale that reads localized date strings
 * @returns The date, or `null` for an empty or unreadable value
 */
export const convertValue = (value: Date | string | null | undefined, type: SectionInputType, locale: string): Date | null => {
  if (value === null || value === undefined) {
    return null
  }

  if (type === 'time' && typeof value === 'string') {
    const match = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?(?:\s*(am|pm))?$/i.exec(value.trim())

    if (match) {
      const [, hour, minute, second, meridiem] = match

      if (Number.parseInt(hour, 10) > (meridiem ? 12 : 23) || Number.parseInt(minute, 10) > 59 || Number.parseInt(second ?? '0', 10) > 59) {
        return null
      }

      const hours = meridiem ?
        convert12hTo24h(meridiem.toLowerCase(), Number.parseInt(hour, 10)) :
        Number.parseInt(hour, 10)

      return new Date(1970, 0, 1, hours, Number.parseInt(minute, 10), second ? Number.parseInt(second, 10) : 0)
    }
  }

  if (type === 'datetime') {
    const withTime = convertToDateObject(value, 'day', locale, true)

    if (withTime) {
      return withTime
    }
  }

  return convertToDateObject(value, 'day', locale, type === 'time')
}

/**
 * Brings a date to what a field with the given layout holds: the parts the
 * layout has no section for are dropped, such as the time in a date-only field
 * or the day in a month field.
 *
 * @param layout - The sections and literals of the field
 * @param date - The date to bring into the layout
 * @returns The date the field holds, or `null` for an empty or invalid date
 */
export const getDateWithin = (layout: DateSection[], date: Date | null): Date | null =>
  date && !Number.isNaN(date.getTime()) ?
    getDateFromSections(setSectionsFromDate(layout, date)) :
    null

/**
 * Writes a date the way a field with the given layout shows it.
 *
 * @param layout - The sections and literals of the field
 * @param date - The date to write
 * @returns The masked text, or an empty string without a date
 */
export const formatDateWithin = (layout: DateSection[], date: Date | null): string =>
  date ? formatSections(setSectionsFromDate(layout, date)) : ''

/**
 * Names the period a field picks when it has no day section: weeks, months,
 * quarters or years.
 *
 * @param layout - The sections and literals of the field
 * @returns The period, or `null` for a field that picks days or only a time
 */
export const getLayoutPeriod = (layout: DateSection[]): PeriodTypes | null => {
  const types = new Set(layout.map(section => section.type))

  if (types.has('day')) {
    return null
  }

  if (types.has('week')) {
    return 'weeks'
  }

  if (types.has('month')) {
    return 'months'
  }

  if (types.has('quarter')) {
    return 'quarters'
  }

  return types.has('year') ? 'years' : null
}

/**
 * Reads the latest date a field with a time allows: a date at midnight stands
 * for its whole day and moves to the last moment of that day, any other date
 * is kept as it is.
 *
 * @param maxDate - The latest date given, or `null` without one
 * @returns The latest moment allowed, or `null` without a limit
 */
export const getInclusiveMax = (maxDate: Date | null): Date | null =>
  maxDate && maxDate.getTime() === removeTimeFromDate(maxDate).getTime() ?
    new Date(new Date(maxDate).setHours(23, 59, 59, 999)) :
    maxDate

/**
 * Moves a date and time into the limits of a field with a time: before
 * `minDate` it becomes `minDate`, after the latest moment `maxDate` allows it
 * becomes that moment, a `maxDate` at midnight allowing its whole day.
 *
 * @param date - The date and time to move
 * @param minDate - The earliest date allowed, or `null` without one
 * @param maxDate - The latest date allowed, or `null` without one
 * @returns The date itself when the limits allow it, else a copy of the limit it crossed
 */
export const constrainDateTime = (date: Date, minDate: Date | null, maxDate: Date | null): Date =>
  constrainDate(date, minDate, getInclusiveMax(maxDate))

/**
 * Reads the message the browser gives for a date outside one limit of a field, from a native
 * input that is never added to the document: `date` for a field without a time, whatever period it
 * picks, `time` for a time of day and `datetime-local` for both, with only the limit the date
 * crossed and the date, as local parts at the field's precision. A latest date at midnight in a
 * field with a time covers its whole day. Where the browser gives no message, for a date it cannot
 * hold or without a limit, the message of an empty required input stands in. While the time of a
 * field is unfinished, its day is the date and the message is that of a `date` input.
 *
 * @param layout - The sections and literals of the field
 * @param date - The date the field holds, or `null` when it holds none
 * @param minDate - The earliest date allowed, or `null` without one
 * @param maxDate - The latest date allowed, or `null` without one
 * @param error - The limit the date breaks, `'minDate'` or `'maxDate'`; any other value gives the
 * message of an empty required input
 * @returns The message, in the language of the browser
 */
export const getDateLimitMessage = (layout: DateSection[], date: Date | null, minDate: Date | null, maxDate: Date | null, error: string | null): string => {
  const pad = (value: number, length = 2) => String(value).padStart(length, '0')
  const types = new Set(layout.map(section => section.type))
  const { day } = getTimeEntry(layout)
  const shown = date ?? day
  const hasTime = types.has('hour') && (date !== null || day === null)
  const hasDate = !hasTime || types.has('day')
  const format = (value: Date) => [
    hasDate && `${pad(value.getFullYear(), 4)}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`,
    hasTime && `${pad(value.getHours())}:${pad(value.getMinutes())}${types.has('second') ? `:${pad(value.getSeconds())}` : ''}`
  ].filter(Boolean).join('T')
  const limit = error === 'minDate' ? minDate : (error === 'maxDate' && hasTime ? getInclusiveMax(maxDate) : maxDate)
  const input = document.createElement('input')

  input.type = hasTime ? (hasDate ? 'datetime-local' : 'time') : 'date'

  if (shown && limit && (error === 'minDate' || error === 'maxDate')) {
    input[error === 'minDate' ? 'min' : 'max'] = format(limit)
    input.value = format(shown)
  }

  return input.validationMessage || Object.assign(document.createElement('input'), { required: true }).validationMessage
}

/**
 * Tells whether a time cannot be picked in a field with only a time: it matches the disabled
 * dates, which can be a function, a date, or an array mixing functions, dates and `[start, end]`
 * ranges. Only the time of day of a date counts, to the smallest unit the field shows. A range
 * holds both its ends, and one that starts later than it ends goes past midnight.
 *
 * @param layout - The sections and literals of the field
 * @param time - The time the field holds
 * @param disabledDates - The times that cannot be picked
 * @returns `true` for a time that cannot be picked
 */
const isTimeDisabled = (layout: DateSection[], time: Date, disabledDates?: DisabledDate | DisabledDate[]): boolean =>
  [disabledDates].flat().some((rule: any) => {
    if (typeof rule === 'function') {
      return rule(time)
    }

    const [start, end = start] = [rule].flat().map(limit => limit instanceof Date ? getDateWithin(layout, limit) : null)

    if (!start || !end) {
      return false
    }

    return start <= end ? start <= time && time <= end : start <= time || time <= end
  })

/**
 * Names the limit a date a field holds breaks. The bounds are compared at the
 * field's precision: to the smallest unit the field shows when it has a time,
 * where a latest date without a time of day covers its whole day, by the day
 * when it has none, by the whole period when it picks weeks, months, quarters
 * or years. A field with only a time compares the time of day of both bounds,
 * where a latest time at midnight still covers the whole day, and of the
 * disabled dates, and ignores their days.
 *
 * @param layout - The sections and literals of the field
 * @param date - The date the field holds
 * @param minDate - The earliest date allowed
 * @param maxDate - The latest date allowed
 * @param disabledDates - The dates that cannot be picked
 * @returns `'minDate'`, `'maxDate'` or `'disabledDate'`, or `null` for a date within the limits
 */
export const getDateLimitError = (layout: DateSection[], date: Date, minDate: Date | null, maxDate: Date | null, disabledDates?: DisabledDate | DisabledDate[]): DateLimitError => {
  const period = getLayoutPeriod(layout)
  const timed = layout.some(section => section.type === 'hour')
  const timeOnly = timed && !period && !layout.some(section => section.type === 'day')
  const min = getDateWithin(layout, minDate)
  const max = timed ? getInclusiveMax(timeOnly ? getDateWithin(layout, maxDate) : maxDate) : maxDate

  if (min && date < min) {
    return 'minDate'
  }

  if (max && date > max) {
    return 'maxDate'
  }

  if (timeOnly ? isTimeDisabled(layout, date, disabledDates) : isCellDisabled(date, period ?? 'days', minDate, maxDate, disabledDates)) {
    return 'disabledDate'
  }

  return null
}

/**
 * Names the limit the day of a field breaks while its time is unfinished, for
 * no time of that day could bring it within the limits.
 *
 * @param sections - The sections and literals of the field
 * @param minDate - The earliest date allowed
 * @param maxDate - The latest date allowed
 * @returns `'minDate'` or `'maxDate'`, or `null` for a day within the limits and while the date part is unfinished
 */
export const getDayLimitError = (sections: DateSection[], minDate: Date | null, maxDate: Date | null): DateLimitError => {
  const { day } = getTimeEntry(sections)

  return day && getDateLimitError(sections.filter(isDateSection), day, minDate, maxDate)
}

/**
 * Tells whether a field with the given layout can hold a date: the date is
 * first brought into the layout and then checked against the limits the way
 * `getDateLimitError` checks them.
 *
 * @param layout - The sections and literals of the field
 * @param date - The date to check
 * @param minDate - The earliest date allowed
 * @param maxDate - The latest date allowed
 * @param disabledDates - The dates that cannot be picked
 * @returns `true` for a selectable date and for no date at all, `false` for an invalid date
 */
export const isDateSelectableWithin = (layout: DateSection[], date: Date | null, minDate: Date | null, maxDate: Date | null, disabledDates?: DisabledDate | DisabledDate[]): boolean => {
  if (date === null) {
    return true
  }

  const normalized = getDateWithin(layout, date)

  return normalized !== null && getDateLimitError(layout, normalized, minDate, maxDate, disabledDates) === null
}
