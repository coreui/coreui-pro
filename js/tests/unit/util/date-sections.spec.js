import { onTestFinished, vi } from 'vitest'
import { cdp } from 'vitest/browser'
import {
  applyDigitToSection,
  applyLetterToSection,
  constrainDateTime,
  convertValue,
  formatDateWithin,
  formatSections,
  formatSectionValue,
  getDateFromSections,
  getDateOfISOWeek,
  getDateLimitError,
  getDateLimitMessage,
  getDateTimeSectionsFromLocale,
  getDaysInMonth,
  getDateWithin,
  getDayLimitError,
  getDaySectionMax,
  getFormatMonthNames,
  getFullYearFromSection,
  getHourCycle,
  getInclusiveMax,
  getIncrementedSectionValue,
  getISOWeeksInYear,
  getLayoutPeriod,
  getLayoutYear,
  getPickerFormat,
  getReferenceToday,
  getSectionBounds,
  getSectionLayout,
  getSectionMax,
  getSectionsFromFormat,
  getSectionsFromLocale,
  getSectionsFromPaste,
  getSectionsFromString,
  getSectionValueText,
  getTimeEntry,
  getTimeFromSections,
  getTimeSectionsFromLocale,
  getValueYear,
  getWeekLabel,
  getWeekSectionMax,
  getWeekSectionsFromLocale,
  hasShortcutModifier,
  isBeforeYearOne,
  isDateSelectableWithin,
  isEditableSection,
  isImpossibleDate,
  isTypedKey,
  setSectionsFromDate,
  setSectionsFromTime,
  setSectionYears,
  settleSections
} from '../../../src/util/date-sections.js'
import { getISOWeekNumberAndYear } from '../../../src/util/calendar.js'

describe('Date Sections Utilities', () => {
  describe('isEditableSection', () => {
    it('should tell an editable section from a literal', () => {
      const [day, literal] = getSectionsFromFormat('dd.MM.yyyy', 'en-US')

      expect(isEditableSection(day)).toBe(true)
      expect(isEditableSection(literal)).toBe(false)
    })
  })

  describe('getSectionBounds', () => {
    it('should return bounds for day', () => {
      expect(getSectionBounds({ type: 'day' })).toEqual({ min: 1, max: 31 })
    })

    it('should return bounds for month', () => {
      expect(getSectionBounds({ type: 'month' })).toEqual({ min: 1, max: 12 })
    })

    it('should return bounds for year', () => {
      expect(getSectionBounds({ type: 'year' })).toEqual({ min: 1, max: 9999 })
      expect(getSectionBounds({ type: 'year', length: 4 })).toEqual({ min: 1, max: 9999 })
    })

    it('should let a two-digit year be 0', () => {
      expect(getSectionBounds({ type: 'year', length: 2 })).toEqual({ min: 0, max: 9999 })
    })

    it('should return cycle-dependent bounds for hour', () => {
      expect(getSectionBounds({ type: 'hour', cycle: 'h23' })).toEqual({ min: 0, max: 23 })
      expect(getSectionBounds({ type: 'hour', cycle: 'h12' })).toEqual({ min: 1, max: 12 })
    })

    it('should return bounds for minute, second and meridiem', () => {
      expect(getSectionBounds({ type: 'minute' })).toEqual({ min: 0, max: 59 })
      expect(getSectionBounds({ type: 'second' })).toEqual({ min: 0, max: 59 })
      expect(getSectionBounds({ type: 'meridiem' })).toEqual({ min: 1, max: 2 })
    })

    it('should return bounds for week and quarter', () => {
      expect(getSectionBounds({ type: 'week' })).toEqual({ min: 1, max: 53 })
      expect(getSectionBounds({ type: 'quarter' })).toEqual({ min: 1, max: 4 })
    })
  })

  describe('getSectionsFromFormat', () => {
    it('should parse date-fns/Unicode-style tokens', () => {
      const sections = getSectionsFromFormat('dd.MM.yyyy')

      expect(sections.map(section => section.type)).toEqual(['day', 'literal', 'month', 'literal', 'year'])
      expect(sections[1].value).toBe('.')
      expect(sections[4].length).toBe(4)
    })

    it('should parse dayjs/moment-style tokens', () => {
      const sections = getSectionsFromFormat('YYYY-MM-DD')

      expect(sections.map(section => section.type)).toEqual(['year', 'literal', 'month', 'literal', 'day'])
      expect(sections[1].value).toBe('-')
      expect(sections[0].length).toBe(4)
    })

    it('should parse two-digit year tokens', () => {
      const sections = getSectionsFromFormat('d.M.yy')

      expect(sections[0].padded).toBe(false)
      expect(sections[2].padded).toBe(false)
      expect(sections[4].length).toBe(2)
    })

    it('should keep unknown characters as literals', () => {
      const sections = getSectionsFromFormat('dd/MM/yyyy r.')

      expect(sections[sections.length - 1]).toEqual({ type: 'literal', value: ' r.' })
    })

    it('should create text month sections with localized names', () => {
      const long = getSectionsFromFormat('DD MMMM YYYY', 'en-US')[2]

      expect(long.type).toBe('month')
      expect(long.names[0]).toBe('January')
      expect(long.placeholder).toBe('MMMM')

      const short = getSectionsFromFormat('DD MMM YYYY', 'en-US')[2]

      expect(short.names[0]).toBe('Jan')
      expect(short.placeholder).toBe('MMM')
    })

    it('should use the grammatical form of a date context', () => {
      const section = getSectionsFromFormat('DD MMMM YYYY', 'pl-PL')[2]

      expect(section.names[6]).toBe('lipca')
    })

    it('should accept custom month names', () => {
      const names = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień']
      const section = getSectionsFromFormat('DD MMMM YYYY', 'pl-PL', names)[2]

      expect(section.names[6]).toBe('lipiec')
    })

    it('should parse 23-hour cycle time tokens', () => {
      const sections = getSectionsFromFormat('HH:mm:ss')

      expect(sections.map(section => section.type)).toEqual(['hour', 'literal', 'minute', 'literal', 'second'])
      expect(sections[0].cycle).toBe('h23')
      expect(sections[0].placeholder).toBe('HH')
      expect(sections[2].placeholder).toBe('mm')
    })

    it('should parse 12-hour cycle tokens with a meridiem section', () => {
      const sections = getSectionsFromFormat('hh:mm A', 'en-US')

      expect(sections.map(section => section.type)).toEqual(['hour', 'literal', 'minute', 'literal', 'meridiem'])
      expect(sections[0].cycle).toBe('h12')
      expect(sections[4].names).toEqual(['AM', 'PM'])
    })

    it('should parse combined date and time formats', () => {
      const sections = getSectionsFromFormat('dd.MM.yyyy HH:mm')

      expect(sections.filter(section => section.type !== 'literal').map(section => section.type))
        .toEqual(['day', 'month', 'year', 'hour', 'minute'])
    })

    it('should parse week tokens and keep the uppercase W as a literal', () => {
      const sections = getSectionsFromFormat('yyyy-Www')

      expect(sections.map(section => section.type)).toEqual(['year', 'literal', 'week'])
      expect(sections[1].value).toBe('-W')
      expect(sections[2].padded).toBe(true)
    })

    it('should parse numeric quarter tokens', () => {
      const sections = getSectionsFromFormat('q yyyy')

      expect(sections.map(section => section.type)).toEqual(['quarter', 'literal', 'year'])
      expect(sections[0].names).toBeUndefined()
      expect(sections[0].padded).toBe(false)
    })

    it('should create text quarter sections with names', () => {
      const section = getSectionsFromFormat('QQQ yyyy')[0]

      expect(section.type).toBe('quarter')
      expect(section.names).toEqual(['Q1', 'Q2', 'Q3', 'Q4'])
      expect(section.placeholder).toBe('QQQ')
    })

    it('should keep quoted text as a literal even when it contains token letters', () => {
      const sections = getSectionsFromFormat('\'Tydzień\' ww, yyyy')

      expect(sections.map(section => section.type)).toEqual(['literal', 'week', 'literal', 'year'])
      expect(sections[0].value).toBe('Tydzień ')
      expect(sections[2].value).toBe(', ')
    })

    it('should unescape doubled quotes inside and outside quoted text', () => {
      expect(getSectionsFromFormat('d\'\'M')[1].value).toBe('\'')
      expect(getSectionsFromFormat('\'It\'\'s\' d')[0].value).toBe('It\'s ')
    })
  })

  describe('getWeekLabel', () => {
    it('should return the capitalized localized week label', () => {
      expect(getWeekLabel('en-US')).toBe('Week')
      expect(getWeekLabel('pl-PL')).toBe('Tydzień')
    })
  })

  describe('getWeekSectionsFromLocale', () => {
    it('should mirror the native week input presentation', () => {
      const sections = setSectionsFromDate(getWeekSectionsFromLocale('en-US'), new Date(2026, 6, 14))

      expect(sections.map(section => section.type)).toEqual(['literal', 'week', 'literal', 'year'])
      expect(formatSections(sections)).toBe('Week 29, 2026')
    })
  })

  describe('applyLetterToSection', () => {
    const section = getSectionsFromFormat('MMMM', 'en-US')[0]

    it('should return null for numeric sections', () => {
      expect(applyLetterToSection({ type: 'month', length: 2 }, '', 'm')).toBeNull()
    })

    it('should select the first matching month for an ambiguous prefix', () => {
      expect(applyLetterToSection(section, '', 'm')).toEqual({ draft: 'm', value: 3, completed: false })
      expect(applyLetterToSection(section, 'm', 'a')).toEqual({ draft: 'ma', value: 3, completed: false })
    })

    it('should switch to the unique match and complete', () => {
      expect(applyLetterToSection(section, 'ma', 'y')).toEqual({ draft: 'may', value: 5, completed: true })
      expect(applyLetterToSection(section, 'ju', 'n')).toEqual({ draft: 'jun', value: 6, completed: true })
    })

    it('should restart the draft when nothing matches', () => {
      expect(applyLetterToSection(section, 'ma', 'j')).toEqual({ draft: 'j', value: 1, completed: false })
    })

    it('should return null when the letter matches no month', () => {
      expect(applyLetterToSection(section, '', 'x')).toBeNull()
    })
  })

  describe('getFormatMonthNames', () => {
    it('should list the month names in the form used inside a date', () => {
      expect(getFormatMonthNames('pl-PL', 'long')[6]).toBe('lipca')
    })

    it('should list Gregorian month names for a calendar without Gregorian months', () => {
      expect(getFormatMonthNames('fa-IR', 'long')[0]).toMatch(/^ژانویه/)
    })
  })

  describe('getSectionsFromLocale', () => {
    it('should derive month-first sections for en-US', () => {
      const sections = getSectionsFromLocale('en-US')

      expect(sections.map(section => section.type)).toEqual(['month', 'literal', 'day', 'literal', 'year'])
    })

    it('should lay out the Gregorian fields for a calendar with other months or eras', () => {
      expect(getSectionsFromLocale('zh-CN-u-ca-chinese').map(section => section.type)).toEqual(['year', 'literal', 'month', 'literal', 'day'])
      expect(formatSections(setSectionsFromDate(getSectionsFromLocale('ja-JP-u-ca-japanese'), new Date(2026, 8, 1)))).toBe('2026/09/01')
      expect(formatSections(setSectionsFromDate(getSectionsFromLocale('zh-TW-u-ca-roc'), new Date(2026, 8, 1)))).toBe('2026/09/01')
    })

    it('should derive day-first sections for pl-PL', () => {
      const sections = getSectionsFromLocale('pl-PL')

      expect(sections.map(section => section.type)).toEqual(['day', 'literal', 'month', 'literal', 'year'])
    })
  })

  describe('getTimeSectionsFromLocale', () => {
    it('should derive a 12-hour layout with a meridiem section for en-US', () => {
      const sections = getTimeSectionsFromLocale('en-US')
      const editable = sections.filter(section => section.type !== 'literal')

      expect(editable.map(section => section.type)).toEqual(['hour', 'minute', 'meridiem'])
      expect(editable[0].cycle).toBe('h12')
    })

    it('should derive a 23-hour layout for pl-PL', () => {
      const sections = getTimeSectionsFromLocale('pl-PL')
      const editable = sections.filter(section => section.type !== 'literal')

      expect(editable.map(section => section.type)).toEqual(['hour', 'minute'])
      expect(editable[0].cycle).toBe('h23')
    })

    it('should include a seconds section on demand', () => {
      const sections = getTimeSectionsFromLocale('pl-PL', true)

      expect(sections.filter(section => section.type !== 'literal').map(section => section.type))
        .toEqual(['hour', 'minute', 'second'])
    })
  })

  describe('getDateTimeSectionsFromLocale', () => {
    it('should derive date and time sections', () => {
      const types = getDateTimeSectionsFromLocale('pl-PL')
        .filter(section => section.type !== 'literal')
        .map(section => section.type)

      expect(types).toEqual(['day', 'month', 'year', 'hour', 'minute'])
    })
  })

  describe('getPickerFormat', () => {
    it('should keep an explicit format', () => {
      expect(getPickerFormat('dd.MM.yyyy', 'month')).toEqual('dd.MM.yyyy')
    })

    it('should treat an empty or unset format as none', () => {
      expect(getPickerFormat('', 'month')).toEqual('MM/yyyy')
      expect(getPickerFormat(undefined, 'month')).toEqual('MM/yyyy')
      expect(getPickerFormat(undefined)).toBeNull()
    })

    it('should give every selection type but day a mask of its own granularity', () => {
      expect(getPickerFormat(null, 'day')).toBeNull()
      expect(getPickerFormat(null, 'month')).toEqual('MM/yyyy')
      expect(getPickerFormat(null, 'quarter')).toEqual('QQQ yyyy')
      expect(getPickerFormat(null, 'year')).toEqual('yyyy')
      expect(getPickerFormat(null, 'week')).toEqual(getWeekSectionsFromLocale)
    })
  })

  describe('getSectionLayout', () => {
    it('should call a format function with the locale', () => {
      const format = jasmine.createSpy('format').and.returnValue([])

      expect(getSectionLayout(format, 'en-US')).toEqual([])
      expect(format).toHaveBeenCalledWith('en-US')
    })

    it('should parse a format string', () => {
      expect(getSectionLayout('dd.MM.yyyy', 'en-US').map(section => section.type))
        .toEqual(['day', 'literal', 'month', 'literal', 'year'])
    })

    it('should fall back to the locale', () => {
      expect(getSectionLayout(null, 'en-US').map(section => section.type))
        .toEqual(['month', 'literal', 'day', 'literal', 'year'])
      expect(getSectionLayout(undefined, 'en-US')).toEqual(getSectionLayout(null, 'en-US'))
    })

    it('should fall back to the locale date and time when the time is included', () => {
      const types = layout => layout.filter(section => section.type !== 'literal').map(section => section.type)

      expect(types(getSectionLayout(null, 'en-GB', null, true))).toEqual(['day', 'month', 'year', 'hour', 'minute', 'second'])
      expect(types(getSectionLayout(null, 'en-GB', null, { seconds: false }))).toEqual(['day', 'month', 'year', 'hour', 'minute'])
    })
  })

  describe('the year of a layout without a year section', () => {
    const layout = getSectionLayout('MM/dd', 'en-US', null, false, 2027)
    const values = sections => sections.filter(isEditableSection).map(section => section.value)
    const fill = (sections, ...numbers) => sections.map(section => (isEditableSection(section) ? { ...section, value: numbers.shift() ?? null } : section))

    it('should read the year of the value before the reference year', () => {
      const filled = setSectionsFromDate(layout, new Date(1990, 4, 17))

      expect([getLayoutYear(layout), getValueYear(layout)]).toEqual([2027, undefined])
      expect([getLayoutYear(filled), getValueYear(filled)]).toEqual([1990, 1990])
      expect(getLayoutYear(getSectionLayout('MM/dd', 'en-US'))).toBeNull()
      expect(getValueYear(setSectionsFromDate(getSectionLayout('MM/dd/yyyy', 'en-US'), new Date(1990, 4, 17)))).toBeUndefined()
    })

    it('should read the year section of a layout that has one', () => {
      expect(getLayoutYear(setSectionsFromDate(getSectionLayout('MM/dd/yy', 'en-US', null, false, 2000), new Date(2027, 4, 17)))).toEqual(2027)
    })

    it('should write one of the years and keep the values', () => {
      const next = setSectionYears(setSectionsFromDate(layout, new Date(1990, 4, 17)), { referenceYear: 2000 })

      expect([getValueYear(next), values(next)]).toEqual([1990, [5, 17]])
      expect(getLayoutYear(setSectionYears(next, { valueYear: undefined }))).toEqual(2000)
    })

    it('should give today in a year, with 29 February as 1 March in a common year', () => {
      vi.useFakeTimers({ now: new Date(2028, 1, 29, 10, 30), toFake: ['Date'] })
      onTestFinished(() => vi.useRealTimers())

      expect(getReferenceToday()).toEqual(new Date(2028, 1, 29, 10, 30))
      expect(getReferenceToday(2024)).toEqual(new Date(2024, 1, 29, 10, 30))
      expect(getReferenceToday(2027)).toEqual(new Date(2027, 2, 1, 10, 30))
    })

    it('should bound a section by the year', () => {
      const february = fill(layout, 2, null)
      const [week] = getSectionLayout('ww', 'en-US', null, false, 2027)

      expect([getSectionMax(february, february[2]), getSectionMax([week], week), getSectionMax(february, february[0])]).toEqual([28, 52, 12])
    })

    it('should store the year of a finished entry, also an impossible one, and forget the year of an emptied one', () => {
      const settled = settleSections(fill(layout, 2, 29))

      expect([values(settled), getValueYear(settled)]).toEqual([[2, 29], 2027])
      expect(getValueYear(settleSections(fill(layout, 2, null)))).toBeUndefined()
      expect(getValueYear(settleSections(fill(settled, 2, null)))).toEqual(2027)
      expect(getValueYear(settleSections(fill(settled, null, null)))).toBeUndefined()
    })

    it('should leave an entry with a year section as it is', () => {
      const dated = fill(getSectionsFromFormat('MM/dd/yyyy'), 2, 31, 2026)

      expect(settleSections(dated)).toBe(dated)
    })

    it('should tell a finished entry of a date that does not exist', () => {
      const dated = getSectionsFromFormat('MM/dd/yyyy')
      const weeks = getSectionsFromFormat('yyyy-ww')

      expect([[4, 31, 2026], [2, 29, 2026], [2, 29, 2024], [4, 31, null], [4, 0, 2026], [4, 30, 2026], [null, null, null]]
        .map(numbers => isImpossibleDate(fill(dated, ...numbers)))).toEqual([true, true, false, false, false, false, false])
      expect([isImpossibleDate(fill(weeks, 2025, 53)), isImpossibleDate(fill(weeks, 2026, 53))]).toEqual([true, false])
      expect([isImpossibleDate(fill(layout, 2, 29)), isImpossibleDate(fill(setSectionYears(layout, { valueYear: 2024 }), 2, 29))]).toEqual([true, false])
    })

    it('should tell a date that does not exist also while the time is empty, and never in a time layout', () => {
      const timed = getSectionsFromFormat('MM/dd/yyyy HH:mm')

      expect([[4, 31, 2026, null, null], [4, 31, 2026, 10, 30], [4, 30, 2026, null, null], [4, 31, null, 10, 30]]
        .map(numbers => isImpossibleDate(fill(timed, ...numbers)))).toEqual([true, true, false, false])
      expect([[null, null], [10, 30]].map(numbers => isImpossibleDate(fill(getSectionsFromFormat('HH:mm'), ...numbers)))).toEqual([false, false])
    })

    it.each([
      ['Europe/Warsaw', [3, 29, 2026, 1, 59], [3, 29, 2026, 2, 30], [3, 29, 2026, 3, 0]],
      ['America/Santiago', [9, 5, 2026, 23, 59], [9, 6, 2026, 0, 0], [9, 6, 2026, 1, 0]],
      ['Australia/Lord_Howe', [10, 4, 2026, 1, 59], [10, 4, 2026, 2, 15], [10, 4, 2026, 2, 30]]
    ])('should give no date for a time the clocks skip in %s, and keep the day', async (timezoneId, before, skipped, after) => {
      await cdp().send('Emulation.setTimezoneOverride', { timezoneId })
      onTestFinished(() => cdp().send('Emulation.setTimezoneOverride', { timezoneId: '' }))

      const timed = getSectionsFromFormat('MM/dd/yyyy HH:mm')
      const entries = [before, skipped, after].map(numbers => fill(timed, ...numbers))
      const [month, day, year] = skipped

      expect(entries.map(entry => getDateFromSections(entry) === null)).toEqual([false, true, false])
      expect(entries.map(entry => isImpossibleDate(entry))).toEqual([false, true, false])
      expect(getTimeEntry(entries[1])).toMatchObject({ day: expect.any(Date), isDayImpossible: false })
      expect(getDateFromSections(fill(getSectionsFromFormat('MM/dd/yyyy'), month, day, year))?.getDate()).toEqual(day)
      expect(isImpossibleDate(fill(getSectionsFromFormat('HH:mm'), ...skipped.slice(3)))).toBeFalse()
    })

    it('should read the time next to any date part', () => {
      const timed = getSectionsFromFormat('MM/dd/yyyy hh:mm a')
      const read = (...numbers) => getTimeFromSections(fill(timed, ...numbers))

      expect([read(2, 31, 2026, 2, 30, 2), read(null, null, null, 2, 30, 2), read(2, 28, 2026, 2, null, 2)])
        .toEqual([new Date(1970, 0, 1, 14, 30), new Date(1970, 0, 1, 14, 30), new Date(1970, 0, 1, 14)])
      expect([read(2, 28, 2026, null, 15), read(2, 28, 2026, null, null, 2), read(2, 28, 2026)])
        .toEqual([new Date(1970, 0, 1, 0, 15), new Date(1970, 0, 1, 12), null])
      expect(getTimeFromSections(getSectionsFromFormat('MM/dd'))).toBeNull()
    })

    it('should read an hour without AM/PM in the only period that offers it', () => {
      const typed = hour => fill(getSectionsFromFormat('hh:mm a'), hour)
      const read = (hour, hours) => getTimeFromSections(typed(hour), hours).getHours()

      expect([read(2), read(2, null), read(2, [9, 14]), read(2, [2, 14]), read(2, [9]), read(12, [12]), read(12, [0, 12])]).toEqual([2, 2, 14, 2, 2, 12, 0])
      expect(read(2, hour => hour > 8)).toEqual(14)
    })

    it('should read an unfinished entry as its day and the parts of its time', () => {
      const timed = getSectionsFromFormat('MM/dd/yyyy hh:mm a')
      const read = (...numbers) => getTimeEntry(fill(timed, ...numbers))
      const empty = { hours: null, isDayImpossible: false, meridiem: null, minutes: null, seconds: null }

      expect(read(2, 15, 2026)).toEqual({ ...empty, day: new Date(2026, 1, 15), isDayStarted: true })
      expect(read(2, 15, null, 4, null, 2)).toEqual({ ...empty, day: null, hours: 4, isDayStarted: true, meridiem: 'pm' })
      expect(read(2, 31, 2026)).toEqual({ ...empty, day: null, isDayImpossible: true, isDayStarted: true })
      expect(read(null, null, null, null, 0, 1)).toEqual({ ...empty, day: null, isDayStarted: false, meridiem: 'am', minutes: 0 })
      expect(getTimeEntry(fill(getSectionsFromFormat('HH:mm:ss'), 4, null, 30))).toEqual({ ...empty, day: null, hours: 4, isDayStarted: false, seconds: 30 })
      expect(getTimeEntry(fill(getSectionsFromFormat('MM/dd HH:mm', 'en-US').map(section => ({ ...section, referenceYear: 2028 })), 2, 29)).day).toEqual(new Date(2028, 1, 29))
    })

    it('should fill the time and leave the date part', () => {
      const timed = fill(getSectionsFromFormat('MM/dd/yyyy hh:mm a'), 2, 15)
      const next = setSectionsFromTime(timed, new Date(1970, 0, 1, 16, 5))

      expect(next.filter(({ type }) => type !== 'literal').map(({ value }) => value)).toEqual([2, 15, null, 4, 5, 2])
      expect(timed.filter(({ type }) => type !== 'literal').map(({ value }) => value)).toEqual([2, 15, null, null, null, null])
      expect(getValueYear(setSectionsFromTime(getSectionsFromFormat('HH:mm MM/dd'), new Date(1970, 0, 1, 16)))).toBeUndefined()
    })

    it('should name the limit a finished day breaks before its time', () => {
      const timed = getSectionsFromFormat('MM/dd/yyyy HH:mm')
      const read = (min, max, ...numbers) => getDayLimitError(fill(timed, ...numbers), min, max)

      expect([
        read(new Date(2026, 1, 16), null, 2, 15, 2026), read(new Date(2026, 1, 15, 10, 30), null, 2, 15, 2026),
        read(null, new Date(2026, 1, 14, 23), 2, 15, 2026), read(null, new Date(2026, 1, 15), 2, 15, 2026),
        read(new Date(2027, 0, 1), null, 2, 15), read(new Date(2027, 0, 1), null)
      ]).toEqual(['minDate', null, 'maxDate', null, null, null])
    })

    it('should take the year pasted text has, and that of a date from the parser', () => {
      const filled = setSectionsFromDate(layout, new Date(1990, 4, 17))

      expect(getValueYear(getSectionsFromPaste('05/18', filled, 'en-US'))).toEqual(1990)
      expect(getValueYear(getSectionsFromPaste('05/18/1985', filled, 'en-US'))).toEqual(1985)
      expect(getValueYear(getSectionsFromPaste('01/10 14:30', filled, 'en-US'))).toEqual(1990)
      expect(getValueYear(getSectionsFromPaste('any', filled, 'en-US', () => new Date(2026, 4, 18)))).toEqual(2026)
      expect(getSectionsFromPaste('any', filled, 'en-US')).toBeNull()
    })

    it('should keep the year of a pasted text whose time zone moves the date into the next or the previous year', async () => {
      await cdp().send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Warsaw' })
      onTestFinished(() => cdp().send('Emulation.setTimezoneOverride', { timezoneId: '' }))

      const read = (format, text) => getDateFromSections(getSectionsFromPaste(text, setSectionYears(getSectionsFromFormat(format), { referenceYear: 2025 }), 'en-US'))

      expect(read('ww', '2020-12-31T23:30:00Z')).toEqual(new Date(2020, 11, 28))
      expect(read('MM/dd', '2020-12-31T23:30:00Z')).toEqual(new Date(2021, 0, 1))
      expect(read('MM/dd', '2021-01-01T00:30:00+05:00')).toEqual(new Date(2020, 11, 31))
      expect(read('MM/dd', '12/10 14:30 +0100')).toEqual(new Date(2025, 11, 10))
    })
  })

  describe('getHourCycle', () => {
    it('should read the hour cycle of a layout', () => {
      expect(getHourCycle(getSectionsFromFormat('hh:mm a', 'en-US'))).toBe('h12')
      expect(getHourCycle(getSectionsFromFormat('HH:mm', 'en-US'))).toBe('h23')
      expect(getHourCycle(getSectionsFromFormat('dd.MM.yyyy hh:mm a', 'en-US'))).toBe('h12')
    })

    it('should return undefined for a layout without hours', () => {
      expect(getHourCycle(getSectionsFromFormat('dd.MM.yyyy', 'en-US'))).toBeUndefined()
    })
  })

  describe('hasShortcutModifier', () => {
    it('should tell a key press with Alt, Control or Meta from one without', () => {
      const press = (modifiers = {}) => ({
        altKey: false, ctrlKey: false, metaKey: false, ...modifiers
      })

      expect(hasShortcutModifier(press())).toBeFalse()
      expect(hasShortcutModifier(press({ altKey: true }))).toBeTrue()
      expect(hasShortcutModifier(press({ ctrlKey: true }))).toBeTrue()
      expect(hasShortcutModifier(press({ metaKey: true }))).toBeTrue()
    })
  })

  describe('isTypedKey', () => {
    const press = (key, modifiers = {}) => ({
      key, altKey: false, ctrlKey: false, metaKey: false, ...modifiers
    })

    it('should type one character without a modifier', () => {
      expect(isTypedKey(press('4'))).toBeTrue()
      expect(isTypedKey(press('j'))).toBeTrue()
      expect(isTypedKey(press('ArrowUp'))).toBeFalse()
    })

    it('should leave a character with Control or Meta to the browser', () => {
      expect(isTypedKey(press('4', { ctrlKey: true }))).toBeFalse()
      expect(isTypedKey(press('c', { metaKey: true }))).toBeFalse()
    })

    it('should leave any character with Alt to the browser', () => {
      for (const key of ['1', 'F', 'ф', '-', '!', '¡']) {
        expect(isTypedKey(press(key, { altKey: true }))).toBeFalse()
      }
    })

    it('should type nothing for a key event without a key', () => {
      expect(isTypedKey(new Event('keydown'))).toBeFalse()
    })
  })

  describe('applyDigitToSection', () => {
    it('should complete a month section when the digit is unambiguous', () => {
      expect(applyDigitToSection({ type: 'month', length: 2 }, '', '2'))
        .toEqual({ draft: '2', value: 2, completed: true })
    })

    it('should wait for a second digit when ambiguous', () => {
      expect(applyDigitToSection({ type: 'month', length: 2 }, '', '1'))
        .toEqual({ draft: '1', value: 1, completed: false })

      expect(applyDigitToSection({ type: 'month', length: 2 }, '1', '2'))
        .toEqual({ draft: '12', value: 12, completed: true })
    })

    it('should restart the section when the value would exceed the bounds', () => {
      expect(applyDigitToSection({ type: 'month', length: 2 }, '1', '3'))
        .toEqual({ draft: '3', value: 3, completed: true })

      expect(applyDigitToSection({ type: 'day', length: 2 }, '3', '9'))
        .toEqual({ draft: '9', value: 9, completed: true })
    })

    it('should complete a day section at two digits', () => {
      expect(applyDigitToSection({ type: 'day', length: 2 }, '3', '1'))
        .toEqual({ draft: '31', value: 31, completed: true })
    })

    it('should complete a year section at its full length', () => {
      expect(applyDigitToSection({ type: 'year', length: 4 }, '202', '6'))
        .toEqual({ draft: '2026', value: 2026, completed: true })

      expect(applyDigitToSection({ type: 'year', length: 4 }, '20', '2').completed).toBeFalse()
    })

    it('should ignore a digit that cannot start a value', () => {
      const meridiem = { type: 'meridiem', length: 2 }
      const quarter = { type: 'quarter', length: 1 }

      expect(applyDigitToSection(meridiem, '', '3')).toBeNull()
      expect(applyDigitToSection(meridiem, '', '0')).toBeNull()
      expect(applyDigitToSection(meridiem, '', '2')).toEqual({ draft: '2', value: 2, completed: true })
      expect(applyDigitToSection(quarter, '', '5')).toBeNull()
      expect(applyDigitToSection(quarter, '', '0')).toBeNull()
      expect(applyDigitToSection(quarter, '', '4')).toEqual({ draft: '4', value: 4, completed: true })
    })

    it('should start the value over when a digit follows typed letters', () => {
      expect(applyDigitToSection({ type: 'quarter', length: 1 }, 'q', '2')).toEqual({ draft: '2', value: 2, completed: true })
      expect(applyDigitToSection({ type: 'month', length: 2 }, 'j', '1')).toEqual({ draft: '1', value: 1, completed: false })
    })

    it('should keep a leading 0 where a second digit can follow', () => {
      expect(applyDigitToSection({ type: 'hour', length: 2, cycle: 'h12' }, '', '0')).toEqual({ draft: '0', value: 0, completed: false })
      expect(applyDigitToSection({ type: 'day', length: 2 }, '', '0')).toEqual({ draft: '0', value: 0, completed: false })
    })
  })

  describe('getIncrementedSectionValue', () => {
    it('should increment and decrement with wrapping', () => {
      expect(getIncrementedSectionValue({ type: 'month', value: 12 }, 1)).toBe(1)
      expect(getIncrementedSectionValue({ type: 'month', value: 1 }, -1)).toBe(12)
      expect(getIncrementedSectionValue({ type: 'day', value: 31 }, 1)).toBe(1)
    })

    it('should start empty sections at the boundary, except year at the current year', () => {
      expect(getIncrementedSectionValue({ type: 'day', value: null }, 1)).toBe(1)
      expect(getIncrementedSectionValue({ type: 'day', value: null }, -1)).toBe(31)
      expect(getIncrementedSectionValue({ type: 'month', value: null }, 1)).toBe(1)
      expect(getIncrementedSectionValue({ type: 'month', value: null }, -1)).toBe(12)
      expect(getIncrementedSectionValue({ type: 'year', value: null, length: 4 }, 1)).toBe(new Date().getFullYear())
      expect(getIncrementedSectionValue({ type: 'year', value: null, length: 4 }, -1)).toBe(new Date().getFullYear())
    })

    it('should wrap at a custom upper bound', () => {
      expect(getIncrementedSectionValue({ type: 'day', value: 28 }, 1, 28)).toBe(1)
    })

    it('should step a value above the upper bound down to it and up to the minimum', () => {
      expect([-1, 1].map(delta => getIncrementedSectionValue({ type: 'day', value: 31 }, delta, 28))).toEqual([28, 1])
    })

    it('should start an empty day at the custom upper bound when decrementing', () => {
      expect(getIncrementedSectionValue({ type: 'day', value: null }, -1, 28)).toBe(28)
    })

    it('should clamp year instead of wrapping', () => {
      expect(getIncrementedSectionValue({ type: 'year', value: 2026 }, 1)).toBe(2027)
      expect(getIncrementedSectionValue({ type: 'year', value: 9999 }, 1)).toBe(9999)
      expect(getIncrementedSectionValue({ type: 'year', value: 1 }, -1)).toBe(1)
    })

    it('should step a two-digit year from its full year', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      onTestFinished(() => vi.useRealTimers())
      vi.setSystemTime(new Date(2026, 11, 22))

      const step = (value, delta) => getIncrementedSectionValue({ type: 'year', length: 2, value }, delta)

      expect([step(99, 1), step(0, -1), step(76, 1), step(77, -1), step(26, 1), step(2026, 1)]).toEqual([2000, 1999, 2077, 1976, 2027, 2027])
    })
  })

  describe('getDaysInMonth', () => {
    it('should handle leap years', () => {
      expect(getDaysInMonth(2024, 2)).toBe(29)
      expect(getDaysInMonth(2023, 2)).toBe(28)
      expect(getDaysInMonth(2026, 4)).toBe(30)
      expect(getDaysInMonth(2026, 12)).toBe(31)
      expect(getDaysInMonth(0, 2)).toBe(29)
    })
  })

  describe('getDaySectionMax', () => {
    const layout = (month, year) => getSectionsFromFormat('dd.MM.yyyy').map(section => {
      if (section.type === 'month') {
        return { ...section, value: month }
      }

      if (section.type === 'year') {
        return { ...section, value: year }
      }

      return section
    })

    it('should return 31 while the month is unknown', () => {
      expect(getDaySectionMax(layout(null, null))).toBe(31)
      expect(getDaySectionMax(layout(null, 2026))).toBe(31)
    })

    it('should return the day count of the selected month', () => {
      expect(getDaySectionMax(layout(4, 2026))).toBe(30)
      expect(getDaySectionMax(layout(2, 2023))).toBe(28)
      expect(getDaySectionMax(layout(2, 2024))).toBe(29)
    })

    it('should allow 29 days in February while the year is unknown', () => {
      expect(getDaySectionMax(layout(2, null))).toBe(29)
    })

    it('should follow the current year, or the reference year, in a layout without a year', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      onTestFinished(() => vi.useRealTimers())

      const february = getSectionsFromFormat('MM/dd').map(section => (section.type === 'month' ? { ...section, value: 2 } : section))
      const max = year => {
        vi.setSystemTime(new Date(year, 5, 1))
        return getDaySectionMax(february)
      }

      expect([max(2026), max(2028), getDaySectionMax(setSectionYears(february, { referenceYear: 2025 }))]).toEqual([28, 29, 28])
    })
  })

  describe('getDateOfISOWeek', () => {
    it('should give the Monday of every week of the years 1 to 3000', () => {
      for (let year = 1; year <= 3000; year++) {
        for (let week = 1; week <= getISOWeeksInYear(year); week++) {
          const monday = getDateOfISOWeek(year, week)

          expect(monday.getDay()).toBe(1)
          expect(getISOWeekNumberAndYear(monday)).toEqual({ weekNumber: week, year })
        }
      }
    })
  })

  describe('getISOWeeksInYear', () => {
    it('should return 52 or 53 depending on the year', () => {
      expect(getISOWeeksInYear(2026)).toBe(53)
      expect(getISOWeeksInYear(2025)).toBe(52)
      expect(getISOWeeksInYear(2020)).toBe(53)
    })

    it('should stay in bounds for the partial years of a section being typed', () => {
      for (const year of [2, 20, 202]) {
        expect(getISOWeeksInYear(year)).toBeGreaterThanOrEqual(52)
        expect(getISOWeeksInYear(year)).toBeLessThanOrEqual(53)
      }
    })
  })

  describe('getWeekSectionMax', () => {
    const layout = year => getSectionsFromFormat('yyyy-Www').map(section => (section.type === 'year' ? { ...section, value: year } : section))

    it('should return 53 while the year is unknown', () => {
      expect(getWeekSectionMax(layout(null))).toBe(53)
    })

    it('should return the week count of the selected year', () => {
      expect(getWeekSectionMax(layout(2026))).toBe(53)
      expect(getWeekSectionMax(layout(2025))).toBe(52)
    })
  })

  describe('getFullYearFromSection', () => {
    it('should return null for empty sections', () => {
      expect(getFullYearFromSection({ type: 'year', length: 4, value: null })).toBeNull()
    })

    it('should expand two-digit years with smart century assignment', () => {
      const currentYear = new Date().getFullYear()

      expect(getFullYearFromSection({ type: 'year', length: 2, value: currentYear % 100 })).toBe(currentYear)
      expect(getFullYearFromSection({ type: 'year', length: 2, value: 99 })).toBe(1999)
    })

    it('should return four-digit years as-is', () => {
      expect(getFullYearFromSection({ type: 'year', length: 4, value: 2026 })).toBe(2026)
    })
  })

  describe('isBeforeYearOne', () => {
    const layout = getSectionsFromFormat('dd.MM.yyyy', 'en-US')
    const fill = (day, month, year) => layout.map(section => ({
      ...section, value: { day, month, year }[section.type] ?? section.value
    }))

    it('should tell a filled field whose year is below 1', () => {
      expect(isBeforeYearOne(fill(15, 6, 0))).toBeTrue()
    })

    it('should not tell a field with an empty or out-of-bounds section, or a year from 1', () => {
      expect(isBeforeYearOne(fill(null, 6, 0))).toBeFalse()
      expect(isBeforeYearOne(fill(0, 6, 0))).toBeFalse()
      expect(isBeforeYearOne(fill(15, 6, 1))).toBeFalse()
      expect(isBeforeYearOne(getSectionsFromFormat('HH:mm', 'en-US'))).toBeFalse()
    })
  })

  describe('getDateFromSections', () => {
    const sections = date => setSectionsFromDate(getSectionsFromFormat('dd.MM.yyyy'), date)

    it('should build a date from filled sections', () => {
      expect(getDateFromSections(sections(new Date(2026, 6, 14)))).toEqual(new Date(2026, 6, 14))
    })

    it('should return null while any section is empty', () => {
      const partial = sections(new Date(2026, 6, 14)).map(section => (section.type === 'day' ? { ...section, value: null } : section))

      expect(getDateFromSections(partial)).toBeNull()
    })

    it('should return null while a day, month or four-digit year is below its minimum', () => {
      for (const type of ['day', 'month', 'year']) {
        const below = sections(new Date(2026, 5, 15)).map(section => (section.type === type ? { ...section, value: 0 } : section))

        expect(getDateFromSections(below)).toBeNull()
      }
    })

    it('should return null while the hour of a 12-hour clock, a week or a quarter is 0, but not a 24-hour hour', () => {
      const zero = (format, type) => setSectionsFromDate(getSectionsFromFormat(format, 'en-US'), new Date(2026, 5, 15, 9, 5))
        .map(section => (section.type === type ? { ...section, value: 0 } : section))

      expect(getDateFromSections(zero('hh:mm A', 'hour'))).toBeNull()
      expect(getDateFromSections(zero('yyyy-Www', 'week'))).toBeNull()
      expect(getDateFromSections(zero('q yyyy', 'quarter'))).toBeNull()
      expect(getDateFromSections(zero('HH:mm', 'hour'))).toEqual(new Date(1970, 0, 1, 0, 5))
    })

    it('should build the date in the year of the value, then the reference year, then the current year', () => {
      const layout = (referenceYear, date) => setSectionsFromDate(getSectionLayout('MM/dd', 'en-US', null, false, referenceYear), date)
      const typed = sections => sections.map(section => ({ ...section, value: section.type === 'month' ? 2 : 14 }))

      expect(getDateFromSections(layout(2027, new Date(1990, 1, 14)))).toEqual(new Date(1990, 1, 14))
      expect(getDateFromSections(typed(layout(2027, null)))).toEqual(new Date(2027, 1, 14))
      expect(getDateFromSections(typed(layout(null, null)))).toEqual(new Date(new Date().getFullYear(), 1, 14))
    })

    it('should read a two-digit year of 00 as 2000', () => {
      const twoDigit = setSectionsFromDate(getSectionsFromFormat('dd.MM.yy'), new Date(2026, 5, 15))
        .map(section => (section.type === 'year' ? { ...section, value: 0 } : section))

      expect(getDateFromSections(twoDigit)).toEqual(new Date(2000, 5, 15))
    })

    it('should give no date for a day the month does not have', () => {
      const overflowing = sections(new Date(2026, 0, 31)).map(section => (section.type === 'month' ? { ...section, value: 2 } : section))

      expect(getDateFromSections(overflowing)).toBeNull()
    })

    it('should build a 1970-01-01 date from time-only sections', () => {
      const time = setSectionsFromDate(getSectionsFromFormat('HH:mm'), new Date(2026, 6, 14, 14, 30))

      expect(getDateFromSections(time)).toEqual(new Date(1970, 0, 1, 14, 30))
    })

    it('should convert the 12-hour cycle with the meridiem section', () => {
      const time = setSectionsFromDate(getSectionsFromFormat('hh:mm A', 'en-US'), new Date(2026, 6, 14, 14, 30))
      const editable = time.filter(section => section.type !== 'literal')

      expect(editable.map(section => section.value)).toEqual([2, 30, 2])
      expect(getDateFromSections(time)).toEqual(new Date(1970, 0, 1, 14, 30))
    })

    it('should build a full date-time from combined sections', () => {
      const combined = setSectionsFromDate(getSectionsFromFormat('dd.MM.yyyy HH:mm'), new Date(2026, 6, 14, 9, 5))

      expect(getDateFromSections(combined)).toEqual(new Date(2026, 6, 14, 9, 5))
    })

    it('should resolve a week section to the Monday of the ISO week', () => {
      const week = setSectionsFromDate(getSectionsFromFormat('yyyy-Www'), new Date(2026, 6, 14))

      expect(getDateFromSections(week)).toEqual(new Date(2026, 6, 13))
    })

    it('should give no date for a week the year does not have', () => {
      const week = getSectionsFromFormat('yyyy-Www').map(section => ({ ...section, value: section.type === 'year' ? 2025 : (section.type === 'week' ? 53 : section.value) }))

      expect(getDateFromSections(week)).toBeNull()
    })

    it('should resolve a quarter section to the first day of the quarter', () => {
      const quarter = setSectionsFromDate(getSectionsFromFormat('QQQ yyyy'), new Date(2026, 10, 15))

      expect(getDateFromSections(quarter)).toEqual(new Date(2026, 9, 1))
    })
  })

  describe('setSectionsFromDate', () => {
    it('should fill values from a date', () => {
      const sections = setSectionsFromDate(getSectionsFromFormat('dd.MM.yyyy'), new Date(2026, 6, 14))

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([14, 7, 2026])
    })

    it('should clear values when the date is null', () => {
      const sections = setSectionsFromDate(setSectionsFromDate(getSectionsFromFormat('dd.MM.yyyy'), new Date(2026, 6, 14)), null)

      expect(sections.filter(section => section.type !== 'literal').every(section => section.value === null)).toBeTrue()
    })

    it('should fill the ISO week number and week-numbering year in week layouts', () => {
      const sections = setSectionsFromDate(getSectionsFromFormat('yyyy-Www'), new Date(2027, 0, 1))

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([2026, 53])
    })

    it('should keep the calendar year in layouts without a week section', () => {
      const sections = setSectionsFromDate(getSectionsFromFormat('dd.MM.yyyy'), new Date(2027, 0, 1))

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([1, 1, 2027])
    })

    it('should fill the quarter from the date', () => {
      const sections = setSectionsFromDate(getSectionsFromFormat('QQQ yyyy'), new Date(2026, 10, 15))

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([4, 2026])
    })
  })

  describe('formatSectionValue', () => {
    it('should return the placeholder for empty sections', () => {
      expect(formatSectionValue({
        type: 'day', length: 2, padded: true, value: null
      }, 'DD')).toBe('DD')
    })

    it('should pad values in padded sections', () => {
      expect(formatSectionValue({
        type: 'day', length: 2, padded: true, value: 4
      })).toBe('04')
      expect(formatSectionValue({
        type: 'day', length: 2, padded: false, value: 4
      })).toBe('4')
    })

    it('should shorten years in two-digit sections', () => {
      expect(formatSectionValue({
        type: 'year', length: 2, padded: true, value: 2026
      })).toBe('26')
    })

    it('should format text month sections with the month name', () => {
      const section = getSectionsFromFormat('MMMM', 'en-US')[0]

      expect(formatSectionValue({ ...section, value: 7 })).toBe('July')
    })
  })

  describe('getSectionValueText', () => {
    it('should announce an empty section as Empty', () => {
      expect(getSectionValueText({
        type: 'day', length: 2, padded: true, value: null
      }, 'en-US')).toBe('Empty')
    })

    it('should announce a numeric month by its name in the locale', () => {
      const [month] = getSectionsFromFormat('MM', 'en-US')

      expect(getSectionValueText({ ...month, value: 9 }, 'en-US')).toBe('September')
      expect(getSectionValueText({ ...month, value: 7 }, 'pl-PL')).toBe('lipiec')
      expect(getSectionValueText({ ...month, value: 9 }, 'fa-IR')).toBe('سپتامبر')
    })

    it('should announce the leading zero of a month being typed as a number', () => {
      const [month] = getSectionsFromFormat('MM', 'en-US')

      expect(getSectionValueText({ ...month, value: 0 }, 'en-US')).toBe('0')
    })

    it('should announce a text section by the name of its value', () => {
      const [meridiem] = getSectionsFromFormat('a', 'en-US')

      expect(getSectionValueText({ ...meridiem, value: 2 }, 'en-US')).toBe('PM')
    })

    it('should announce a year in full and any other section by its number', () => {
      expect(getSectionValueText({
        type: 'year', length: 2, padded: true, value: 26
      }, 'en-US')).toBe('2026')
      expect(getSectionValueText({
        type: 'day', length: 2, padded: true, value: 4
      }, 'en-US')).toBe('4')
    })
  })

  describe('formatSections', () => {
    it('should serialize values and literals', () => {
      const sections = setSectionsFromDate(getSectionsFromFormat('dd.MM.yyyy'), new Date(2026, 6, 4))

      expect(formatSections(sections)).toBe('04.07.2026')
    })

    it('should serialize week layouts in the input type="week" wire format', () => {
      const sections = setSectionsFromDate(getSectionsFromFormat('yyyy-Www'), new Date(2026, 6, 14))

      expect(formatSections(sections)).toBe('2026-W29')
    })

    it('should serialize text quarter layouts with the quarter name', () => {
      const sections = setSectionsFromDate(getSectionsFromFormat('QQQ yyyy'), new Date(2026, 10, 15))

      expect(formatSections(sections)).toBe('Q4 2026')
    })
  })

  describe('getSectionsFromString', () => {
    const layout = getSectionsFromFormat('dd.MM.yyyy')

    it('should match digit groups to sections in order', () => {
      const sections = getSectionsFromString('14.07.2026', layout)

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([14, 7, 2026])
    })

    it('should read a two-digit year of 00', () => {
      const sections = getSectionsFromString('15.06.00', getSectionsFromFormat('dd.MM.yy'))

      expect(getDateFromSections(sections)).toEqual(new Date(2000, 5, 15))
    })

    it('should accept any separators', () => {
      const sections = getSectionsFromString('14/07/2026', layout)

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([14, 7, 2026])
    })

    it('should return null when the group count does not match', () => {
      expect(getSectionsFromString('14.07', layout)).toBeNull()
      expect(getSectionsFromString('not a date', layout)).toBeNull()
    })

    it('should return null when a value is out of bounds', () => {
      expect(getSectionsFromString('99.99.2026', layout)).toBeNull()
    })

    it('should return null when a section other than the year gets more than two digits', () => {
      expect(getSectionsFromString('0026-06-15', layout)).toBeNull()
      expect(getSectionsFromString('015.06.2026', layout)).toBeNull()
      expect(getSectionsFromString('15.006.2026', layout)).toBeNull()
    })

    it('should match month names in text month layouts', () => {
      const textLayout = getSectionsFromFormat('DD MMMM YYYY', 'en-US')
      const sections = getSectionsFromString('14 July 2026', textLayout)

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([14, 7, 2026])
    })

    it('should still accept numeric input in text month layouts', () => {
      const textLayout = getSectionsFromFormat('DD MMMM YYYY', 'en-US')
      const sections = getSectionsFromString('14.07.2026', textLayout)

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([14, 7, 2026])
    })

    it('should match time strings', () => {
      const sections = getSectionsFromString('14:30', getSectionsFromFormat('HH:mm'))

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([14, 30])
    })

    it('should match 12-hour time strings with a day period', () => {
      const sections = getSectionsFromString('2:30 PM', getSectionsFromFormat('hh:mm A', 'en-US'))

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([2, 30, 2])
    })

    it('should match week strings', () => {
      const sections = getSectionsFromString('2026-W29', getSectionsFromFormat('yyyy-Www'))

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([2026, 29])
    })

    it('should match quarter names in text quarter layouts', () => {
      const sections = getSectionsFromString('Q4 2026', getSectionsFromFormat('QQQ yyyy'))

      expect(sections.filter(section => section.type !== 'literal').map(section => section.value)).toEqual([4, 2026])
    })
  })

  describe('convertValue', () => {
    it('should return null for an empty value', () => {
      expect(convertValue(null, 'date', 'en-US')).toBeNull()
      expect(convertValue(undefined, 'time', 'en-US')).toBeNull()
    })

    it('should keep a valid date and drop an invalid one', () => {
      const date = new Date(2026, 6, 14, 9, 30)

      expect(convertValue(date, 'datetime', 'en-US')).toBe(date)
      expect(convertValue(new Date(Number.NaN), 'date', 'en-US')).toBeNull()
    })

    it('should read a date string without its time in a date field', () => {
      expect(convertValue('2026-07-14', 'date', 'en-US')).toEqual(new Date(2026, 6, 14))
      expect(convertValue('7/14/2026', 'date', 'en-US')).toEqual(new Date(2026, 6, 14))
    })

    it('should read the time with the date in a date and time field', () => {
      expect(convertValue('7/14/2026, 2:30:45 PM', 'datetime', 'en-US')).toEqual(new Date(2026, 6, 14, 14, 30, 45))
      expect(convertValue('14/07/2026, 14:30:45', 'datetime', 'en-GB')).toEqual(new Date(2026, 6, 14, 14, 30, 45))
      expect(convertValue('2026-07-14', 'datetime', 'en-US')).toEqual(new Date(2026, 6, 14))
    })

    it('should read a time-only string on 1 January 1970 in a time field only', () => {
      expect(convertValue('14:30', 'time', 'en-US')).toEqual(new Date(1970, 0, 1, 14, 30))
      expect(convertValue('2:05:09 pm', 'time', 'en-US')).toEqual(new Date(1970, 0, 1, 14, 5, 9))
      expect(convertValue('12:15 AM', 'time', 'en-US')).toEqual(new Date(1970, 0, 1, 0, 15))
      expect(convertValue('14:30', 'datetime', 'en-US')).toBeNull()
      expect(convertValue('14:30', 'date', 'en-US')).toBeNull()
    })

    it('should return null for a day its month does not have, in a date or a date and time field', () => {
      expect(convertValue('2022-02-30', 'date', 'en-US')).toBeNull()
      expect(convertValue('2/30/2022, 10:00:00 AM', 'datetime', 'en-US')).toBeNull()
      expect(convertValue('30.02.2022, 10:00:00', 'datetime', 'de-DE')).toBeNull()
    })

    it.each(['24:00', '23:60', '23:59:60', '13:30 pm', '13:30 AM'])('should return null for the time %j, which no clock shows', value => {
      expect(convertValue(value, 'time', 'en-US')).toBeNull()
    })

    it('should return null for a string no field can read', () => {
      expect(convertValue('garbage', 'date', 'en-US')).toBeNull()
      expect(convertValue('garbage', 'time', 'en-US')).toBeNull()
    })
  })

  describe('getDateWithin', () => {
    it('should drop the parts the layout has no section for', () => {
      expect(getDateWithin(getSectionsFromFormat('dd.MM.yyyy', 'en-US'), new Date(2026, 6, 14, 18, 5))).toEqual(new Date(2026, 6, 14))
      expect(getDateWithin(getSectionsFromFormat('MM/yyyy', 'en-US'), new Date(2026, 6, 14))).toEqual(new Date(2026, 6, 1))
      expect(getDateWithin(getSectionsFromFormat('dd.MM.yyyy HH:mm', 'en-US'), new Date(2026, 6, 14, 18, 5, 30))).toEqual(new Date(2026, 6, 14, 18, 5))
    })

    it('should return null for no date or an invalid one', () => {
      const layout = getSectionsFromFormat('dd.MM.yyyy', 'en-US')

      expect(getDateWithin(layout, null)).toBeNull()
      expect(getDateWithin(layout, new Date(Number.NaN))).toBeNull()
    })
  })

  describe('formatDateWithin', () => {
    it('should write a date the way the layout shows it', () => {
      expect(formatDateWithin(getSectionsFromFormat('dd.MM.yyyy', 'en-US'), new Date(2026, 6, 4))).toBe('04.07.2026')
      expect(formatDateWithin(getSectionsFromFormat('MMM yyyy', 'en-US'), new Date(2026, 6, 4))).toBe('Jul 2026')
    })

    it('should return an empty string without a date', () => {
      expect(formatDateWithin(getSectionsFromFormat('dd.MM.yyyy', 'en-US'), null)).toBe('')
    })
  })

  describe('getLayoutPeriod', () => {
    it('should name the period of a field without a day', () => {
      expect(getLayoutPeriod(getSectionsFromFormat('MM/yyyy', 'en-US'))).toBe('months')
      expect(getLayoutPeriod(getSectionsFromFormat('QQQ yyyy', 'en-US'))).toBe('quarters')
      expect(getLayoutPeriod(getSectionsFromFormat('yyyy', 'en-US'))).toBe('years')
      expect(getLayoutPeriod(getSectionsFromFormat('dd.MM.yyyy', 'en-US'))).toBeNull()
      expect(getLayoutPeriod(getSectionsFromFormat('ww, yyyy', 'en-US'))).toBe('weeks')
      expect(getLayoutPeriod(getSectionsFromFormat('HH:mm', 'en-US'))).toBeNull()
    })
  })

  describe('getInclusiveMax', () => {
    it('should move a date at midnight to the last moment of its day', () => {
      expect(getInclusiveMax(new Date(2026, 8, 22))).toEqual(new Date(2026, 8, 22, 23, 59, 59, 999))
    })

    it('should keep a date with a time of day and no date at all', () => {
      expect(getInclusiveMax(new Date(2026, 8, 22, 18))).toEqual(new Date(2026, 8, 22, 18))
      expect(getInclusiveMax(null)).toBeNull()
    })
  })

  describe('constrainDateTime', () => {
    it('should move a date and time before the earliest date to it', () => {
      expect(constrainDateTime(new Date(2026, 9, 15, 8), new Date(2026, 9, 15, 10, 30), null)).toEqual(new Date(2026, 9, 15, 10, 30))
    })

    it('should move a date and time past the latest date to it, a date at midnight allowing its whole day', () => {
      expect(constrainDateTime(new Date(2026, 9, 20, 18), null, new Date(2026, 9, 20, 17, 45))).toEqual(new Date(2026, 9, 20, 17, 45))
      expect(constrainDateTime(new Date(2026, 9, 20, 18), null, new Date(2026, 9, 20))).toEqual(new Date(2026, 9, 20, 18))
      expect(constrainDateTime(new Date(2026, 9, 21, 1), null, new Date(2026, 9, 20))).toEqual(new Date(2026, 9, 20, 23, 59, 59, 999))
    })
  })

  describe('getDateLimitMessage', () => {
    const native = (type, attributes) => Object.assign(Object.assign(document.createElement('input'), { type }), attributes).validationMessage
    const required = Object.assign(document.createElement('input'), { required: true }).validationMessage

    it('should read the message of a detached date input with only the crossed limit', () => {
      const date = getSectionsFromFormat('dd.MM.yyyy', 'en-US')
      const max = native('date', { max: '2026-12-31', value: '2027-05-05' })

      expect(max).not.toBe('')
      expect(getDateLimitMessage(date, new Date(2027, 4, 5), new Date(2026, 0, 1), new Date(2026, 11, 31), 'maxDate')).toBe(max)
      expect(getDateLimitMessage(date, new Date(2025, 4, 5), new Date(2026, 0, 1), new Date(2026, 11, 31), 'minDate')).toBe(native('date', { min: '2026-01-01', value: '2025-05-05' }))
    })

    it('should give a field that picks a period the limit of the option as a date', () => {
      const quarters = getSectionsFromFormat('QQQ yyyy', 'en-US')

      expect(getDateLimitMessage(quarters, new Date(2025, 9, 1), new Date(2026, 1, 15), null, 'minDate')).toBe(native('date', { min: '2026-02-15', value: '2025-10-01' }))
    })

    it('should read a time of day from a time input and cover the whole day with a latest time at midnight', () => {
      const time = getTimeSectionsFromLocale('en-GB')

      expect(getDateLimitMessage(time, new Date(2026, 9, 15, 8), new Date(2026, 9, 15, 9, 30), null, 'minDate')).toBe(native('time', { min: '09:30', value: '08:00' }))
      expect(getDateLimitMessage(getDateTimeSectionsFromLocale('en-US'), new Date(2027, 0, 1, 10), null, new Date(2026, 11, 31), 'maxDate'))
        .toBe(native('datetime-local', { max: '2026-12-31T23:59', value: '2027-01-01T10:00' }))
    })

    it('should read the latest time of day and the earliest date and time, at the precision of the field', () => {
      const time = getTimeSectionsFromLocale('en-GB')
      const dateTime = getDateTimeSectionsFromLocale('en-US', true)

      expect(getDateLimitMessage(time, new Date(2026, 9, 15, 18), null, new Date(2026, 9, 15, 17), 'maxDate')).toBe(native('time', { max: '17:00', value: '18:00' }))
      expect(getDateLimitMessage(dateTime, new Date(2025, 11, 31, 23, 59, 30), new Date(2026, 0, 1, 8, 15, 45), null, 'minDate'))
        .toBe(native('datetime-local', { min: '2026-01-01T08:15:45', value: '2025-12-31T23:59:30' }))
    })

    it('should give a week field the limit of the option as a date', () => {
      const weeks = getWeekSectionsFromLocale('en-US')

      expect(getDateLimitMessage(weeks, new Date(2027, 0, 4), null, new Date(2026, 11, 31), 'maxDate')).toBe(native('date', { max: '2026-12-31', value: '2027-01-04' }))
    })

    it('should write the limit and the date in local parts in a time zone away from UTC', async () => {
      await cdp().send('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Tokyo' })
      onTestFinished(() => cdp().send('Emulation.setTimezoneOverride', { timezoneId: '' }))

      const date = getSectionsFromFormat('dd.MM.yyyy', 'en-US')
      const dateTime = getDateTimeSectionsFromLocale('en-US')

      expect(getDateLimitMessage(date, new Date(2027, 0, 1), null, new Date(2026, 11, 31), 'maxDate')).toBe(native('date', { max: '2026-12-31', value: '2027-01-01' }))
      expect(getDateLimitMessage(dateTime, new Date(2026, 0, 1, 0, 30), new Date(2026, 0, 1, 1), null, 'minDate'))
        .toBe(native('datetime-local', { min: '2026-01-01T01:00', value: '2026-01-01T00:30' }))
    })

    it('should give the message of an empty required input without a limit or a date the browser can hold', () => {
      const date = getSectionsFromFormat('dd.MM.yyyy', 'en-US')

      expect(required).not.toBe('')
      expect(getDateLimitMessage(date, new Date(2026, 10, 20), null, null, 'disabledDate')).toBe(required)
      expect(getDateLimitMessage(date, null, new Date(2026, 0, 1), null, 'minDate')).toBe(required)
    })

    it('should give the message of the day while the time is unfinished', () => {
      const [month, slash, day, dash, year, ...time] = getSectionsFromFormat('MM/dd/yyyy HH:mm', 'en-US')
      const entry = [{ ...month, value: 2 }, slash, { ...day, value: 15 }, dash, { ...year, value: 2026 }, ...time]

      expect(getDateLimitMessage(entry, null, new Date(2026, 1, 16, 10, 30), null, 'minDate')).toBe(native('date', { min: '2026-02-16', value: '2026-02-15' }))
    })
  })

  describe('getDateLimitError', () => {
    const dateTime = getDateTimeSectionsFromLocale('en-US')
    const date = getSectionsFromFormat('dd.MM.yyyy', 'en-US')

    it('should compare a field with a time by the instant', () => {
      const min = new Date(2026, 9, 15, 10, 30)
      const max = new Date(2026, 9, 20, 18)

      expect(getDateLimitError(dateTime, new Date(2026, 9, 15, 10, 29), min, max)).toBe('minDate')
      expect(getDateLimitError(dateTime, new Date(2026, 9, 15, 10, 30), min, max)).toBeNull()
      expect(getDateLimitError(dateTime, new Date(2026, 9, 20, 18), min, max)).toBeNull()
      expect(getDateLimitError(dateTime, new Date(2026, 9, 20, 18, 1), min, max)).toBe('maxDate')
    })

    it('should compare to the smallest unit the field shows', () => {
      const withoutSeconds = getDateTimeSectionsFromLocale('en-US', false)

      expect(getDateLimitError(withoutSeconds, new Date(2026, 9, 15, 10, 30), new Date(2026, 9, 15, 10, 30, 20), null)).toBeNull()
      expect(getDateLimitError(withoutSeconds, new Date(2026, 9, 15, 10, 29), new Date(2026, 9, 15, 10, 30, 20), null)).toBe('minDate')
    })

    it('should let a latest date without a time of day cover its whole day in a field with a time', () => {
      expect(getDateLimitError(dateTime, new Date(2026, 8, 22, 23, 59), null, new Date(2026, 8, 22))).toBeNull()
      expect(getDateLimitError(dateTime, new Date(2026, 8, 23), null, new Date(2026, 8, 22))).toBe('maxDate')
    })

    it('should compare only the time of day in a field with only a time', () => {
      const time = getTimeSectionsFromLocale('en-GB')
      const min = new Date(2026, 9, 15, 9, 30)
      const max = new Date(2026, 9, 15, 17)

      expect(getDateLimitError(time, new Date(1970, 0, 1, 9, 29), min, max)).toBe('minDate')
      expect(getDateLimitError(time, new Date(1970, 0, 1, 12), min, max)).toBeNull()
      expect(getDateLimitError(time, new Date(1970, 0, 1, 12, 30), null, null, date => date.getHours() === 12)).toBe('disabledDate')
      expect(getDateLimitError(time, new Date(1970, 0, 1, 17), min, max)).toBeNull()
      expect(getDateLimitError(time, new Date(1970, 0, 1, 17, 1), min, max)).toBe('maxDate')
      expect(getDateLimitError(time, new Date(1970, 0, 1, 23, 59), null, new Date(2026, 9, 15))).toBeNull()
    })

    it('should compare the disabled dates by the day in a field with a date and a time', () => {
      const range = [new Date(2026, 9, 15), new Date(2026, 9, 16)]

      expect(getDateLimitError(dateTime, new Date(2026, 9, 15, 10, 30), null, null, [new Date(2026, 9, 15)])).toBe('disabledDate')
      expect(getDateLimitError(dateTime, new Date(2026, 9, 16, 10, 30), null, null, [range])).toBe('disabledDate')
      expect(getDateLimitError(dateTime, new Date(2026, 9, 17), null, null, [range])).toBeNull()
    })

    describe('disabled times in a field with only a time', () => {
      const time = getTimeSectionsFromLocale('en-GB', false)
      const at = (hours, minutes = 0, seconds = 0) => new Date(1970, 0, 1, hours, minutes, seconds)
      const getErrors = (disabledDates, ...times) => times.map(value => getDateLimitError(time, value, null, null, disabledDates))

      it('should disable only the time given, whatever its day', () => {
        expect(getErrors(at(9, 30), at(9, 29), at(9, 30), at(9, 31))).toEqual([null, 'disabledDate', null])
        expect(getErrors([new Date(2026, 9, 15, 9, 30), at(11)], at(9, 30), at(10), at(11))).toEqual(['disabledDate', null, 'disabledDate'])
      })

      it('should compare to the smallest unit the field shows', () => {
        const withSeconds = getTimeSectionsFromLocale('en-GB', true)

        expect(getErrors([at(9, 30, 20)], at(9, 30))).toEqual(['disabledDate'])
        expect(getDateLimitError(withSeconds, at(9, 30), null, null, [at(9, 30, 20)])).toBeNull()
        expect(getDateLimitError(withSeconds, at(9, 30, 20), null, null, [at(9, 30, 20)])).toBe('disabledDate')
      })

      it('should disable a range with both its ends', () => {
        expect(getErrors([[at(12), new Date(2026, 9, 15, 13)]], at(11, 59), at(12), at(12, 30), at(13), at(13, 1)))
          .toEqual([null, 'disabledDate', 'disabledDate', 'disabledDate', null])
      })

      it('should take a range that starts later than it ends past midnight', () => {
        expect(getErrors([[at(22), at(6)]], at(21, 59), at(22), at(0), at(6), at(6, 1)))
          .toEqual([null, 'disabledDate', 'disabledDate', 'disabledDate', null])
      })

      it('should mix functions, times and ranges, and skip a rule without a time', () => {
        const rules = [value => value.getHours() === 8, at(9, 30), [at(12), at(13)], new Date(Number.NaN), [at(15), null]]

        expect(getErrors(rules, at(8, 15), at(9, 30), at(12, 30), at(10), at(15)))
          .toEqual(['disabledDate', 'disabledDate', 'disabledDate', null, null])
        expect(getErrors(undefined, at(10))).toEqual([null])
      })
    })

    it('should compare a field without a time by the day', () => {
      expect(getDateLimitError(date, new Date(2026, 9, 15), new Date(2026, 9, 15, 10), null)).toBeNull()
      expect(getDateLimitError(date, new Date(2026, 9, 14), new Date(2026, 9, 15, 10), null)).toBe('minDate')
      expect(getDateLimitError(date, new Date(2026, 9, 20), null, new Date(2026, 9, 20, 8))).toBeNull()
      expect(getDateLimitError(date, new Date(2026, 9, 21), null, new Date(2026, 9, 20, 8))).toBe('maxDate')
    })

    it('should compare a week field by the whole week', () => {
      const week = getSectionsFromFormat('yyyy-Www', 'en-US')

      expect(getDateLimitError(week, new Date(2026, 7, 31), new Date(2026, 8, 2), new Date(2026, 8, 2))).toBeNull()
      expect(getDateLimitError(week, new Date(2026, 7, 24), new Date(2026, 8, 2), null)).toBe('minDate')
      expect(getDateLimitError(week, new Date(2026, 8, 7), null, new Date(2026, 8, 2))).toBe('maxDate')
    })

    it('should disable a week field only when every day of the week is disabled', () => {
      const week = getSectionsFromFormat('yyyy-Www', 'en-US')

      expect(getDateLimitError(week, new Date(2026, 7, 31), null, null, [new Date(2026, 7, 31)])).toBeNull()
      expect(getDateLimitError(week, new Date(2026, 7, 31), null, null, [[new Date(2026, 7, 31), new Date(2026, 8, 6)]])).toBe('disabledDate')
      expect(getDateLimitError(week, new Date(2026, 7, 31), new Date(2026, 8, 2), null, [[new Date(2026, 8, 2), new Date(2026, 8, 6)]])).toBeNull()
      expect(getDateLimitError(week, new Date(2026, 7, 31), null, new Date(2026, 8, 3), [[new Date(2026, 7, 31), new Date(2026, 8, 3)]])).toBeNull()
    })

    it('should name a disabled date', () => {
      expect(getDateLimitError(date, new Date(2026, 9, 15), null, null, [new Date(2026, 9, 15)])).toBe('disabledDate')
    })
  })

  describe('isDateSelectableWithin', () => {
    const layout = getSectionsFromFormat('dd.MM.yyyy', 'en-US')

    it('should accept no date at all', () => {
      expect(isDateSelectableWithin(layout, null, new Date(2026, 6, 10), new Date(2026, 6, 20))).toBe(true)
    })

    it('should check the date against the bounds after dropping its time', () => {
      expect(isDateSelectableWithin(layout, new Date(2026, 6, 20, 18), null, new Date(2026, 6, 20))).toBe(true)
      expect(isDateSelectableWithin(layout, new Date(2026, 6, 21), null, new Date(2026, 6, 20))).toBe(false)
      expect(isDateSelectableWithin(layout, new Date(2026, 6, 9), new Date(2026, 6, 10), null)).toBe(false)
    })

    it('should reject a disabled date', () => {
      expect(isDateSelectableWithin(layout, new Date(2026, 6, 15), null, null, [new Date(2026, 6, 15)])).toBe(false)
      expect(isDateSelectableWithin(layout, new Date(2026, 6, 16), null, null, [new Date(2026, 6, 15)])).toBe(true)
    })

    it('should check a field with a time against the bounds by the instant', () => {
      const dateTime = getDateTimeSectionsFromLocale('en-US')

      expect(isDateSelectableWithin(dateTime, new Date(2026, 9, 15, 8), new Date(2026, 9, 15, 10), null)).toBe(false)
      expect(isDateSelectableWithin(dateTime, new Date(2026, 9, 15, 10), new Date(2026, 9, 15, 10), null)).toBe(true)
    })

    it('should reject a date the layout cannot hold', () => {
      expect(isDateSelectableWithin(layout, new Date(Number.NaN), null, null)).toBe(false)
    })

    it('should check a month field against the bounds and the disabled dates as a whole month', () => {
      const months = getSectionsFromFormat('MM/yyyy', 'en-US')
      const weekend = date => date.getDay() === 0 || date.getDay() === 6

      expect(isDateSelectableWithin(months, new Date(2026, 9, 20), new Date(2026, 9, 15), null)).toBe(true)
      expect(isDateSelectableWithin(months, new Date(2026, 8, 20), new Date(2026, 9, 15), null)).toBe(false)
      expect(isDateSelectableWithin(months, new Date(2026, 10, 20), null, null, weekend)).toBe(true)
      expect(isDateSelectableWithin(months, new Date(2026, 9, 20), new Date(2026, 9, 15), null, [[new Date(2026, 9, 15), new Date(2026, 9, 31)]])).toBe(false)
      expect(isDateSelectableWithin(months, new Date(2026, 9, 20), null, null, () => true)).toBe(false)
    })
  })
})
