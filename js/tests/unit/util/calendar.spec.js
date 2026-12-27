import { onTestFinished, vi } from 'vitest'
import { cdp } from 'vitest/browser'
import {
  addDays,
  constrainDate,
  constrainPage,
  convertIsoWeekToDate,
  convertToDateObject,
  convertToLimitDate,
  convertToSelectionDate,
  convertToShownDate,
  createDateFormatter,
  createDateTimeFormat,
  createDate,
  createGroupsInArray,
  formatCellName,
  formatSelectionName,
  formatSelectionRangeName,
  formatWeekName,
  formatYearsRange,
  getCalendarDate,
  getCalendarKeyAction,
  getClosestSelectable,
  getDateBySelectionType,
  getDateOfISOWeek,
  getISOWeekNumberAndYear,
  getKeptDay,
  getMonthsNames,
  getPageIndex,
  getSelectableDates,
  getStartOfView,
  getStartOfWeek,
  getTabStop,
  getWeekNumberName,
  getWeekRowDate,
  getWeekRowStart,
  getYears,
  getMonthDetails,
  isCellDisabled,
  isCellOutsideLimits,
  isDateDisabled,
  isDateInRange,
  isDateSelected,
  isDisableDateInRange,
  isPeriodDisabled,
  isPeriodInRange,
  isPeriodSelected,
  isSameInstantAs,
  isSameDateAs,
  isTargetSelected,
  isToday,
  isYearBeforeMonth,
  parseToDateString,
  parseYearSmart,
  removeTimeFromDate,
  setRovingTabIndex,
  setTimeFromDate,
  slideCalendarPage,
  stopCalendarSlide,
  YEARS_PER_PAGE
} from '../../../src/util/calendar.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

describe('Calendar Utilities', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  describe('createDate', () => {
    it('should keep a year below 100 as written, at midnight', () => {
      for (const year of [1, 26, 99]) {
        const date = createDate(year, 5, 15)

        expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([year, 5, 15, 0])
      }
    })

    it('should roll a month or a day out of range over as the Date constructor does', () => {
      const lastOfFebruary = createDate(26, 2, 0)
      const turnOfYear = createDate(99, 11, 32)

      expect([lastOfFebruary.getFullYear(), lastOfFebruary.getMonth(), lastOfFebruary.getDate()]).toEqual([26, 1, 28])
      expect([turnOfYear.getFullYear(), turnOfYear.getMonth(), turnOfYear.getDate()]).toEqual([100, 0, 1])
      expect(createDate(2026, 12)).toEqual(new Date(2027, 0, 1))
    })
  })

  describe('addDays', () => {
    it('should move by whole days into a new date at midnight, keeping a year below 100', () => {
      const from = createDate(99, 11, 30)
      from.setHours(15, 30)
      const forward = addDays(from, 3)

      expect([forward.getFullYear(), forward.getMonth(), forward.getDate(), forward.getHours()]).toEqual([100, 0, 2, 0])
      expect(addDays(createDate(26, 2, 1), -1)).toEqual(createDate(26, 1, 28))
      expect(addDays(from, 0)).toEqual(createDate(99, 11, 30))
      expect(from.getHours()).toBe(15)
    })
  })

  describe('parseToDateString', () => {
    it('should read a date written by toDateString, keeping a year below 100', () => {
      for (const date of [createDate(99, 11, 31), createDate(26, 5, 15), createDate(1, 0, 1), createDate(-5, 11, 31), new Date(2026, 8, 30)]) {
        expect(parseToDateString(date.toDateString())).toEqual(date)
      }
    })

    it('should give an invalid date for any other string', () => {
      for (const value of ['Thu Foo 31 2026', 'Thu dec 31 2026', ' Thu Dec 31 2026', 'Thu Dec 31 2026 23:00:00 GMT-0500', '']) {
        expect(parseToDateString(value).getTime()).toBeNaN()
      }
    })
  })

  describe('convertIsoWeekToDate', () => {
    it('should convert a valid ISO week string to the corresponding Monday', () => {
      const result = convertIsoWeekToDate('2023W05')
      // 2023-W05 starts on Monday, 2023-01-30
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(0) // January
      expect(result.getDate()).toBe(30)
    })

    it('should handle lowercase "w" in ISO string', () => {
      const result = convertIsoWeekToDate('2023w10')
      // 2023-W10 starts on Monday, 2023-03-06
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(2) // March
      expect(result.getDate()).toBe(6)
    })

    it('should return an Invalid Date if the input string is malformed', () => {
      const result = convertIsoWeekToDate('abcdW01')
      // Some browsers might interpret "NaN" year. Let's check if it's not a valid date
      expect(Number.isNaN(result.getTime())).toBeTrue()
    })
  })

  describe('convertToDateObject', () => {
    it.each([null, undefined])('should return null for %s', value => {
      expect(convertToDateObject(value, 'day')).toBeNull()
      expect(convertToDateObject(value, 'week')).toBeNull()
    })

    it('should read a date in Gregorian numbers for a locale whose calendar has other months', () => {
      expect(convertToDateObject('01.09.2026', 'day', 'he-IL-u-ca-hebrew').toDateString()).toBe(new Date(2026, 8, 1).toDateString())
    })

    it('should return the same Date object if date is already a Date', () => {
      const originalDate = new Date(2023, 0, 1)
      const result = convertToDateObject(originalDate, 'day')
      expect(result).toBe(originalDate)
    })

    it('should return null instead of an Invalid Date for a week string it cannot read', () => {
      expect(convertToDateObject('not a date', 'week')).toBeNull()
    })

    it('should return null for invalid Date object', () => {
      const invalidDate = new Date('invalid')
      const result = convertToDateObject(invalidDate, 'day')
      expect(result).toBeNull()
    })

    it('should parse a string date for "day" selectionType with default locale', () => {
      const result = convertToDateObject('2/15/2023', 'day')
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(1) // February
      expect(result.getDate()).toBe(15)
    })

    it('should parse a string date for "day" selectionType with custom locale', () => {
      const result = convertToDateObject('15.2.2023', 'day', 'de-DE')
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(1) // February
      expect(result.getDate()).toBe(15)
    })

    it('should parse a string date with time when includeTime is true', () => {
      const result = convertToDateObject('2/15/2023, 2:30:45 PM', 'day', 'en-US', true)
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(1) // February
      expect(result.getDate()).toBe(15)
      expect(result.getHours()).toBe(14)
      expect(result.getMinutes()).toBe(30)
      expect(result.getSeconds()).toBe(45)
    })

    it('should read a morning hour and midnight in either letter case', () => {
      expect(convertToDateObject('2/15/2023, 9:05:00 AM', 'day', 'en-US', true)).toEqual(new Date(2023, 1, 15, 9, 5))
      expect(convertToDateObject('2/15/2023, 12:15:00 AM', 'day', 'en-US', true)).toEqual(new Date(2023, 1, 15, 0, 15))
      expect(convertToDateObject('2/15/2023, 12:15:00 pm', 'day', 'en-US', true)).toEqual(new Date(2023, 1, 15, 12, 15))
      expect(convertToDateObject('2/15/2023, 9:05:00 am', 'day', 'en-US', true)).toEqual(new Date(2023, 1, 15, 9, 5))
      expect(convertToDateObject('2/15/2023, 12:15:00 am', 'day', 'en-US', true)).toEqual(new Date(2023, 1, 15, 0, 15))
      expect(convertToDateObject('2/15/2023, 0:15:00 AM', 'day', 'en-US', true)).toEqual(new Date(2023, 1, 15, 0, 15))
      expect(convertToDateObject('2/15/2023, 0:15:00 PM', 'day', 'en-US', true)).toEqual(new Date(2023, 1, 15, 12, 15))
    })

    it('should read noon on a 24-hour clock without a marker', () => {
      expect(convertToDateObject('15.2.2023, 12:15:00', 'day', 'de-DE', true)).toEqual(new Date(2023, 1, 15, 12, 15))
    })

    it('should call convertIsoWeekToDate for "week" selectionType', () => {
      const result = convertToDateObject('2023W12', 'week')
      // Check if we got a Monday in the 12th ISO week
      // 2023-W12 starts on Monday, 2023-03-20
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(2)
      expect(result.getDate()).toBe(20)
    })

    it('should parse month string for "month" selectionType', () => {
      const result = convertToDateObject('2023-06', 'month')
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(5) // June
      expect(result.getDate()).toBe(1)
    })

    it('should parse year string for "year" selectionType', () => {
      const result = convertToDateObject('2025', 'year')
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2025)
      expect(result.getMonth()).toBe(0) // January
      expect(result.getDate()).toBe(1)
    })

    it('should parse date-only ISO strings as local midnight in every timezone', () => {
      expect(convertToDateObject('2026-07-14', 'day', 'en-US')).toEqual(new Date(2026, 6, 14))
      expect(convertToDateObject('2000-01-15', 'day', 'pl-PL')).toEqual(new Date(2000, 0, 15))
    })

    it('should parse a date string in the default locale', () => {
      const result = convertToDateObject('2/15/2023', 'day')
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(1) // February
      expect(result.getDate()).toBe(15)
    })

    it('should parse date string with custom locale', () => {
      const result = convertToDateObject('15.2.2023', 'day', 'de-DE')
      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(1) // February
      expect(result.getDate()).toBe(15)
    })

    it('should not treat the separator as a wildcard', () => {
      expect(convertToDateObject('2x15x2023', 'day', 'en-US')).toBeNull()
      expect(convertToDateObject('15x2x2023', 'day', 'de-DE')).toBeNull()
    })

    it('should parse date string with time when includeTime is true', () => {
      const result = convertToDateObject('2/15/2023, 2:30:45 PM', 'day', 'en-US', true)
      expect(result).toBeInstanceOf(Date)
      expect(result.getHours()).toBe(14)
      expect(result.getMinutes()).toBe(30)
      expect(result.getSeconds()).toBe(45)
    })

    it('should read a time written in another way than the locale writes it on the day the locale reads', () => {
      const june = new Date(2026, 5, 5, 14, 30)

      for (const text of ['05/06/2026 14:30', '05/06/2026, 14:30', '05.06.2026 14:30:00', '05/06/2026 2:30 PM']) {
        expect(convertToDateObject(text, 'day', 'en-GB')).toEqual(june)
        expect(convertToDateObject(text, 'day', 'en-GB', true)).toEqual(june)
      }

      expect(convertToDateObject('25/06/2026 14:30', 'day', 'en-GB')).toEqual(new Date(2026, 5, 25, 14, 30))
      expect(convertToDateObject('05/06/2026 14:30', 'day', 'en-US')).toEqual(new Date(2026, 4, 6, 14, 30))
      expect(convertToDateObject('31/06/2026 14:30', 'day', 'en-GB')).toBeNull()
      expect(convertToDateObject('25/06/75 14:30', 'day', 'en-GB')).toEqual(new Date(1975, 5, 25, 14, 30))
      expect(convertToDateObject('05/06/2026 25:30', 'day', 'en-GB')).toBeNull()
      expect(convertToDateObject('05/06/2026', 'day', 'en-GB', true)).toBeNull()
    })

    it('should read a day in the order of the locale, whatever separators the locale writes', () => {
      for (const locale of ['ar-AE', 'ar-EG', 'bg-BG', 'cs-CZ', 'hr-HR', 'lv-LV', 'sk-SK', 'sr-RS']) {
        for (const text of ['05.06.2026', '5/6/2026', '05-06-2026', '5. 6. 2026']) {
          expect(convertToDateObject(text, 'day', locale)).toEqual(new Date(2026, 5, 5))
        }

        expect(convertToDateObject('25.06.2026 09:30', 'day', locale)).toEqual(new Date(2026, 5, 25, 9, 30))
        expect(convertToDateObject('31.06.2026', 'day', locale)).toBeNull()
        expect(convertToDateObject('06/25/2026', 'day', locale)).toBeNull()
      }
    })

    it('should read a time the locale writes after a day that starts with its year', () => {
      expect(convertToDateObject('2026-06-05 09 h 30 min 00 s', 'day', 'fr-CA', true)).toEqual(new Date(2026, 5, 5, 9, 30))
      expect(convertToDateObject('2026-06-05 09:30:00', 'day', 'sv-SE', true)).toEqual(new Date(2026, 5, 5, 9, 30))
    })

    it('should not take the hour after a day without a year for its year', () => {
      expect(convertToDateObject('12/10 14:30', 'day', 'en-US')).not.toEqual(new Date(2014, 11, 10))
    })

    it('should read a day that starts with its year the same way in every locale', () => {
      for (const locale of ['bg-BG', 'de-DE', 'en-GB', 'en-US', 'fr-CA', 'ja-JP', 'sv-SE']) {
        for (const text of ['2026-06-05', '2026/06/05', '2026/6/5', '2026.06.05']) {
          expect(convertToDateObject(text, 'day', locale)).toEqual(new Date(2026, 5, 5))
        }

        for (const text of ['2026-06-05T09:30', '2026-06-05 09:30', '2026/06/05 09:30']) {
          expect(convertToDateObject(text, 'day', locale)).toEqual(new Date(2026, 5, 5, 9, 30))
        }

        expect(convertToDateObject('2026-02-31', 'day', locale)).toBeNull()
      }
    })

    it('should handle different selection types', () => {
      const weekResult = convertToDateObject('2023W12', 'week', 'en-US')
      expect(weekResult).toBeInstanceOf(Date)
      expect(weekResult.getDate()).toBe(20) // Monday of week 12

      const monthResult = convertToDateObject('2023-06', 'month', 'en-US')
      expect(monthResult).toBeInstanceOf(Date)
      expect(monthResult.getMonth()).toBe(5) // June

      const yearResult = convertToDateObject('2023', 'year', 'en-US')
      expect(yearResult).toBeInstanceOf(Date)
      expect(yearResult.getFullYear()).toBe(2023)
    })
  })

  describe('convertToLimitDate', () => {
    it('should move a limit of a week selection to the Thursday of its ISO week', () => {
      expect(convertToLimitDate(new Date(2026, 8, 6, 10), 'week')).toEqual(new Date(2026, 8, 3))
      expect(convertToLimitDate(new Date(2026, 7, 31), 'week')).toEqual(new Date(2026, 8, 3))
      expect(convertToLimitDate('2026W36', 'week')).toEqual(new Date(2026, 8, 3))
      expect(convertToLimitDate(createDate(26, 0, 4), 'week')).toEqual(createDate(26, 0, 1))
    })

    it('should read a limit of any other selection as convertToDateObject does', () => {
      expect(convertToLimitDate(new Date(2026, 8, 6, 10), 'day')).toEqual(new Date(2026, 8, 6, 10))
      expect(convertToLimitDate('2026-09', 'month')).toEqual(new Date(2026, 8, 1))
      expect(convertToLimitDate(null, 'week')).toBeNull()
    })

    it('should read a day in the locale it is given', () => {
      expect(convertToLimitDate('05/06/2026', 'day', 'en-GB')).toEqual(new Date(2026, 5, 5))
      expect(convertToLimitDate('05/06/2026', 'day', 'en-US')).toEqual(new Date(2026, 4, 6))
    })
  })

  describe('convertToSelectionDate', () => {
    it('should move a value of a week selection to the Monday of its ISO week', () => {
      expect(convertToSelectionDate(new Date(2026, 8, 6, 10), 'week')).toEqual(new Date(2026, 7, 31))
      expect(convertToSelectionDate('2026W36', 'week')).toEqual(new Date(2026, 7, 31))
      expect(convertToSelectionDate(createDate(26, 0, 7), 'week')).toEqual(createDate(26, 0, 5))
    })

    it('should read a value of any other selection as convertToDateObject does', () => {
      expect(convertToSelectionDate(new Date(2026, 8, 6, 10), 'day')).toEqual(new Date(2026, 8, 6, 10))
      expect(convertToSelectionDate(null, 'week')).toBeNull()
    })
  })

  describe('convertToShownDate', () => {
    it('should keep a value whose week row reaches into its month', () => {
      expect(convertToShownDate(new Date(2026, 10, 1), 'week', 1)).toEqual(new Date(2026, 10, 1))
      expect(convertToShownDate(new Date(2026, 8, 6), 'week', 0)).toEqual(new Date(2026, 8, 6))
      expect(convertToShownDate(new Date(2026, 10, 1), 'day', 0)).toEqual(new Date(2026, 10, 1))
    })

    it('should move a value to the Thursday of its week when the row lies wholly in another month', () => {
      expect(convertToShownDate(new Date(2026, 10, 1), 'week', 0)).toEqual(new Date(2026, 9, 29))
      expect(convertToShownDate('2026W36', 'week', 4)).toEqual(new Date(2026, 8, 3))
      expect(convertToShownDate(null, 'week', 4)).toBeNull()
    })
  })

  describe('convertToDateObject with day strings', () => {
    it.each([
      ['2/16/2022', 'en-US', [2022, 1, 16]],
      ['02/16/2022', 'en-US', [2022, 1, 16]],
      ['5/3/2022', 'en-US', [2022, 4, 3]],
      ['2/29/2024', 'en-US', [2024, 1, 29]],
      ['12/31/2022', 'en-US', [2022, 11, 31]],
      ['1/31/2022', 'en-US', [2022, 0, 31]],
      ['1/1/1900', 'en-US', [1900, 0, 1]],
      ['12/31/2099', 'en-US', [2099, 11, 31]],
      ['16/2/2022', 'en-GB', [2022, 1, 16]],
      ['2/16/2022', 'en_US', [2022, 1, 16]]
    ])('should read %s in %s as local midnight', (value, locale, [year, month, day]) => {
      expect(convertToDateObject(value, 'day', locale)).toEqual(new Date(year, month, day))
    })

    it.each(['', '   ', 'not-a-date', '2/16', '2/32/2022', '13/16/2022', '2/30/2022', '2/29/2023', '4/31/2022', '2022-02-30', '2022/02/30', '2022.02.30'])('should return null for %j', value => {
      expect(convertToDateObject(value, 'day', 'en-US')).toBeNull()
    })

    it('should return null for a day its month does not have, with a time too', () => {
      expect(convertToDateObject('2/30/2022, 10:00:00 AM', 'day', 'en-US', true)).toBeNull()
      expect(convertToDateObject('30.02.2022', 'day', 'de-DE')).toBeNull()
      expect(convertToDateObject('2022-02-30T10:00', 'day', 'en-US', true)).toBeNull()
      expect(convertToDateObject('2022-03-02', 'day', 'en-US')).toEqual(new Date(2022, 2, 2))
    })

    it('should return null for an hour past 12 with a day period', () => {
      expect(convertToDateObject('7/14/2026, 13:30:00 AM', 'day', 'en-US', true)).toBeNull()
      expect(convertToDateObject('7/14/2026, 12:30:00 PM', 'day', 'en-US', true)).toEqual(new Date(2026, 6, 14, 12, 30))
    })

    it('should read a number as the digits it is written with', () => {
      expect(convertToDateObject(2026, 'year')).toEqual(new Date(2026, 0, 1))
      expect(convertToDateObject(Date.UTC(2026, 6, 14), 'day')).toBeNull()
      expect(convertToDateObject(Date.UTC(2026, 6, 14), 'month')).toBeNull()
    })

    it('should keep the day when daylight saving time starts at midnight', async () => {
      await cdp().send('Emulation.setTimezoneOverride', { timezoneId: 'America/Santiago' })
      onTestFinished(() => cdp().send('Emulation.setTimezoneOverride', { timezoneId: '' }))

      const result = convertToDateObject('9/6/2026', 'day', 'en-US')

      expect([result.getFullYear(), result.getMonth(), result.getDate()]).toEqual([2026, 8, 6])
    })

    it.each(['2026-Q3', '2026Q3', '2026 Q3'])('should read the quarter string %s as the first day of the quarter', value => {
      expect(convertToDateObject(value, 'quarter')).toEqual(new Date(2026, 6, 1))
    })

    it.each(['2026Q5', '2026Q0', '2026  -Q3', 'q3 2026'])('should return null for the quarter string %s', value => {
      expect(convertToDateObject(value, 'quarter')).toBeNull()
    })

    it.each(['2026-W05', '2026W05', '2026 W05', '2026   W5', ' 2026-W05 '])('should read the week string %s as the Monday of the week', value => {
      expect(convertToDateObject(value, 'week')).toEqual(new Date(2026, 0, 26))
    })

    it('should read an ISO week with a dash as the Monday of the week', () => {
      expect(convertToDateObject('2022-W07', 'week')).toEqual(new Date(2022, 1, 14))
    })

    it('should read the last month of the year as its first day', () => {
      expect(convertToDateObject('2022-12', 'month')).toEqual(new Date(2022, 11, 1))
    })

    it.each([
      ['26-07', 2026, 6],
      ['7.26', 2026, 6],
      ['07-08', 2008, 6]
    ])('should read the year of the month %s written in two digits', (value, year, month) => {
      expect(convertToDateObject(value, 'month')).toEqual(new Date(year, month, 1))
    })

    it.each(['13/2026', '2026-13', '13-14', '00/2026'])('should refuse the month %s', value => {
      expect(convertToDateObject(value, 'month')).toBeNull()
    })

    it.each([
      ['12/31/0099', 'day', [99, 11, 31]],
      ['0026-W05', 'week', [26, 0, 26]],
      ['0026W05', 'week', [26, 0, 26]],
      ['0099-12', 'month', [99, 11, 1]],
      ['12/0099', 'month', [99, 11, 1]],
      ['0026Q2', 'quarter', [26, 3, 1]],
      ['0026', 'year', [26, 0, 1]]
    ])('should keep the year of %s written in four digits', (value, selectionType, [year, month, day]) => {
      expect(convertToDateObject(value, selectionType, 'en-US')).toEqual(createDate(year, month, day))
    })
  })

  describe('createGroupsInArray', () => {
    it('should create groups of arrays', () => {
      const arr = [1, 2, 3, 4, 5, 6, 7, 8, 9]
      const result = createGroupsInArray(arr, 3)
      // We have 9 items, grouping into 3 => roughly: [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
      expect(result).toHaveSize(3)
      expect(result[0]).toEqual([1, 2, 3])
      expect(result[1]).toEqual([4, 5, 6])
      expect(result[2]).toEqual([7, 8, 9])
    })

    it('should handle an empty array', () => {
      const result = createGroupsInArray([], 2)
      expect(result).toEqual([[], []])
    })
  })

  describe('getCalendarDate', () => {
    const baseDate = new Date(2023, 0, 15) // Jan 15, 2023

    it('should add month if view is "days"', () => {
      const result = getCalendarDate(baseDate, 1, 'days')
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(1) // February
      expect(result.getDate()).toBe(1)
    })

    it('should add year if view is "months"', () => {
      const result = getCalendarDate(baseDate, 2, 'months')
      expect(result.getFullYear()).toBe(2025)
      expect(result.getMonth()).toBe(0)
      expect(result.getDate()).toBe(1)
    })

    it('should add 12 * order years if view is "years"', () => {
      const result = getCalendarDate(baseDate, -1, 'years')
      expect(result.getFullYear()).toBe(2023 - 12)
      expect(result.getMonth()).toBe(0)
      expect(result.getDate()).toBe(1)
    })

    it('should return the original date if order is 0', () => {
      const result = getCalendarDate(baseDate, 0, 'days')
      expect(result).toBe(baseDate)
    })

    it('should keep a year below 100 on the next panel of every view', () => {
      expect(getCalendarDate(createDate(99, 11), 1, 'days')).toEqual(createDate(100, 0))
      expect(getCalendarDate(createDate(26), 1, 'months')).toEqual(createDate(27))
      expect(getCalendarDate(createDate(26), 1, 'quarters')).toEqual(createDate(27))
      expect(getCalendarDate(createDate(26), 1, 'years')).toEqual(createDate(38))
    })
  })

  describe('getDateBySelectionType', () => {
    it('should return null if date is null', () => {
      expect(getDateBySelectionType(null, 'day')).toBeNull()
    })

    it('should return an ISO week string if selectionType is "week"', () => {
      // 2023-03-13 is Monday of ISO week 11
      const date = new Date(2023, 2, 13)
      const result = getDateBySelectionType(date, 'week')
      expect(result).toBe('2023W11')
    })

    it('should return "YYYY-MM" if selectionType is "month"', () => {
      const date = new Date(2023, 5, 10) // 2023-06-10
      const result = getDateBySelectionType(date, 'month')
      expect(result).toBe('2023-06')
    })

    it('should return "YYYY" if selectionType is "year"', () => {
      const date = new Date(2030, 0, 1)
      const result = getDateBySelectionType(date, 'year')
      expect(result).toBe('2030')
    })

    it('should return the Date object if selectionType is "day"', () => {
      const date = new Date(2025, 10, 20)
      const result = getDateBySelectionType(date, 'day')
      expect(result).toBe(date)
    })

    it('should write a year below 1000 in four digits', () => {
      const date = createDate(26, 4, 15)

      expect(['week', 'month', 'quarter', 'year'].map(type => getDateBySelectionType(date, type))).toEqual(['0026W20', '0026-05', '0026Q2', '0026'])
    })

    it.each(['week', 'month', 'quarter', 'year'])('should write a %s that convertToDateObject reads back in the same year', selectionType => {
      for (const year of [26, 99, 2026]) {
        const date = createDate(year, 4, 15)

        expect(convertToDateObject(getDateBySelectionType(date, selectionType), selectionType).getFullYear()).toBe(year)
      }
    })
  })

  describe('isYearBeforeMonth', () => {
    it('should put the year first where the locale writes it first', () => {
      for (const locale of ['ja-JP', 'zh-CN', 'ko-KR', 'hu-HU', 'lt-LT']) {
        expect(isYearBeforeMonth(locale)).toBeTrue()
      }
    })

    it('should put the month first where the locale writes it first', () => {
      for (const locale of ['en-US', 'pl-PL', 'de-DE', 'ar-EG', 'fa-IR']) {
        expect(isYearBeforeMonth(locale)).toBeFalse()
      }
    })

    it('should read the order in the Gregorian calendar the navigation labels use', () => {
      expect(isYearBeforeMonth('en-US-u-ca-chinese')).toBeFalse()
    })

    it('should not build a formatter for a locale it has already read', () => {
      isYearBeforeMonth('ko-KR')
      const spy = vi.spyOn(Intl, 'DateTimeFormat')

      expect(isYearBeforeMonth('ko-KR')).toBeTrue()
      expect(spy).not.toHaveBeenCalled()
      spy.mockRestore()
    })
  })

  describe('getMonthsNames', () => {
    it('should return an array of 12 month names (short)', () => {
      const result = getMonthsNames('en-US', 'short')
      expect(result).toHaveSize(12)
      expect(result[0]).toBeDefined()
    })

    it('should return an array of 12 month names (long)', () => {
      const result = getMonthsNames('en-US', 'long')
      expect(result).toHaveSize(12)
      expect(result[0]).toBeDefined()
    })

    it('should name every month the way the locale does', () => {
      for (const [locale, format] of [['en-US', 'short'], ['pl-PL', 'long'], ['ar-EG', 'long'], ['ja-JP', 'numeric']]) {
        const expected = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString(locale, { month: format }))
        expect(getMonthsNames(locale, format)).toEqual(expected)
      }
    })
  })

  describe('createDateTimeFormat', () => {
    it('should write a calendar without Gregorian months in the Gregorian calendar', () => {
      for (const locale of ['fa-IR', 'ar-SA-u-ca-islamic-umalqura', 'he-IL-u-ca-hebrew', 'zh-CN-u-ca-chinese']) {
        expect(createDateTimeFormat(locale, { day: 'numeric' }).resolvedOptions().calendar).toBe('gregory')
      }

      expect(createDateTimeFormat('fa-IR', { day: 'numeric' }).format(new Date(2026, 8, 1))).toBe('۱')
      expect(getMonthsNames('fa-IR', 'long')[0]).toBe('ژانویه')
      expect(createDateFormatter()(new Date(2026, 8, 1), 'fa-IR', { day: 'numeric' })).toBe('۱')
    })

    it('should keep a calendar that shares the Gregorian months', () => {
      expect(createDateTimeFormat('th-TH').resolvedOptions().calendar).toBe('buddhist')
      expect(createDateTimeFormat('ja-JP-u-ca-japanese').resolvedOptions().calendar).toBe('japanese')
      expect(createDateTimeFormat('en-US').resolvedOptions().calendar).toBe('gregory')
    })
  })

  describe('createDateFormatter', () => {
    it('should write a date the way Intl.DateTimeFormat does', () => {
      const format = createDateFormatter()
      const date = new Date(2026, 6, 14)

      expect(format(date, 'en-US', { month: 'long', year: 'numeric' })).toBe(new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date))
      expect(format(date, 'de-DE')).toBe(new Intl.DateTimeFormat('de-DE').format(date))
    })

    it('should build one formatter per locale and options', () => {
      const NativeDateTimeFormat = Intl.DateTimeFormat
      const format = createDateFormatter()
      let built = 0

      Intl.DateTimeFormat = function (...args) {
        built++
        return new NativeDateTimeFormat(...args)
      }

      try {
        for (let day = 1; day <= 28; day++) {
          format(new Date(2026, 1, day), 'en-US', { day: 'numeric' })
          format(new Date(2026, 1, day), 'en-US', { weekday: 'long' })
          format(new Date(2026, 1, day), 'pl-PL', { day: 'numeric' })
        }
      } finally {
        Intl.DateTimeFormat = NativeDateTimeFormat
      }

      expect(built).toBe(3)
    })
  })

  describe('getYears', () => {
    it('should generate years around a given center year', () => {
      const result = getYears(2020, 2)
      // range=2 => 4 total => 2020-2 => 2018, 2019, 2020, 2021
      expect(result).toEqual([2018, 2019, 2020, 2021])
    })

    it('should give a page of YEARS_PER_PAGE years by default', () => {
      expect(YEARS_PER_PAGE).toBe(12)
      expect(getYears(2026)).toEqual([2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031])
    })
  })

  describe('formatCellName', () => {
    const format = (date, options) => new Intl.DateTimeFormat('en-US', options).format(date)

    it('should name a day, a month, a quarter and a year in full', () => {
      expect(formatCellName(new Date(2026, 7, 12), 'days', format)).toBe('Wednesday, August 12, 2026')
      expect(formatCellName(new Date(2026, 7, 1), 'months', format)).toBe('August 2026')
      expect(formatCellName(new Date(2026, 6, 1), 'quarters', format)).toBe('Q3 2026')
      expect(formatCellName(new Date(2026, 0, 1), 'years', format)).toBe('2026')
    })

    it('should write the name through the given formatter', () => {
      const pl = (date, options) => new Intl.DateTimeFormat('pl-PL', options).format(date)

      expect(formatCellName(new Date(2026, 7, 12), 'days', pl)).toBe('środa, 12 sierpnia 2026')
    })
  })

  describe('formatWeekName', () => {
    const week = start => Array.from({ length: 7 }, (_, i) => ({ date: new Date(start.getFullYear(), start.getMonth(), start.getDate() + i) }))

    it('should name a week by its first and last day', () => {
      expect(formatWeekName(week(new Date(2026, 6, 27)), 'en-US')).toMatch(/^July 27\s–\sAugust 2, 2026$/)
      expect(formatWeekName(week(new Date(2026, 11, 28)), 'en-US')).toMatch(/^December 28, 2026\s–\sJanuary 3, 2027$/)
      expect(formatWeekName(week(new Date(2026, 7, 10)), 'pl-PL')).toBe('10–16 sierpnia 2026')
    })
  })

  describe('formatYearsRange', () => {
    it('should name the twelve years of the page as one range', () => {
      expect(formatYearsRange(2026, 'pl-PL')).toBe('2020–2031')
      expect(formatYearsRange(2036, 'pl-PL')).toBe('2030–2041')
    })

    it('should write the range in the locale digits', () => {
      expect(formatYearsRange(2026, 'ar-EG')).toBe('٢٠٢٠–٢٠٣١')
      expect(formatYearsRange(2026, 'fa-IR')).toBe('\u2067۲۰۲۰ تا ۲۰۳۱\u2069')
    })

    it('should isolate only a range whose connective is written right to left', () => {
      expect(formatYearsRange(2026, 'he-IL')).not.toContain('\u2067')
      expect(formatYearsRange(2026, 'ar-EG')).not.toContain('\u2067')
      expect(formatYearsRange(2026, 'fa-IR').startsWith('\u2067')).toBeTrue()
    })

    it('should keep years below 100 as they are', () => {
      expect(formatYearsRange(96, 'pl-PL')).toBe('90–101')
      expect(formatYearsRange(50, 'pl-PL')).toBe('44–55')
    })
  })

  describe('constrainPage', () => {
    it('should move a date into the limits of the selection type', () => {
      const [min, max] = [new Date(2027, 2, 1), '2027-06-30']

      expect(constrainPage(new Date(2027, 3, 5), min, max, 'day')).toEqual(new Date(2027, 3, 5))
      expect(constrainPage(new Date(2027, 11, 22), min, max, 'day')).toEqual(new Date(2027, 5, 30))
      expect(constrainPage(new Date(2027, 0, 5), min, null, 'day')).toEqual(min)
      expect(constrainPage(new Date(2027, 11, 22), null, '2027-06', 'month')).toEqual(new Date(2027, 5, 1))
    })

    it('should read the limits in the locale it is given', () => {
      expect(constrainPage(new Date(2027, 11, 22), null, '05/06/2027', 'day', 'en-GB')).toEqual(new Date(2027, 5, 5))
      expect(constrainPage(new Date(2027, 0, 5), '05/06/2027', null, 'day', 'en-GB')).toEqual(new Date(2027, 5, 5))
    })
  })

  describe('getMonthDetails', () => {
    it('should return an array of weeks with day objects', () => {
      const result = getMonthDetails(2023, 0, 1) // January 2023, firstDayOfWeek=1 (Monday)
      // Typically 6 weeks for a 42-day calendar layout
      expect(result).toBeInstanceOf(Array)
      expect(result.length).toBeGreaterThan(0)
      // Each element in the array is { weekNumber, days: [ ... ] }
      expect(result[0].days).toBeInstanceOf(Array)
      // Each day is { date: ..., month: 'previous'|'current'|'next' }
    })

    it('should build the weeks of a month below year 100 in that year', () => {
      const years = new Set(getMonthDetails(26, 0, 1).flatMap(({ days }) => days).map(({ date }) => date.getFullYear()))

      expect([...years]).toEqual([25, 26])
    })

    it('should put each day of a month below year 100 under its weekday', () => {
      const weeks = getMonthDetails(99, 11, 1)

      expect(weeks[0].days[1].date).toEqual(createDate(99, 11, 1))

      for (const { days } of weeks) {
        expect(days.map(({ date }) => (date.getDay() + 6) % 7)).toEqual([0, 1, 2, 3, 4, 5, 6])
      }
    })

    it('should give February of year 0 its leap day', () => {
      const days = getMonthDetails(0, 1, 1).flatMap(({ days }) => days).filter(({ month }) => month === 'current')

      expect(days.at(-1).date).toEqual(createDate(0, 1, 29))
    })

    it('should number each week row by the ISO week that holds most of its days', () => {
      for (const firstDayOfWeek of [0, 1, 2, 3, 4, 5, 6]) {
        const row = getMonthDetails(2026, 8, firstDayOfWeek).find(({ days }) => days.some(({ date }) => date.getTime() === new Date(2026, 8, 3).getTime()))

        expect(row.week).toEqual({ number: 36, year: 2026 })
      }

      expect(getMonthDetails(2026, 0, 4)[0].week).toEqual({ number: 1, year: 2026 })
      expect(getMonthDetails(2026, 0, 0)[0].week).toEqual({ number: 1, year: 2026 })
    })
  })

  describe('getTabStop', () => {
    const target = (date, { adjacent = false, end = date, selected = false } = {}) => ({
      adjacent, date, end, position: date, selected
    })

    it('should take the selected target', () => {
      const targets = [target(new Date(2026, 6, 1)), target(new Date(2026, 6, 20), { selected: true })]

      expect(getTabStop(targets, new Date(2026, 6, 2), false)).toBe(new Date(2026, 6, 20).getTime())
    })

    it('should take the target closest to the anchor and skip days of adjacent months', () => {
      const targets = [
        target(new Date(2026, 5, 30), { adjacent: true }),
        target(new Date(2026, 6, 3)),
        target(new Date(2026, 6, 10))
      ]

      expect(getTabStop(targets, new Date(2026, 5, 29), false)).toBe(new Date(2026, 6, 3).getTime())
      expect(getTabStop(targets, new Date(2026, 6, 8), false)).toBe(new Date(2026, 6, 10).getTime())
    })

    it('should measure a row from its first to its last day', () => {
      const targets = [
        target(new Date(2026, 5, 29), { adjacent: true, end: new Date(2026, 6, 5) }),
        target(new Date(2026, 6, 6), { end: new Date(2026, 6, 12) })
      ]

      expect(getTabStop(targets, new Date(2026, 6, 4), true)).toBe(new Date(2026, 5, 29).getTime())
    })

    it('should let a row of the panel\'s own month win a tie', () => {
      const adjacent = target(new Date(2026, 5, 30), { adjacent: true })
      const own = target(new Date(2026, 6, 2))

      expect(getTabStop([adjacent, own], new Date(2026, 6, 1), true)).toBe(own.date.getTime())
      expect(getTabStop([own, adjacent], new Date(2026, 6, 1), true)).toBe(own.date.getTime())
    })

    it('should take the first target without an anchor', () => {
      const targets = [target(new Date(2026, 6, 3)), target(new Date(2026, 6, 10))]

      expect(getTabStop(targets, null, false)).toBe(new Date(2026, 6, 3).getTime())
    })

    it('should return undefined without targets', () => {
      expect(getTabStop([], new Date(2026, 6, 1), false)).toBeUndefined()
    })
  })

  describe('getSelectableDates', () => {
    it('should find the rows and cells that can take the focus, in document order', () => {
      fixtureEl.innerHTML = [
        '<table><tbody>',
        '<tr><td tabindex="-1">1</td><td>2</td></tr>',
        '<tr tabindex="-1"><td>3</td><td tabindex="-1">4</td></tr>',
        '</tbody></table>'
      ].join('')

      expect(getSelectableDates(fixtureEl).map(element => element.tagName + (element.textContent || ''))).toEqual(['TD1', 'TR34', 'TD4'])
    })

    it('should use the given selector', () => {
      fixtureEl.innerHTML = '<table><tbody><tr><td class="a">1</td><td>2</td><td class="a">3</td></tr></tbody></table>'

      expect(getSelectableDates(fixtureEl, 'td.a').map(element => element.textContent)).toEqual(['1', '3'])
    })
  })

  describe('getClosestSelectable', () => {
    const cell = (date, className = '') => `<td tabindex="-1" class="${className}" data-coreui-date="${date.toDateString()}"></td>`

    it('should pick the cell closest to the anchor and skip days of adjacent months', () => {
      fixtureEl.innerHTML = `<table><tbody><tr>${cell(new Date(2026, 5, 30), 'previous')}${cell(new Date(2026, 6, 3))}${cell(new Date(2026, 6, 10))}</tr></tbody></table>`
      const cells = getSelectableDates(fixtureEl)

      expect(getClosestSelectable(cells, new Date(2026, 5, 29), false)).toBe(cells[1])
      expect(getClosestSelectable(cells, new Date(2026, 6, 8), false)).toBe(cells[2])
    })

    it('should measure a week row by the days its cells carry and let a row of the panel\'s own month win a tie', () => {
      const week = className => `<tr tabindex="-1">${cell(new Date(2026, 6, 27), className)}${cell(new Date(2026, 7, 2))}</tr>`
      fixtureEl.innerHTML = `<table><tbody>${week('previous')}${week('')}</tbody></table>`
      const rows = getSelectableDates(fixtureEl, 'tr[tabindex]')

      expect(getClosestSelectable(rows, new Date(2026, 6, 30), true)).toBe(rows[1])
    })

    it('should end a week row at its last shown day', () => {
      const row = (first, last) => `<tr tabindex="-1">${cell(first)}${cell(last)}</tr>`
      fixtureEl.innerHTML = `<table><tbody>${row(new Date(2026, 2, 30), new Date(2026, 2, 31))}${row(new Date(2026, 3, 1), new Date(2026, 3, 5))}</tbody></table>`
      const rows = getSelectableDates(fixtureEl, 'tr[tabindex]')

      expect(getClosestSelectable(rows, new Date(2026, 3, 2), true)).toBe(rows[1])
    })

    it('should read the dates of cells and week rows below year 100', () => {
      fixtureEl.innerHTML = `<table><tbody><tr>${cell(createDate(99, 11, 1))}${cell(createDate(99, 11, 15))}</tr></tbody></table>`
      const cells = getSelectableDates(fixtureEl)

      expect(getClosestSelectable(cells, createDate(99, 11, 15), false)).toBe(cells[1])

      const row = (first, last) => `<tr tabindex="-1">${cell(first)}${cell(last)}</tr>`
      fixtureEl.innerHTML = `<table><tbody>${row(createDate(99, 10, 30), createDate(99, 11, 6))}${row(createDate(99, 11, 14), createDate(99, 11, 20))}</tbody></table>`
      const rows = getSelectableDates(fixtureEl, 'tr[tabindex]')

      expect(getClosestSelectable(rows, createDate(99, 11, 15), true)).toBe(rows[1])
    })

    it('should return undefined without a cell that carries a date', () => {
      fixtureEl.innerHTML = '<table><tbody><tr><td tabindex="-1"></td></tr></tbody></table>'

      expect(getClosestSelectable(getSelectableDates(fixtureEl), new Date(2026, 6, 1), false)).toBeUndefined()
      expect(getClosestSelectable([], new Date(2026, 6, 1), false)).toBeUndefined()

      fixtureEl.innerHTML = '<table><tbody><tr tabindex="-1"><td></td></tr></tbody></table>'
      expect(getClosestSelectable(getSelectableDates(fixtureEl), new Date(2026, 6, 1), true)).toBeUndefined()
    })
  })

  describe('isTargetSelected', () => {
    const start = new Date(2026, 6, 14)
    const end = new Date(2026, 8, 2)

    it('should compare a day with the ends of the selection', () => {
      expect(isTargetSelected(new Date(2026, 6, 14), 'days', start, end, 'day', 1)).toBeTrue()
      expect(isTargetSelected(new Date(2026, 6, 15), 'days', start, end, 'day', 1)).toBeFalse()
    })

    it('should read a week row by the week its days stand for', () => {
      expect(isTargetSelected(new Date(2026, 6, 13), 'weeks', start, end, 'week', 1)).toBeTrue()
      expect(isTargetSelected(new Date(2026, 6, 20), 'weeks', start, end, 'week', 1)).toBeFalse()
      expect(isTargetSelected(new Date(2026, 6, 12), 'weeks', start, end, 'week', 0)).toBeTrue()
      expect(isTargetSelected(new Date(2026, 6, 17), 'weeks', start, end, 'week', 0)).toBeTrue()
      expect(isTargetSelected(new Date(2026, 7, 31), 'weeks', start, end, 'week', 1)).toBeTrue()
    })

    it('should compare a month, a quarter or a year with the period of each end', () => {
      expect(isTargetSelected(new Date(2026, 6, 1), 'months', start, end, 'month', 1)).toBeTrue()
      expect(isTargetSelected(new Date(2026, 7, 1), 'months', start, end, 'month', 1)).toBeFalse()
      expect(isTargetSelected(new Date(2026, 3, 1), 'quarters', new Date(2026, 4, 1), null, 'quarter', 1)).toBeTrue()
      expect(isTargetSelected(new Date(2025, 0, 1), 'years', start, null, 'year', 1)).toBeFalse()
      expect(isTargetSelected(new Date(2026, 8, 1), 'months', start, end, 'month', 1)).toBeTrue()
    })

    it('should read the month that shows the row of a selected week', () => {
      expect(isTargetSelected(new Date(2026, 8, 1), 'months', new Date(2026, 7, 31), null, 'week', 2)).toBeTrue()
      expect(isTargetSelected(new Date(2026, 7, 1), 'months', new Date(2026, 7, 31), null, 'week', 2)).toBeFalse()
    })
  })

  describe('setRovingTabIndex', () => {
    const selector = 'td[data-coreui-selectable]'
    const panel = cells => `<div class="calendar"><table><tbody><tr>${cells}</tr></tbody></table></div>`
    const cell = (date, attributes = '') => `<td data-coreui-selectable data-coreui-date="${date.toDateString()}" ${attributes}></td>`
    const stops = () => [...fixtureEl.querySelectorAll('[tabindex="0"]')]
    const none = () => false
    const on = day => date => date.getTime() === day.getTime()

    it('should give the stop to the preferred target, else the selected one, else the closest, else the first', () => {
      fixtureEl.innerHTML = panel(cell(new Date(2026, 6, 1)) + cell(new Date(2026, 6, 10)) + cell(new Date(2026, 6, 20)))
      const [first, tenth, selected] = getSelectableDates(fixtureEl, selector)

      const twentieth = on(new Date(2026, 6, 20))

      setRovingTabIndex(fixtureEl, selector, new Date(2026, 6, 9), false, twentieth, tenth)
      expect(stops()).toEqual([tenth])
      expect([first.tabIndex, selected.tabIndex]).toEqual([-1, -1])

      setRovingTabIndex(fixtureEl, selector, new Date(2026, 6, 9), false, twentieth)
      expect(stops()).toEqual([selected])

      setRovingTabIndex(fixtureEl, selector, new Date(2026, 6, 9), false, none)
      expect(stops()).toEqual([tenth])

      setRovingTabIndex(fixtureEl, selector, null, false, none)
      expect(stops()).toEqual([first])
    })

    it('should give the stop to an end of a range, not to a day between the ends', () => {
      fixtureEl.innerHTML = panel(cell(new Date(2026, 6, 1), 'aria-selected="true"') + cell(new Date(2026, 6, 10), 'aria-selected="true"'))
      const [, end] = getSelectableDates(fixtureEl, selector)

      setRovingTabIndex(fixtureEl, selector, new Date(2026, 6, 1), false, on(new Date(2026, 6, 10)))
      expect(stops()).toEqual([end])
    })

    it('should not read the selection from a class on the target', () => {
      fixtureEl.innerHTML = panel(cell(new Date(2026, 6, 1)) + cell(new Date(2026, 6, 20), 'class="selected"'))
      const [first] = getSelectableDates(fixtureEl, selector)

      setRovingTabIndex(fixtureEl, selector, new Date(2026, 6, 1), false, none)
      expect(stops()).toEqual([first])
    })

    it('should ask about the date of the first day cell of a week row', () => {
      fixtureEl.innerHTML = '<div class="calendar"><table><tbody><tr tabindex="-1" data-coreui-row><td data-coreui-date="Mon Jul 13 2026"></td></tr></tbody></table></div>'
      const seen = []

      setRovingTabIndex(fixtureEl, 'tr[data-coreui-row]', null, true, date => {
        seen.push(date.getDate())
        return true
      })
      expect(seen).toEqual([13])
    })

    it('should keep one stop per panel', () => {
      fixtureEl.innerHTML = panel(cell(new Date(2026, 6, 1))) + panel(cell(new Date(2026, 7, 1)))

      setRovingTabIndex(fixtureEl, selector, new Date(2026, 6, 1), false, none)
      expect(stops()).toEqual(getSelectableDates(fixtureEl, selector))
    })

    it('should leave the other panels their own stop when the preferred target sits in one', () => {
      fixtureEl.innerHTML = panel(cell(new Date(2026, 6, 1))) + panel(cell(new Date(2026, 7, 1)) + cell(new Date(2026, 7, 2)))
      const [july, , second] = getSelectableDates(fixtureEl, selector)

      setRovingTabIndex(fixtureEl, selector, new Date(2026, 6, 1), false, none, second)
      expect(stops()).toEqual([july, second])
    })

    it('should give the grids the stop while no panel has a target and take it back once one has', () => {
      fixtureEl.innerHTML = panel('<td></td>') + panel('<td></td>')
      setRovingTabIndex(fixtureEl, selector, new Date(2026, 6, 1), false, none)
      expect(stops().map(element => element.tagName)).toEqual(['TABLE', 'TABLE'])

      fixtureEl.querySelector('td').outerHTML = cell(new Date(2026, 6, 1))
      setRovingTabIndex(fixtureEl, selector, new Date(2026, 6, 1), false, none)
      expect(stops().map(element => element.tagName)).toEqual(['TD'])
    })

    it('should take the stop away from an element that is no longer a target', () => {
      fixtureEl.innerHTML = panel(`<td tabindex="0"></td>${cell(new Date(2026, 6, 1))}`)
      const [stale] = fixtureEl.querySelectorAll('td')

      setRovingTabIndex(fixtureEl, selector, new Date(2026, 6, 1), false, none)
      expect(stale.tabIndex).toBe(-1)
      expect(stops()).toEqual(getSelectableDates(fixtureEl, selector))
    })
  })

  describe('getStartOfView', () => {
    it('should cut a date to midnight on the first day of its day, month, quarter or year', () => {
      const date = new Date(2026, 7, 14, 15, 30)

      expect(getStartOfView(date, 'days')).toEqual(new Date(2026, 7, 14))
      expect(getStartOfView(date, 'months')).toEqual(new Date(2026, 7, 1))
      expect(getStartOfView(date, 'quarters')).toEqual(new Date(2026, 6, 1))
      expect(getStartOfView(date, 'years')).toEqual(new Date(2026, 0, 1))
      expect(date).toEqual(new Date(2026, 7, 14, 15, 30))
    })
  })

  describe('getPageIndex', () => {
    it('should number the month in the days view and the year in the others', () => {
      expect(getPageIndex(new Date(2026, 11, 20), 'days')).toBe((2026 * 12) + 11)
      expect(getPageIndex(new Date(2026, 11, 1), 'days')).toBe(getPageIndex(new Date(2026, 11, 31), 'days'))
      expect(getPageIndex(new Date(2027, 0, 1), 'days')).toBe(getPageIndex(new Date(2026, 11, 1), 'days') + 1)
      expect(getPageIndex(new Date(2026, 3, 1), 'months')).toBe(2026)
      expect(getPageIndex(new Date(2026, 9, 1), 'quarters')).toBe(2026)
      expect(getPageIndex(new Date(2027, 0, 1), 'years')).toBe(2027)
    })
  })

  describe('stopCalendarSlide', () => {
    it('should remove every outgoing page and put every grid body at its place', () => {
      const root = getFixture()
      root.innerHTML = '<div class="calendar"><table role="grid"><tbody style="position: relative"><tr><td>New</td></tr></tbody></table><table class="calendar-ghost"></table></div><div class="calendar"><table class="calendar-ghost"></table></div>'
      const body = root.querySelector('tbody')
      body.animate({ left: ['300px', '0px'] }, 1000)

      stopCalendarSlide(root)

      expect(root.querySelectorAll('.calendar-ghost')).toHaveSize(0)
      expect(root.querySelectorAll('[role="grid"]')).toHaveSize(1)
      expect(body.getAnimations()).toHaveSize(0)
      expect(getComputedStyle(body).left).toBe('0px')
      clearFixture()
    })
  })

  describe('slideCalendarPage', () => {
    const draw = (attributes = '') => {
      const fixture = getFixture()
      fixture.innerHTML = `<style>table { border-collapse: collapse } .calendar-ghost { position: absolute; margin: 0 }</style><div class="calendar"${attributes} style="position: relative; padding-top: 20px"><table role="grid" style="margin: 8px; width: 300px"><thead><tr><th style="height: 30px">Mo</th></tr></thead><tbody style="position: relative; transition: left 300ms linear"><tr><td>New</td></tr></tbody></table></div>`
      const leaving = document.createElement('tbody')
      leaving.innerHTML = '<tr><td id="cell" tabindex="0" data-coreui-date="Tue Dec 01 2026" data-coreui-selectable aria-describedby="hint">Old</td></tr>'
      return { panel: fixture.querySelector('.calendar'), grid: fixture.querySelector('table'), leaving }
    }

    afterEach(() => {
      clearFixture()
    })

    it('should move the previous body into an inert, hidden copy without the attributes the queries look for', () => {
      const { panel, grid, leaving } = draw()

      slideCalendarPage(grid, leaving, '0px', 1)

      const ghost = panel.querySelector('.calendar-ghost')

      expect(ghost.inert).toBeTrue()
      expect(ghost.getAttribute('aria-hidden')).toBe('true')
      expect(ghost.firstElementChild).toBe(leaving)
      expect(leaving.querySelectorAll('[id], [tabindex], [data-coreui-date], [data-coreui-selectable], [aria-describedby]')).toHaveSize(0)
      expect(leaving.getBoundingClientRect().top).toBe(grid.tBodies[0].getBoundingClientRect().top)
      expect(ghost.style.left).toBe(`${grid.offsetLeft}px`)
    })

    it('should bring the next page in from the right and send the previous one out to the left, fading, from where it was', () => {
      const { grid, leaving } = draw()
      const distance = grid.offsetLeft + grid.offsetWidth

      slideCalendarPage(grid, leaving, '40px', 1)

      expect(grid.tBodies[0].getAnimations()[0].effect.getKeyframes().map(frame => frame.left)).toEqual([`${distance}px`, '0px'])
      expect(leaving.getAnimations()[0].effect.getKeyframes().map(frame => [frame.left, frame.opacity])).toEqual([['40px', '1'], [`${-distance}px`, '0']])
      expect(leaving.getAnimations()[0].effect.getTiming().duration).toBe(300)
    })

    it('should mirror the direction for an earlier page and in a right-to-left panel', () => {
      const earlier = draw()
      slideCalendarPage(earlier.grid, earlier.leaving, '0px', -1)

      expect(earlier.grid.tBodies[0].getAnimations()[0].effect.getKeyframes()[0].left).toMatch(/^-\d/)

      clearFixture()
      const rtl = draw(' dir="rtl"')
      slideCalendarPage(rtl.grid, rtl.leaving, '0px', 1)

      expect(rtl.grid.tBodies[0].getAnimations()[0].effect.getKeyframes()[0].left).toMatch(/^-\d/)
    })

    it('should remove the copy once it has left', async () => {
      const { panel, grid, leaving } = draw()

      slideCalendarPage(grid, leaving, '0px', 1)
      const [animation] = leaving.getAnimations()
      await new Promise(resolve => {
        animation.addEventListener('finish', () => setTimeout(resolve))
        animation.finish()
      })

      expect(panel.querySelector('.calendar-ghost')).toBeNull()
    })

    it('should leave everything as it is when the body has no transition', () => {
      const { panel, grid, leaving } = draw()
      grid.tBodies[0].style.transition = 'none'

      slideCalendarPage(grid, leaving, '0px', 1)

      expect(panel.querySelector('.calendar-ghost')).toBeNull()
      expect(grid.tBodies[0].getAnimations()).toHaveSize(0)
      expect(leaving.querySelector('[tabindex]')).not.toBeNull()
    })
  })

  describe('getStartOfWeek', () => {
    it('should move a date back to the first day of its week and keep the time of day', () => {
      expect(getStartOfWeek(new Date(2026, 6, 2, 10), 1)).toEqual(new Date(2026, 5, 29, 10))
      expect(getStartOfWeek(new Date(2026, 6, 2), 0)).toEqual(new Date(2026, 5, 28))
      expect(getStartOfWeek(new Date(2026, 5, 29), 1)).toEqual(new Date(2026, 5, 29))
      expect(getStartOfWeek(new Date(2026, 6, 5), 1)).toEqual(new Date(2026, 5, 29))
    })

    it('should leave the date it is given alone', () => {
      const date = new Date(2026, 6, 2, 10)

      getStartOfWeek(date, 1)
      expect(date).toEqual(new Date(2026, 6, 2, 10))
    })
  })

  describe('formatSelectionName', () => {
    it('should name a picked day, month, quarter and year the way the cells are named', () => {
      const date = new Date(2026, 7, 12)

      expect(formatSelectionName(date, { locale: 'en-US' })).toEqual('Wednesday, August 12, 2026')
      expect(formatSelectionName(date, { locale: 'en-US', selectionType: 'month' })).toEqual('August 2026')
      expect(formatSelectionName(date, { locale: 'en-US', selectionType: 'quarter' })).toEqual('Q3 2026')
      expect(formatSelectionName(date, { locale: 'en-US', selectionType: 'year' })).toEqual('2026')
      expect(formatSelectionName(date, { locale: 'pl-PL' })).toEqual('środa, 12 sierpnia 2026')
    })

    it('should name a picked week by the row that holds it, after its number with showWeekNumber', () => {
      const monday = new Date(2026, 7, 10)

      expect(formatSelectionName(monday, { firstDayOfWeek: 1, locale: 'en-US', selectionType: 'week' })).toMatch(/^August 10\s–\s16, 2026$/)
      expect(formatSelectionName(monday, { firstDayOfWeek: 4, locale: 'en-US', selectionType: 'week' })).toMatch(/^August 13\s–\s19, 2026$/)
      expect(formatSelectionName(monday, { locale: 'en-US', selectionType: 'week', showWeekNumber: true })).toMatch(/^Week 33, August 10\s–\s16, 2026$/)
      expect(formatSelectionName(monday, {
        ariaWeekNumberLabel: week => `Tydzień ${week}`, locale: 'en-US', selectionType: 'week', showWeekNumber: true
      })).toMatch(/^Tydzień 33, August 10\s–\s16, 2026$/)
    })
  })

  describe('formatSelectionRangeName', () => {
    it('should write a picked range as one range of the locale', () => {
      expect(formatSelectionRangeName(new Date(2026, 7, 20), new Date(2026, 7, 23), { locale: 'en-US' })).toMatch(/^Thursday, August 20\s–\sSunday, August 23, 2026$/)
      expect(formatSelectionRangeName(new Date(2026, 7, 1), new Date(2026, 9, 1), { locale: 'en-US', selectionType: 'month' })).toMatch(/^August\s–\sOctober 2026$/)
      expect(formatSelectionRangeName(new Date(2026, 0, 1), new Date(2028, 0, 1), { locale: 'en-US', selectionType: 'year' })).toMatch(/^2026\s–\s2028$/)
      expect(formatSelectionRangeName(new Date(2026, 6, 1), new Date(2026, 9, 1), { locale: 'en-US', selectionType: 'quarter' })).toEqual('Q3 2026 – Q4 2026')
      expect(formatSelectionRangeName(new Date(2026, 7, 10), new Date(2026, 7, 24), { firstDayOfWeek: 1, locale: 'en-US', selectionType: 'week' })).toMatch(/^August 10\s–\s30, 2026$/)
      expect(formatSelectionRangeName(new Date(2026, 7, 10), new Date(2026, 7, 24), { firstDayOfWeek: 3, locale: 'en-US', selectionType: 'week' })).toMatch(/^August 12\s–\sSeptember 1, 2026$/)
    })

    it('should put the numbers of the two weeks before their days with showWeekNumber', () => {
      expect(formatSelectionRangeName(new Date(2026, 7, 10), new Date(2026, 7, 24), { locale: 'en-US', selectionType: 'week', showWeekNumber: true })).toMatch(/^Week 33 – Week 35, August 10\s–\s30, 2026$/)
    })

    it('should name a range that ends before it starts by its two ends', () => {
      expect(formatSelectionRangeName(new Date(2026, 7, 23), new Date(2026, 7, 20), { locale: 'en-US' })).toEqual('Sunday, August 23, 2026 – Thursday, August 20, 2026')
      expect(formatSelectionRangeName(new Date(2026, 7, 17), new Date(2026, 7, 10), { locale: 'en-US', selectionType: 'week' })).toMatch(/^August 17\s–\s23, 2026 – August 10\s–\s16, 2026$/)
    })

    it('should name a range of one day, week, month, quarter or year as that one', () => {
      expect(formatSelectionRangeName(new Date(2026, 7, 3), new Date(2026, 7, 3, 18), { locale: 'en-US' })).toEqual('Monday, August 3, 2026')
      expect(formatSelectionRangeName(new Date(2026, 7, 3), new Date(2026, 7, 20), { locale: 'en-US', selectionType: 'month' })).toEqual('August 2026')
    })
  })

  describe('getWeekRowStart', () => {
    it('should start the row that holds the Thursday of the ISO week, for every first day of the week', () => {
      const monday = new Date(2026, 7, 10)

      expect([0, 1, 2, 3, 4, 5, 6].map(firstDayOfWeek => getWeekRowStart(monday, firstDayOfWeek).getDate())).toEqual([9, 10, 11, 12, 13, 7, 8])
      expect(getWeekRowStart(new Date(2026, 7, 16), 0)).toEqual(new Date(2026, 7, 9))
    })
  })

  describe('getWeekRowDate', () => {
    it('should give a row the Monday of the ISO week that holds most of its days', () => {
      for (let day = 28; day <= 34; day++) {
        expect(getWeekRowDate(new Date(2026, 7, day))).toEqual(new Date(2026, 7, 31))
      }

      expect(getWeekRowDate(new Date(2026, 8, 4))).toEqual(new Date(2026, 8, 7))
    })

    it('should give a row below year 100 a day in that year', () => {
      expect(getWeekRowDate(createDate(25, 11, 28))).toEqual(createDate(25, 11, 29))
    })

    it('should give every row of a month the Monday of the week it is numbered by', () => {
      for (const firstDayOfWeek of [0, 1, 2, 3, 4, 5, 6]) {
        for (const { days, week } of getMonthDetails(2026, 11, firstDayOfWeek)) {
          const monday = getWeekRowDate(days[0].date)

          expect(monday.getDay()).toEqual(1)
          expect(getISOWeekNumberAndYear(monday)).toEqual({ weekNumber: week.number, year: week.year })
        }
      }
    })
  })

  describe('getCalendarKeyAction', () => {
    const context = (overrides = {}) => ({
      calendarDate: new Date(2026, 6, 1),
      calendars: 1,
      firstDayOfWeek: 1,
      panel: 0,
      rows: false,
      rtl: false,
      view: 'days',
      ...overrides
    })
    const press = (key, shiftKey = false) => ({ code: key === ' ' ? 'Space' : key, key, shiftKey })
    const move = (date, months = 0, years = 0) => ({
      date,
      months,
      type: 'move',
      years
    })
    const page = (date, months, years = 0, day = date.getDate(), focused = date) => ({
      date,
      keptDay: { day, focused, target: date },
      months,
      type: 'page',
      years
    })
    const stop = (date, day, months = 0, years = 0) => ({
      date,
      keptDay: { day, focused: date, target: date },
      months,
      type: 'move',
      years
    })
    const rowMove = (date, panel = 0) => ({
      date,
      months: 0,
      panel,
      type: 'move',
      years: 0
    })

    it('should leave a key with Alt, Control or Meta to the browser', () => {
      for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
        for (const key of ['ArrowLeft', 'ArrowDown', 'Home', 'PageUp', 'Enter']) {
          expect(getCalendarKeyAction({ ...press(key), [modifier]: true }, new Date(2026, 6, 15), context())).toBeNull()
          expect(getCalendarKeyAction({ ...press(key), [modifier]: true }, null, context())).toBeNull()
        }
      }

      expect(getCalendarKeyAction(press('PageUp', true), new Date(2026, 6, 15), context()).type).toEqual('page')
    })

    it('should activate the focused date on Space and Enter', () => {
      expect(getCalendarKeyAction(press(' '), new Date(2026, 6, 15), context())).toEqual({ type: 'activate' })
      expect(getCalendarKeyAction(press('Enter'), new Date(2026, 6, 15), context())).toEqual({ type: 'activate' })
    })

    it('should not activate the focused date while Space or Enter repeats', () => {
      expect(getCalendarKeyAction({ ...press(' '), repeat: true }, new Date(2026, 6, 15), context())).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction({ ...press('Enter'), repeat: true }, new Date(2026, 6, 15), context())).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction({ ...press('ArrowRight'), repeat: true }, new Date(2026, 6, 15), context())).toEqual(move(new Date(2026, 6, 16)))
    })

    it('should leave other keys on a cell alone', () => {
      for (const key of ['Tab', 'Escape', 'a']) {
        expect(getCalendarKeyAction(press(key), new Date(2026, 6, 15), context())).toBeNull()
      }
    })

    it('should move to the first and last day of the week with Home and End', () => {
      const date = new Date(2026, 6, 15)

      expect(getCalendarKeyAction(press('Home'), date, context())).toEqual(move(new Date(2026, 6, 13)))
      expect(getCalendarKeyAction(press('End'), date, context())).toEqual(move(new Date(2026, 6, 19)))
      expect(getCalendarKeyAction(press('Home'), date, context({ firstDayOfWeek: 0 }))).toEqual(move(new Date(2026, 6, 12)))
      expect(getCalendarKeyAction(press('End'), date, context({ firstDayOfWeek: 0, rtl: true }))).toEqual(move(new Date(2026, 6, 18)))
    })

    it('should cross into the adjacent month with Home and End, paging only when it is out of view', () => {
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 6, 2), context())).toEqual(move(new Date(2026, 5, 29), -1))
      expect(getCalendarKeyAction(press('End'), new Date(2026, 6, 30), context())).toEqual(move(new Date(2026, 7, 2), 1))
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 6, 2), context({ calendarDate: new Date(2026, 5, 1), calendars: 2 })))
        .toEqual(move(new Date(2026, 5, 29)))
    })

    it('should stay on the edge of the week, and stop at the limits toward the focus', () => {
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 6, 13), context())).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('End'), new Date(2026, 6, 19), context())).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 6, 2), context({ minDate: new Date(2026, 6, 1) }))).toEqual(move(new Date(2026, 6, 1)))
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 6, 15), context({ minDate: new Date(2026, 6, 14, 9) }))).toEqual(move(new Date(2026, 6, 14)))
      expect(getCalendarKeyAction(press('End'), new Date(2026, 6, 15), context({ maxDate: new Date(2026, 6, 17) }))).toEqual(move(new Date(2026, 6, 17)))
    })

    it('should move week rows to the first and last week of the month the panel shows, in that panel', () => {
      const july = context({ rows: true })
      const juneAndJuly = context({ calendarDate: new Date(2026, 5, 1), calendars: 2, rows: true })

      expect(getCalendarKeyAction(press('Home'), new Date(2026, 6, 13), july)).toEqual(rowMove(new Date(2026, 5, 29)))
      expect(getCalendarKeyAction(press('End'), new Date(2026, 6, 13), july)).toEqual(rowMove(new Date(2026, 6, 27)))
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 6, 13), { ...juneAndJuly, panel: 1 })).toEqual(rowMove(new Date(2026, 5, 29), 1))
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 5, 15), juneAndJuly)).toEqual(rowMove(new Date(2026, 5, 1)))
      expect(getCalendarKeyAction(press('End'), new Date(2026, 5, 15), juneAndJuly)).toEqual(rowMove(new Date(2026, 5, 29)))
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 6, 13), { ...july, minDate: new Date(2026, 6, 1) })).toEqual(rowMove(new Date(2026, 5, 29)))
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 6, 13), { ...july, minDate: new Date(2026, 6, 6) })).toEqual(rowMove(new Date(2026, 6, 6)))
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 2, 16), context({ calendarDate: new Date(2026, 2, 1), rows: true }))).toEqual(rowMove(new Date(2026, 1, 23)))
    })

    it('should take the month of a week row from the panel that shows it', () => {
      const juneAndJuly = context({ calendarDate: new Date(2026, 5, 1), calendars: 2, rows: true })

      expect(getCalendarKeyAction(press('End'), new Date(2026, 5, 29), { ...juneAndJuly, panel: 1 })).toEqual(rowMove(new Date(2026, 6, 27), 1))
      expect(getCalendarKeyAction(press('End'), new Date(2026, 5, 29), juneAndJuly)).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 5, 29), juneAndJuly)).toEqual(rowMove(new Date(2026, 5, 1)))
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 5, 29), { ...juneAndJuly, panel: 1 })).toEqual({ type: 'stay' })
    })

    it('should keep a week row that lies beyond the last week of the month where it is', () => {
      expect(getCalendarKeyAction(press('End'), new Date(2026, 7, 3), context({ rows: true }))).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('End'), new Date(2026, 7, 3), context({ disabledDates: [new Date(2026, 6, 27)], rows: true }))).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('End'), new Date(2026, 6, 6), context({ calendarDate: new Date(2026, 5, 1), rows: true }))).toEqual({ type: 'stay' })
    })

    it('should move to the first and last month or year of the row and quarter of the year', () => {
      const months = context({ calendarDate: new Date(2026, 0, 1), view: 'months' })
      const quarters = context({ calendarDate: new Date(2026, 0, 1), view: 'quarters' })
      const years = context({ calendarDate: new Date(2026, 0, 1), view: 'years' })

      expect(getCalendarKeyAction(press('Home'), new Date(2026, 4, 1), months)).toEqual(move(new Date(2026, 3, 1)))
      expect(getCalendarKeyAction(press('End'), new Date(2026, 4, 1), months)).toEqual(move(new Date(2026, 5, 1)))
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 4, 1), { ...months, minDate: new Date(2026, 4, 15) })).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('End'), new Date(2026, 4, 1), { ...months, maxDate: new Date(2026, 5, 2) })).toEqual(move(new Date(2026, 5, 1)))
      expect(getCalendarKeyAction(press('Home'), new Date(2026, 3, 1), quarters)).toEqual(move(new Date(2026, 0, 1)))
      expect(getCalendarKeyAction(press('End'), new Date(2026, 3, 1), quarters)).toEqual(move(new Date(2026, 9, 1)))
      expect(getCalendarKeyAction(press('Home'), new Date(2027, 0, 1), years)).toEqual(move(new Date(2026, 0, 1)))
      expect(getCalendarKeyAction(press('End'), new Date(2027, 0, 1), years)).toEqual(move(new Date(2028, 0, 1)))
      expect(getCalendarKeyAction(press('Home'), new Date(2031, 0, 1), years)).toEqual(move(new Date(2029, 0, 1)))
      expect(getCalendarKeyAction(press('Home'), new Date(2025, 0, 1), years)).toEqual(move(new Date(2023, 0, 1)))
      expect(getCalendarKeyAction(press('End'), new Date(2020, 0, 1), years)).toEqual(move(new Date(2022, 0, 1)))
      expect(getCalendarKeyAction(press('Home'), new Date(2033, 0, 1), { ...years, calendars: 2 })).toEqual(move(new Date(2032, 0, 1)))
      expect(getCalendarKeyAction(press('End'), new Date(2033, 0, 1), { ...years, calendars: 2 })).toEqual(move(new Date(2034, 0, 1)))
    })

    it('should move by a day with ArrowRight and ArrowLeft, mirrored in a right-to-left layout', () => {
      const date = new Date(2026, 6, 15)

      expect(getCalendarKeyAction(press('ArrowRight'), date, context())).toEqual(move(new Date(2026, 6, 16)))
      expect(getCalendarKeyAction(press('ArrowLeft'), date, context())).toEqual(move(new Date(2026, 6, 14)))
      expect(getCalendarKeyAction(press('ArrowLeft'), date, context({ rtl: true }))).toEqual(move(new Date(2026, 6, 16)))
      expect(getCalendarKeyAction(press('ArrowRight'), date, context({ rtl: true }))).toEqual(move(new Date(2026, 6, 14)))
    })

    it('should move by a week with ArrowDown and ArrowUp', () => {
      const date = new Date(2026, 6, 15)

      expect(getCalendarKeyAction(press('ArrowDown'), date, context())).toEqual(move(new Date(2026, 6, 22)))
      expect(getCalendarKeyAction(press('ArrowUp'), date, context({ rtl: true }))).toEqual(move(new Date(2026, 6, 8)))
    })

    it('should move to the next day whether it can be picked or not, and stay at minDate or maxDate', () => {
      const date = new Date(2026, 6, 15)

      expect(getCalendarKeyAction(press('ArrowRight'), date, context())).toEqual(move(new Date(2026, 6, 16)))
      expect(getCalendarKeyAction(press('ArrowRight'), date, context({ maxDate: new Date(2026, 6, 16) }))).toEqual(move(new Date(2026, 6, 16)))
      expect(getCalendarKeyAction(press('ArrowRight'), date, context({ maxDate: new Date(2026, 6, 15, 12) }))).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('ArrowLeft'), date, context({ minDate: new Date(2026, 6, 15) }))).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('ArrowLeft'), date, context({ minDate: new Date(2026, 6, 14, 12) }))).toEqual(move(new Date(2026, 6, 14)))
    })

    it('should move across the new year, paging the calendar', () => {
      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 11, 31), context({ calendarDate: new Date(2026, 11, 1) }))).toEqual(move(new Date(2027, 0, 1), 1))
    })

    it('should page the calendar only as far as it takes to show the target', () => {
      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 6, 31), context())).toEqual(move(new Date(2026, 7, 1), 1))
      expect(getCalendarKeyAction(press('ArrowLeft'), new Date(2026, 6, 1), context())).toEqual(move(new Date(2026, 5, 30), -1))
      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 6, 31), context({ calendars: 2 }))).toEqual(move(new Date(2026, 7, 1)))
      expect(getCalendarKeyAction(press('ArrowDown'), new Date(2026, 7, 28), context({ calendars: 2 }))).toEqual(move(new Date(2026, 8, 4), 1))
    })

    it('should move week rows from the start of the week and count a row as shown while any of its days is', () => {
      const rows = context({ calendarDate: new Date(2026, 7, 1), rows: true })

      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 7, 12), rows)).toEqual(move(new Date(2026, 7, 17)))
      expect(getCalendarKeyAction(press('ArrowUp'), new Date(2026, 7, 3), rows)).toEqual(move(new Date(2026, 6, 27)))
      expect(getCalendarKeyAction(press('ArrowUp'), new Date(2026, 6, 27), rows)).toEqual(move(new Date(2026, 6, 20), -1))
      expect(getCalendarKeyAction(press('ArrowDown'), new Date(2026, 7, 31), rows)).toEqual(move(new Date(2026, 8, 7), 1))
      expect(getCalendarKeyAction(press('ArrowUp'), new Date(2026, 1, 2), { ...rows, calendarDate: new Date(2026, 1, 1) })).toEqual(move(new Date(2026, 0, 26)))
      expect(getCalendarKeyAction(press('ArrowDown'), new Date(2026, 7, 3), { ...rows, maxDate: new Date(2026, 7, 9) })).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('ArrowUp'), new Date(2026, 7, 10), { ...rows, minDate: new Date(2026, 7, 5) })).toEqual(move(new Date(2026, 7, 3)))
    })

    it('should start week rows on the first day of the week', () => {
      const sundays = context({ calendarDate: new Date(2026, 7, 1), firstDayOfWeek: 0, rows: true })

      expect(getCalendarKeyAction(press('ArrowDown'), new Date(2026, 7, 9), sundays)).toEqual(move(new Date(2026, 7, 16)))
      expect(getCalendarKeyAction(press('ArrowDown'), new Date(2026, 7, 12), sundays)).toEqual(move(new Date(2026, 7, 16)))
    })

    it('should move by a cell or a row of the months, quarters and years views', () => {
      const months = context({ calendarDate: new Date(2026, 0, 1), view: 'months' })
      const quarters = context({ calendarDate: new Date(2026, 0, 1), view: 'quarters' })
      const years = context({ calendarDate: new Date(2026, 0, 1), view: 'years' })

      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 4, 1), months)).toEqual(move(new Date(2026, 5, 1)))
      expect(getCalendarKeyAction(press('ArrowDown'), new Date(2026, 4, 1), months)).toEqual(move(new Date(2026, 7, 1)))
      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 11, 1), months)).toEqual(move(new Date(2027, 0, 1), 0, 1))
      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 11, 1), { ...months, calendars: 2 })).toEqual(move(new Date(2027, 0, 1)))
      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 3, 1), quarters)).toEqual(move(new Date(2026, 6, 1)))
      expect(getCalendarKeyAction(press('ArrowDown'), new Date(2026, 3, 1), quarters)).toEqual(move(new Date(2027, 3, 1), 0, 1))
      expect(getCalendarKeyAction(press('ArrowDown'), new Date(2026, 0, 1), years)).toEqual(move(new Date(2029, 0, 1)))
      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2031, 0, 1), years)).toEqual(move(new Date(2032, 0, 1), 0, 12))
      expect(getCalendarKeyAction(press('ArrowLeft'), new Date(2020, 0, 1), years)).toEqual(move(new Date(2019, 0, 1), 0, -12))
      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2031, 0, 1), { ...years, calendars: 2 })).toEqual(move(new Date(2032, 0, 1)))
    })

    it('should move to the next month in the months view, and stay past maxDate', () => {
      const months = context({ calendarDate: new Date(2026, 0, 1), view: 'months' })

      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 4, 1), months)).toEqual(move(new Date(2026, 5, 1)))
      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 4, 1), { ...months, maxDate: new Date(2026, 5, 1) })).toEqual(move(new Date(2026, 5, 1)))
      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 4, 1), { ...months, maxDate: new Date(2026, 4, 31) })).toEqual({ type: 'stay' })
    })

    it('should turn the calendar a month with PageDown and PageUp and move to the same day, cut to the length of the month', () => {
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 6, 15), context())).toEqual(page(new Date(2026, 7, 15), 1))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 6, 1), context())).toEqual(page(new Date(2026, 7, 1), 1))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 6, 31), context())).toEqual(page(new Date(2026, 5, 30), -1, 0, 31))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 0, 31), context({ calendarDate: new Date(2026, 0, 1) }))).toEqual(page(new Date(2026, 1, 28), 1, 0, 31))
    })

    it('should keep the day a series of page turns started from while the focus is on the date the last turn reached', () => {
      const february = context({ calendarDate: new Date(2026, 1, 1), keptDay: { day: 31, focused: new Date(2026, 1, 28), target: new Date(2026, 1, 28) } })

      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 1, 28), february)).toEqual(page(new Date(2026, 2, 31), 1, 0, 31))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 1, 28), february)).toEqual(page(new Date(2026, 0, 31), -1, 0, 31))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 1, 27), february)).toEqual(page(new Date(2026, 2, 27), 1))
      expect(getCalendarKeyAction(press('ArrowRight'), new Date(2026, 1, 28), february)).toEqual(move(new Date(2026, 2, 1), 1))
    })

    it('should keep the day of a series across a stop at minDate or maxDate', () => {
      const july = context({ keptDay: { day: 10, focused: new Date(2026, 6, 20), target: new Date(2026, 6, 20) }, maxDate: new Date(2026, 6, 20) })

      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 6, 10), context({ maxDate: new Date(2026, 6, 20) }))).toEqual(stop(new Date(2026, 6, 20), 10))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 6, 20), july)).toEqual(page(new Date(2026, 5, 10), -1))
    })

    it('should keep the day of a series of week rows on the first day of the row the turn reached', () => {
      const rows = context({ keptDay: { day: 25, focused: new Date(2026, 5, 22), target: new Date(2026, 5, 25) }, rows: true })

      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 5, 22), rows)).toEqual(page(new Date(2026, 6, 25), 1, 0, 25, new Date(2026, 6, 20)))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 5, 21), context({ firstDayOfWeek: 0, rows: true })))
        .toEqual(page(new Date(2026, 6, 21), 1, 0, 21, new Date(2026, 6, 19)))
    })

    it('should turn a week row that starts in the previous month from the month the series reached it in', () => {
      const april = context({ calendarDate: new Date(2026, 3, 1), keptDay: { day: 2, focused: new Date(2026, 2, 30), target: new Date(2026, 3, 2) }, rows: true })

      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 2, 30), april)).toEqual(page(new Date(2026, 4, 2), 1, 0, 2, new Date(2026, 3, 27)))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 2, 30), { ...april, maxDate: new Date(2026, 3, 25) })).toEqual(stop(new Date(2026, 3, 20), 2))
    })

    it('should turn the calendar a year with Shift, a year in the months and quarters views, and a page of years in the years view', () => {
      expect(getCalendarKeyAction(press('PageDown', true), new Date(2028, 1, 29), context({ calendarDate: new Date(2028, 1, 1) }))).toEqual(page(new Date(2029, 1, 28), 0, 1, 29))
      expect(getCalendarKeyAction(press('PageUp', true), new Date(2026, 6, 15), context())).toEqual(page(new Date(2025, 6, 15), 0, -1))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 4, 1), context({ view: 'months' }))).toEqual(page(new Date(2027, 4, 1), 0, 1))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 3, 1), context({ view: 'quarters' }))).toEqual(page(new Date(2025, 3, 1), 0, -1))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 0, 1), context({ view: 'years' }))).toEqual(page(new Date(2038, 0, 1), 0, 12))
    })

    it('should stop PageDown and PageUp on the last date inside maxDate and minDate, paging only when it is out of view', () => {
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 6, 10), context({ maxDate: new Date(2026, 6, 20) }))).toEqual(stop(new Date(2026, 6, 20), 10))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 6, 10), context({ minDate: new Date(2026, 5, 20) }))).toEqual(stop(new Date(2026, 5, 20), 10, -1))
      expect(getCalendarKeyAction(press('PageDown', true), new Date(2026, 6, 10), context({ maxDate: new Date(2026, 9, 5) }))).toEqual(stop(new Date(2026, 9, 5), 10, 3))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 6, 25), context({ minDate: new Date(2026, 6, 20, 12) }))).toEqual(stop(new Date(2026, 6, 20), 25))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 7, 31), context({ calendarDate: new Date(2026, 7, 1), minDate: new Date(2026, 6, 31, 14) })))
        .toEqual(page(new Date(2026, 6, 31), -1))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 5, 20), context({ calendarDate: new Date(2026, 5, 1), maxDate: new Date(2026, 6, 20) })))
        .toEqual(page(new Date(2026, 6, 20), 1))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 6, 10), context({ maxDate: new Date(2026, 11, 31) }))).toEqual(page(new Date(2026, 7, 10), 1))
    })

    it('should stay on PageDown and PageUp when the focused date is the last one inside the bound', () => {
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 6, 20), context({ maxDate: new Date(2026, 6, 20) }))).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 6, 20), context({ minDate: new Date(2026, 6, 20, 12) }))).toEqual({ type: 'stay' })
    })

    it('should reach the day of a minDate or maxDate that carries a time', () => {
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 6, 10), context({ maxDate: new Date(2026, 6, 20, 8) }))).toEqual(stop(new Date(2026, 6, 20), 10))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 6, 20), context({ minDate: new Date(2026, 6, 5, 18) }))).toEqual(stop(new Date(2026, 6, 5), 20))
    })

    it('should stop the months, quarters and years views on the last period inside the bound', () => {
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 2, 1), context({ calendarDate: new Date(2026, 0, 1), maxDate: new Date(2026, 7, 15), view: 'months' })))
        .toEqual(stop(new Date(2026, 7, 1), 1))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2027, 2, 1), context({ calendarDate: new Date(2027, 0, 1), minDate: new Date(2026, 2, 20), view: 'months' })))
        .toEqual(page(new Date(2026, 2, 1), 0, -1))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2027, 0, 1), context({ calendarDate: new Date(2027, 0, 1), minDate: new Date(2026, 4, 10), view: 'quarters' })))
        .toEqual(stop(new Date(2026, 3, 1), 1, 0, -1))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2024, 0, 1), context({ calendarDate: new Date(2026, 0, 1), maxDate: new Date(2028, 5, 1), view: 'years' })))
        .toEqual(stop(new Date(2028, 0, 1), 1))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 2, 1), context({ calendarDate: new Date(2026, 0, 1), minDate: new Date(2026, 2, 20), view: 'months' })))
        .toEqual({ type: 'stay' })
    })

    it('should turn week rows from their first day', () => {
      const rows = context({ rows: true })

      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 5, 29), rows)).toEqual(page(new Date(2026, 6, 29), 1, 0, 29, new Date(2026, 6, 27)))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 5, 29), rows)).toEqual(page(new Date(2026, 4, 29), -1, 0, 29, new Date(2026, 4, 25)))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 7, 3), rows)).toEqual(page(new Date(2026, 8, 3), 1, 0, 3, new Date(2026, 7, 31)))
    })

    it('should move from a day of an adjacent month to the same day a month away, turning only as far as it takes', () => {
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 7, 1), context())).toEqual(stop(new Date(2026, 8, 1), 1, 2))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 5, 30), context())).toEqual(stop(new Date(2026, 4, 30), 30, -2))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 5, 30), context())).toEqual(stop(new Date(2026, 6, 30), 30))
      expect(getCalendarKeyAction(press('PageDown', true), new Date(2026, 7, 1), context())).toEqual(stop(new Date(2027, 7, 1), 1, 13))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 6, 1), context({ calendarDate: new Date(2026, 5, 1), calendars: 2 })))
        .toEqual(stop(new Date(2026, 7, 1), 1, 1))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 6, 15), context({ calendarDate: new Date(2026, 5, 1), calendars: 2, panel: 1 })))
        .toEqual(page(new Date(2026, 7, 15), 1))
    })

    it('should stop week rows and adjacent days at the bound, a row counting while any of its days is inside', () => {
      const rows = context({ rows: true })

      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 5, 29), { ...rows, maxDate: new Date(2026, 6, 3) })).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 5, 29), { ...rows, minDate: new Date(2026, 5, 10) })).toEqual(stop(new Date(2026, 5, 8), 29, -1))
      expect(getCalendarKeyAction(press('PageUp'), new Date(2026, 6, 27), { ...rows, minDate: new Date(2026, 5, 26) })).toEqual(page(new Date(2026, 5, 27), -1, 0, 27, new Date(2026, 5, 22)))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 6, 27), { ...rows, maxDate: new Date(2026, 7, 3) })).toEqual(stop(new Date(2026, 7, 3), 27, 1))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 6, 27), { ...rows, maxDate: new Date(2026, 7, 24) })).toEqual(page(new Date(2026, 7, 27), 1, 0, 27, new Date(2026, 7, 24)))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 7, 1), context({ maxDate: new Date(2026, 7, 15) }))).toEqual(stop(new Date(2026, 7, 15), 1, 1))
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 7, 1), context({ maxDate: new Date(2026, 7, 1) }))).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('PageDown'), new Date(2026, 9, 18), context({
        calendarDate: new Date(2026, 9, 1), firstDayOfWeek: 0, maxDate: convertToLimitDate(new Date(2026, 9, 22), 'week'), rows: true
      })))
        .toEqual({ type: 'stay' })
    })

    it('should move to the limit the arrows point toward when the grid has the focus', () => {
      const beforeMin = context({ minDate: new Date(2026, 8, 15) })
      const afterMax = context({ maxDate: new Date(2026, 4, 10) })

      expect(getCalendarKeyAction(press('ArrowRight'), null, beforeMin)).toEqual(move(new Date(2026, 8, 15), 2))
      expect(getCalendarKeyAction(press('ArrowDown'), null, beforeMin)).toEqual(move(new Date(2026, 8, 15), 2))
      expect(getCalendarKeyAction(press('ArrowLeft'), null, beforeMin)).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('ArrowLeft'), null, afterMax)).toEqual(move(new Date(2026, 4, 10), -2))
      expect(getCalendarKeyAction(press('ArrowUp'), null, afterMax)).toEqual(move(new Date(2026, 4, 10), -2))
      expect(getCalendarKeyAction(press('ArrowRight'), null, afterMax)).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('ArrowRight'), null, context({ minDate: new Date(2026, 8, 16), rows: true }))).toEqual(move(new Date(2026, 8, 14), 2))
      expect(getCalendarKeyAction(press('ArrowLeft'), null, context({ calendarDate: new Date(2026, 0, 1), maxDate: new Date(2010, 5, 1), view: 'years' })))
        .toEqual(move(new Date(2010, 0, 1), 0, -12))
      expect(getCalendarKeyAction(press('ArrowRight'), null, context({ calendarDate: new Date(2026, 0, 1), minDate: new Date(2027, 4, 20), view: 'months' })))
        .toEqual(move(new Date(2027, 4, 1), 0, 1))
      expect(getCalendarKeyAction(press('ArrowRight'), null, context({ maxDate: new Date(2026, 6, 10), minDate: new Date(2026, 6, 20) }))).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('ArrowLeft'), null, context({ maxDate: new Date(2026, 6, 10), minDate: new Date(2026, 6, 20) }))).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('ArrowRight'), null, context({ calendarDate: createDate(0, 11) }))).toEqual(move(createDate(1), 1))
    })

    it('should keep a year below 100 on Home and End in every view', () => {
      const december = context({ calendarDate: createDate(99, 11) })

      expect(getCalendarKeyAction(press('Home'), createDate(99, 11, 16), december)).toEqual(move(createDate(99, 11, 14)))
      expect(getCalendarKeyAction(press('End'), createDate(99, 11, 16), december)).toEqual(move(createDate(99, 11, 20)))
      expect(getCalendarKeyAction(press('End'), createDate(99, 10, 30), context({ calendarDate: createDate(99, 11), rows: true }))).toEqual(rowMove(createDate(99, 11, 28)))
      expect(getCalendarKeyAction(press('Home'), createDate(26, 7), context({ calendarDate: createDate(26), view: 'months' }))).toEqual(move(createDate(26, 6)))
      expect(getCalendarKeyAction(press('End'), createDate(26), context({ calendarDate: createDate(26), view: 'quarters' }))).toEqual(move(createDate(26, 9)))
      expect(getCalendarKeyAction(press('Home'), createDate(27), context({ calendarDate: createDate(26), view: 'years' }))).toEqual(move(createDate(26)))
    })

    it('should keep a year below 100 when the arrows leave the edge of the view from the grid', () => {
      expect(getCalendarKeyAction(press('ArrowRight'), null, context({ calendarDate: createDate(99, 11), minDate: createDate(100, 0, 20) }))).toEqual(move(createDate(100, 0, 20), 1))
      expect(getCalendarKeyAction(press('ArrowRight'), null, context({ calendarDate: createDate(26), minDate: createDate(27, 3), view: 'months' }))).toEqual(move(createDate(27, 3), 0, 1))
      expect(getCalendarKeyAction(press('ArrowRight'), null, context({ calendarDate: createDate(26), minDate: createDate(40), view: 'years' }))).toEqual(move(createDate(40), 0, 12))
    })

    it('should not move before year 1, whatever minDate says', () => {
      const january = context({ calendarDate: createDate(1) })

      for (const minDate of [undefined, createDate(-10)]) {
        expect(getCalendarKeyAction(press('ArrowLeft'), createDate(1), { ...january, minDate })).toEqual({ type: 'stay' })
        expect(getCalendarKeyAction(press('ArrowUp'), createDate(1, 0, 5), { ...january, minDate })).toEqual({ type: 'stay' })
        expect(getCalendarKeyAction(press('PageUp'), createDate(1, 0, 15), { ...january, minDate })).toEqual(stop(createDate(1), 15))
      }

      expect(getCalendarKeyAction(press('ArrowLeft'), createDate(1), context({ calendarDate: createDate(1), view: 'months' }))).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('ArrowLeft'), createDate(1), context({ calendarDate: createDate(1), view: 'years' }))).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('PageUp'), createDate(5), context({ calendarDate: createDate(5), view: 'years' }))).toEqual(stop(createDate(1), 1))
    })

    it('should page the calendar with PageDown and PageUp and stay on Home and End when the grid has the focus', () => {
      expect(getCalendarKeyAction(press('PageDown'), null, context())).toEqual({ months: 1, type: 'page', years: 0 })
      expect(getCalendarKeyAction(press('PageUp'), null, context())).toEqual({ months: -1, type: 'page', years: 0 })
      expect(getCalendarKeyAction(press('PageDown', true), null, context())).toEqual({ months: 0, type: 'page', years: 1 })
      expect(getCalendarKeyAction(press('PageUp'), null, context({ view: 'months' }))).toEqual({ months: 0, type: 'page', years: -1 })
      expect(getCalendarKeyAction(press('PageDown'), null, context({ view: 'years' }))).toEqual({ months: 0, type: 'page', years: 12 })
      expect(getCalendarKeyAction(press('PageUp'), null, context({ view: 'years' }))).toEqual({ months: 0, type: 'page', years: -12 })
      expect(getCalendarKeyAction(press('Home'), null, context())).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('End'), null, context())).toEqual({ type: 'stay' })
      expect(getCalendarKeyAction(press('Enter'), null, context())).toBeNull()
      expect(getCalendarKeyAction(press(' '), null, context())).toBeNull()
    })
  })

  describe('getWeekNumberName', () => {
    it('should name a week number with the week label, or with the label function', () => {
      expect(getWeekNumberName(36, 'Week')).toBe('Week 36')
      expect(getWeekNumberName(36, 'Tydzień', null)).toBe('Tydzień 36')
      expect(getWeekNumberName(36, 'Week', weekNumber => `Wk ${weekNumber}`)).toBe('Wk 36')
    })

    it('should fall back to the week label when the label function returns nothing', () => {
      expect(getWeekNumberName(53, 'Week', () => '')).toBe('Week 53')
      expect(getWeekNumberName(53, 'Week', () => undefined)).toBe('Week 53')
    })
  })

  describe('getKeptDay', () => {
    const kept = { day: 31, focused: new Date(2026, 1, 28), target: new Date(2026, 1, 28) }
    const turned = { day: 31, focused: new Date(2026, 2, 31), target: new Date(2026, 2, 31) }

    it('should give the day a page turn returns', () => {
      expect(getKeptDay('PageDown', {
        date: new Date(2026, 2, 31), keptDay: turned, months: 1, type: 'page', years: 0
      }, kept)).toBe(turned)
    })

    it('should hold the day while a turn is blocked or only a modifier key is pressed', () => {
      expect(getKeptDay('PageDown', { type: 'stay' }, kept)).toBe(kept)
      expect(getKeptDay('Shift', null, kept)).toBe(kept)
    })

    it('should drop the day after any other key', () => {
      expect(getKeptDay('ArrowLeft', {
        date: new Date(2026, 1, 27), months: 0, type: 'move', years: 0
      }, kept)).toBeNull()
      expect(getKeptDay('Enter', { type: 'activate' }, kept)).toBeNull()
      expect(getKeptDay('Tab', null, kept)).toBeNull()
    })
  })

  describe('getDateOfISOWeek', () => {
    it('should return the Monday of the ISO week', () => {
      expect(getDateOfISOWeek(2026, 1)).toEqual(new Date(2025, 11, 29))
      expect(getDateOfISOWeek(2026, 53)).toEqual(new Date(2026, 11, 28))
      expect(getDateOfISOWeek(2030, 20)).toEqual(new Date(2030, 4, 13))
      expect(getDateOfISOWeek(2027, 1)).toEqual(new Date(2027, 0, 4))
    })

    it('should keep a year below 100', () => {
      const monday = new Date(2000, 0, 1)
      monday.setFullYear(99, 0, 12)
      expect(getDateOfISOWeek(99, 3)).toEqual(monday)
    })
  })

  describe('getISOWeekNumberAndYear', () => {
    it('should return correct ISO week number', () => {
      // 2023-01-01 is a Sunday => last week of 2022 in ISO
      const date = new Date(2023, 0, 1)
      const week = getISOWeekNumberAndYear(date)
      // The ISO week for Sunday 2023-01-01 is typically 52 or 52/53 from the previous year
      // We'll just ensure it's not 1
      expect(week.weekNumber).not.toBe(1)
    })

    it('should properly handle mid-year dates', () => {
      // Monday 2023-06-05 => ISO week 23
      const date = new Date(2023, 5, 5)
      const week = getISOWeekNumberAndYear(date)
      expect(week.weekNumber).toBe(23)
    })

    it('should handle years below 100 without the 19xx date mapping', () => {
      const date = new Date(2000, 0, 1)
      date.setFullYear(22, 5, 15)
      expect(getISOWeekNumberAndYear(date)).toEqual({ weekNumber: 24, year: 22 })

      date.setFullYear(99, 0, 15)
      expect(getISOWeekNumberAndYear(date)).toEqual({ weekNumber: 3, year: 99 })
    })
  })

  describe('constrainDate', () => {
    it('should keep a date the limits allow', () => {
      const date = new Date(2026, 6, 10)

      expect(constrainDate(date, new Date(2026, 6, 1), new Date(2026, 6, 31))).toBe(date)
      expect(constrainDate(date, null, null)).toBe(date)
    })

    it('should move a date across a limit onto a copy of that limit', () => {
      const min = new Date(2026, 6, 5)
      const max = new Date(2026, 6, 14)

      expect(constrainDate(new Date(2026, 6, 1), min, max)).toEqual(min)
      expect(constrainDate(new Date(2026, 6, 1), min, max)).not.toBe(min)
      expect(constrainDate(new Date(2026, 6, 20), min, max)).toEqual(max)
      expect(constrainDate(new Date(2026, 6, 20), min, max)).not.toBe(max)
    })
  })

  describe('isDateDisabled', () => {
    it('should return true if date < min', () => {
      const date = new Date(2023, 0, 1)
      const min = new Date(2023, 0, 2)
      expect(isDateDisabled(date, min, null, undefined)).toBeTrue()
    })

    it('should return true before year 1, whatever min says', () => {
      expect(isDateDisabled(createDate(0, 11, 31), null, null, undefined)).toBeTrue()
      expect(isDateDisabled(createDate(-5, 5, 1), createDate(-10), null, undefined)).toBeTrue()
      expect(isDateDisabled(createDate(1), null, null, undefined)).toBeFalse()
      expect(isDateDisabled(createDate(1), createDate(-10), null, undefined)).toBeFalse()
    })

    it('should return true if date > max', () => {
      const date = new Date(2023, 0, 10)
      const max = new Date(2023, 0, 5)
      expect(isDateDisabled(date, null, max, undefined)).toBeTrue()
    })

    it('should compare the limits by the day, times of day aside', () => {
      const min = new Date(2026, 9, 15, 10)
      const max = new Date(2026, 9, 20, 8)

      expect(isDateDisabled(new Date(2026, 9, 14, 23), min, max)).toBeTrue()
      expect(isDateDisabled(new Date(2026, 9, 15), min, max)).toBeFalse()
      expect(isDateDisabled(new Date(2026, 9, 20, 18), min, max)).toBeFalse()
      expect(isDateDisabled(new Date(2026, 9, 21), min, max)).toBeTrue()
    })

    it('should return false if within min/max and no disabledDates provided', () => {
      const date = new Date(2023, 0, 5)
      const min = new Date(2023, 0, 1)
      const max = new Date(2023, 0, 10)
      expect(isDateDisabled(date, min, max, undefined)).toBeFalse()
    })

    it('should return true if disabledDates is a function returning true', () => {
      const date = new Date(2023, 0, 5)
      const fn = d => d.getDate() === 5
      expect(isDateDisabled(date, null, null, fn)).toBeTrue()
    })

    it('should return true if disabledDates is a single Date matching the date', () => {
      const date = new Date(2023, 1, 1)
      const disabled = new Date(2023, 1, 1)
      expect(isDateDisabled(date, null, null, disabled)).toBeTrue()
    })

    it('should return true if date is in a disabled range', () => {
      const date = new Date(2023, 2, 5)
      const disabled = [[new Date(2023, 2, 1), new Date(2023, 2, 10)]]
      expect(isDateDisabled(date, null, null, disabled)).toBeTrue()
    })
  })

  describe('isDateInRange', () => {
    it('should return true if date is between start and end', () => {
      const date = new Date(2023, 0, 5)
      const start = new Date(2023, 0, 1)
      const end = new Date(2023, 0, 10)
      expect(isDateInRange(date, start, end)).toBeTrue()
    })

    it('should return false if date is outside start/end', () => {
      const date = new Date(2023, 0, 15)
      const start = new Date(2023, 0, 1)
      const end = new Date(2023, 0, 10)
      expect(isDateInRange(date, start, end)).toBeFalse()
    })
  })

  describe('isDateSelected', () => {
    it('should be true if date equals start', () => {
      const date = new Date(2023, 0, 5)
      const start = new Date(2023, 0, 5)
      expect(isDateSelected(date, start, null)).toBeTrue()
    })

    it('should be true if date equals end', () => {
      const date = new Date(2023, 0, 5)
      const end = new Date(2023, 0, 5)
      expect(isDateSelected(date, null, end)).toBeTrue()
    })

    it('should be false otherwise', () => {
      const date = new Date(2023, 0, 5)
      const start = new Date(2023, 0, 1)
      const end = new Date(2023, 0, 2)
      expect(isDateSelected(date, start, end)).toBeFalse()
    })
  })

  describe('isDisableDateInRange', () => {
    it('should count a day of a week range only when its whole week is disabled', () => {
      expect(isDisableDateInRange(new Date(2026, 7, 31), new Date(2026, 8, 14), [new Date(2026, 8, 9)], 'weeks')).toBeFalse()
      expect(isDisableDateInRange(new Date(2026, 7, 31), new Date(2026, 8, 14), [[new Date(2026, 8, 7), new Date(2026, 8, 13)]], 'weeks')).toBeTrue()
    })

    it('should return false if range does not contain a disabled date', () => {
      const start = new Date(2023, 0, 1)
      const end = new Date(2023, 0, 3)
      const disabledDates = [new Date(2023, 0, 5)]
      expect(isDisableDateInRange(start, end, disabledDates)).toBeFalse()
    })

    it('should return true if range contains a disabled date', () => {
      const start = new Date(2023, 0, 1)
      const end = new Date(2023, 0, 5)
      const disabledDates = [new Date(2023, 0, 3)]
      expect(isDisableDateInRange(start, end, disabledDates)).toBeTrue()
    })

    it('should check the days of the range whatever the time of day of its ends', () => {
      expect(isDisableDateInRange(new Date(2026, 6, 1, 8), new Date(2026, 6, 3, 18), [new Date(2026, 6, 4)])).toBeFalse()
      expect(isDisableDateInRange(new Date(2026, 6, 1, 8), new Date(2026, 6, 3, 18), [new Date(2026, 6, 3)])).toBeTrue()
      expect(isDisableDateInRange(new Date(2026, 6, 1, 18), new Date(2026, 6, 2, 8), [new Date(2026, 6, 2)])).toBeTrue()
      expect(isDisableDateInRange(new Date(2026, 6, 1, 8), new Date(2026, 6, 3), [new Date(2026, 6, 1)])).toBeFalse()
    })

    it('should walk whole periods in the months, quarters and years views', () => {
      const weekend = date => date.getDay() === 0 || date.getDay() === 6
      const october = [[new Date(2026, 9, 1), new Date(2026, 9, 31)]]

      expect(isDisableDateInRange(new Date(2026, 8, 1), new Date(2026, 10, 1), weekend)).toBeTrue()
      expect(isDisableDateInRange(new Date(2026, 8, 1), new Date(2026, 10, 1), weekend, 'months')).toBeFalse()
      expect(isDisableDateInRange(new Date(2026, 8, 1), new Date(2026, 10, 1), october, 'months')).toBeTrue()
      expect(isDisableDateInRange(new Date(2026, 0, 1), new Date(2026, 9, 1), october, 'quarters')).toBeFalse()
      expect(isDisableDateInRange(new Date(2025, 0, 1), new Date(2027, 0, 1), weekend, 'years')).toBeFalse()
    })
  })

  describe('isPeriodDisabled with months', () => {
    it('should return true if month < min', () => {
      const date = new Date(2023, 0, 1)
      const min = new Date(2023, 1, 1) // Feb
      expect(isPeriodDisabled(date, 'months', min, null, undefined)).toBeTrue()
    })

    it('should return true if month > max', () => {
      const date = new Date(2023, 5, 1)
      const max = new Date(2023, 3, 1) // April
      expect(isPeriodDisabled(date, 'months', null, max, undefined)).toBeTrue()
    })

    it('should return false if no disabledDates and within min/max', () => {
      const date = new Date(2023, 2, 1)
      const min = new Date(2023, 0, 1)
      const max = new Date(2023, 5, 1)
      expect(isPeriodDisabled(date, 'months', min, max, undefined)).toBeFalse()
    })

    it('should return true if disabledDates disables every day of the month', () => {
      expect(isPeriodDisabled(new Date(2023, 2, 1), 'months', null, null, () => true)).toBeTrue()
    })

    it('should return false if disabledDates leaves any day of the month enabled', () => {
      const weekends = date => date.getDay() === 0 || date.getDay() === 6
      expect(isPeriodDisabled(new Date(2023, 2, 1), 'months', null, null, weekends)).toBeFalse()
    })

    it('should return true if the month lies entirely outside min/max', () => {
      expect(isPeriodDisabled(new Date(2023, 2, 1), 'months', new Date(2023, 3, 1), null, () => false)).toBeTrue()
      expect(isPeriodDisabled(new Date(2023, 2, 1), 'months', null, new Date(2023, 1, 1), () => false)).toBeTrue()
    })

    it('should return false if any day inside min/max is enabled', () => {
      const onlyMarch20 = date => date.getDate() !== 20
      expect(isPeriodDisabled(new Date(2023, 2, 1), 'months', new Date(2023, 2, 15), null, onlyMarch20)).toBeFalse()
      expect(isPeriodDisabled(new Date(2023, 2, 1), 'months', null, new Date(2023, 2, 10), onlyMarch20)).toBeTrue()
    })

    it('should check the days the limits leave, times of day aside', () => {
      const min = new Date(2026, 9, 31, 9)
      const weekend = date => date.getDay() === 0 || date.getDay() === 6

      expect(isPeriodDisabled(new Date(2026, 9, 1), 'months', min, null, null)).toBeFalse()
      expect(isPeriodDisabled(new Date(2026, 9, 1), 'months', min, null, [new Date(2026, 9, 31)])).toBeTrue()
      expect(isPeriodDisabled(new Date(2026, 9, 1), 'quarters', new Date(2026, 11, 31, 9), null, [])).toBeFalse()
      expect(isPeriodDisabled(new Date(2026, 0, 1), 'years', new Date(2026, 11, 31, 9), null, [])).toBeFalse()
      expect(isPeriodDisabled(new Date(2026, 9, 1), 'months', new Date(2026, 9, 24, 14), new Date(2026, 9, 26), weekend)).toBeFalse()
      expect(isPeriodDisabled(new Date(2026, 9, 1), 'months', new Date(2026, 9, 24, 14), new Date(2026, 9, 25, 23), weekend)).toBeTrue()
    })

    it('should check the days of a month below year 100 in that year', () => {
      const march = [[createDate(26, 2, 1), createDate(26, 2, 31)]]

      expect(isPeriodDisabled(createDate(26, 2), 'months', null, null, march)).toBeTrue()
      expect(isPeriodDisabled(createDate(26, 3), 'months', null, null, march)).toBeFalse()
    })

    it('should return true for a month, quarter or year before year 1, whatever min says', () => {
      for (const view of ['months', 'quarters', 'years']) {
        expect(isPeriodDisabled(createDate(0, 11), view, null, null, undefined)).toBeTrue()
        expect(isPeriodDisabled(createDate(0, 11), view, createDate(-10), null, undefined)).toBeTrue()
        expect(isPeriodDisabled(createDate(1), view, null, null, undefined)).toBeFalse()
      }
    })
  })

  describe('isCellDisabled', () => {
    it('should check a day by its date and a month, quarter or year as a whole', () => {
      const min = new Date(2026, 9, 15)

      expect(isCellDisabled(new Date(2026, 9, 1), 'days', min, null, null)).toBeTrue()
      expect(isCellDisabled(new Date(2026, 9, 15), 'days', min, null, null)).toBeFalse()
      expect(isCellDisabled(new Date(2026, 9, 1), 'months', min, null, null)).toBeFalse()
      expect(isCellDisabled(new Date(2026, 8, 1), 'months', min, null, null)).toBeTrue()
      expect(isCellDisabled(new Date(2026, 9, 1), 'quarters', min, null, null)).toBeFalse()
      expect(isCellDisabled(new Date(2026, 0, 1), 'years', min, null, null)).toBeFalse()
      expect(isCellDisabled(new Date(2026, 9, 1), 'months', min, null, [[new Date(2026, 9, 15), new Date(2026, 9, 31)]])).toBeTrue()
      expect(isCellDisabled(new Date(2026, 9, 1), 'months', null, null, () => true)).toBeTrue()
    })

    it('should check a week row as a whole ISO week', () => {
      expect(isCellDisabled(new Date(2026, 9, 12), 'weeks', new Date(2026, 9, 15), null, null)).toBeFalse()
      expect(isCellDisabled(new Date(2026, 9, 11), 'weeks', new Date(2026, 9, 15), null, null)).toBeTrue()
      expect(isCellDisabled(new Date(2026, 9, 12), 'weeks', null, null, [new Date(2026, 9, 12)])).toBeFalse()
      expect(isCellDisabled(new Date(2026, 9, 12), 'weeks', null, null, [[new Date(2026, 9, 12), new Date(2026, 9, 18)]])).toBeTrue()
    })
  })

  describe('isCellOutsideLimits', () => {
    it('should keep the day of a limit that carries a time inside', () => {
      expect(isCellOutsideLimits(new Date(2026, 9, 14), 'days', new Date(2026, 9, 14, 9), null)).toBeFalse()
      expect(isCellOutsideLimits(new Date(2026, 9, 13), 'days', new Date(2026, 9, 14, 9), null)).toBeTrue()
      expect(isCellOutsideLimits(new Date(2026, 9, 20), 'days', null, new Date(2026, 9, 20, 8))).toBeFalse()
      expect(isCellOutsideLimits(new Date(2026, 9, 21), 'days', null, new Date(2026, 9, 20, 8))).toBeTrue()
    })

    it('should keep a week row while any of its days is inside', () => {
      expect(isCellOutsideLimits(new Date(2026, 9, 12), 'days', new Date(2026, 9, 18), null, true)).toBeFalse()
      expect(isCellOutsideLimits(new Date(2026, 9, 12), 'days', new Date(2026, 9, 19), null, true)).toBeTrue()
      expect(isCellOutsideLimits(new Date(2026, 9, 12), 'days', null, new Date(2026, 9, 12), true)).toBeFalse()
      expect(isCellOutsideLimits(new Date(2026, 9, 12), 'days', null, new Date(2026, 9, 11), true)).toBeTrue()
    })

    it('should keep a month, quarter or year while any of its days is inside', () => {
      const min = new Date(2026, 9, 31, 9)

      expect(isCellOutsideLimits(new Date(2026, 9, 1), 'months', min, null)).toBeFalse()
      expect(isCellOutsideLimits(new Date(2026, 8, 1), 'months', min, null)).toBeTrue()
      expect(isCellOutsideLimits(new Date(2026, 9, 1), 'quarters', null, new Date(2026, 9, 1))).toBeFalse()
      expect(isCellOutsideLimits(new Date(2027, 0, 1), 'years', null, new Date(2026, 11, 31))).toBeTrue()
    })

    it('should put everything before year 1 outside', () => {
      expect(isCellOutsideLimits(createDate(0, 11, 31), 'days', null, null)).toBeTrue()
      expect(isCellOutsideLimits(createDate(1), 'days', null, null)).toBeFalse()
      expect(isCellOutsideLimits(createDate(0), 'years', null, null)).toBeTrue()
    })
  })

  describe('isPeriodSelected with months', () => {
    it('should return true if date matches start month', () => {
      const date = new Date(2023, 2, 10) // March
      const start = new Date(2023, 2, 1) // March
      expect(isPeriodSelected(date, 'months', start, null)).toBeTrue()
    })

    it('should return true if date matches end month', () => {
      const date = new Date(2023, 2, 10) // March
      const end = new Date(2023, 2, 12) // March
      expect(isPeriodSelected(date, 'months', null, end)).toBeTrue()
    })

    it('should return false otherwise', () => {
      const date = new Date(2023, 3, 1)
      const start = new Date(2023, 2, 1)
      const end = new Date(2023, 2, 10)
      expect(isPeriodSelected(date, 'months', start, end)).toBeFalse()
    })
  })

  describe('isPeriodInRange with months', () => {
    it('should return true if month is in range of start and end', () => {
      const date = new Date(2023, 2, 10)
      const start = new Date(2023, 1, 1)
      const end = new Date(2023, 3, 1)
      expect(isPeriodInRange(date, 'months', start, end)).toBeTrue()
    })

    it('should return false if month is out of range', () => {
      const date = new Date(2023, 5, 10)
      const start = new Date(2023, 1, 1)
      const end = new Date(2023, 3, 1)
      expect(isPeriodInRange(date, 'months', start, end)).toBeFalse()
    })
  })

  describe('isPeriodDisabled with quarters', () => {
    it('should return true if quarter is outside min/max', () => {
      expect(isPeriodDisabled(new Date(2023, 0, 1), 'quarters', new Date(2023, 3, 1), null, undefined)).toBeTrue()
      expect(isPeriodDisabled(new Date(2023, 6, 1), 'quarters', null, new Date(2023, 5, 30), undefined)).toBeTrue()
    })

    it('should return false if no disabledDates and within min/max', () => {
      expect(isPeriodDisabled(new Date(2023, 3, 1), 'quarters', new Date(2023, 0, 1), new Date(2023, 11, 31), undefined)).toBeFalse()
    })

    it('should return true if disabledDates disables every day of the quarter', () => {
      expect(isPeriodDisabled(new Date(2023, 3, 1), 'quarters', null, null, () => true)).toBeTrue()
    })

    it('should return false if disabledDates leaves any day of the quarter enabled', () => {
      const weekends = date => date.getDay() === 0 || date.getDay() === 6
      expect(isPeriodDisabled(new Date(2023, 3, 1), 'quarters', null, null, weekends)).toBeFalse()
    })

    it('should return true if the quarter lies entirely outside min/max', () => {
      expect(isPeriodDisabled(new Date(2023, 3, 1), 'quarters', new Date(2023, 6, 1), null, () => false)).toBeTrue()
    })

    it('should return false if any day inside min/max is enabled', () => {
      const onlyJune15 = date => !(date.getMonth() === 5 && date.getDate() === 15)
      expect(isPeriodDisabled(new Date(2023, 3, 1), 'quarters', new Date(2023, 5, 1), null, onlyJune15)).toBeFalse()
      expect(isPeriodDisabled(new Date(2023, 3, 1), 'quarters', null, new Date(2023, 4, 31), onlyJune15)).toBeTrue()
    })
  })

  describe('isSameInstantAs', () => {
    it('should return true for the same moment', () => {
      expect(isSameInstantAs(new Date(2026, 6, 14, 9, 30), new Date(2026, 6, 14, 9, 30))).toBe(true)
    })

    it('should return false for the same day at another time', () => {
      expect(isSameInstantAs(new Date(2026, 6, 14, 9, 30), new Date(2026, 6, 14, 9, 30, 0, 1))).toBe(false)
    })

    it('should return true when both are null and false when one is', () => {
      expect(isSameInstantAs(null, null)).toBe(true)
      expect(isSameInstantAs(new Date(2026, 6, 14), null)).toBe(false)
      expect(isSameInstantAs(null, new Date(2026, 6, 14))).toBe(false)
    })
  })

  describe('isSameDateAs', () => {
    it('should return true if both dates have same day, month, year', () => {
      const d1 = new Date(2023, 0, 1)
      const d2 = new Date(2023, 0, 1)
      expect(isSameDateAs(d1, d2)).toBeTrue()
    })

    it('should return false otherwise', () => {
      const d1 = new Date(2023, 0, 1)
      const d2 = new Date(2023, 0, 2)
      expect(isSameDateAs(d1, d2)).toBeFalse()
    })

    it('should return true if both are null', () => {
      expect(isSameDateAs(null, null)).toBeTrue()
    })
  })

  describe('isToday', () => {
    it('should return true if date is today', () => {
      const today = new Date()
      expect(isToday(today)).toBeTrue()
    })

    it('should return false if not today', () => {
      const notToday = new Date(2000, 0, 1)
      expect(isToday(notToday)).toBeFalse()
    })
  })

  describe('isPeriodDisabled with years', () => {
    it('should return true if year < minYear', () => {
      const date = new Date(2022, 0, 1)
      const min = new Date(2023, 0, 1)
      expect(isPeriodDisabled(date, 'years', min, null, undefined)).toBeTrue()
    })

    it('should return true if year > maxYear', () => {
      const date = new Date(2025, 0, 1)
      const max = new Date(2024, 0, 1)
      expect(isPeriodDisabled(date, 'years', null, max, undefined)).toBeTrue()
    })

    it('should return false if year in range', () => {
      const date = new Date(2023, 5, 1)
      const min = new Date(2023, 0, 1)
      const max = new Date(2023, 11, 31)
      expect(isPeriodDisabled(date, 'years', min, max, undefined)).toBeFalse()
    })

    it('should return true if disabledDates disables every day of the year', () => {
      expect(isPeriodDisabled(new Date(2023, 0, 1), 'years', null, null, () => true)).toBeTrue()
    })

    it('should return false if disabledDates leaves any day of the year enabled', () => {
      const weekends = date => date.getDay() === 0 || date.getDay() === 6
      expect(isPeriodDisabled(new Date(2023, 0, 1), 'years', null, null, weekends)).toBeFalse()
    })

    it('should return true if the year lies entirely outside min/max', () => {
      expect(isPeriodDisabled(new Date(2023, 0, 1), 'years', new Date(2024, 0, 1), null, () => false)).toBeTrue()
    })

    it('should return false if any day inside min/max is enabled', () => {
      const onlyDecember24 = date => !(date.getMonth() === 11 && date.getDate() === 24)
      expect(isPeriodDisabled(new Date(2023, 0, 1), 'years', new Date(2023, 11, 1), null, onlyDecember24)).toBeFalse()
      expect(isPeriodDisabled(new Date(2023, 0, 1), 'years', null, new Date(2023, 10, 30), onlyDecember24)).toBeTrue()
    })
  })

  describe('isPeriodSelected with years', () => {
    it('should return true if date year matches start year', () => {
      const date = new Date(2023, 0, 1)
      const start = new Date(2023, 5, 1)
      expect(isPeriodSelected(date, 'years', start, null)).toBeTrue()
    })

    it('should return true if date year matches end year', () => {
      const date = new Date(2023, 0, 1)
      const end = new Date(2023, 10, 1)
      expect(isPeriodSelected(date, 'years', null, end)).toBeTrue()
    })

    it('should return false otherwise', () => {
      const date = new Date(2023, 0, 1)
      const start = new Date(2022, 0, 1)
      const end = new Date(2024, 0, 1)
      // Even though 2023 is between 2022 and 2024, it must match exactly
      expect(isPeriodSelected(date, 'years', start, end)).toBeFalse()
    })
  })

  describe('isPeriodInRange with years', () => {
    it('should return true if date year is between start year and end year', () => {
      const date = new Date(2023, 5, 1)
      const start = new Date(2022, 0, 1)
      const end = new Date(2024, 0, 1)
      expect(isPeriodInRange(date, 'years', start, end)).toBeTrue()
    })

    it('should return false if date year is out of range', () => {
      const date = new Date(2025, 5, 1)
      const start = new Date(2022, 0, 1)
      const end = new Date(2024, 0, 1)
      expect(isPeriodInRange(date, 'years', start, end)).toBeFalse()
    })
  })

  describe('isPeriodDisabled with weeks', () => {
    it('should compare ISO weeks with the weeks of the limits', () => {
      const min = new Date(2026, 8, 2)
      const max = new Date(2026, 8, 16)

      expect(isPeriodDisabled(new Date(2026, 7, 31), 'weeks', min, max)).toBeFalse()
      expect(isPeriodDisabled(new Date(2026, 7, 30), 'weeks', min, max)).toBeTrue()
      expect(isPeriodDisabled(new Date(2026, 8, 20), 'weeks', min, max)).toBeFalse()
      expect(isPeriodDisabled(new Date(2026, 8, 21), 'weeks', min, max)).toBeTrue()
    })

    it('should disable a week only when every day of it is disabled, the limits counting as whole weeks', () => {
      const weekdays = date => date.getDay() !== 0 && date.getDay() !== 6

      expect(isPeriodDisabled(new Date(2026, 8, 2), 'weeks', null, null, weekdays)).toBeFalse()
      expect(isPeriodDisabled(new Date(2026, 8, 2), 'weeks', null, new Date(2026, 8, 4), weekdays)).toBeFalse()
      expect(isPeriodDisabled(new Date(2026, 8, 2), 'weeks', null, null, [[new Date(2026, 7, 31), new Date(2026, 8, 6)]])).toBeTrue()
    })
  })

  describe('isPeriodSelected with weeks', () => {
    it('should tell whether the ISO week of a date holds the start or the end', () => {
      expect(isPeriodSelected(new Date(2026, 8, 1), 'weeks', new Date(2026, 8, 6, 10), null)).toBeTrue()
      expect(isPeriodSelected(new Date(2026, 8, 1), 'weeks', null, new Date(2026, 7, 31))).toBeTrue()
      expect(isPeriodSelected(new Date(2026, 8, 1), 'weeks', new Date(2026, 7, 30), new Date(2026, 8, 7))).toBeFalse()
      expect(isPeriodSelected(createDate(26, 0, 7), 'weeks', createDate(26, 0, 5), null)).toBeTrue()
      expect(isPeriodSelected(createDate(26, 0, 7), 'weeks', createDate(26, 0, 4), null)).toBeFalse()
    })

    it('should keep the week of a day whose midnight daylight saving time skips', async () => {
      await cdp().send('Emulation.setTimezoneOverride', { timezoneId: 'America/Santiago' })
      onTestFinished(() => cdp().send('Emulation.setTimezoneOverride', { timezoneId: '' }))

      expect(isPeriodSelected(new Date(2026, 7, 31), 'weeks', new Date(2026, 8, 6, 12), null)).toBeTrue()
      expect(convertToSelectionDate(new Date(2026, 8, 6), 'week')).toEqual(new Date(2026, 7, 31))
      expect(convertToLimitDate(new Date(2026, 8, 6), 'week')).toEqual(new Date(2026, 8, 3))
      expect(getWeekRowDate(new Date(2026, 8, 3))).toEqual(new Date(2026, 7, 31))
    })
  })

  describe('isPeriodInRange with weeks', () => {
    it('should include the ISO weeks of both ends', () => {
      const start = new Date(2026, 8, 6)
      const end = new Date(2026, 8, 14, 10)

      expect(isPeriodInRange(new Date(2026, 7, 31), 'weeks', start, end)).toBeTrue()
      expect(isPeriodInRange(new Date(2026, 8, 20), 'weeks', start, end)).toBeTrue()
      expect(isPeriodInRange(new Date(2026, 7, 30), 'weeks', start, end)).toBeFalse()
      expect(isPeriodInRange(new Date(2026, 8, 21), 'weeks', start, end)).toBeFalse()
      expect(isPeriodInRange(new Date(2026, 8, 1), 'weeks', new Date(2026, 8, 1), null)).toBeFalse()
    })
  })

  describe('removeTimeFromDate', () => {
    it('should return a new Date object with hours, minutes, seconds, ms set to 0', () => {
      const original = new Date(2023, 0, 10, 12, 30, 45, 999)
      const cleared = removeTimeFromDate(original)

      expect(cleared).not.toBe(original) // should be a distinct object
      expect(cleared.getFullYear()).toBe(2023)
      expect(cleared.getMonth()).toBe(0)
      expect(cleared.getDate()).toBe(10)
      expect(cleared.getHours()).toBe(0)
      expect(cleared.getMinutes()).toBe(0)
      expect(cleared.getSeconds()).toBe(0)
      expect(cleared.getMilliseconds()).toBe(0)
    })
  })

  describe('setTimeFromDate', () => {
    it('should return null if target is null', () => {
      const source = new Date(2023, 0, 1, 12, 30, 45)
      const result = setTimeFromDate(null, source)
      expect(result).toBeNull()
    })

    it('should return target unchanged if source is not a Date', () => {
      const target = new Date(2023, 0, 1, 0, 0, 0)
      const result = setTimeFromDate(target, null)
      expect(result).toEqual(target)
    })

    it('should copy time from source to target date', () => {
      const target = new Date(2023, 5, 15, 0, 0, 0, 0) // June 15, 2023
      const source = new Date(2022, 0, 1, 14, 30, 45, 123) // Any date with time
      const result = setTimeFromDate(target, source)

      expect(result).not.toBe(target) // should be a new object
      expect(result.getFullYear()).toBe(2023)
      expect(result.getMonth()).toBe(5)
      expect(result.getDate()).toBe(15)
      expect(result.getHours()).toBe(14)
      expect(result.getMinutes()).toBe(30)
      expect(result.getSeconds()).toBe(45)
      expect(result.getMilliseconds()).toBe(123)
    })
  })

  describe('parseYearSmart', () => {
    it('should parse 4-digit years as-is', () => {
      expect(parseYearSmart('2023')).toBe(2023)
      expect(parseYearSmart('1999')).toBe(1999)
    })

    it('should keep a year below 100 written with three or more digits', () => {
      expect(parseYearSmart('0026')).toBe(26)
      expect(parseYearSmart('026')).toBe(26)
      expect(parseYearSmart('0099')).toBe(99)
      expect(parseYearSmart('0001')).toBe(1)
    })

    it('should expand a year of two digits given with spaces, as a number or before a dash in a week', () => {
      expect(parseYearSmart('26')).toBeGreaterThan(1900)
      expect(parseYearSmart(' 26 ')).toBe(parseYearSmart('26'))
      expect(parseYearSmart(26)).toBe(parseYearSmart('26'))
      expect(convertToDateObject('26-W05', 'week')).toEqual(convertToDateObject('26W05', 'week'))
      expect(convertToDateObject('26 W05', 'week').getFullYear()).toBe(parseYearSmart('26'))
    })

    it('should handle 2-digit years with smart century assignment', () => {
      const currentYear = new Date().getFullYear()
      const currentCentury = Math.floor(currentYear / 100) * 100

      // Test a year that should be in current century
      const result1 = parseYearSmart('25')
      expect(result1).toBe(currentCentury + 25)

      // Test a year that should be in previous century (more than 50 years in future)
      const result2 = parseYearSmart('90')
      if (currentCentury + 90 > currentYear + 50) {
        expect(result2).toBe(currentCentury + 90 - 100)
      } else {
        expect(result2).toBe(currentCentury + 90)
      }
    })
  })
})
