import { onTestFinished, vi } from 'vitest'
import { cdp, userEvent } from 'vitest/browser'
import Calendar from '../../src/calendar.js'
import {
  getFixture, clearFixture, createEvent, jQueryMock
} from '../helpers/fixture.js'
import EventHandler from '../../src/dom/event-handler.js'

describe('Calendar', () => {
  let fixtureEl

  const selectedDays = selector => [...fixtureEl.querySelectorAll(`${selector}[aria-selected="true"]`)]
    .map(cell => new Date(cell.dataset.coreuiDate).getDate())

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  describe('Default', () => {
    it('should return plugin default config', () => {
      expect(Calendar.Default).toEqual(jasmine.any(Object))
    })
  })

  describe('DefaultType', () => {
    it('should return plugin default type config', () => {
      expect(Calendar.DefaultType).toEqual(jasmine.any(Object))
    })
  })

  describe('NAME', () => {
    it('should return plugin NAME', () => {
      expect(Calendar.NAME).toEqual('calendar')
    })
  })

  describe('constructor', () => {
    it('should create a Calendar instance with default config if no config is provided', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)

      expect(calendar).toBeInstanceOf(Calendar)
      expect(calendar._config).toBeDefined()
      expect(calendar._element).toEqual(div)
    })

    it('should allow overriding default config', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        locale: 'fr',
        calendars: 2,
        selectionType: 'month'
      })

      expect(calendar._config.locale).toEqual('fr')
      expect(calendar._config.calendars).toEqual(2)
      expect(calendar._config.selectionType).toEqual('month')
    })

    it('should set `_view` based on `selectionType`', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'year'
      })

      expect(calendar._view).toEqual('years')
    })

    it('should set _view to "days" for selectionType "day"', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'day'
      })

      expect(calendar._view).toEqual('days')
    })

    it('should set _view to "days" for selectionType "week"', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'week'
      })

      expect(calendar._view).toEqual('days')
    })

    it('should set _view to "months" for selectionType "month"', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'month'
      })

      expect(calendar._view).toEqual('months')
    })

    it('should set _view to "quarters" for selectionType "quarter"', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'quarter'
      })

      expect(calendar._view).toEqual('quarters')
    })

    it('should properly create the initial markup for days view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div) // eslint-disable-line no-new

      // Check if .calendar container is created
      expect(div.querySelector('.calendar')).not.toBeNull()

      // Check if .calendar-nav exists
      expect(div.querySelector('.calendar-nav')).not.toBeNull()

      // Check if a table with <thead> is created (days view)
      expect(div.querySelector('.calendar table thead')).not.toBeNull()
      expect(div.querySelector('.calendar table tbody')).not.toBeNull()
    })

    it('should create markup for months view when selectionType is "month"', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { selectionType: 'month' }) // eslint-disable-line no-new

      expect(div.querySelector('.calendar table thead')).toBeNull()
      expect(div.querySelector('.calendar table tbody')).not.toBeNull()
      expect(div.querySelector('.month')).not.toBeNull()
    })

    it('should create markup for quarters view when selectionType is "quarter"', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { selectionType: 'quarter' }) // eslint-disable-line no-new

      expect(div.querySelector('.calendar table thead')).toBeNull()
      expect(div.querySelector('.calendar table tbody')).not.toBeNull()
      expect(div.querySelector('.quarter')).not.toBeNull()
    })

    it('should create markup for years view when selectionType is "year"', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { selectionType: 'year' }) // eslint-disable-line no-new

      expect(div.querySelector('.calendar table thead')).toBeNull()
      expect(div.querySelector('.calendar table tbody')).not.toBeNull()
      expect(div.querySelector('.year')).not.toBeNull()
    })

    it('should create markup for week selection type with days view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { selectionType: 'week' }) // eslint-disable-line no-new

      expect(div.querySelector('.calendar table thead')).not.toBeNull()
      expect(div.querySelector('.calendar table tbody')).not.toBeNull()
      expect(div.classList).toContain('select-week')
    })

    it('should build one formatter per options shape, not one per cell', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const NativeDateTimeFormat = Intl.DateTimeFormat
      let built = 0

      Intl.DateTimeFormat = function (...args) {
        built++
        return new NativeDateTimeFormat(...args)
      }

      try {
        // eslint-disable-next-line no-new
        new Calendar(div, { calendars: 2, locale: 'en-US' })
      } finally {
        Intl.DateTimeFormat = NativeDateTimeFormat
      }

      expect(div.querySelectorAll('td.calendar-cell[aria-label]').length).toBeGreaterThan(50)
      expect(built).toBeGreaterThan(0)
      expect(built).toBeLessThan(10)
    })

    it('should build the month names only in the months view, with one formatter per panel', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const NativeDateTimeFormat = Intl.DateTimeFormat
      const built = []

      Intl.DateTimeFormat = function (locale, options) {
        if (options?.month === 'narrow') {
          built.push(options)
        }

        return new NativeDateTimeFormat(locale, options)
      }

      try {
        new Calendar(div, { calendars: 2, locale: 'en-US', monthFormat: 'narrow' }) // eslint-disable-line no-new
        expect(built.length).toEqual(0)

        div.querySelector('.btn-month').click()
        expect(built.length).toEqual(2)
      } finally {
        Intl.DateTimeFormat = NativeDateTimeFormat
      }
    })

    it('should render a calendar whose date cannot be parsed', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      expect(() => {
        new Calendar(div, { selectionType: 'week', calendarDate: 'next week' }) // eslint-disable-line no-new
      }).not.toThrow()

      expect(div.querySelector('.calendar table')).not.toBeNull()
    })

    it('should survive focusing a row when weeks are the unit', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { selectionType: 'week' }) // eslint-disable-line no-new

      // The row is what takes focus in week selection, so the hover handler
      // gets an event with no cell above it — it used to read `closest` off
      // null and take the whole calendar down with it.
      const row = div.querySelector('.calendar-row[tabindex]')
      expect(row).not.toBeNull()

      expect(() => row.focus()).not.toThrow()
    })

    it('should add "select-day" class for day selectionType', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { selectionType: 'day' }) // eslint-disable-line no-new

      expect(div.classList).toContain('select-day')
    })

    it('should initialize calendarDate from startDate if calendarDate is null', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const startDate = new Date(2023, 5, 15)
      const calendar = new Calendar(div, { startDate })

      expect(calendar._calendarDate.getFullYear()).toEqual(2023)
      expect(calendar._calendarDate.getMonth()).toEqual(5)
    })

    it('should initialize calendarDate from startDate if calendarDate is empty', () => {
      fixtureEl.innerHTML = '<div></div><div></div>'

      const divs = fixtureEl.querySelectorAll('div')

      for (const [index, calendarDate] of ['', null].entries()) {
        new Calendar(divs[index], { calendarDate, locale: 'en-US', startDate: new Date(2023, 0, 15) }) // eslint-disable-line no-new
        expect(divs[index].querySelector('table').getAttribute('aria-label')).toEqual('January 2023')
      }
    })

    it('should initialize calendarDate from endDate if calendarDate and startDate are null', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const endDate = new Date(2023, 8, 20)
      const calendar = new Calendar(div, { endDate })

      expect(calendar._calendarDate.getFullYear()).toEqual(2023)
      expect(calendar._calendarDate.getMonth()).toEqual(8)
    })

    it('should default calendarDate to current date if no dates provided', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)
      const now = new Date()

      expect(calendar._calendarDate.getFullYear()).toEqual(now.getFullYear())
      expect(calendar._calendarDate.getMonth()).toEqual(now.getMonth())
    })

    it('should keep the navigated page when calendarDate becomes empty or null', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2022, 5, 15), locale: 'en-US' })

      div.querySelector('[aria-label="Next month"]').click()

      for (const calendarDate of ['', null]) {
        calendar.setCalendarDate(calendarDate)
        expect(div.querySelector('table').getAttribute('aria-label')).toEqual('July 2022')
      }
    })

    it('should keep the page it showed when calendarDate cannot be read', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2022, 5, 15), locale: 'en-US' })

      calendar.setCalendarDate('not a date')

      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('June 2022')
    })

    it('should initialize minDate and maxDate', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const minDate = new Date(2023, 0, 1)
      const maxDate = new Date(2023, 11, 31)
      const calendar = new Calendar(div, { minDate, maxDate })

      expect(calendar._minDate).not.toBeNull()
      expect(calendar._maxDate).not.toBeNull()
    })

    it('should initialize selectEndDate from config', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { selectEndDate: true, range: true })

      expect(calendar._selectEndDate).toBeTrue()
    })
  })

  describe('multiple calendars', () => {
    it('should render 2 calendar panels when calendars is 2', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendars: 2 }) // eslint-disable-line no-new

      const panels = div.querySelectorAll('.calendar')
      expect(panels.length).toEqual(2)
    })

    it('should render 3 calendar panels when calendars is 3', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendars: 3 }) // eslint-disable-line no-new

      const panels = div.querySelectorAll('.calendar')
      expect(panels.length).toEqual(3)
    })
  })

  describe('markup', () => {
    it.each(['day', 'month', 'quarter', 'year'])('should name the %s view on the cell content, not on the panel or the cell', selectionType => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US', selectionType }) // eslint-disable-line no-new

      expect(div.querySelector('.calendar').className).toEqual('calendar')

      for (const cell of div.querySelectorAll('td.calendar-cell')) {
        expect(cell.classList.contains(selectionType)).toBeFalse()
        expect(cell.classList.contains(`${selectionType}s`)).toBeFalse()
        expect(cell.querySelector('.calendar-cell-inner').classList.contains(selectionType)).toBeTrue()
      }
    })

    it('should mark each navigation button with the class of its action', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US' }) // eslint-disable-line no-new

      expect([...div.querySelectorAll('.calendar-nav-btn')].map(button => button.className)).toEqual([
        'calendar-nav-btn btn-double-prev',
        'calendar-nav-btn btn-prev',
        'calendar-nav-btn btn-month',
        'calendar-nav-btn btn-year',
        'calendar-nav-btn btn-next',
        'calendar-nav-btn btn-double-next'
      ])
    })

    it('should put the year button before the month button where the locale writes the year first', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'ja-JP' }) // eslint-disable-line no-new

      expect([...div.querySelectorAll('.calendar-nav-date .calendar-nav-btn')].map(button => button.className)).toEqual([
        'calendar-nav-btn btn-year',
        'calendar-nav-btn btn-month'
      ])
    })

    it.each(['month', 'quarter', 'year'])('should show only the year button in %s selection', selectionType => {
      for (const locale of ['en-US', 'ja-JP']) {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale, selectionType }) // eslint-disable-line no-new

        expect([...div.querySelectorAll('.calendar-nav-date .calendar-nav-btn')].map(button => button.className)).toEqual([
          'calendar-nav-btn btn-year'
        ])
      }
    })

    it('should mark each panel with its index', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 7, 1), calendars: 2, locale: 'en-US' }) // eslint-disable-line no-new

      expect([...div.querySelectorAll('.calendar')].map(panel => panel.dataset.coreuiCalendarIndex)).toEqual(['0', '1'])
    })

    it.each(['day', 'week', 'month', 'quarter', 'year'])('should mark what can be picked in %s selection with an empty data-coreui-selectable', selectionType => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US', selectionType }) // eslint-disable-line no-new
      const marked = div.querySelectorAll('[data-coreui-selectable]')

      expect(marked.length).toBeGreaterThan(0)

      for (const element of marked) {
        expect(element.getAttribute('data-coreui-selectable')).toEqual('')
      }
    })

    it('should leave the date of a week to its cells', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US', selectionType: 'week' }) // eslint-disable-line no-new

      expect(div.querySelectorAll('tr[data-coreui-date]').length).toEqual(0)
      expect(div.querySelectorAll('td[data-coreui-date]').length).toEqual(42)
    })
  })

  describe('showWeekNumber', () => {
    it('should show week numbers when showWeekNumber is true', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { showWeekNumber: true }) // eslint-disable-line no-new

      expect(div.classList).toContain('show-week-numbers')
      expect(div.querySelector('.calendar-cell-week-number')).not.toBeNull()
    })

    it('should show weekNumbersLabel in header when provided', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { showWeekNumber: true, weekNumbersLabel: 'Wk' }) // eslint-disable-line no-new

      const headerCells = div.querySelectorAll('thead th')
      expect(headerCells[0].textContent).toContain('Wk')
    })

    it('should name the week number column in the locale while weekNumbersLabel is not set', () => {
      fixtureEl.innerHTML = '<div></div><div></div>'

      const [english, polish] = fixtureEl.querySelectorAll('div')
      new Calendar(english, { locale: 'en-US', showWeekNumber: true }) // eslint-disable-line no-new
      new Calendar(polish, { locale: 'pl-PL', showWeekNumber: true }) // eslint-disable-line no-new

      expect(english.querySelector('thead th .visually-hidden').textContent).toEqual('Week')
      expect(polish.querySelector('thead th .visually-hidden').textContent).toEqual('Tydzień')
    })

    it('should name each week number in the locale, or with ariaWeekNumberLabel', async () => {
      fixtureEl.innerHTML = '<div></div><div></div><div></div>'

      const [english, polish, custom] = fixtureEl.querySelectorAll('div')
      const config = { calendarDate: new Date(2026, 8, 1), firstDayOfWeek: 1, showWeekNumber: true }
      new Calendar(english, { ...config, locale: 'en-US' }) // eslint-disable-line no-new
      new Calendar(polish, { ...config, locale: 'pl-PL' }) // eslint-disable-line no-new
      new Calendar(custom, { ...config, ariaWeekNumberLabel: weekNumber => `Wk ${weekNumber}`, locale: 'en-US' }) // eslint-disable-line no-new
      const weekNumber = div => div.querySelector('tbody .calendar-cell-week-number')

      expect(weekNumber(english).getAttribute('aria-label')).toEqual('Week 36')
      expect(weekNumber(english).textContent).toEqual('36')
      expect(weekNumber(english).getAttribute('scope')).toEqual('row')
      expect(weekNumber(polish).getAttribute('aria-label')).toEqual('Tydzień 36')
      expect(weekNumber(custom).getAttribute('aria-label')).toEqual('Wk 36')

      await cdp().send('Accessibility.enable')
      onTestFinished(() => cdp().send('Accessibility.disable'))
      const { frameTree } = await cdp().send('Page.getFrameTree')
      const frames = [frameTree, ...(frameTree.childFrames ?? [])].map(({ frame }) => frame.id)
      const trees = await Promise.all(frames.map(frameId => cdp().send('Accessibility.getFullAXTree', { frameId })))
      const headers = trees.flatMap(({ nodes }) => nodes).filter(node => node.role?.value === 'rowheader').map(node => node.name?.value)

      expect(headers).toContain('Week 36')
      expect(headers).toContain('Tydzień 36')
    })

    it('should write a week number name into the markup as text', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        ariaWeekNumberLabel: weekNumber => `"${weekNumber}" <b>x</b>`,
        calendarDate: new Date(2026, 8, 1),
        firstDayOfWeek: 1,
        selectionType: 'week',
        showWeekNumber: true
      })

      expect(div.querySelector('tbody .calendar-cell-week-number').getAttribute('aria-label')).toEqual('"36" <b>x</b>')
      expect(div.querySelector('tbody tr').getAttribute('aria-label')).toMatch(/^"36" <b>x<\/b>, /)
      expect(div.querySelectorAll('tbody b')).toHaveSize(0)
    })

    it('should not ask ariaWeekNumberLabel for a name while week numbers are hidden', () => {
      fixtureEl.innerHTML = '<div></div>'

      const label = vi.fn(weekNumber => `Wk ${weekNumber}`)
      new Calendar(fixtureEl.querySelector('div'), { ariaWeekNumberLabel: label, calendarDate: new Date(2026, 8, 1), selectionType: 'week' }) // eslint-disable-line no-new

      expect(label).not.toHaveBeenCalled()
    })

    it('should not show week numbers by default', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div) // eslint-disable-line no-new

      expect(div.classList).not.toContain('show-week-numbers')
      expect(div.querySelector('.calendar-cell-week-number')).toBeNull()
    })

    it('should select the week when the week number cell is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1),
        selectionType: 'week',
        showWeekNumber: true
      })

      const row = div.querySelectorAll('.calendar-row[data-coreui-selectable]')[1]
      row.querySelector('.calendar-cell-week-number').click()

      expect(calendar._startDate).toEqual(new Date(row.querySelector('.calendar-cell').dataset.coreuiDate))
    })
  })

  describe('accessibility', () => {
    it('should give day cells a full-date aria-label and mark today with aria-current', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { locale: 'en-US' }) // eslint-disable-line no-new

      const labelledCells = div.querySelectorAll('td.calendar-cell[aria-label]')
      expect(labelledCells.length).toBeGreaterThan(0)
      expect(div.querySelector('[aria-current="date"]')).not.toBeNull()
    })

    it('should keep the grid to a single tab stop', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { locale: 'en-US' }) // eslint-disable-line no-new

      expect(div.querySelectorAll('.calendar-cell[data-coreui-selectable]').length).toBeGreaterThan(1)
      expect(div.querySelectorAll('.calendar-cell[tabindex="0"]').length).toEqual(1)
      expect(div.querySelector('.calendar-cell[tabindex="0"]').classList.contains('today')).toBeTrue()
    })

    it('should park the stop on the day the calendar opens on, whatever the time of day', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { locale: 'en-US', calendarDate: new Date(2026, 8, 22, 15, 30) }) // eslint-disable-line no-new

      const stop = div.querySelector('[tabindex="0"]')
      expect(new Date(stop.dataset.coreuiDate).getDate()).toEqual(22)
    })

    it('should open on the limit today falls outside of and park the stop there', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 8, 30))
      onTestFinished(() => vi.useRealTimers())
      fixtureEl.innerHTML = '<div></div><div></div>'

      const [before, after] = fixtureEl.querySelectorAll('div')
      new Calendar(before, { locale: 'en-US', maxDate: new Date(2026, 6, 14) }) // eslint-disable-line no-new
      new Calendar(after, { locale: 'en-US', minDate: new Date(2026, 11, 3) }) // eslint-disable-line no-new

      const stop = element => new Date(element.querySelector('.calendar-cell[tabindex="0"]').dataset.coreuiDate)
      expect(stop(before)).toEqual(new Date(2026, 6, 14))
      expect(stop(after)).toEqual(new Date(2026, 11, 3))
    })

    it('should let the day of a limit with a time of day be picked', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 9, 1),
        locale: 'en-US',
        maxDate: new Date(2026, 9, 20, 8),
        minDate: new Date(2026, 9, 15, 10)
      })

      const cell = day => div.querySelector(`.calendar-cell[data-coreui-date="${new Date(2026, 9, day).toDateString()}"]`)

      expect(cell(14).getAttribute('aria-disabled')).toEqual('true')
      expect(cell(15).hasAttribute('aria-disabled')).toBeFalse()
      expect(cell(20).hasAttribute('aria-disabled')).toBeFalse()
      expect(cell(21).getAttribute('aria-disabled')).toEqual('true')
    })

    it('should hold the stop on the limit today falls outside of, even when that day cannot be picked', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 8, 30))
      onTestFinished(() => vi.useRealTimers())
      fixtureEl.innerHTML = '<div></div><div></div>'

      const [after, before] = fixtureEl.querySelectorAll('div')
      new Calendar(after, { disabledDates: [new Date(2026, 9, 31)], locale: 'en-US', minDate: new Date(2026, 9, 31) }) // eslint-disable-line no-new
      new Calendar(before, { disabledDates: [[new Date(2026, 6, 1), new Date(2026, 6, 14)]], locale: 'en-US', maxDate: new Date(2026, 6, 14) }) // eslint-disable-line no-new

      const stop = element => element.querySelector('.calendar-cell[tabindex="0"]')

      expect(new Date(stop(after).dataset.coreuiDate)).toEqual(new Date(2026, 9, 31))
      expect(stop(after).getAttribute('aria-disabled')).toEqual('true')
      expect(new Date(stop(before).dataset.coreuiDate)).toEqual(new Date(2026, 6, 14))
      expect(stop(before).getAttribute('aria-disabled')).toEqual('true')
    })

    it('should stay on today\'s page in month selection, holding the stop on today\'s month, and beside a second calendar', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 20))
      onTestFinished(() => vi.useRealTimers())
      fixtureEl.innerHTML = '<div></div><div></div>'

      const [months, panels] = fixtureEl.querySelectorAll('div')
      new Calendar(months, { disabledDates: [[new Date(2026, 11, 1), new Date(2026, 11, 31)]], locale: 'en-US', selectionType: 'month' }) // eslint-disable-line no-new
      new Calendar(panels, { calendars: 2, disabledDates: [[new Date(2026, 11, 1), new Date(2026, 11, 31)]], locale: 'en-US' }) // eslint-disable-line no-new

      const stop = months.querySelector('.calendar-cell[tabindex="0"]')

      expect(new Date(stop.dataset.coreuiDate)).toEqual(new Date(2026, 11, 1))
      expect(stop.getAttribute('aria-disabled')).toEqual('true')
      expect(panels.querySelector(`[data-coreui-date="${new Date(2026, 11, 15).toDateString()}"]`)).not.toBeNull()
    })

    it('should prefer the selected date over the day the calendar opens on', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        locale: 'en-US', calendarDate: new Date(2026, 8, 22), startDate: new Date(2026, 8, 5)
      })

      const stop = div.querySelector('[tabindex="0"]')
      expect(new Date(stop.dataset.coreuiDate).getDate()).toEqual(5)
    })

    it('should keep the stop of each panel on an end of the range, not on the days between them', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 7, 1),
        calendars: 2,
        endDate: new Date(2026, 8, 5),
        locale: 'en-US',
        range: true,
        startDate: new Date(2026, 7, 10)
      })

      expect([...div.querySelectorAll('[tabindex="0"]')].map(stop => stop.dataset.coreuiDate))
        .toEqual([new Date(2026, 7, 10).toDateString(), new Date(2026, 8, 5).toDateString()])
    })

    it('should move focus into the panel whose month was picked, even when its view has nothing to pick', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 11, 1),
        calendars: 2,
        disabledDates: date => date.toDateString() !== new Date(2027, 0, 1).toDateString(),
        firstDayOfWeek: 5,
        locale: 'en-US',
        selectionType: 'week'
      })

      div.querySelector('.btn-month').click()

      const january = div.querySelector(`[data-coreui-date="${new Date(2027, 0, 1).toDateString()}"]`)

      january.focus()
      january.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))

      const grids = [...div.querySelectorAll('table')]

      expect(grids.map(grid => grid.getAttribute('aria-label'))).toEqual(['December 2026', 'January 2027'])
      expect(grids[1].querySelector('[data-coreui-selectable]')).toBeNull()
      expect(document.activeElement.closest('table')).toBe(grids[1])
      expect(document.activeElement.getAttribute('aria-disabled')).toEqual('true')
    })

    it('should move focus to the first week of the panel whose month was picked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 11, 1),
        calendars: 2,
        firstDayOfWeek: 1,
        locale: 'en-US',
        selectionType: 'week',
        startDate: new Date(2027, 0, 13)
      })

      div.querySelector('.btn-month').click()

      const january = div.querySelector(`[data-coreui-date="${new Date(2027, 0, 1).toDateString()}"]`)

      january.focus()
      january.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))

      expect(document.activeElement.closest('.calendar')).toBe(div.querySelectorAll('.calendar')[1])
      expect(document.activeElement.querySelector('td').dataset.coreuiDate).toEqual(new Date(2026, 11, 28).toDateString())
    })

    it('should move focus to the first date after a click on a month, as after Enter', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 11, 1), calendars: 2, locale: 'en-US' }) // eslint-disable-line no-new

      div.querySelector('.btn-month').click()

      const january = div.querySelector(`[data-coreui-date="${new Date(2027, 0, 1).toDateString()}"]`)

      january.focus()
      january.click()

      expect(document.activeElement.closest('.calendar')).toBe(div.querySelectorAll('.calendar')[1])
      expect(document.activeElement.dataset.coreuiDate).toEqual(new Date(2027, 0, 1).toDateString())
    })

    it('should pick a month the limit falls within, or one that starts on a disabled day', () => {
      fixtureEl.innerHTML = '<div></div><div></div>'

      const [limited, weekends] = fixtureEl.querySelectorAll('div')
      const picked = []
      new Calendar(limited, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 9, 1), locale: 'en-US', minDate: new Date(2026, 9, 15), selectionType: 'month'
      })
      new Calendar(weekends, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 10, 1), disabledDates: date => date.getDay() === 0 || date.getDay() === 6, locale: 'en-US', selectionType: 'month'
      })

      for (const div of [limited, weekends]) {
        div.addEventListener('startDateChange.coreui.calendar', event => picked.push(event.dateObject))
      }

      limited.querySelector(`[data-coreui-date="${new Date(2026, 9, 1).toDateString()}"]`).click()
      weekends.querySelector(`[data-coreui-date="${new Date(2026, 10, 1).toDateString()}"]`).click()

      expect(picked).toEqual([new Date(2026, 9, 1), new Date(2026, 10, 1)])
    })

    it('should move focus to the first month after a year is picked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' }) // eslint-disable-line no-new

      div.querySelector('.btn-year').click()

      const year = div.querySelector(`[data-coreui-date="${new Date(2027, 0, 1).toDateString()}"]`)

      year.focus()
      year.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))

      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('2027')
      expect(document.activeElement.dataset.coreuiDate).toEqual(new Date(2027, 0, 1).toDateString())
    })

    it('should go back to the view that picks the date from the year button of the years view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 8, 15), locale: 'en-US' }) // eslint-disable-line no-new

      div.querySelector('.btn-year').click()
      div.querySelector('.btn-year').focus()
      div.querySelector('.btn-year').click()

      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('September 2026')
      expect(document.activeElement.dataset.coreuiDate).toEqual(new Date(2026, 8, 1).toDateString())
    })

    it('should focus the week that holds the start of the month when the year button goes back to the days view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 15),
        locale: 'en-US',
        selectionType: 'week',
        startDate: new Date(2026, 8, 21)
      })

      div.querySelector('.btn-year').focus()
      div.querySelector('.btn-year').click()
      div.querySelector('.btn-year').click()

      expect(document.activeElement.matches('tr')).toBeTrue()
      expect(document.activeElement.querySelector(`[data-coreui-date="${new Date(2026, 8, 1).toDateString()}"]`)).not.toBeNull()
    })

    it('should focus the quarter that holds the start of the month when the year button goes back to the quarters view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 15),
        locale: 'en-US',
        selectionType: 'quarter',
        startDate: new Date(2026, 1, 10)
      })

      div.querySelector('.btn-year').focus()
      div.querySelector('.btn-year').click()
      div.querySelector('.btn-year').click()

      expect(document.activeElement.dataset.coreuiDate).toEqual(new Date(2026, 6, 1).toDateString())
    })

    it('should focus the start of the month a later panel shows when its year button goes back', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 15),
        calendars: 2,
        locale: 'en-US',
        startDate: new Date(2026, 9, 20)
      })
      const yearButton = () => div.querySelectorAll('.btn-year')[1]

      yearButton().focus()
      yearButton().click()
      yearButton().click()

      expect(document.activeElement.dataset.coreuiDate).toEqual(new Date(2026, 9, 1).toDateString())
    })

    it('should focus the start of the month when the month button opens the months view inside a shadow root', () => {
      fixtureEl.innerHTML = '<div></div>'
      const root = fixtureEl.querySelector('div').attachShadow({ mode: 'open' })
      root.innerHTML = '<div></div>'

      const div = root.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 8, 15), locale: 'en-US', startDate: new Date(2026, 2, 10) }) // eslint-disable-line no-new

      div.querySelector('.btn-month').focus()
      div.querySelector('.btn-month').click()

      expect(root.activeElement.dataset.coreuiDate).toEqual(new Date(2026, 8, 1).toDateString())
    })

    it('should leave the year button disabled where the years view is the one that picks', () => {
      fixtureEl.innerHTML = '<div></div><div></div>'

      const [years, months] = fixtureEl.querySelectorAll('div')
      new Calendar(years, { calendarDate: new Date(2026, 8, 1), locale: 'en-US', selectionType: 'year' }) // eslint-disable-line no-new
      new Calendar(months, { calendarDate: new Date(2026, 8, 1), locale: 'en-US', selectionType: 'month' }) // eslint-disable-line no-new

      expect(years.querySelector('.btn-year').disabled).toBeTrue()
      expect(months.querySelector('.btn-year').disabled).toBeFalse()

      months.querySelector('.btn-year').click()

      expect(months.querySelector('.btn-year').disabled).toBeFalse()

      months.querySelector('.btn-year').click()

      expect(months.querySelector('.calendar-cell-inner.month')).not.toBeNull()
    })

    it('should keep the navigation month and year across a page turn', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' }) // eslint-disable-line no-new
      const region = div.querySelector('.calendar-nav-date')

      div.querySelector('.btn-next').click()

      expect(div.querySelector('.calendar-nav-date')).toBe(region)
      expect(region.textContent.trim()).toContain('October')
    })

    it('should keep a stop in every panel, one per grid', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { locale: 'en-US', calendars: 2 }) // eslint-disable-line no-new

      expect(div.querySelectorAll('table[role="grid"]').length).toEqual(2)
      expect(div.querySelectorAll('[tabindex="0"]').length).toEqual(2)
    })

    it('should park the stop on the period the view is showing, not on the nearest day', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2026, 8, 22)

      for (const [selectionType, expected] of [
        ['month', new Date(2026, 8, 1)],
        ['quarter', new Date(2026, 6, 1)],
        ['year', new Date(2026, 0, 1)]
      ]) {
        div.replaceChildren()
        new Calendar(div, { locale: 'en-US', selectionType, calendarDate }) // eslint-disable-line no-new

        const stop = div.querySelector('[tabindex="0"]')
        expect(stop).not.toBeNull()
        expect(new Date(stop.dataset.coreuiDate).getTime()).toEqual(expected.getTime())
      }
    })

    it('should keep a stop in the month and year views of a week picker', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { locale: 'en-US', selectionType: 'week', calendarDate: new Date(2026, 8, 22) }) // eslint-disable-line no-new

      expect(div.querySelectorAll('[tabindex="0"]').length).toEqual(1)

      for (const button of ['.btn-year', '.btn-month']) {
        div.replaceChildren()
        new Calendar(div, { locale: 'en-US', selectionType: 'week', calendarDate: new Date(2026, 8, 22) }) // eslint-disable-line no-new

        div.querySelector(button).click()
        expect(div.querySelectorAll('[tabindex="0"]').length).toEqual(1)
      }
    })

    it('should move the tab stop to the cell that takes focus', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { locale: 'en-US' }) // eslint-disable-line no-new

      const cells = div.querySelectorAll('.calendar-cell[data-coreui-selectable]')
      const target = cells[cells.length - 1]
      target.focus()

      expect(div.querySelectorAll('.calendar-cell[tabindex="0"]').length).toEqual(1)
      expect(target.tabIndex).toEqual(0)
    })

    it('should move the tab stop to a date picked without focus', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { locale: 'en-US', calendarDate: new Date(2026, 8, 1) }) // eslint-disable-line no-new

      const target = div.querySelector(`[data-coreui-date="${new Date(2026, 8, 17).toDateString()}"]`)
      target.click()

      expect(div.querySelectorAll('.calendar-cell[tabindex="0"]').length).toEqual(1)
      expect(target.tabIndex).toEqual(0)
    })

    it('should return the tab stop to the selected date when focus leaves the grid', () => {
      for (const config of [{}, { range: true, selectEndDate: true }]) {
        fixtureEl.innerHTML = '<div></div><button type="button"></button>'

        const div = fixtureEl.querySelector('div')
        new Calendar(div, { // eslint-disable-line no-new
          locale: 'en-US',
          calendarDate: new Date(2026, 8, 1),
          startDate: new Date(2026, 8, 5),
          ...config
        })

        div.querySelector(`[data-coreui-date="${new Date(2026, 8, 17).toDateString()}"]`).focus()
        fixtureEl.querySelector('button').focus()

        expect(div.querySelectorAll('.calendar-cell[tabindex="0"]').length).toEqual(1)
        expect(div.querySelector('.calendar-cell[tabindex="0"]').dataset.coreuiDate).toEqual(new Date(2026, 8, 5).toDateString())
      }
    })

    it('should return the tab stop to the selected week when focus leaves a week row', () => {
      fixtureEl.innerHTML = '<div></div><button type="button"></button>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        locale: 'en-US',
        selectionType: 'week',
        calendarDate: new Date(2026, 8, 1),
        startDate: '2026W38'
      })

      const rows = div.querySelectorAll('.calendar-row[data-coreui-selectable]')
      rows[rows.length - 1].focus()
      fixtureEl.querySelector('button').focus()

      expect(div.querySelectorAll('.calendar-row[tabindex="0"]').length).toEqual(1)
      expect(div.querySelector('.calendar-row[tabindex="0"]').getAttribute('aria-selected')).toEqual('true')
    })

    it('should keep one tab stop per row when weeks are the unit', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { locale: 'en-US', selectionType: 'week' }) // eslint-disable-line no-new

      expect(div.querySelectorAll('.calendar-row[data-coreui-selectable]').length).toBeGreaterThan(1)
      expect(div.querySelectorAll('.calendar-row[tabindex="0"]').length).toEqual(1)
    })

    it('should give the tab stop to the row holding the calendar date, even when that row cannot be picked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Calendar(div, {
        calendarDate: new Date(2026, 6, 9), disabledDates: [[new Date(2026, 6, 6), new Date(2026, 6, 12)]], locale: 'en-US', selectionType: 'week'
      })

      const stop = div.querySelector('.calendar-row[tabindex="0"]')

      expect(new Date(stop.querySelector('.calendar-cell').dataset.coreuiDate)).toEqual(new Date(2026, 6, 6))
      expect(stop.getAttribute('aria-disabled')).toEqual('true')
    })
  })

  describe('showAdjacentDays', () => {
    it('should show adjacent days by default', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2023, 5, 1) }) // eslint-disable-line no-new

      const prevMonthCells = div.querySelectorAll('.calendar-cell.previous')
      const nextMonthCells = div.querySelectorAll('.calendar-cell.next')

      // There should be adjacent day cells rendered
      expect(prevMonthCells.length + nextMonthCells.length).toBeGreaterThan(0)
    })

    it('should not show adjacent days when showAdjacentDays is false', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { showAdjacentDays: false, calendarDate: new Date(2023, 5, 1) }) // eslint-disable-line no-new

      const prevMonthCells = div.querySelectorAll('.calendar-cell.previous')
      const nextMonthCells = div.querySelectorAll('.calendar-cell.next')

      expect(prevMonthCells.length).toEqual(0)
      expect(nextMonthCells.length).toEqual(0)
    })
  })

  describe('selectAdjacentDays', () => {
    it('should make adjacent day cells clickable when selectAdjacentDays is true', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        selectAdjacentDays: true,
        calendarDate: new Date(2023, 5, 1)
      })

      const clickableCells = div.querySelectorAll('.calendar-cell.clickable')
      expect(clickableCells.length).toBeGreaterThan(0)
    })

    it('should keep the view when an adjacent day is picked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US', selectAdjacentDays: true }) // eslint-disable-line no-new
      const adjacent = date => [...div.querySelectorAll('.calendar-cell.next')]
        .find(cell => new Date(cell.dataset.coreuiDate).getTime() === date.getTime())

      adjacent(new Date(2026, 8, 3)).click()

      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('August 2026')
      expect(adjacent(new Date(2026, 8, 3)).classList).toContain('selected')
      expect(adjacent(new Date(2026, 8, 3)).classList).toContain('clickable')

      div.querySelector('.btn-next').click()

      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('September 2026')
    })

    it('should move into the next month with an arrow from a picked adjacent day', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US', selectAdjacentDays: true }) // eslint-disable-line no-new
      const cell = [...div.querySelectorAll('.calendar-cell.next')]
        .find(element => new Date(element.dataset.coreuiDate).getTime() === new Date(2026, 8, 3).getTime())
      const keydown = createEvent('keydown')
      keydown.key = 'ArrowRight'

      cell.click()
      cell.focus()
      cell.dispatchEvent(keydown)

      expect(new Date(document.activeElement.dataset.coreuiDate)).toEqual(new Date(2026, 8, 4))
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('September 2026')
    })
  })

  describe('disabledDates', () => {
    it('should mark dates as disabled when disabledDates array is provided', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2023, 5, 1)
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate,
        disabledDates: [new Date(2023, 5, 10), new Date(2023, 5, 15)]
      })

      const disabledCells = div.querySelectorAll('.calendar-cell.disabled')
      expect(disabledCells.length).toBeGreaterThan(0)
    })

    it('should not allow selecting disabled dates', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2023, 5, 1)
      const calendar = new Calendar(div, {
        calendarDate,
        disabledDates: [new Date(2023, 5, 10)]
      })

      const disabledDate = new Date(2023, 5, 10)
      calendar._selectDate(disabledDate)

      expect(calendar._startDate).toBeNull()
    })

    it('should accept a function for disabledDates', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2023, 5, 1)
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate,
        disabledDates: date => date.getDay() === 0 // Disable Sundays
      })

      // Calendar should render without errors
      expect(div.querySelector('.calendar')).not.toBeNull()
    })
  })

  describe('minDate and maxDate', () => {
    it('should open on the nearest page the limits allow for a start outside them, and on the page of an explicit calendarDate', () => {
      fixtureEl.innerHTML = '<div></div><div></div>'
      const [first, second] = fixtureEl.querySelectorAll('div')
      const calendars = [
        new Calendar(first, { locale: 'en-US', maxDate: new Date(2026, 9, 31), startDate: new Date(2026, 11, 10) }),
        new Calendar(second, { calendarDate: new Date(2026, 11, 1), locale: 'en-US', maxDate: new Date(2026, 9, 31), startDate: new Date(2026, 11, 10) })
      ]

      expect([first, second].map(element => element.querySelector('table').getAttribute('aria-label'))).toEqual(['October 2026', 'December 2026'])

      for (const calendar of calendars) {
        calendar.dispose()
      }
    })

    it('should read dates given as text in its locale', () => {
      const page = config => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, { locale: 'en-GB', ...config })
        const cell = day => div.querySelector(`td.current[data-coreui-date="${new Date(2026, 5, day).toDateString()}"]`)
        const result = {
          label: div.querySelector('table').getAttribute('aria-label'),
          disabled: [4, 5, 10, 11].filter(day => cell(day)?.getAttribute('aria-disabled') === 'true'),
          selected: [4, 5, 10, 11].filter(day => cell(day)?.getAttribute('aria-selected') === 'true')
        }
        calendar.dispose()
        return result
      }

      expect(page({ calendarDate: '05/06/2026', maxDate: '10/06/2026', minDate: '05/06/2026' })).toEqual({ label: 'June 2026', disabled: [4, 11], selected: [] })
      expect(page({ endDate: '10/06/2026', range: true, startDate: '05/06/2026' })).toEqual({ label: 'June 2026', disabled: [], selected: [5, 10] })
      expect(page({ calendarDate: '2026-06-05', maxDate: '2026-06-10', minDate: '2026/06/05' })).toEqual({ label: 'June 2026', disabled: [4, 11], selected: [] })
    })

    it('should read dates given as text in the locale of the browser without one of its own', () => {
      const { toLocaleDateString } = Date.prototype
      spyOn(Date.prototype, 'toLocaleDateString').and.callFake(function (locale, options) {
        return toLocaleDateString.call(this, locale === 'default' ? 'en-GB' : locale, options)
      })
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: '05/06/2026', minDate: '05/06/2026, 09:30' })
      const cell = day => div.querySelector(`td.current[data-coreui-date="${new Date(2026, 5, day).toDateString()}"]`)

      expect([4, 5].map(day => cell(day).getAttribute('aria-disabled'))).toEqual(['true', null])
      calendar.dispose()
    })

    it('should disable dates before minDate', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        minDate: new Date(2023, 5, 10)
      })

      const disabledCells = div.querySelectorAll('.calendar-cell.disabled')
      expect(disabledCells.length).toBeGreaterThan(0)
    })

    it('should disable dates after maxDate', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        maxDate: new Date(2023, 5, 20)
      })

      const disabledCells = div.querySelectorAll('.calendar-cell.disabled')
      expect(disabledCells.length).toBeGreaterThan(0)
    })

    it('should not allow selecting a date before minDate', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1),
        minDate: new Date(2023, 5, 10)
      })

      calendar._selectDate(new Date(2023, 5, 5))
      expect(calendar._startDate).toBeNull()
    })

    it('should not allow selecting a date after maxDate', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1),
        maxDate: new Date(2023, 5, 20)
      })

      calendar._selectDate(new Date(2023, 5, 25))
      expect(calendar._startDate).toBeNull()
    })
  })

  describe('renderDayCell', () => {
    it('should use renderDayCell function for custom day rendering', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        renderDayCell: date => `<span class="custom-day">${date.getDate()}</span>`
      })

      const customDays = div.querySelectorAll('.custom-day')
      expect(customDays.length).toBeGreaterThan(0)
    })

    it('should call renderDayCell with the config as this', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        locale: 'en-US',
        calendarDate: new Date(2026, 8, 1),
        renderDayCell(date) {
          return `${this.locale}:${date.getDate()}`
        }
      })

      expect(div.querySelector('.calendar-cell-inner.day').textContent).toMatch(/^en-US:\d+$/)
    })

    it('should name a day cell with its full date', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US' })
      const cell = div.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`)

      expect(calendar._view).toBe('days')
      expect(cell.getAttribute('aria-label')).toEqual('Wednesday, August 12, 2026')
    })

    it('should name a week row by the days it spans in week selection, after its week number when it is shown', () => {
      fixtureEl.innerHTML = '<div></div><div></div><div></div>'

      const [numbered, plain, custom] = fixtureEl.querySelectorAll('div')
      const config = {
        calendarDate: new Date(2026, 7, 1), firstDayOfWeek: 1, locale: 'en-US', selectionType: 'week'
      }
      const calendar = new Calendar(numbered, { ...config, showWeekNumber: true })
      new Calendar(plain, config) // eslint-disable-line no-new
      new Calendar(custom, { ...config, ariaWeekNumberLabel: weekNumber => `Wk ${weekNumber}`, showWeekNumber: true }) // eslint-disable-line no-new
      const cell = div => div.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`)

      expect(calendar._view).toBe('days')
      expect(cell(numbered).closest('tr').getAttribute('aria-label')).toMatch(/^Week 33, August 10\s–\s16, 2026$/)
      expect(cell(plain).closest('tr').getAttribute('aria-label')).toMatch(/^August 10\s–\s16, 2026$/)
      expect(cell(custom).closest('tr').getAttribute('aria-label')).toMatch(/^Wk 33, August 10\s–\s16, 2026$/)
      expect(cell(numbered).getAttribute('aria-label')).toEqual('Wednesday, August 12, 2026')
    })

    it('should not name the rows when days are selected', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US' })

      expect(calendar._view).toBe('days')
      expect(div.querySelectorAll('tbody tr[aria-label]')).toHaveSize(0)
    })

    it('should leave a cell drawn by a render callback to its content and pass the full name as meta.label', () => {
      fixtureEl.innerHTML = '<div><div id="days"></div><div id="months"></div></div>'

      const days = fixtureEl.querySelector('#days')
      const months = fixtureEl.querySelector('#months')
      const renderDayCell = (date, meta) => `${date.getDate()}<span class="visually-hidden">${meta.label}</span>`
      const calendar = new Calendar(days, { calendarDate: new Date(2026, 7, 1), locale: 'en-US', renderDayCell })
      const cell = days.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`)

      expect(calendar._view).toBe('days')
      expect(cell.hasAttribute('aria-label')).toBeFalse()
      expect(cell.querySelector('.visually-hidden').textContent).toEqual('Wednesday, August 12, 2026')

      const monthCalendar = new Calendar(months, {
        calendarDate: new Date(2026, 7, 1), locale: 'en-US', renderMonthCell: (date, meta) => meta.label, selectionType: 'month'
      })

      expect(monthCalendar._view).toBe('months')
      expect(months.querySelector('.calendar-cell').textContent).toEqual('January 2026')
    })

    it('should draw the cells again with the new state after a pick, keeping focus, and not on hover', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      let calls = 0
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 7, 1),
        calendars: 2,
        range: true,
        renderDayCell(date, { isInRange, isSelected }) {
          calls++
          return `<span>${date.getDate()}${isSelected ? '*' : ''}${isInRange ? '~' : ''}</span>`
        }
      })
      const cell = (month, day) => div.querySelector(`td.current[data-coreui-date="${new Date(2026, month, day).toDateString()}"]`)
      const untouched = cell(7, 20).querySelector('span')

      cell(7, 10).focus()
      cell(7, 10).dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))

      expect(cell(7, 10).textContent).toEqual('10*')
      expect(document.activeElement).toBe(cell(7, 10))
      expect(untouched.isConnected).toBeTrue()

      const drawn = calls
      cell(7, 12).dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(cell(7, 12).classList.contains('range-hover')).toBeTrue()
      expect(calls).toEqual(drawn)

      cell(8, 3).click()

      expect([cell(7, 10), cell(7, 31), cell(8, 2), cell(8, 3), cell(8, 4)].map(day => day.textContent)).toEqual(['10*~', '31~', '2~', '3*~', '4'])
    })

    it('should give the focus back to the picked date when a control drawn in the cell had it', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 1),
        range: true,
        renderDayCell: (date, { isSelected }) => `<a href="#d${date.getDate()}">${date.getDate()}</a>${isSelected ? '*' : ''}`
      })
      const cell = div.querySelector(`td.current[data-coreui-date="${new Date(2026, 8, 15).toDateString()}"]`)
      const link = cell.querySelector('a')

      link.focus()
      link.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))

      expect(cell.textContent).toEqual('15*')
      expect(document.activeElement).toBe(cell)
    })

    it('should draw the days of a picked week again with the state of its row', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 1),
        firstDayOfWeek: 1,
        renderDayCell: (date, { isSelected }) => `${date.getDate()}${isSelected ? '*' : ''}`,
        selectionType: 'week'
      })
      const row = div.querySelector(`td.previous[data-coreui-date="${new Date(2026, 7, 31).toDateString()}"]`).closest('tr')

      row.querySelector('td').click()

      expect([...row.querySelectorAll('td')].map(cell => cell.textContent)).toEqual(['31*', '1*', '2*', '3*', '4*', '5*', '6*'])
    })
  })

  describe('renderMonthCell', () => {
    it('should use renderMonthCell function for custom month rendering', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        selectionType: 'month',
        calendarDate: new Date(2023, 5, 1),
        renderMonthCell: date => `<span class="custom-month">M${date.getMonth() + 1}</span>`
      })

      const customMonths = div.querySelectorAll('.custom-month')
      expect(customMonths.length).toBeGreaterThan(0)
    })

    it('should pass the cell meta to renderMonthCell', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const renderMonthCell = jasmine.createSpy('renderMonthCell').and.returnValue('x')
      new Calendar(div, { // eslint-disable-line no-new
        selectionType: 'month',
        calendarDate: new Date(2023, 0, 1),
        startDate: new Date(2023, 5, 1),
        renderMonthCell
      })

      expect(renderMonthCell).toHaveBeenCalledWith(new Date(2023, 5, 1), jasmine.objectContaining({ isDisabled: false, isSelected: true }))
    })

    it('should draw the months again with the new state after a pick', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 0, 1),
        renderMonthCell: (date, { isSelected }) => `${date.getMonth() + 1}${isSelected ? '*' : ''}`,
        selectionType: 'month'
      })

      div.querySelector(`[data-coreui-date="${new Date(2026, 2, 1).toDateString()}"]`).click()

      expect([...div.querySelectorAll('td')].slice(0, 4).map(cell => cell.textContent)).toEqual(['1', '2', '3*', '4'])
    })
  })

  describe('renderQuarterCell', () => {
    it('should use renderQuarterCell function for custom quarter rendering', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        selectionType: 'quarter',
        calendarDate: new Date(2023, 5, 1),
        renderQuarterCell: () => `<span class="custom-quarter">Quarter</span>`
      })

      const customQuarters = div.querySelectorAll('.custom-quarter')
      expect(customQuarters.length).toBeGreaterThan(0)
    })

    it('should draw the quarters again with the new state after a pick', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 0, 1),
        renderQuarterCell: (date, { isSelected }) => `${(date.getMonth() / 3) + 1}${isSelected ? '*' : ''}`,
        selectionType: 'quarter'
      })

      div.querySelector(`[data-coreui-date="${new Date(2026, 3, 1).toDateString()}"]`).click()

      expect([...div.querySelectorAll('td')].map(cell => cell.textContent)).toEqual(['1', '2*', '3', '4'])
    })
  })

  describe('renderYearCell', () => {
    it('should use renderYearCell function for custom year rendering', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        selectionType: 'year',
        calendarDate: new Date(2023, 5, 1),
        renderYearCell: date => `<span class="custom-year">${date.getFullYear()}</span>`
      })

      const customYears = div.querySelectorAll('.custom-year')
      expect(customYears.length).toBeGreaterThan(0)
    })

    it('should draw the years again with the new state after a pick', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 0, 1),
        renderYearCell: (date, { isSelected }) => `${date.getFullYear()}${isSelected ? '*' : ''}`,
        selectionType: 'year'
      })
      const year = () => div.querySelector(`[data-coreui-date="${new Date(2027, 0, 1).toDateString()}"]`)

      year().click()

      expect(year().textContent).toEqual('2027*')
    })
  })

  describe('sanitize', () => {
    it('should sanitize renderDayCell output by default', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        renderDayCell: () => '<script>alert("xss")</script><span>safe</span>'
      })

      // Script tags should be stripped
      expect(div.querySelector('script')).toBeNull()
    })

    it('should not sanitize when sanitize is false', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        sanitize: false,
        renderDayCell: () => '<b class="test-no-sanitize">bold</b>'
      })

      expect(div.querySelector('.test-no-sanitize')).not.toBeNull()
    })

    it('should use custom sanitizeFn when provided', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const sanitizeFn = jasmine.createSpy('sanitizeFn').and.callFake(html => html)
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        sanitizeFn,
        renderDayCell: () => '<span>custom</span>'
      })

      expect(sanitizeFn).toHaveBeenCalled()
    })
  })

  describe('navigation icons', () => {
    const navIcon = (element, selector) => element.querySelector(`${selector} .calendar-nav-icon svg`)

    it('should render the navigation icons as inline SVG on currentColor', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Calendar(div)

      for (const selector of ['.btn-double-prev', '.btn-prev', '.btn-next', '.btn-double-next']) {
        const svg = navIcon(div, selector)
        expect(svg).not.toBeNull()
        expect(svg.getAttribute('fill')).toEqual('currentColor')
      }
    })

    it('should swap the directional icons inside an RTL ancestor', () => {
      fixtureEl.innerHTML = '<div dir="rtl"><div id="ltr-calendar"></div></div><div id="rtl-probe"></div>'

      const rtlEl = fixtureEl.querySelector('#ltr-calendar')
      const ltrEl = fixtureEl.querySelector('#rtl-probe')
      // eslint-disable-next-line no-new
      new Calendar(rtlEl)
      // eslint-disable-next-line no-new
      new Calendar(ltrEl)

      const rtlNext = navIcon(rtlEl, '.btn-next').innerHTML
      const ltrPrev = navIcon(ltrEl, '.btn-prev').innerHTML

      expect(rtlNext).toEqual(ltrPrev)
      expect(rtlNext).not.toEqual(navIcon(ltrEl, '.btn-next').innerHTML)
    })

    it('should swap the icons a page gives in a right-to-left layout', () => {
      fixtureEl.innerHTML = '<div dir="rtl"><div></div></div>'
      const div = fixtureEl.querySelector('div > div')
      new Calendar(div, { // eslint-disable-line no-new
        navNextDoubleIcon: '<svg><circle id="double-next"></circle></svg>',
        navNextIcon: '<svg><circle id="next"></circle></svg>',
        navPrevDoubleIcon: '<svg><circle id="double-prev"></circle></svg>',
        navPrevIcon: '<svg><circle id="prev"></circle></svg>'
      })

      expect(navIcon(div, '.btn-double-prev').querySelector('circle').id).toEqual('double-next')
      expect(navIcon(div, '.btn-prev').querySelector('circle').id).toEqual('next')
      expect(navIcon(div, '.btn-next').querySelector('circle').id).toEqual('prev')
      expect(navIcon(div, '.btn-double-next').querySelector('circle').id).toEqual('double-prev')
    })

    it('should accept a custom navigation icon and sanitize it', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Calendar(div, {
        navNextIcon: '<svg xmlns="http://www.w3.org/2000/svg"><script>window.calendarHacked = true</script><circle r="4" /></svg>'
      })

      expect(navIcon(div, '.btn-next').querySelector('circle')).not.toBeNull()
      expect(navIcon(div, '.btn-next').querySelector('script')).toBeNull()
      expect(window.calendarHacked).toBeUndefined()
    })
  })

  describe('setters', () => {
    const EVENTS = ['startDateChange', 'endDateChange', 'calendarDateChange', 'selectEndChange']
    const listen = div => {
      const events = []
      for (const name of EVENTS) {
        div.addEventListener(`${name}.coreui.calendar`, () => events.push(name))
      }

      return events
    }

    it('should show both ends setRange gives in one redraw, without an event', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), range: true })
      const events = listen(div)
      const config = calendar._config
      const update = spyOn(calendar, '_updateCalendar').and.callThrough()

      calendar.setRange(new Date(2026, 8, 3), new Date(2026, 8, 24))

      expect(update).toHaveBeenCalledTimes(1)
      expect([...div.querySelectorAll('.calendar-cell.selected')].map(cell => cell.textContent.trim())).toEqual(['3', '24'])
      expect(calendar._config).toBe(config)
      expect(events).toEqual([])
    })

    it('should let a click set the end after setSelectEndDate(true), without an event from the setter', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), range: true, startDate: new Date(2026, 8, 3) })
      const events = listen(div)

      calendar.setSelectEndDate(true)

      expect(events).toEqual([])

      div.querySelector(`.calendar-cell[data-coreui-date="${new Date(2026, 8, 20).toDateString()}"]`).click()

      expect(calendar._startDate).toEqual(new Date(2026, 8, 3))
      expect(calendar._endDate).toEqual(new Date(2026, 8, 20))
    })

    it('should take dates from setStartDate, setEndDate and setCalendarDate without an event', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { range: true })
      const events = listen(div)
      const config = calendar._config

      calendar.setStartDate(new Date(2026, 8, 3))
      calendar.setEndDate(new Date(2026, 8, 24))
      calendar.setCalendarDate(new Date(2026, 10, 1))
      calendar.setSelectEndDate(true)

      expect(calendar._config).toBe(config)

      expect([calendar._startDate, calendar._endDate]).toEqual([new Date(2026, 8, 3), new Date(2026, 8, 24)])
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('November 2026')
      expect(events).toEqual([])
    })

    it('should reject a value of the wrong type with the option error', () => {
      fixtureEl.innerHTML = '<div></div>'
      const calendar = new Calendar(fixtureEl.querySelector('div'), { range: true })

      expect(() => calendar.setStartDate(true)).toThrow('CALENDAR: Option "startDate" provided type "boolean" but expected type "(date|number|string|null)".')
      expect(() => calendar.setRange(new Date(), true)).toThrow('CALENDAR: Option "endDate" provided type "boolean" but expected type "(date|number|string|null)".')
      expect(() => calendar.setSelectEndDate('yes')).toThrow('CALENDAR: Option "selectEndDate" provided type "string" but expected type "boolean".')
      expect(() => calendar.setSelectEndDate('yes')).toThrowError(TypeError)
      expect(calendar._selectEndDate).toBeFalse()
      expect(calendar._startDate).toBeNull()
    })

    it('should keep the configuration through setSelectEndDate', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendars: 2,
        range: true
      })

      expect(div.querySelectorAll('.calendar-nav')).toHaveSize(2)

      calendar.setSelectEndDate(true)

      expect(calendar._config.range).toBeTrue()
      expect(calendar._config.calendars).toEqual(2)
      expect(div.querySelectorAll('.calendar-nav')).toHaveSize(2)
    })

    it('should set only its own date in setStartDate, setEndDate and setCalendarDate', () => {
      fixtureEl.innerHTML = '<div></div>'
      const calendar = new Calendar(fixtureEl.querySelector('div'), {
        endDate: new Date(2026, 0, 10),
        range: true,
        startDate: new Date(2026, 0, 5)
      })

      calendar.setEndDate(new Date(2026, 0, 20))

      expect([calendar._startDate, calendar._endDate]).toEqual([new Date(2026, 0, 5), new Date(2026, 0, 20)])

      calendar.setStartDate(new Date(2026, 0, 2))

      expect([calendar._startDate, calendar._endDate]).toEqual([new Date(2026, 0, 2), new Date(2026, 0, 20)])

      calendar.setCalendarDate(new Date(2026, 5, 1))

      expect([calendar._startDate, calendar._endDate]).toEqual([new Date(2026, 0, 2), new Date(2026, 0, 20)])
      expect(calendar._calendarDate.getMonth()).toBe(5)
    })

    it('should not expose setConfig', () => {
      fixtureEl.innerHTML = '<div></div>'

      const calendar = new Calendar(fixtureEl.querySelector('div'))

      expect(typeof calendar.setConfig).toEqual('undefined')
    })

    it('should keep the navigation month and year when the dates change', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), calendars: 2, locale: 'en-US' })
      const regions = [...div.querySelectorAll('.calendar-nav-date')]

      calendar.setStartDate(new Date(2027, 0, 10))

      for (const [index, region] of div.querySelectorAll('.calendar-nav-date').entries()) {
        expect(region).toBe(regions[index])
      }

      expect(regions.map(region => region.textContent.trim())).toEqual(['January 2027', 'February 2027'])
    })

    it('should leave the navigation month and year alone when the month does not change', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2026, 8, 1), calendars: 2, locale: 'en-US', range: true
      })
      const observer = new MutationObserver(() => {})

      for (const region of div.querySelectorAll('.calendar-nav-date')) {
        observer.observe(region, { characterData: true, childList: true, subtree: true })
      }

      calendar.refresh()
      calendar.setSelectEndDate(true)

      expect(observer.takeRecords()).toHaveSize(0)
      observer.disconnect()
    })

    it('should build one panel per calendar, each a month after the one before', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), calendars: 3, locale: 'en-US' })

      expect([...div.querySelectorAll('.calendar table')].map(table => table.getAttribute('aria-label'))).toEqual(['September 2026', 'October 2026', 'November 2026'])

      calendar.dispose()
      new Calendar(div, { calendarDate: new Date(2026, 8, 1), calendars: 1, locale: 'en-US' }) // eslint-disable-line no-new

      expect([...div.querySelectorAll('.calendar table')].map(table => table.getAttribute('aria-label'))).toEqual(['September 2026'])
    })

    it('should keep focus on the same date when setStartDate() renders the calendar again', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' })

      div.querySelector('[data-coreui-date="Tue Sep 15 2026"]').focus()
      calendar.setStartDate(new Date(2026, 8, 20))

      expect(document.activeElement.getAttribute('data-coreui-date')).toBe('Tue Sep 15 2026')
    })

    it('should reinitialize dates on update', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)

      calendar.setStartDate(new Date(2024, 2, 15))

      expect(calendar._startDate).not.toBeNull()
      expect(calendar._startDate.getFullYear()).toEqual(2024)
    })
  })

  describe('refresh', () => {
    it('should refresh the calendar without changing config', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1)
      })

      const configBefore = { ...calendar._config }
      calendar.refresh()

      expect(calendar._config.locale).toEqual(configBefore.locale)
      expect(div.querySelector('.calendar')).not.toBeNull()
    })

    it('should render the calendar again on refresh', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)

      div.querySelector('table').replaceChildren()
      calendar.refresh()

      expect(div.querySelector('.calendar')).not.toBeNull()
      expect(div.querySelector('.calendar-nav')).not.toBeNull()
      expect(div.querySelector('.calendar-cell')).not.toBeNull()
    })

    it('should keep focus on the same date when refresh() renders the grid again', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' })

      div.querySelector('[data-coreui-date="Tue Sep 15 2026"]').focus()
      calendar.refresh()

      expect(document.activeElement.getAttribute('data-coreui-date')).toBe('Tue Sep 15 2026')
    })

    it('should keep focus on the same date when refresh() renders the grid again inside a shadow root', () => {
      fixtureEl.innerHTML = '<div></div>'
      const root = fixtureEl.querySelector('div').attachShadow({ mode: 'open' })
      root.innerHTML = '<div></div>'

      const div = root.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' })

      div.querySelector('[data-coreui-date="Tue Sep 15 2026"]').focus()
      calendar.refresh()

      expect(root.activeElement.getAttribute('data-coreui-date')).toBe('Tue Sep 15 2026')
    })

    it('should keep focus on the navigation button when refresh() follows a page turn', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' })

      div.querySelector('.btn-next').focus()
      div.querySelector('.btn-next').click()
      calendar.refresh()

      expect(document.activeElement).toBe(div.querySelector('.btn-next'))
    })

    it('should keep focus on the same date when a control inside a cell had focus', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2026, 8, 1),
        locale: 'en-US',
        renderDayCell: date => `<a class="day-link" href="#">${date.getDate()}</a>`
      })

      div.querySelector('[data-coreui-date="Tue Sep 15 2026"] .day-link').focus()
      calendar.refresh()

      expect(document.activeElement.closest('[data-coreui-date]').getAttribute('data-coreui-date')).toBe('Tue Sep 15 2026')
    })

    it('should keep focus on the navigation button of the same panel on refresh()', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), calendars: 2, locale: 'en-US' })

      div.querySelectorAll('.btn-next')[1].focus()
      calendar.refresh()

      expect(document.activeElement).toBe(div.querySelectorAll('.btn-next')[1])
    })

    it('should prefer the in-month cell when the focused date moves to another panel', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2026, 8, 1),
        calendars: 2,
        locale: 'en-US',
        selectAdjacentDays: true
      })

      div.querySelectorAll('.calendar')[1].querySelector('[data-coreui-date="Tue Oct 27 2026"]').focus()
      calendar.setCalendarDate(new Date(2026, 9, 1))

      expect(document.activeElement.getAttribute('data-coreui-date')).toBe('Tue Oct 27 2026')
      expect(document.activeElement.closest('.calendar')).toBe(div.querySelectorAll('.calendar')[0])
    })

    it('should not scroll the page when refresh() restores focus', () => {
      fixtureEl.innerHTML = '<div></div><div style="height: 3000px"></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' })

      div.querySelector('[data-coreui-date="Tue Sep 15 2026"]').focus()
      document.scrollingElement.scrollTop = 2000
      const { scrollTop } = document.scrollingElement
      calendar.refresh()

      expect(document.scrollingElement.scrollTop).toBe(scrollTop)
      document.scrollingElement.scrollTop = 0
    })

    it('should leave focus outside the calendar where it is on refresh()', () => {
      fixtureEl.innerHTML = '<div></div><button id="outside" type="button">Outside</button>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' })
      const outside = fixtureEl.querySelector('#outside')

      outside.focus()
      calendar.refresh()

      expect(document.activeElement).toBe(outside)
    })
  })

  describe('range anchor', () => {
    it('should start a new range from a start it cannot pick while it waits for the end', () => {
      fixtureEl.innerHTML = '<div></div>'
      const element = fixtureEl.querySelector('div')
      const start = new Date(2026, 7, 10)
      const calendar = new Calendar(element, { disabledDates: [start], locale: 'en-US', range: true, selectEndDate: true, startDate: start })
      const events = []

      for (const name of ['startDateChange', 'endDateChange']) {
        element.addEventListener(`${name}.coreui.calendar`, () => events.push(name))
      }

      const day = element.querySelector(`td.current[data-coreui-date="${new Date(2026, 7, 15).toDateString()}"]`)
      day.focus()
      const description = document.getElementById(day.getAttribute('aria-describedby'))?.textContent
      day.click()

      expect([description, events]).toEqual(['Pick the start of the range', []])
      calendar.dispose()
    })

    const create = config => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2026, 7, 1), locale: 'en-US', range: true, ...config
      })
      const day = (date, month = 7) => div.querySelector(`td.current[data-coreui-date="${new Date(2026, month, date).toDateString()}"]`)
      return { calendar, day, div }
    }

    const keydown = (element, key) => {
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key })
      element.dispatchEvent(event)
      return event
    }

    it('should give a one-day range in end mode when the start day is picked and the start has a time of day', () => {
      const { calendar, day } = create({ endDate: new Date(2026, 7, 20), selectEndDate: true, startDate: new Date(2026, 7, 10, 14, 30) })

      day(10).click()

      expect([calendar._startDate, calendar._endDate]).toEqual([new Date(2026, 7, 10, 14, 30), new Date(2026, 7, 10)])
      expect(calendar._anchorDate).toBeNull()
    })

    it('should give a one-period range in end mode when the period of a start in its middle is picked', () => {
      for (const [selectionType, cell] of [['month', new Date(2026, 7, 1)], ['quarter', new Date(2026, 6, 1)], ['year', new Date(2026, 0, 1)]]) {
        const { calendar, div } = create({ selectEndDate: true, selectionType, startDate: new Date(2026, 7, 15) })

        div.querySelector(`[data-coreui-date="${cell.toDateString()}"]`).click()

        expect(calendar._anchorDate).toBeNull()
        expect(calendar._endDate).not.toBeNull()
      }
    })

    it('should not preview or mark as selected a range that would cross a disabled date', () => {
      const { day, div } = create({ disabledDates: [new Date(2026, 7, 15)] })

      day(10).click()
      day(20).dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(div.querySelectorAll('.range-hover').length).toEqual(0)
      expect([...div.querySelectorAll('.calendar-cell[aria-selected="true"]')]).toEqual([day(10)])

      day(14).dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(div.querySelectorAll('.range-hover').length).toEqual(5)
    })

    it('should keep the tab stop on the focused cell when Escape drops the anchor', () => {
      const { day } = create({ endDate: new Date(2026, 7, 5), startDate: new Date(2026, 7, 1) })

      day(20).focus()
      day(20).click()
      day(25).focus()
      keydown(day(25), 'Escape')

      expect(day(25).tabIndex).toEqual(0)
      expect(day(1).tabIndex).toEqual(-1)
    })

    it('should drop the anchor on Escape, handle the key and show the range again', () => {
      const { calendar, day, div } = create({ endDate: new Date(2026, 7, 20), startDate: new Date(2026, 7, 10) })

      day(5).focus()
      day(5).click()
      const event = keydown(day(5), 'Escape')

      expect(event.defaultPrevented).toBeTrue()
      expect(calendar._anchorDate).toBeNull()
      expect([...div.querySelectorAll('.calendar-cell.selected')]).toEqual([day(10), day(20)])
      expect(keydown(day(5), 'Escape').defaultPrevented).toBeFalse()
    })

    it('should drop the anchor on Escape from a navigation button', () => {
      const { calendar, day, div } = create({})

      day(5).click()
      const next = div.querySelector('.btn-next')
      next.focus()

      expect(keydown(next, 'Escape').defaultPrevented).toBeTrue()
      expect(calendar._anchorDate).toBeNull()
    })

    it('should keep the anchor across a page turn and pick the range in another month', () => {
      const { calendar, day, div } = create({})

      day(25).click()
      div.querySelector('.btn-next').click()
      day(3, 8).click()

      expect([calendar._startDate, calendar._endDate]).toEqual([new Date(2026, 7, 25), new Date(2026, 8, 3)])
    })

    it('should drop the anchor when a setter writes a date or the end mode, and keep it for the shown month', () => {
      const { calendar, day } = create({ startDate: new Date(2026, 7, 10) })

      for (const write of [
        () => calendar.setStartDate(new Date(2026, 7, 11)),
        () => calendar.setEndDate(null),
        () => calendar.setRange(new Date(2026, 7, 10), null),
        () => calendar.setSelectEndDate(true),
        () => calendar.setSelectEndDate(false)
      ]) {
        day(5).click()
        write()

        expect(calendar._anchorDate).toBeNull()
      }

      day(5).click()
      calendar.setCalendarDate(new Date(2026, 8, 1))

      expect(calendar._anchorDate).toEqual(new Date(2026, 7, 5))
    })

    it('should drop on refresh an anchor that a disabledDates function now disables, and keep one it does not', () => {
      let disabled = null
      const { calendar, day } = create({ disabledDates: date => disabled !== null && date.getTime() === disabled.getTime() })

      day(5).click()
      calendar.refresh()

      expect(calendar._anchorDate).toEqual(new Date(2026, 7, 5))

      disabled = new Date(2026, 7, 5)
      calendar.refresh()

      expect(calendar._anchorDate).toBeNull()
    })

    it('should describe the tab stop with the end prompt while a range is being picked, and only where it can end the range', () => {
      const { day, div } = create({ disabledDates: [new Date(2026, 7, 15)] })
      const prompt = div.querySelector('.calendar').children[3]
      const described = () => [...div.querySelectorAll(`[aria-describedby="${prompt.id}"]`)]

      expect(prompt.textContent).toEqual('Pick the end of the range')
      expect(described()).toEqual([])

      day(10).focus()
      day(10).click()

      expect(described()).toEqual([day(10)])

      day(20).focus()

      expect(described()).toEqual([])

      day(12).focus()

      expect(described()).toEqual([day(12)])

      day(12).click()

      expect(described()).toEqual([])
    })

    it('should describe in end mode only the dates from the start on', () => {
      const { day, div } = create({ endDate: new Date(2026, 7, 20), selectEndDate: true, startDate: new Date(2026, 7, 10) })
      const prompt = div.querySelector('.calendar').children[3]

      day(5).focus()

      expect(day(5).hasAttribute('aria-describedby')).toBeFalse()

      day(15).focus()

      expect(day(15).getAttribute('aria-describedby')).toEqual(prompt.id)
    })

    it('should describe the tab stop of each panel, and a week row in week selection', () => {
      const { day, div } = create({ calendars: 2 })
      const prompts = [...div.querySelectorAll('.calendar')].map(panel => panel.children[3].id)

      day(10).focus()
      day(10).click()

      expect([...div.querySelectorAll('[aria-describedby]')].map(element => element.getAttribute('aria-describedby'))).toEqual(prompts)

      const weeks = create({ selectionType: 'week' })
      const row = date => weeks.div.querySelector(`td[data-coreui-date="${new Date(2026, 7, date).toDateString()}"]`).closest('tr')

      row(10).focus()
      row(10).click()

      expect(row(10).getAttribute('aria-describedby')).toEqual(weeks.div.querySelector('.calendar').children[3].id)
    })

    it('should leave the prompt out when ariaPickRangeEndLabel is empty', () => {
      const { day, div } = create({ ariaPickRangeEndLabel: '' })

      day(10).focus()
      day(10).click()

      expect(div.querySelector('[aria-describedby]:not(table)')).toBeNull()
    })

    it('should put the tab stop on the end in end mode, and on the start otherwise', () => {
      const ends = { endDate: new Date(2026, 7, 20), startDate: new Date(2026, 7, 10) }
      const endMode = create({ ...ends, selectEndDate: true })

      expect(endMode.div.querySelector('td[tabindex="0"]')).toBe(endMode.day(20))

      const startMode = create(ends)

      expect(startMode.div.querySelector('td[tabindex="0"]')).toBe(startMode.day(10))
    })

    it('should not preview or describe dates before the start in end mode', () => {
      const { day, div } = create({ endDate: new Date(2026, 7, 20), selectEndDate: true, startDate: new Date(2026, 7, 10) })

      day(5).dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(div.querySelectorAll('.range-hover').length).toEqual(0)
      expect(div.querySelectorAll('.calendar-cell.range').length).toEqual(11)

      day(14).dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(div.querySelectorAll('.range-hover').length).toEqual(5)
    })
  })

  describe('range selection', () => {
    it('should keep the value on the first click in range mode and hold the date as the anchor', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const events = []
      const calendar = new Calendar(div, {
        range: true,
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 1),
        endDate: new Date(2023, 5, 3)
      })

      for (const name of ['startDateChange', 'endDateChange', 'selectEndChange']) {
        div.addEventListener(`${name}.coreui.calendar`, () => events.push(name))
      }

      calendar._selectDate(new Date(2023, 5, 10))

      expect(calendar._startDate).toEqual(new Date(2023, 5, 1))
      expect(calendar._endDate).toEqual(new Date(2023, 5, 3))
      expect(calendar._anchorDate).toEqual(new Date(2023, 5, 10))
      expect(calendar._selectEndDate).toBeFalse()
      expect(events).toEqual([])
    })

    it('should set endDate on second click in range mode', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        range: true,
        calendarDate: new Date(2023, 5, 1)
      })

      calendar._selectDate(new Date(2023, 5, 10))
      calendar._selectDate(new Date(2023, 5, 20))

      expect(calendar._startDate).not.toBeNull()
      expect(calendar._endDate).not.toBeNull()
    })

    it('should sort a range whose second date comes before the anchor', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        range: true,
        calendarDate: new Date(2023, 5, 1)
      })

      calendar._selectDate(new Date(2023, 5, 15))
      calendar._selectDate(new Date(2023, 5, 5))

      expect(calendar._startDate).toEqual(new Date(2023, 5, 5))
      expect(calendar._endDate).toEqual(new Date(2023, 5, 15))
      expect(calendar._anchorDate).toBeNull()
    })

    it('should give a one-day range when the second date is the anchor', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        range: true,
        calendarDate: new Date(2023, 5, 1)
      })

      calendar._selectDate(new Date(2023, 5, 15))
      calendar._selectDate(new Date(2023, 5, 15))

      expect(calendar._startDate).toEqual(new Date(2023, 5, 15))
      expect(calendar._endDate).toEqual(new Date(2023, 5, 15))
    })

    it('should start a new range from a date after the end instead of moving the start', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        range: true,
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 10),
        endDate: new Date(2023, 5, 20),
        selectEndDate: false
      })

      calendar._selectDate(new Date(2023, 5, 25))

      expect(calendar._startDate).toEqual(new Date(2023, 5, 10))
      expect(calendar._endDate).toEqual(new Date(2023, 5, 20))
      expect(calendar._anchorDate).toEqual(new Date(2023, 5, 25))
    })

    it('should change only the end in end mode and hold a date before the start as a new anchor', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const events = []
      const calendar = new Calendar(div, {
        range: true,
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 10),
        endDate: new Date(2023, 5, 20),
        selectEndDate: true
      })

      div.addEventListener('selectEndChange.coreui.calendar', event => events.push(event.value))

      calendar._selectDate(new Date(2023, 5, 5))

      expect(calendar._startDate).toEqual(new Date(2023, 5, 10))
      expect(calendar._endDate).toEqual(new Date(2023, 5, 20))
      expect(calendar._anchorDate).toEqual(new Date(2023, 5, 5))
      expect(events).toEqual([false])

      calendar.setSelectEndDate(true)
      calendar._selectDate(new Date(2023, 5, 25))

      expect(calendar._startDate).toEqual(new Date(2023, 5, 10))
      expect(calendar._endDate).toEqual(new Date(2023, 5, 25))
      expect(calendar._anchorDate).toBeNull()
      expect(events).toEqual([false, false])
    })

    it('should hold the second date as a new anchor when the range would cross a disabled date', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const events = []
      const calendar = new Calendar(div, {
        range: true,
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 1),
        endDate: new Date(2023, 5, 2),
        disabledDates: [new Date(2023, 5, 15)]
      })

      div.addEventListener('startDateChange.coreui.calendar', () => events.push('start'))
      div.addEventListener('endDateChange.coreui.calendar', () => events.push('end'))

      calendar._selectDate(new Date(2023, 5, 10))
      calendar._selectDate(new Date(2023, 5, 20))

      expect(calendar._startDate).toEqual(new Date(2023, 5, 1))
      expect(calendar._endDate).toEqual(new Date(2023, 5, 2))
      expect(calendar._anchorDate).toEqual(new Date(2023, 5, 20))
      expect(events).toEqual([])
    })

    it('should hold a date before the start as a new anchor in end mode when the range would cross a disabled date', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        range: true,
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 10),
        endDate: new Date(2023, 5, 12),
        selectEndDate: true,
        disabledDates: [new Date(2023, 5, 15)]
      })

      calendar._selectDate(new Date(2023, 5, 20))

      expect(calendar._startDate).toEqual(new Date(2023, 5, 10))
      expect(calendar._endDate).toEqual(new Date(2023, 5, 12))
      expect(calendar._anchorDate).toEqual(new Date(2023, 5, 20))
      expect(calendar._selectEndDate).toBeFalse()
    })

    it('should keep the end of a range across a disabled date with allowDisabledDatesInRange', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        allowDisabledDatesInRange: true,
        range: true,
        calendarDate: new Date(2023, 5, 1),
        disabledDates: [new Date(2023, 5, 15)]
      })

      calendar._selectDate(new Date(2023, 5, 10))
      calendar._selectDate(new Date(2023, 5, 20))

      expect(calendar._startDate).toEqual(new Date(2023, 5, 10))
      expect(calendar._endDate).toEqual(new Date(2023, 5, 20))
    })

    it('should pick a range across a disabled date with allowDisabledDatesInRange from an anchor after the end', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        allowDisabledDatesInRange: true,
        range: true,
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 10),
        endDate: new Date(2023, 5, 25),
        disabledDates: [new Date(2023, 5, 8)]
      })

      calendar._selectDate(new Date(2023, 5, 12))
      calendar._selectDate(new Date(2023, 5, 5))

      expect(calendar._startDate).toEqual(new Date(2023, 5, 5))
      expect(calendar._endDate).toEqual(new Date(2023, 5, 12))
    })

    it('should leave a disabled date in the middle of a range disabled and not selected', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        allowDisabledDatesInRange: true,
        range: true,
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 10),
        endDate: new Date(2023, 5, 20),
        disabledDates: [new Date(2023, 5, 15)]
      })
      const cell = div.querySelector(`td.current[data-coreui-date="${new Date(2023, 5, 15).toDateString()}"]`)

      expect(cell.classList.contains('disabled')).toBeTrue()
      expect(cell.classList.contains('range')).toBeTrue()
      expect(cell.getAttribute('aria-disabled')).toEqual('true')
      expect(cell.hasAttribute('aria-selected')).toBeFalse()
    })

    it('should not pick a disabled date as an end with allowDisabledDatesInRange', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        allowDisabledDatesInRange: true,
        range: true,
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 10),
        endDate: new Date(2023, 5, 20),
        disabledDates: [new Date(2023, 5, 15)]
      })

      calendar._selectDate(new Date(2023, 5, 15))

      expect(calendar._startDate).toEqual(new Date(2023, 5, 10))
      expect(calendar._endDate).toEqual(new Date(2023, 5, 20))
    })

    it('should close a range of months across a wholly disabled month with allowDisabledDatesInRange', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        allowDisabledDatesInRange: true,
        range: true,
        selectionType: 'month',
        calendarDate: new Date(2026, 0, 1),
        disabledDates: [[new Date(2026, 4, 1), new Date(2026, 4, 31)]]
      })

      calendar._selectDate(new Date(2026, 3, 1))
      calendar._selectDate(new Date(2026, 5, 1))

      expect(calendar._startDate).not.toBeNull()
      expect(calendar._endDate).not.toBeNull()
    })

    it('should set startDate directly in non-range mode', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1)
      })

      calendar._selectDate(new Date(2023, 5, 15))
      expect(calendar._startDate.getDate()).toEqual(15)
    })
  })

  describe('focus on click', () => {
    const create = config => {
      const div = document.createElement('div')
      document.body.prepend(div)
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US', startDate: new Date(2026, 7, 12), ...config })
      onTestFinished(() => {
        calendar.dispose()
        div.remove()
      })
      return div
    }

    const cellOf = (div, date) => [...div.querySelectorAll('td')]
      .find(cell => new Date(cell.dataset.coreuiDate).getTime() === date.getTime())

    for (const [name, find] of [
      ['a day before minDate', div => cellOf(div, new Date(2026, 7, 5))],
      ['a day of the next month', div => cellOf(div, new Date(2026, 8, 1))],
      ['a weekday name', div => div.querySelectorAll('.calendar-header-cell-inner')[2]],
      ['the part of the header between the buttons', div => div.querySelector('.calendar-nav-date')]
    ]) {
      it(`should keep the focus on the day when the click lands on ${name}`, async () => {
        const div = create({ minDate: new Date(2026, 7, 10) })
        const day = cellOf(div, new Date(2026, 7, 12))

        day.focus()
        await userEvent.click(find(div), { force: true })

        expect(document.activeElement).toBe(day)

        await userEvent.keyboard('{ArrowRight}')

        expect(document.activeElement).toBe(cellOf(div, new Date(2026, 7, 13)))
      })
    }

    it('should move the focus to a disabled day inside the limits', async () => {
      const div = create({ disabledDates: [new Date(2026, 7, 14)] })

      cellOf(div, new Date(2026, 7, 12)).focus()
      await userEvent.click(cellOf(div, new Date(2026, 7, 14)), { force: true })

      expect(document.activeElement).toBe(cellOf(div, new Date(2026, 7, 14)))
    })

    it('should move the focus to the week row and keep it on a week outside the limits', async () => {
      const div = create({ minDate: new Date(2026, 7, 10), selectionType: 'week' })
      const row = cellOf(div, new Date(2026, 7, 18)).closest('tr')

      div.querySelector('tr[tabindex="0"]').focus()
      await userEvent.click(cellOf(div, new Date(2026, 7, 18)))

      expect(document.activeElement).toBe(row)

      await userEvent.click(cellOf(div, new Date(2026, 7, 4)), { force: true })

      expect(document.activeElement).toBe(row)
    })

    it('should move the focus to a link in a day before minDate', async () => {
      const div = create({ minDate: new Date(2026, 7, 10), renderDayCell: date => `<a href="#day">${date.getDate()}</a>` })
      const link = cellOf(div, new Date(2026, 7, 5)).querySelector('a')

      cellOf(div, new Date(2026, 7, 12)).focus()
      await userEvent.click(link, { force: true })

      expect(document.activeElement).toBe(link)
    })

    it('should move the focus to a grid that lies wholly outside the limits', async () => {
      const div = create({ maxDate: new Date(2026, 5, 10), startDate: null })

      div.querySelector('button').focus()
      await userEvent.click(cellOf(div, new Date(2026, 7, 12)), { force: true })

      expect(document.activeElement).toBe(div.querySelector('table'))
    })
  })

  describe('keyboard navigation', () => {
    it('should select a date on Enter key press', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div)
        const showSpy = spyOn(calendar, '_handleCalendarClick').and.callThrough()

        setTimeout(() => {
          const dayCell = div.querySelector('.calendar-cell[data-coreui-selectable]')
          expect(dayCell).not.toBeNull()

          const keydownEvent = createEvent('keydown')
          keydownEvent.key = 'Enter'
          dayCell.dispatchEvent(keydownEvent)

          expect(showSpy).toHaveBeenCalled()
          resolve()
        }, 10)
      })
    })

    it('should select a date on Space key press', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div)
        const clickSpy = spyOn(calendar, '_handleCalendarClick').and.callThrough()

        setTimeout(() => {
          const dayCell = div.querySelector('.calendar-cell[data-coreui-selectable]')
          expect(dayCell).not.toBeNull()

          const keydownEvent = createEvent('keydown')
          keydownEvent.key = 'Enter'
          Object.defineProperty(keydownEvent, 'code', { value: 'Space' })
          dayCell.dispatchEvent(keydownEvent)

          expect(clickSpy).toHaveBeenCalled()
          resolve()
        }, 10)
      })
    })

    const findDayCell = (div, year, month, day) =>
      [...div.querySelectorAll('.calendar-cell[tabindex]')].find(cell => {
        const date = new Date(cell.dataset.coreuiDate)
        return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day
      })

    const pressKey = (cell, key, shiftKey = false) => {
      const keydownEvent = createEvent('keydown')
      keydownEvent.key = key
      keydownEvent.shiftKey = shiftKey
      cell.dispatchEvent(keydownEvent)
    }

    const activeDate = () => new Date(document.activeElement.dataset.coreuiDate)

    const renderCalendar = (config, markup = '<div></div>') => {
      fixtureEl.innerHTML = markup
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US', ...config }) // eslint-disable-line no-new
      return div
    }

    const weekRow = (panel, date) => [...panel.querySelectorAll('.calendar-row[tabindex]')]
      .find(element => new Date(element.querySelector('[data-coreui-date]').dataset.coreuiDate).getTime() === date.getTime())

    const focusDay = (div, year, month, day) => {
      const cell = findDayCell(div, year, month, day)
      cell.focus()
      return cell
    }

    it('should move focus one day with ArrowRight and ArrowLeft', () => {
      const div = renderCalendar()

      pressKey(focusDay(div, 2026, 7, 12), 'ArrowRight')
      expect(activeDate()).toEqual(new Date(2026, 7, 13))

      pressKey(document.activeElement, 'ArrowLeft')
      expect(activeDate()).toEqual(new Date(2026, 7, 12))
    })

    it('should leave an arrow pressed with Alt, Control or Meta to the browser', () => {
      const div = renderCalendar()
      const cell = focusDay(div, 2026, 7, 12)

      for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
        const event = new KeyboardEvent('keydown', {
          bubbles: true, cancelable: true, key: 'ArrowLeft', [modifier]: true
        })
        cell.dispatchEvent(event)

        expect(event.defaultPrevented).toBeFalse()
        expect(activeDate()).toEqual(new Date(2026, 7, 12))
      }
    })

    it('should move focus one week with ArrowDown and ArrowUp', () => {
      const div = renderCalendar()

      pressKey(focusDay(div, 2026, 7, 12), 'ArrowDown')
      expect(activeDate()).toEqual(new Date(2026, 7, 19))

      pressKey(document.activeElement, 'ArrowUp')
      expect(activeDate()).toEqual(new Date(2026, 7, 12))
    })

    it('should keep the weekday with ArrowDown when weekends are disabled', () => {
      const div = renderCalendar({ disabledDates: date => date.getDay() === 0 || date.getDay() === 6 })

      pressKey(focusDay(div, 2026, 7, 12), 'ArrowDown')

      expect(activeDate()).toEqual(new Date(2026, 7, 19))
    })

    it('should move onto a disabled day in the direction of the arrow', () => {
      const div = renderCalendar({ disabledDates: [new Date(2026, 7, 13), new Date(2026, 7, 19)] })

      pressKey(focusDay(div, 2026, 7, 12), 'ArrowRight')
      expect(activeDate()).toEqual(new Date(2026, 7, 13))
      expect(document.activeElement.getAttribute('aria-disabled')).toEqual('true')

      pressKey(focusDay(div, 2026, 7, 12), 'ArrowDown')
      expect(activeDate()).toEqual(new Date(2026, 7, 19))
    })

    it('should move into the next month when ArrowRight leaves the last day of the view', () => {
      const div = renderCalendar()

      pressKey(focusDay(div, 2026, 7, 31), 'ArrowRight')

      expect(activeDate()).toEqual(new Date(2026, 8, 1))
      expect(document.activeElement.classList).not.toContain('next')
    })

    it('should cross two panels without visiting the shared days twice', () => {
      const div = renderCalendar({ calendars: 2, selectAdjacentDays: true })
      const [first, second] = div.querySelectorAll('.calendar')
      const trailing = [...first.querySelectorAll('.calendar-cell[data-coreui-selectable]')]
        .find(cell => new Date(cell.dataset.coreuiDate).getTime() === new Date(2026, 8, 6).getTime())

      trailing.focus()
      pressKey(trailing, 'ArrowRight')
      expect(activeDate()).toEqual(new Date(2026, 8, 7))
      expect(second.contains(document.activeElement)).toBeTrue()

      pressKey(focusDay(div, 2026, 7, 27), 'ArrowDown')
      expect(activeDate()).toEqual(new Date(2026, 8, 3))
      expect(second.contains(document.activeElement)).toBeTrue()
    })

    it('should keep selectable adjacent days marked as adjacent after a hover', () => {
      const div = renderCalendar({ selectAdjacentDays: true })
      const trailing = [...div.querySelectorAll('.calendar-cell.next')]

      focusDay(div, 2026, 7, 12)

      expect(trailing.length).toBeGreaterThan(0)
      expect(trailing.every(cell => cell.classList.contains('next'))).toBeTrue()
    })

    it('should move to the next week row across two panels without repeating the shared week', () => {
      const div = renderCalendar({ calendars: 2, selectionType: 'week' })
      const rowDate = row => new Date(row.querySelector('.calendar-cell').dataset.coreuiDate)
      const rows = [...div.querySelectorAll('.calendar')[0].querySelectorAll('.calendar-row[data-coreui-selectable]')]
      const last = rows.find(row => rowDate(row).getTime() === new Date(2026, 7, 31).getTime())

      last.focus()
      pressKey(last, 'ArrowDown')

      expect(rowDate(document.activeElement)).toEqual(new Date(2026, 8, 7))
    })

    it('should reach the first week row with ArrowUp without paging when that week starts in the previous month', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 8, 1), selectionType: 'week' })
      const rows = [...div.querySelectorAll('.calendar-row[data-coreui-selectable]')]

      rows[1].focus()
      pressKey(rows[1], 'ArrowUp')

      expect(document.activeElement).toBe(rows[0])
    })

    it('should move from the first week row with ArrowDown when adjacent days are hidden', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 8, 1), selectionType: 'week', showAdjacentDays: false })
      const rows = [...div.querySelectorAll('.calendar-row[data-coreui-selectable]')]

      rows[0].focus()
      pressKey(rows[0], 'ArrowDown')
      expect(document.activeElement).toBe(rows[1])

      pressKey(rows[1], 'ArrowUp')
      expect(document.activeElement).toBe(rows[0])
    })

    it('should not offer a week row with no visible day when adjacent days are hidden', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 8, 1), selectionType: 'week', showAdjacentDays: false })
      const rows = [...div.querySelectorAll('.calendar-row')]

      expect(rows.at(-1).querySelector('.calendar-cell')).toBeNull()
      expect(rows.at(-1).hasAttribute('data-coreui-selectable')).toBeFalse()
    })

    it('should move three months with ArrowDown in the months view', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1), selectionType: 'month' })
      const january = div.querySelector(`[data-coreui-date="${new Date(2026, 0, 1).toDateString()}"]`)

      january.focus()
      pressKey(january, 'ArrowDown')

      expect(activeDate()).toEqual(new Date(2026, 3, 1))
    })

    it('should move a quarter with ArrowRight and a year with ArrowDown in the quarters view', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1), selectionType: 'quarter' })
      const first = div.querySelector(`[data-coreui-date="${new Date(2026, 0, 1).toDateString()}"]`)

      first.focus()
      pressKey(first, 'ArrowRight')
      expect(activeDate()).toEqual(new Date(2026, 3, 1))

      pressKey(document.activeElement, 'ArrowDown')
      expect(activeDate()).toEqual(new Date(2027, 3, 1))
    })

    it('should move three years with ArrowDown in the years view', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1), selectionType: 'year' })
      const year = div.querySelector(`[data-coreui-date="${new Date(2026, 0, 1).toDateString()}"]`)

      year.focus()
      pressKey(year, 'ArrowDown')

      expect(activeDate()).toEqual(new Date(2029, 0, 1))
    })

    it('should keep a week row in its own panel when two panels show it', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 1, 1), calendars: 2, selectionType: 'week' })
      const second = div.querySelectorAll('.calendar')[1]
      const row = [...second.querySelectorAll('.calendar-row[data-coreui-selectable]')]
        .find(element => new Date(element.querySelector('.calendar-cell').dataset.coreuiDate).getTime() === new Date(2026, 2, 9).getTime())

      row.focus()
      pressKey(row, 'ArrowUp')

      expect(second.contains(document.activeElement)).toBeTrue()
    })

    it('should page a week row into the panel of its own month when two panels show it', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 5, 1), calendars: 2, selectionType: 'week' })
      const row = weekRow(div.querySelectorAll('.calendar')[1], new Date(2026, 6, 6))

      row.focus()
      pressKey(row, 'PageDown')

      expect(weekRow(div.querySelectorAll('.calendar')[1], new Date(2026, 7, 3))).toBe(document.activeElement)
    })

    it('should page a week row into the panel that shows the day when adjacent days are hidden', () => {
      const div = renderCalendar({
        calendarDate: new Date(2026, 1, 1), calendars: 2, selectionType: 'week', showAdjacentDays: false
      })
      const row = weekRow(div.querySelectorAll('.calendar')[1], new Date(2026, 2, 2))

      row.focus()
      pressKey(row, 'PageDown')

      expect(weekRow(div.querySelectorAll('.calendar')[1], new Date(2026, 3, 1))).toBe(document.activeElement)
    })

    it('should move into the previous month when ArrowLeft leaves the first day of the view', () => {
      const div = renderCalendar()

      pressKey(focusDay(div, 2026, 7, 1), 'ArrowLeft')

      expect(activeDate()).toEqual(new Date(2026, 6, 31))
      expect(document.activeElement.classList).not.toContain('previous')
    })

    it('should move a month with ArrowRight in the months view and page into the next year', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 10, 1), selectionType: 'month' })
      const november = div.querySelector(`[data-coreui-date="${new Date(2026, 10, 1).toDateString()}"]`)

      november.focus()
      pressKey(november, 'ArrowRight')
      expect(activeDate()).toEqual(new Date(2026, 11, 1))

      pressKey(document.activeElement, 'ArrowRight')
      expect(activeDate()).toEqual(new Date(2027, 0, 1))
    })

    it('should move a year with ArrowRight and page back with ArrowLeft in the years view', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1), selectionType: 'year' })
      const year = div.querySelector(`[data-coreui-date="${new Date(2026, 0, 1).toDateString()}"]`)

      year.focus()
      pressKey(year, 'ArrowRight')
      expect(activeDate()).toEqual(new Date(2027, 0, 1))

      const first = div.querySelector(`[data-coreui-date="${new Date(2020, 0, 1).toDateString()}"]`)
      first.focus()
      pressKey(first, 'ArrowLeft')
      expect(activeDate()).toEqual(new Date(2019, 0, 1))
    })

    it('should reach a month partly inside minDate and stop before it in the months view', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1), minDate: new Date(2026, 2, 15), selectionType: 'month' })
      const april = div.querySelector(`[data-coreui-date="${new Date(2026, 3, 1).toDateString()}"]`)

      april.focus()
      pressKey(april, 'ArrowLeft')
      expect(activeDate()).toEqual(new Date(2026, 2, 1))

      pressKey(document.activeElement, 'ArrowLeft')
      expect(activeDate()).toEqual(new Date(2026, 2, 1))
    })

    it('should move onto a disabled year with the arrows', () => {
      const div = renderCalendar({ calendarDate: new Date(2030, 0, 1), selectionType: 'year', disabledDates: date => date.getFullYear() > 2030 })
      const year = div.querySelector(`[data-coreui-date="${new Date(2030, 0, 1).toDateString()}"]`)

      year.focus()
      pressKey(year, 'ArrowRight')

      expect(activeDate()).toEqual(new Date(2031, 0, 1))
      expect(document.activeElement.getAttribute('aria-disabled')).toEqual('true')
    })

    it('should match the target cell by day, whatever the time of day', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US' })

      calendar._focusOnCell(new Date(2026, 7, 13, 1))

      expect(activeDate()).toEqual(new Date(2026, 7, 13))
    })

    it('should keep the first week row selected after a refresh when adjacent days are hidden', () => {
      const div = renderCalendar({ selectionType: 'week', showAdjacentDays: false, startDate: new Date(2026, 6, 27) })
      const rows = [...div.querySelectorAll('.calendar-row[data-coreui-selectable]')]

      expect(rows[0].classList).toContain('selected')

      rows[1].focus()

      expect(rows[0].classList).toContain('selected')
    })

    it('should mirror ArrowLeft and ArrowRight in a right-to-left layout', () => {
      const div = renderCalendar({}, '<div dir="rtl"></div>')

      pressKey(focusDay(div, 2026, 7, 12), 'ArrowLeft')
      expect(activeDate()).toEqual(new Date(2026, 7, 13))

      pressKey(document.activeElement, 'ArrowRight')
      expect(activeDate()).toEqual(new Date(2026, 7, 12))
    })

    it('should not move focus past maxDate or before minDate', () => {
      const div = renderCalendar({ minDate: new Date(2026, 7, 10), maxDate: new Date(2026, 7, 15) })

      pressKey(focusDay(div, 2026, 7, 15), 'ArrowRight')
      expect(activeDate()).toEqual(new Date(2026, 7, 15))

      pressKey(document.activeElement, 'ArrowDown')
      expect(activeDate()).toEqual(new Date(2026, 7, 15))

      pressKey(focusDay(div, 2026, 7, 10), 'ArrowLeft')
      expect(activeDate()).toEqual(new Date(2026, 7, 10))

      pressKey(document.activeElement, 'ArrowUp')
      expect(activeDate()).toEqual(new Date(2026, 7, 10))
    })

    it('should make the grid the tab stop when the view lies wholly outside the limits', () => {
      const div = renderCalendar({ minDate: new Date(2026, 8, 1) })
      const grid = div.querySelector('table')

      expect(grid.getAttribute('tabindex')).toEqual('0')

      grid.focus()
      pressKey(grid, 'PageDown')

      expect(activeDate()).toEqual(new Date(2026, 8, 1))
      expect(div.querySelector('table').hasAttribute('tabindex')).toBeFalse()
    })

    it('should page a grid shown outside the limits back with PageUp and by a year with Shift+PageDown', () => {
      const div = renderCalendar({ maxDate: new Date(2026, 6, 31) })

      div.querySelector('table').focus()
      pressKey(div.querySelector('table'), 'PageUp')
      expect(activeDate()).toEqual(new Date(2026, 6, 1))

      const grid = renderCalendar({ calendarDate: new Date(2026, 8, 1), maxDate: new Date(2026, 6, 31) }).querySelector('table')
      grid.focus()
      pressKey(grid, 'PageDown', true)
      expect(document.activeElement.matches('table')).toBeTrue()
      expect(document.activeElement.getAttribute('aria-label')).toEqual('September 2027')
    })

    it('should move into a blocked month with ArrowRight and come back with ArrowLeft', () => {
      const div = renderCalendar({ disabledDates: date => date.getMonth() === 8 || date.getMonth() === 9 })

      pressKey(focusDay(div, 2026, 7, 31), 'ArrowRight')
      expect(activeDate()).toEqual(new Date(2026, 8, 1))

      pressKey(document.activeElement, 'ArrowLeft')
      expect(activeDate()).toEqual(new Date(2026, 7, 31))
    })

    it('should leave a grid shown outside the limits for the limit the arrow points toward', () => {
      const div = renderCalendar({ disabledDates: [new Date(2026, 9, 15)], minDate: new Date(2026, 9, 15) })
      const grid = div.querySelector('table')

      expect(grid.getAttribute('tabindex')).toEqual('0')

      grid.focus()
      pressKey(grid, 'ArrowLeft')
      expect(document.activeElement).toBe(grid)

      pressKey(grid, 'ArrowRight')
      expect(activeDate()).toEqual(new Date(2026, 9, 15))
      expect(document.activeElement.getAttribute('aria-disabled')).toEqual('true')
    })

    it('should keep focus in the calendar when paging from a grid outside the limits shows a date in another panel', () => {
      const div = renderCalendar({ calendars: 2, minDate: new Date(2026, 9, 20) })
      const grid = div.querySelector('table')

      grid.focus()
      pressKey(grid, 'PageDown')

      expect(activeDate()).toEqual(new Date(2026, 9, 20))
      expect(div.querySelectorAll('.calendar')[1].contains(document.activeElement)).toBeTrue()
    })

    it('should keep arrows and Home/End on a grid shown outside the limits from scrolling the page', () => {
      const grid = renderCalendar({ minDate: new Date(2026, 8, 1) }).querySelector('table')
      const event = createEvent('keydown', { cancelable: true })
      event.key = 'ArrowRight'

      grid.focus()
      grid.dispatchEvent(event)

      expect(event.defaultPrevented).toBeTrue()
    })

    it('should keep the day a series of PageDown and PageUp presses started from', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1) })

      pressKey(focusDay(div, 2026, 0, 31), 'PageDown')
      expect(activeDate()).toEqual(new Date(2026, 1, 28))

      pressKey(document.activeElement, 'PageDown')
      expect(activeDate()).toEqual(new Date(2026, 2, 31))

      pressKey(document.activeElement, 'PageUp')
      pressKey(document.activeElement, 'PageUp')
      expect(activeDate()).toEqual(new Date(2026, 0, 31))
    })

    it('should start a new series of page turns from the day another key moved to', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1) })

      pressKey(focusDay(div, 2026, 0, 31), 'PageDown')
      pressKey(document.activeElement, 'ArrowLeft')
      pressKey(document.activeElement, 'ArrowRight')
      pressKey(document.activeElement, 'PageDown')

      expect(activeDate()).toEqual(new Date(2026, 2, 28))
    })

    it('should keep the day of a series through a page turn that maxDate blocks', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1), maxDate: new Date(2026, 1, 28) })

      pressKey(focusDay(div, 2026, 0, 31), 'PageDown')
      pressKey(document.activeElement, 'PageDown')
      expect(activeDate()).toEqual(new Date(2026, 1, 28))

      pressKey(document.activeElement, 'PageUp')
      expect(activeDate()).toEqual(new Date(2026, 0, 31))
    })

    it('should start a new series of page turns after a click', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1) })

      pressKey(focusDay(div, 2026, 0, 31), 'PageDown')
      document.activeElement.click()
      pressKey(document.activeElement, 'PageDown')

      expect(activeDate()).toEqual(new Date(2026, 2, 28))
    })

    it('should keep the day a series of page turns over week rows started from', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 4, 1), firstDayOfWeek: 1, selectionType: 'week' })
      const rowStart = () => new Date(document.activeElement.querySelector('[data-coreui-date]').dataset.coreuiDate)

      weekRow(div, new Date(2026, 4, 25)).focus()
      pressKey(document.activeElement, 'PageDown')
      pressKey(document.activeElement, 'PageDown')
      pressKey(document.activeElement, 'PageDown')

      expect(rowStart()).toEqual(new Date(2026, 7, 24))
    })

    it('should keep the day of a series across a stop at maxDate', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1), maxDate: new Date(2026, 1, 20) })

      pressKey(focusDay(div, 2026, 0, 31), 'PageDown')
      expect(activeDate()).toEqual(new Date(2026, 1, 20))

      pressKey(document.activeElement, 'PageUp')
      expect(activeDate()).toEqual(new Date(2026, 0, 31))
    })

    it('should start a new series of page turns after Tab or a navigation button', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1) })

      pressKey(focusDay(div, 2026, 0, 31), 'PageDown')
      pressKey(document.activeElement, 'Tab')
      pressKey(document.activeElement, 'PageDown')
      expect(activeDate()).toEqual(new Date(2026, 2, 28))

      pressKey(focusDay(div, 2026, 2, 31), 'PageUp')
      div.querySelector('.btn-next').click()
      div.querySelector('.btn-prev').click()
      pressKey(focusDay(div, 2026, 1, 28), 'PageDown')
      expect(activeDate()).toEqual(new Date(2026, 2, 28))
    })

    it('should start a new series of page turns after a key on a grid with nothing to focus', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 0, 1), maxDate: new Date(2026, 1, 28) })
      const calendar = Calendar.getInstance(div)

      pressKey(focusDay(div, 2026, 0, 31), 'PageDown')
      calendar.setCalendarDate(new Date(2026, 2, 1))
      const grid = div.querySelector('table')
      grid.focus()
      pressKey(grid, 'ArrowLeft')
      expect(activeDate()).toEqual(new Date(2026, 1, 28))

      pressKey(document.activeElement, 'PageUp')
      expect(activeDate()).toEqual(new Date(2026, 0, 28))
    })

    it('should turn a week row that starts in the previous month from the month the series reached it in', () => {
      const div = renderCalendar({
        calendarDate: new Date(2026, 2, 1), firstDayOfWeek: 1, maxDate: new Date(2026, 3, 25), selectionType: 'week'
      })
      const rowStart = () => new Date(document.activeElement.querySelector('[data-coreui-date]').dataset.coreuiDate)

      weekRow(div, new Date(2026, 2, 2)).focus()
      pressKey(document.activeElement, 'PageDown')
      expect(rowStart()).toEqual(new Date(2026, 2, 30))

      pressKey(document.activeElement, 'PageDown')
      expect(document.activeElement.tagName).toEqual('TR')
      expect(rowStart()).toEqual(new Date(2026, 3, 20))
    })

    it('should land on the same day when PageDown leads into a month with nothing to pick', () => {
      renderCalendar({ disabledDates: date => date.getMonth() === 8 })

      pressKey(focusDay(fixtureEl.querySelector('div'), 2026, 7, 12), 'PageDown')

      expect(activeDate()).toEqual(new Date(2026, 8, 12))
      expect(document.activeElement.getAttribute('aria-disabled')).toEqual('true')
    })

    it('should stop PageDown on maxDate in the shown month without turning the calendar', () => {
      const div = renderCalendar({ maxDate: new Date(2026, 7, 20) })
      const listener = jasmine.createSpy('listener')

      div.addEventListener('calendarDateChange.coreui.calendar', listener)
      pressKey(focusDay(div, 2026, 7, 12), 'PageDown')

      expect(activeDate()).toEqual(new Date(2026, 7, 20))
      expect(listener).not.toHaveBeenCalled()

      pressKey(document.activeElement, 'PageDown')

      expect(activeDate()).toEqual(new Date(2026, 7, 20))
      expect(listener).not.toHaveBeenCalled()
    })

    it('should move PageDown from an adjacent day to the same day of the next month', () => {
      const div = renderCalendar({ selectAdjacentDays: true })

      pressKey(focusDay(div, 2026, 8, 1), 'PageDown')

      expect(activeDate()).toEqual(new Date(2026, 9, 1))
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('October 2026')
    })

    it('should move PageDown from an adjacent day to maxDate in the next month', () => {
      const div = renderCalendar({ maxDate: new Date(2026, 8, 15), selectAdjacentDays: true })

      pressKey(focusDay(div, 2026, 8, 1), 'PageDown')

      expect(activeDate()).toEqual(new Date(2026, 8, 15))
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('September 2026')
    })

    it('should keep a week row that starts in the previous month when maxDate cuts PageDown in the shown month', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 6, 1), maxDate: new Date(2026, 6, 3), selectionType: 'week' })
      const row = weekRow(div, new Date(2026, 5, 29))

      row.focus()
      pressKey(row, 'PageDown')

      expect(document.activeElement).toBe(row)
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('July 2026')
    })

    it('should page a week row back to the week that reaches minDate', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 6, 1), minDate: new Date(2026, 5, 10), selectionType: 'week' })
      const row = weekRow(div, new Date(2026, 5, 29))

      row.focus()
      pressKey(row, 'PageUp')

      expect(document.activeElement).toBe(weekRow(div, new Date(2026, 5, 8)))
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('June 2026')
    })

    it('should not make a grid the tab stop while another panel has a date that can take the focus', () => {
      const div = renderCalendar({ calendars: 2, minDate: new Date(2026, 8, 10) })
      const [first, second] = div.querySelectorAll('.calendar table')

      expect(first.hasAttribute('tabindex')).toBeFalse()
      expect(second.hasAttribute('tabindex')).toBeFalse()
      expect(second.querySelector('[tabindex="0"]')).not.toBeNull()
    })

    it('should keep one tab stop after the next-month button leads into an empty month', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 8, 1), maxDate: new Date(2026, 8, 30) })

      div.querySelector('.btn-next').click()

      expect(div.querySelectorAll('[tabindex="0"]').length).toEqual(1)
      expect(div.querySelector('table').getAttribute('tabindex')).toEqual('0')
    })

    it('should keep one tab stop after ArrowDown leaves the last week row', () => {
      const div = renderCalendar({ selectionType: 'week', showAdjacentDays: false })
      const last = [...div.querySelectorAll('.calendar-row[data-coreui-selectable]')].at(-1)

      last.focus()
      pressKey(last, 'ArrowDown')

      expect(div.querySelectorAll('.calendar-row[tabindex="0"]').length).toEqual(1)
    })

    it('should name each grid after the period it shows', () => {
      expect(renderCalendar().querySelector('table').getAttribute('aria-label')).toEqual('August 2026')
      expect(renderCalendar({ selectionType: 'month' }).querySelector('table').getAttribute('aria-label')).toEqual('2026')
      expect(renderCalendar({ selectionType: 'year' }).querySelector('table').getAttribute('aria-label')).toMatch(/^2020\s–\s2031$/)
    })

    it('should describe a grid with nothing to pick, and only such a grid', () => {
      const description = div => {
        const grid = div.querySelector('table')
        const id = grid.getAttribute('aria-describedby')

        return id ? document.getElementById(id).textContent : null
      }

      expect(description(renderCalendar({ minDate: new Date(2026, 8, 1) }))).toEqual('Nothing on this page can be picked')
      expect(description(renderCalendar({ disabledDates: date => date.getMonth() === 7 }))).toEqual('Nothing on this page can be picked')
      expect(description(renderCalendar({ disabledDates: date => date.getFullYear() === 2026, selectionType: 'month' }))).toEqual('Nothing on this page can be picked')
      expect(description(renderCalendar({ disabledDates: date => date.getFullYear() === 2026, selectionType: 'quarter' }))).toEqual('Nothing on this page can be picked')
      expect(description(renderCalendar({ disabledDates: date => date.getFullYear() >= 2020 && date.getFullYear() <= 2031, selectionType: 'year' }))).toEqual('Nothing on this page can be picked')
      expect(description(renderCalendar({ disabledDates: date => date.getMonth() >= 6 && date.getMonth() <= 8, firstDayOfWeek: 1, selectionType: 'week' }))).toEqual('Nothing on this page can be picked')
      expect(description(renderCalendar({ disabledDates: [new Date(2026, 7, 14)] }))).toBeNull()

      for (const selectionType of ['week', 'month', 'quarter', 'year']) {
        expect(description(renderCalendar({ selectionType }))).toBeNull()
      }

      const panels = [...renderCalendar({ calendars: 2, maxDate: new Date(2026, 7, 20) }).querySelectorAll('.calendar')]

      const described = document.getElementById(panels[1].querySelector('table').getAttribute('aria-describedby'))

      expect(panels[0].querySelector('table').hasAttribute('aria-describedby')).toBeFalse()
      expect(described.hidden).toBeTrue()
      expect(panels[1].contains(described)).toBeTrue()
      expect(new Set(panels.map(panel => panel.querySelector('.calendar > span[hidden]').id)).size).toEqual(2)
    })

    it('should word the description with ariaNothingToPickLabel, and leave the grid undescribed without it', () => {
      const labelled = renderCalendar({ ariaNothingToPickLabel: 'Brak dat do wyboru', minDate: new Date(2026, 8, 1) }).querySelector('table')

      expect(document.getElementById(labelled.getAttribute('aria-describedby')).textContent).toEqual('Brak dat do wyboru')
      expect(renderCalendar({ ariaNothingToPickLabel: '', minDate: new Date(2026, 8, 1) }).querySelector('table').hasAttribute('aria-describedby')).toBeFalse()
      expect(renderCalendar({ minDate: new Date(2026, 8, 1) }, '<div data-coreui-aria-nothing-to-pick-label=""></div>').querySelector('table').hasAttribute('aria-describedby')).toBeFalse()

      const div = renderCalendar({ ariaNothingToPickLabel: 'Brak dat do wyboru', minDate: new Date(2026, 8, 1) })

      expect(div.querySelector('.calendar-nav-date .visually-hidden').textContent).toEqual('Brak dat do wyboru')
    })

    it('should describe a grid again when a pick leaves nothing on it to pick', () => {
      let start = null
      const div = renderCalendar({ calendars: 2, disabledDates: date => start !== null && date - start > 7 * 86_400_000, range: true })
      const panels = [...div.querySelectorAll('.calendar')]

      div.addEventListener('startDateChange.coreui.calendar', event => {
        start = event.dateObject
      })

      expect(panels[1].querySelector('table').hasAttribute('aria-describedby')).toBeFalse()

      panels[0].querySelector(`[data-coreui-date="${new Date(2026, 7, 3).toDateString()}"]`).click()
      panels[0].querySelector(`[data-coreui-date="${new Date(2026, 7, 4).toDateString()}"]`).click()

      expect(panels[0].querySelector('table').hasAttribute('aria-describedby')).toBeFalse()
      expect(panels[1].querySelector('table').hasAttribute('aria-describedby')).toBeTrue()
      expect(panels[0].querySelector('.calendar-nav-date .visually-hidden')).toBeNull()
      expect(panels[1].querySelector('.calendar-nav-date .visually-hidden').textContent).toEqual('Nothing on this page can be picked')
    })

    describe('announcements', () => {
      const messages = () => [...document.querySelectorAll('[data-coreui-live-announcer] [aria-live="polite"] > *')].map(message => message.textContent)

      const removeAnnouncers = () => {
        for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
          announcer.remove()
        }
      }

      const clickWithFocus = element => {
        element.focus()
        element.click()
      }

      beforeEach(() => {
        removeAnnouncers()
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      })

      afterEach(() => {
        vi.useRealTimers()
        removeAnnouncers()
      })

      it('should keep the note in the navigation without making it a live region', () => {
        const region = renderCalendar({ minDate: new Date(2026, 8, 1) }).querySelector('.calendar-nav-date')

        expect(region.hasAttribute('aria-live')).toBeFalse()
        expect(region.hasAttribute('aria-atomic')).toBeFalse()
        expect(region.textContent).toMatch(/^August 2026\s*Nothing on this page can be picked$/)
      })

      it('should announce the page a navigation button turns to while it has focus', () => {
        const div = renderCalendar()

        clickWithFocus(div.querySelector('.btn-next'))
        vi.advanceTimersByTime(110)

        expect(document.activeElement).toBe(div.querySelector('.btn-next'))
        expect(messages()).toEqual(['September 2026'])

        clickWithFocus(div.querySelector('.btn-double-prev'))
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['September 2025'])
      })

      it('should announce the page a navigation button turns to when the click does not focus it', () => {
        const div = renderCalendar()

        div.querySelector('.btn-next').click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['September 2026'])
      })

      it('should announce every page the calendars turn to, one message each', () => {
        const div = renderCalendar({ calendars: 2, disabledDates: date => date.getMonth() === 9 })

        clickWithFocus(div.querySelector('.btn-next'))
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['September 2026', 'October 2026, Nothing on this page can be picked'])
      })

      it('should replace a page message that was not read yet', () => {
        const div = renderCalendar()

        clickWithFocus(div.querySelector('.btn-next'))
        clickWithFocus(div.querySelector('.btn-next'))
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['October 2026'])
      })

      it('should add ariaNothingToPickLabel to every page with nothing to pick the buttons turn to', () => {
        const div = renderCalendar({ disabledDates: date => date.getMonth() > 7 })

        clickWithFocus(div.querySelector('.btn-next'))
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['September 2026, Nothing on this page can be picked'])

        clickWithFocus(div.querySelector('.btn-next'))
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['October 2026, Nothing on this page can be picked'])
      })

      it('should not announce a page a key turns to from a date, which names the month itself', () => {
        const div = renderCalendar()

        pressKey(focusDay(div, 2026, 7, 31), 'ArrowRight')
        pressKey(document.activeElement, 'PageDown')
        vi.advanceTimersByTime(110)

        expect(activeDate()).toEqual(new Date(2026, 9, 1))
        expect(messages()).toEqual([])
      })

      it('should not announce the other page either when a key turns two calendars from a date', () => {
        const div = renderCalendar({ calendars: 2 })

        pressKey(focusDay(div, 2026, 8, 30), 'ArrowRight')
        vi.advanceTimersByTime(110)

        expect(activeDate()).toEqual(new Date(2026, 9, 1))
        expect(div.querySelector('table').getAttribute('aria-label')).toEqual('September 2026')
        expect(messages()).toEqual([])
      })

      it('should announce only ariaNothingToPickLabel when a key turns from a date to a page with nothing to pick', () => {
        const div = renderCalendar({ disabledDates: date => date.getMonth() > 7 })

        pressKey(focusDay(div, 2026, 7, 12), 'PageDown')
        vi.advanceTimersByTime(110)

        expect(activeDate()).toEqual(new Date(2026, 8, 12))
        expect(messages()).toEqual(['Nothing on this page can be picked'])

        vi.advanceTimersByTime(7000)
        pressKey(document.activeElement, 'PageDown')
        vi.advanceTimersByTime(110)

        expect(activeDate()).toEqual(new Date(2026, 9, 12))
        expect(messages()).toEqual(['Nothing on this page can be picked\u00A0'])
      })

      it('should not announce a page a key turns to from a week row, which names the month itself', () => {
        const div = renderCalendar({ selectionType: 'week' })
        const row = weekRow(div, new Date(2026, 7, 10))

        row.focus()
        pressKey(row, 'PageDown')
        vi.advanceTimersByTime(110)

        expect(document.activeElement.matches('.calendar-row')).toBeTrue()
        expect(div.querySelector('table').getAttribute('aria-label')).toEqual('September 2026')
        expect(messages()).toEqual([])
      })

      it('should announce the year a key turns to from a month, which names only itself', () => {
        const div = renderCalendar({ selectionType: 'month' })
        const month = div.querySelector(`[data-coreui-date="${new Date(2026, 7, 1).toDateString()}"]`)

        month.focus()
        pressKey(month, 'PageDown')
        vi.advanceTimersByTime(110)

        expect(document.activeElement.textContent.trim()).toEqual('Aug')
        expect(messages()).toEqual(['2027'])
      })

      it('should announce the range of years a navigation button turns to', () => {
        const div = renderCalendar({ selectionType: 'year' })

        clickWithFocus(div.querySelector('.btn-double-next'))
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual([div.querySelector('table').getAttribute('aria-label')])
        expect(messages()[0]).toMatch(/^2032\s–\s2043$/)
      })

      it('should announce the page a key turns to while the grid itself has focus', () => {
        const div = renderCalendar({ minDate: new Date(2026, 10, 1) })
        const grid = div.querySelector('table')

        grid.focus()
        pressKey(grid, 'PageDown')
        vi.advanceTimersByTime(110)

        expect(document.activeElement).toBe(grid)
        expect(messages()).toEqual(['September 2026, Nothing on this page can be picked'])
      })

      it('should not announce a page that a key turns to from the grid when a date takes focus', () => {
        const div = renderCalendar({ minDate: new Date(2026, 8, 10) })

        div.querySelector('table').focus()
        pressKey(div.querySelector('table'), 'PageDown')
        vi.advanceTimersByTime(110)

        expect(activeDate()).toEqual(new Date(2026, 8, 10))
        expect(messages()).toEqual([])
      })

      it('should announce the year when the month button moves focus into the months grid', () => {
        const div = renderCalendar()

        clickWithFocus(div.querySelector('.btn-month'))
        vi.advanceTimersByTime(110)

        expect(document.activeElement.closest('table')).toBe(div.querySelector('table'))
        expect(messages()).toEqual(['2026'])
      })

      it('should announce a page that turns while focus is outside the calendar', () => {
        const div = renderCalendar({ disabledDates: date => date.getMonth() > 7 }, '<div></div><input>')

        fixtureEl.querySelector('input').focus()
        Calendar.getInstance(div).setCalendarDate(new Date(2026, 8, 1))
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['September 2026, Nothing on this page can be picked'])
      })

      it('should not announce a page that turns while the calendar is hidden', () => {
        const div = renderCalendar()

        div.hidden = true
        Calendar.getInstance(div).setCalendarDate(new Date(2026, 8, 1))
        div.querySelector('.btn-next').click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual([])
      })

      it('should announce in the modal around the calendar in a shadow root while focus is outside it', () => {
        fixtureEl.innerHTML = '<div></div><input>'
        const root = fixtureEl.querySelector('div').attachShadow({ mode: 'open' })
        root.innerHTML = '<div role="dialog" aria-modal="true"><div></div></div>'
        const modal = root.querySelector('[aria-modal]')
        const div = modal.querySelector('div')
        const calendar = new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US' })

        fixtureEl.querySelector('input').focus()
        calendar.setCalendarDate(new Date(2026, 8, 1))
        vi.advanceTimersByTime(110)

        expect([...modal.querySelectorAll(':scope > [data-coreui-live-announcer] [aria-live="polite"] > *')].map(message => message.textContent)).toEqual(['September 2026'])
      })

      it('should read focus inside the shadow root the calendar renders in', () => {
        fixtureEl.innerHTML = '<div></div>'
        const root = fixtureEl.querySelector('div').attachShadow({ mode: 'open' })
        root.innerHTML = '<div></div>'
        const div = root.querySelector('div')
        new Calendar(div, { calendarDate: new Date(2026, 7, 1), locale: 'en-US' }) // eslint-disable-line no-new

        const cell = findDayCell(div, 2026, 7, 31)
        cell.focus()
        pressKey(cell, 'ArrowRight')
        vi.advanceTimersByTime(110)

        expect(root.activeElement.dataset.coreuiDate).toEqual(new Date(2026, 8, 1).toDateString())
        expect(messages()).toEqual([])
      })

      it('should not announce a page with nothing to pick again while it stays on screen', () => {
        const div = renderCalendar({ calendars: 2, disabledDates: date => date.getMonth() === 8 })
        const [first] = [...div.querySelectorAll('.calendar')]

        clickWithFocus(first.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`))
        Calendar.getInstance(div).refresh()
        Calendar.getInstance(div).setSelectEndDate(false)
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected date: Wednesday, August 12, 2026'])
      })

      it('should announce a page that a pick leaves with nothing to pick, with its name', () => {
        let start = null
        const div = renderCalendar({ calendars: 2, disabledDates: date => start !== null && date - start > 7 * 86_400_000, range: true })
        const [first] = [...div.querySelectorAll('.calendar')]

        div.addEventListener('startDateChange.coreui.calendar', event => {
          start = event.dateObject
        })

        clickWithFocus(first.querySelector(`[data-coreui-date="${new Date(2026, 7, 3).toDateString()}"]`))
        clickWithFocus(first.querySelector(`[data-coreui-date="${new Date(2026, 7, 3).toDateString()}"]`))
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected date: Monday, August 3, 2026', 'September 2026, Nothing on this page can be picked'])
      })

      it('should announce the date a click picks', () => {
        const div = renderCalendar()

        div.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected date: Wednesday, August 12, 2026'])
      })

      it('should announce a pick that hides the calendar, since it was on screen when it was picked', () => {
        const div = renderCalendar()

        div.addEventListener('startDateChange.coreui.calendar', () => {
          div.hidden = true
        })
        div.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected date: Wednesday, August 12, 2026'])
      })

      it('should announce the date Enter picks', () => {
        const div = renderCalendar()

        pressKey(focusDay(div, 2026, 7, 14), 'Enter')
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected date: Friday, August 14, 2026'])
      })

      it('should announce a range once both ends are picked', () => {
        const div = renderCalendar({ range: true })
        const day = date => div.querySelector(`[data-coreui-date="${date.toDateString()}"]`)

        day(new Date(2026, 7, 3)).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual([])

        day(new Date(2026, 7, 7)).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected range: Monday, August 3, 2026 to Friday, August 7, 2026'])
      })

      it('should announce nothing for the first date of a new range while a range is set', () => {
        const div = renderCalendar({ range: true })
        const day = date => div.querySelector(`[data-coreui-date="${date.toDateString()}"]`)

        day(new Date(2026, 7, 3)).click()
        day(new Date(2026, 7, 7)).click()
        vi.advanceTimersByTime(7000)
        day(new Date(2026, 7, 1)).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual([])
      })

      it('should announce a range completed by picking its start second', () => {
        const div = renderCalendar({ range: true, selectEndDate: true })
        const day = date => div.querySelector(`[data-coreui-date="${date.toDateString()}"]`)

        day(new Date(2026, 7, 20)).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual([])

        day(new Date(2026, 7, 10)).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected range: Monday, August 10, 2026 to Thursday, August 20, 2026'])
      })

      it('should announce a range of one day as a date', () => {
        const div = renderCalendar({ range: true })
        const day = div.querySelector(`[data-coreui-date="${new Date(2026, 7, 3).toDateString()}"]`)

        day.click()
        div.querySelector(`[data-coreui-date="${new Date(2026, 7, 3).toDateString()}"]`).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected date: Monday, August 3, 2026'])
      })

      it('should cancel a range message that was not read yet when a newer range is picked', () => {
        const div = renderCalendar({ range: true })
        const day = date => div.querySelector(`[data-coreui-date="${date.toDateString()}"]`)

        day(new Date(2026, 7, 3)).click()
        day(new Date(2026, 7, 7)).click()
        day(new Date(2026, 7, 10)).click()
        day(new Date(2026, 7, 12)).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected range: Monday, August 10, 2026 to Wednesday, August 12, 2026'])
      })

      it('should not announce a range pick that clears both ends', () => {
        const div = renderCalendar({ disabledDates: [new Date(2026, 7, 5)], range: true })
        const day = date => div.querySelector(`[data-coreui-date="${date.toDateString()}"]`)

        day(new Date(2026, 7, 3)).click()
        day(new Date(2026, 7, 7)).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual([])
      })

      it('should name a picked week, month, quarter and year the way their cells are named', () => {
        const picked = (config, target) => {
          const div = renderCalendar(config)
          const element = target(div)
          element.click()
          vi.advanceTimersByTime(110)
          const [message] = messages()
          const name = element.getAttribute('aria-label')
          Calendar.getInstance(div).dispose()
          removeAnnouncers()
          return [message, name]
        }

        for (const [firstDayOfWeek, rowStart] of [[0, 9], [1, 10], [2, 11], [4, 13], [6, 8]]) {
          const [message, name] = picked({ firstDayOfWeek, selectionType: 'week' }, div => weekRow(div, new Date(2026, 7, rowStart)))
          expect(message).toEqual(`Selected date: ${name}`)
        }

        const [numbered, numberedName] = picked({ selectionType: 'week', showWeekNumber: true }, div => weekRow(div, new Date(2026, 7, 10)))
        const [month] = picked({ selectionType: 'month' }, div => div.querySelector(`[data-coreui-date="${new Date(2026, 7, 1).toDateString()}"]`))
        const [quarter] = picked({ selectionType: 'quarter' }, div => div.querySelector(`[data-coreui-date="${new Date(2026, 6, 1).toDateString()}"]`))
        const [year] = picked({ selectionType: 'year' }, div => div.querySelector(`[data-coreui-date="${new Date(2027, 0, 1).toDateString()}"]`))

        expect(numbered).toMatch(/^Selected date: Week 33, August 10\s–\s16, 2026$/)
        expect(numbered).toEqual(`Selected date: ${numberedName}`)
        expect([month, quarter, year]).toEqual(['Selected date: August 2026', 'Selected date: Q3 2026', 'Selected date: 2027'])
      })

      it('should word the announcements with ariaSelectedDateAnnouncement and ariaSelectedRangeAnnouncement', () => {
        const single = renderCalendar({ ariaSelectedDateAnnouncement: '{date} wybrana', locale: 'pl-PL' })

        single.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['środa, 12 sierpnia 2026 wybrana'])

        removeAnnouncers()
        const div = renderCalendar({ ariaSelectedRangeAnnouncement: 'Od {start} do {end}, {start}', range: true })
        div.querySelector(`[data-coreui-date="${new Date(2026, 7, 3).toDateString()}"]`).click()
        div.querySelector(`[data-coreui-date="${new Date(2026, 7, 4).toDateString()}"]`).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Od Monday, August 3, 2026 do Tuesday, August 4, 2026, Monday, August 3, 2026'])
      })

      it('should announce no pick when the announcement is empty or null', () => {
        for (const config of [{ ariaSelectedDateAnnouncement: '' }, { ariaSelectedDateAnnouncement: null }]) {
          const div = renderCalendar(config)
          div.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`).click()
        }

        const range = renderCalendar({ ariaSelectedRangeAnnouncement: null, range: true })
        range.querySelector(`[data-coreui-date="${new Date(2026, 7, 3).toDateString()}"]`).click()
        range.querySelector(`[data-coreui-date="${new Date(2026, 7, 4).toDateString()}"]`).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual([])
      })

      it('should replace a selection message that was not read yet', () => {
        const div = renderCalendar()

        div.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`).click()
        div.querySelector(`[data-coreui-date="${new Date(2026, 7, 13).toDateString()}"]`).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected date: Thursday, August 13, 2026'])
      })

      it('should not announce a pick while the calendar is hidden', () => {
        const div = renderCalendar()

        div.hidden = true
        div.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual([])
      })

      it('should keep a selection message when the calendar is disposed, since the pick stands', () => {
        const div = renderCalendar()

        div.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`).click()
        Calendar.getInstance(div).dispose()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected date: Wednesday, August 12, 2026'])
      })

      it('should announce a pick before the page message it causes', () => {
        let start = null
        const div = renderCalendar({ calendars: 2, disabledDates: date => start !== null && date.getMonth() === 8 })

        div.addEventListener('startDateChange.coreui.calendar', event => {
          start = event.dateObject
        })

        div.querySelector(`[data-coreui-date="${new Date(2026, 7, 3).toDateString()}"]`).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected date: Monday, August 3, 2026', 'September 2026, Nothing on this page can be picked'])
      })

      it('should announce a pick inside an element the page calls popup', () => {
        fixtureEl.innerHTML = '<div class="popup"><div></div></div>'
        const calendar = fixtureEl.querySelector('.popup > div')

        new Calendar(calendar, { calendarDate: new Date(2026, 7, 1), locale: 'en-US' }) // eslint-disable-line no-new
        calendar.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`).click()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual(['Selected date: Wednesday, August 12, 2026'])
      })

      it('should cancel a page message that was not read yet when the calendar is disposed', () => {
        const div = renderCalendar()

        clickWithFocus(div.querySelector('.btn-next'))
        Calendar.getInstance(div).dispose()
        vi.advanceTimersByTime(110)

        expect(messages()).toEqual([])
      })
    })

    it('should drop the note and the description when a page gets something to pick without turning', () => {
      let blocked = true
      const div = renderCalendar({ calendars: 2, disabledDates: date => blocked && date.getMonth() === 8 })
      const [first, second] = [...div.querySelectorAll('.calendar')]

      expect(second.querySelector('.calendar-nav-date .visually-hidden')).not.toBeNull()

      blocked = false
      first.querySelector(`[data-coreui-date="${new Date(2026, 7, 12).toDateString()}"]`).click()

      expect(second.querySelector('.calendar-nav-date .visually-hidden')).toBeNull()
      expect(second.querySelector('table').hasAttribute('aria-describedby')).toBeFalse()
    })

    it('should describe the grid again when the calendar turns to a page with nothing to pick', () => {
      const div = renderCalendar({ disabledDates: date => date.getMonth() === 8 })

      div.querySelector('.btn-next').click()
      expect(div.querySelector('table').hasAttribute('aria-describedby')).toBeTrue()

      div.querySelector('.btn-prev').click()
      expect(div.querySelector('table').hasAttribute('aria-describedby')).toBeFalse()
    })

    it('should write a calendar without Gregorian months in the Gregorian calendar', () => {
      const days = renderCalendar({ calendarDate: new Date(2026, 8, 1), locale: 'fa-IR' })

      expect(days.querySelector('.calendar-cell:not(.previous) .calendar-cell-inner').textContent.trim()).toEqual('۱')
      expect(days.querySelector('.btn-month').textContent.trim()).toEqual('سپتامبر')
      expect(days.querySelector('.btn-year').textContent.trim()).toEqual('۲۰۲۶')

      const months = renderCalendar({ calendarDate: new Date(2026, 8, 1), locale: 'fa-IR', selectionType: 'month' })

      expect(months.querySelector('.calendar-cell').textContent.trim()).toEqual('ژانویه')
    })

    it('should keep a calendar that shares the Gregorian months', () => {
      const years = renderCalendar({ calendarDate: new Date(2026, 8, 1), locale: 'th-TH', selectionType: 'month' })

      expect(years.querySelector('.btn-year').textContent.trim()).toContain('2569')
    })

    it('should name the years page in the navigation the way the grid does', () => {
      const div = renderCalendar({ locale: 'pl-PL', selectionType: 'year' })
      const region = div.querySelector('.calendar-nav-date')

      expect(region.textContent.trim()).toEqual('2020–2031')
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('2020–2031')

      div.querySelector('.btn-double-next').click()

      expect(region.textContent.trim()).toEqual('2032–2043')
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('2032–2043')
    })

    it('should move focus to the same place of the next years page on PageDown and back on PageUp', () => {
      const div = renderCalendar({ locale: 'pl-PL', selectionType: 'year' })
      const cell = div.querySelector(`[data-coreui-date="${new Date(2021, 0, 1).toDateString()}"]`)

      cell.focus()
      pressKey(cell, 'PageDown')

      expect(document.activeElement.dataset.coreuiDate).toEqual(new Date(2033, 0, 1).toDateString())
      expect(div.querySelector('.calendar-nav-date').textContent.trim()).toEqual('2032–2043')

      pressKey(document.activeElement, 'PageUp')

      expect(document.activeElement.dataset.coreuiDate).toEqual(new Date(2021, 0, 1).toDateString())
      expect(div.querySelector('.calendar-nav-date').textContent.trim()).toEqual('2020–2031')
    })

    it('should name the years page after the year button', () => {
      const div = renderCalendar({ locale: 'ar-EG' })

      div.querySelector('.btn-year').click()

      expect(div.querySelector('.calendar-nav-date').textContent.trim()).toEqual('٢٠٢٠–٢٠٣١')
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('٢٠٢٠–٢٠٣١')
      expect(div.querySelector('.btn-double-next').getAttribute('aria-label')).toEqual('Next 12 years')
    })

    it('should write the full year in the navigation and yearFormat in the year cells', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      for (const selectionType of ['month', 'day']) {
        new Calendar(div, { // eslint-disable-line no-new
          calendarDate: new Date(2026, 8, 1), locale: 'en-US', selectionType, yearFormat: '2-digit'
        })

        expect(div.querySelector('.btn-year').textContent.trim()).toEqual('2026')

        Calendar.getInstance(div).dispose()
      }

      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 1), locale: 'en-US', selectionType: 'year', yearFormat: '2-digit'
      })

      expect(div.querySelector('.calendar-cell').textContent.trim()).toEqual('20')
    })

    it('should keep one year in the navigation of the months and quarters views', () => {
      expect(renderCalendar({ locale: 'pl-PL', selectionType: 'month' }).querySelector('.calendar-nav-date').textContent.trim()).toEqual('2026')
      expect(renderCalendar({ locale: 'pl-PL', selectionType: 'quarter' }).querySelector('.calendar-nav-date').textContent.trim()).toEqual('2026')
    })

    it('should keep a right-to-left years range in reading order in a left-to-right calendar', () => {
      const text = renderCalendar({ locale: 'fa-IR', selectionType: 'year' }).querySelector('.btn-year').firstChild
      const left = token => {
        const range = document.createRange()
        range.setStart(text, text.data.indexOf(token))
        range.setEnd(text, text.data.indexOf(token) + token.length)
        return range.getBoundingClientRect().left
      }

      expect(left('۲۰۳۱')).toBeLessThan(left('تا'))
      expect(left('تا')).toBeLessThan(left('۲۰۲۰'))
    })

    it('should move focus to the first day of the week on Home', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Calendar(div, { calendarDate: new Date(2023, 5, 1), locale: 'en-US' }) // eslint-disable-line no-new

        setTimeout(() => {
          const cell = findDayCell(div, 2023, 5, 15)
          cell.focus()
          pressKey(cell, 'Home')

          expect(activeDate().getDate()).toEqual(12)
          resolve()
        }, 10)
      })
    })

    it('should move focus to the last day of the week on End', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Calendar(div, { calendarDate: new Date(2023, 5, 1), locale: 'en-US' }) // eslint-disable-line no-new

        setTimeout(() => {
          const cell = findDayCell(div, 2023, 5, 15)
          cell.focus()
          pressKey(cell, 'End')

          expect(activeDate().getDate()).toEqual(18)
          resolve()
        }, 10)
      })
    })

    it('should move into the previous month with Home when the week starts there', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 6, 1) })

      pressKey(focusDay(div, 2026, 6, 2), 'Home')

      expect(activeDate()).toEqual(new Date(2026, 5, 29))
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('June 2026')
    })

    it('should move into the next month with End when the week ends there', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 6, 1) })

      pressKey(focusDay(div, 2026, 6, 30), 'End')

      expect(activeDate()).toEqual(new Date(2026, 7, 2))
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('August 2026')
    })

    it('should move a week row to the first and last week of the month with Home and End', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 6, 1), selectionType: 'week' })
      const row = weekRow(div, new Date(2026, 6, 13))
      const firstCell = () => new Date(document.activeElement.querySelector('[data-coreui-date]').dataset.coreuiDate)

      row.focus()
      pressKey(row, 'Home')
      expect(firstCell()).toEqual(new Date(2026, 5, 29))

      pressKey(document.activeElement, 'End')
      expect(firstCell()).toEqual(new Date(2026, 6, 27))
    })

    it('should keep Home and End on week rows in the panel that has the focus', () => {
      const div = renderCalendar({ calendarDate: new Date(2026, 5, 1), calendars: 2, selectionType: 'week' })
      const july = div.querySelectorAll('.calendar')[1]
      const row = weekRow(july, new Date(2026, 6, 13))

      row.focus()
      pressKey(row, 'Home')
      expect(document.activeElement).toBe(weekRow(july, new Date(2026, 5, 29)))

      pressKey(document.activeElement, 'End')
      expect(document.activeElement).toBe(weekRow(july, new Date(2026, 6, 27)))
    })

    it('should take Home and End from the day cell when a link inside it has the focus', () => {
      const div = renderCalendar({
        calendarDate: new Date(2026, 6, 1),
        renderDayCell: date => (date.getMonth() === 6 && date.getDate() === 15 ? '<a href="#day">15</a>' : String(date.getDate()))
      })
      const link = div.querySelector('.calendar-cell a')

      link.focus()
      pressKey(link, 'Home')

      expect(activeDate()).toEqual(new Date(2026, 6, 13))
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('July 2026')
    })

    it('should move focus to the same day of the previous month on PageUp', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Calendar(div, { calendarDate: new Date(2023, 5, 1), locale: 'en-US' }) // eslint-disable-line no-new

        setTimeout(() => {
          const cell = findDayCell(div, 2023, 5, 15)
          cell.focus()
          pressKey(cell, 'PageUp')

          setTimeout(() => {
            expect(activeDate()).toEqual(new Date(2023, 4, 15))
            resolve()
          }, 20)
        }, 10)
      })
    })

    it('should move focus to the same day of the next month on PageDown', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Calendar(div, { calendarDate: new Date(2023, 5, 1), locale: 'en-US' }) // eslint-disable-line no-new

        setTimeout(() => {
          const cell = findDayCell(div, 2023, 5, 15)
          cell.focus()
          pressKey(cell, 'PageDown')

          setTimeout(() => {
            expect(activeDate()).toEqual(new Date(2023, 6, 15))
            resolve()
          }, 20)
        }, 10)
      })
    })

    it('should move focus to the same day of the previous year on Shift+PageUp', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Calendar(div, { calendarDate: new Date(2023, 5, 1), locale: 'en-US' }) // eslint-disable-line no-new

        setTimeout(() => {
          const cell = findDayCell(div, 2023, 5, 15)
          cell.focus()
          pressKey(cell, 'PageUp', true)

          setTimeout(() => {
            expect(activeDate()).toEqual(new Date(2022, 5, 15))
            resolve()
          }, 20)
        }, 10)
      })
    })

    it('should move focus to the same day of the next year on Shift+PageDown', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Calendar(div, { calendarDate: new Date(2023, 5, 1), locale: 'en-US' }) // eslint-disable-line no-new

        setTimeout(() => {
          const cell = findDayCell(div, 2023, 5, 15)
          cell.focus()
          pressKey(cell, 'PageDown', true)

          setTimeout(() => {
            expect(activeDate()).toEqual(new Date(2024, 5, 15))
            resolve()
          }, 20)
        }, 10)
      })
    })

    it('should clamp the day to the target month length on PageDown', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Calendar(div, { calendarDate: new Date(2023, 0, 1), locale: 'en-US' }) // eslint-disable-line no-new

        setTimeout(() => {
          const cell = findDayCell(div, 2023, 0, 31)
          cell.focus()
          pressKey(cell, 'PageDown')

          setTimeout(() => {
            expect(activeDate()).toEqual(new Date(2023, 1, 28))
            resolve()
          }, 20)
        }, 10)
      })
    })

    it('should not move focus past maxDate on PageDown', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        // eslint-disable-next-line no-new
        new Calendar(div, { calendarDate: new Date(2023, 5, 1), locale: 'en-US', maxDate: new Date(2023, 6, 5) })

        setTimeout(() => {
          const cell = findDayCell(div, 2023, 5, 15)
          cell.focus()
          pressKey(cell, 'PageDown')

          setTimeout(() => {
            expect(activeDate()).toEqual(new Date(2023, 6, 5))
            resolve()
          }, 20)
        }, 10)
      })
    })

    it('should keep moving through the next month with the arrows after a day of it is picked from the grid', () => {
      const div = renderCalendar({ selectAdjacentDays: true })
      const picked = [...div.querySelectorAll('.calendar-cell.next[data-coreui-selectable]')]
        .find(cell => new Date(cell.dataset.coreuiDate).getTime() === new Date(2026, 8, 1).getTime())

      picked.focus()
      picked.click()
      pressKey(picked, 'ArrowRight')

      expect(activeDate()).toEqual(new Date(2026, 8, 2))
    })

    it('should show the month of the target when PageDown stops at maxDate after a day of the next month is picked', () => {
      const div = renderCalendar({ maxDate: new Date(2026, 8, 20), selectAdjacentDays: true })
      const picked = [...div.querySelectorAll('.calendar-cell.next[data-coreui-selectable]')]
        .find(cell => new Date(cell.dataset.coreuiDate).getTime() === new Date(2026, 8, 1).getTime())

      picked.focus()
      picked.click()
      pressKey(picked, 'PageDown')

      expect(activeDate()).toEqual(new Date(2026, 8, 20))
    })

    it('should move focus to the same month of the next year on PageDown in months view', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        // eslint-disable-next-line no-new
        new Calendar(div, { calendarDate: new Date(2023, 5, 1), locale: 'en-US', selectionType: 'month' })

        setTimeout(() => {
          const cell = findDayCell(div, 2023, 5, 1)
          cell.focus()
          pressKey(cell, 'PageDown')

          setTimeout(() => {
            expect(activeDate()).toEqual(new Date(2024, 5, 1))
            resolve()
          }, 20)
        }, 10)
      })
    })

    it('should navigate at boundary and change month when ArrowRight at last cell', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })
        const modifySpy = spyOn(calendar, '_modifyCalendarDate').and.callThrough()

        setTimeout(() => {
          const cells = div.querySelectorAll('.calendar-cell[data-coreui-selectable]')
          if (cells.length > 0) {
            const lastCell = cells[cells.length - 1]
            lastCell.focus()

            const keydownEvent = createEvent('keydown')
            keydownEvent.key = 'ArrowRight'
            lastCell.dispatchEvent(keydownEvent)

            expect(modifySpy).toHaveBeenCalled()
          }

          resolve()
        }, 10)
      })
    })

    it('should navigate at boundary and change month when ArrowLeft at first cell', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })
        const modifySpy = spyOn(calendar, '_modifyCalendarDate').and.callThrough()

        setTimeout(() => {
          const cells = div.querySelectorAll('.calendar-cell[data-coreui-selectable]')
          if (cells.length > 0) {
            const firstCell = cells[0]
            firstCell.focus()

            const keydownEvent = createEvent('keydown')
            keydownEvent.key = 'ArrowLeft'
            firstCell.dispatchEvent(keydownEvent)

            expect(modifySpy).toHaveBeenCalled()
          }

          resolve()
        }, 10)
      })
    })

    it('should navigate at boundary with ArrowDown when near end of cells', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })
        const modifySpy = spyOn(calendar, '_modifyCalendarDate').and.callThrough()

        setTimeout(() => {
          const cells = div.querySelectorAll('.calendar-cell[data-coreui-selectable]')
          if (cells.length > 0) {
            // Focus on a cell near the end (less than 7 from end)
            const nearEndCell = cells[cells.length - 3]
            nearEndCell.focus()

            const keydownEvent = createEvent('keydown')
            keydownEvent.key = 'ArrowDown'
            nearEndCell.dispatchEvent(keydownEvent)

            expect(modifySpy).toHaveBeenCalled()
          }

          resolve()
        }, 10)
      })
    })

    it('should navigate at boundary with ArrowUp when near start of cells', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })
        const modifySpy = spyOn(calendar, '_modifyCalendarDate').and.callThrough()

        setTimeout(() => {
          const cells = div.querySelectorAll('.calendar-cell[data-coreui-selectable]')
          if (cells.length > 0) {
            // Focus on a cell near the start (less than 7 from start)
            const nearStartCell = cells[3]
            nearStartCell.focus()

            const keydownEvent = createEvent('keydown')
            keydownEvent.key = 'ArrowUp'
            nearStartCell.dispatchEvent(keydownEvent)

            expect(modifySpy).toHaveBeenCalled()
          }

          resolve()
        }, 10)
      })
    })

    it('should handle keyboard navigation in months view', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, {
          selectionType: 'month',
          calendarDate: new Date(2023, 5, 1)
        })
        const modifySpy = spyOn(calendar, '_modifyCalendarDate').and.callThrough()

        setTimeout(() => {
          const cells = div.querySelectorAll('.calendar-cell[data-coreui-selectable]')
          if (cells.length > 0) {
            const lastCell = cells[cells.length - 1]
            lastCell.focus()

            const keydownEvent = createEvent('keydown')
            keydownEvent.key = 'ArrowRight'
            lastCell.dispatchEvent(keydownEvent)

            expect(modifySpy).toHaveBeenCalled()
          }

          resolve()
        }, 10)
      })
    })

    it('should handle keyboard navigation in years view', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, {
          selectionType: 'year',
          calendarDate: new Date(2023, 5, 1)
        })
        const modifySpy = spyOn(calendar, '_modifyCalendarDate').and.callThrough()

        setTimeout(() => {
          const cells = div.querySelectorAll('.calendar-cell[data-coreui-selectable]')
          if (cells.length > 0) {
            const lastCell = cells[cells.length - 1]
            lastCell.focus()

            const keydownEvent = createEvent('keydown')
            keydownEvent.key = 'ArrowRight'
            lastCell.dispatchEvent(keydownEvent)

            expect(modifySpy).toHaveBeenCalled()
          }

          resolve()
        }, 10)
      })
    })

    it('should handle keyboard navigation in week selection mode', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'week',
        calendarDate: new Date(2023, 5, 1)
      })

      const rows = div.querySelectorAll('.calendar-row[data-coreui-selectable]')
      expect(rows.length).toBeGreaterThan(0)

      const secondRow = rows[1]
      const event = {
        target: secondRow, key: 'Enter', code: 'Enter', preventDefault() {}
      }
      calendar._handleCalendarKeydown(event)
      expect(calendar._startDate).toEqual(new Date(secondRow.querySelector('.calendar-cell').dataset.coreuiDate))
    })

    it('should select the week on Enter keydown dispatched on the row', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'week',
        calendarDate: new Date(2023, 5, 1)
      })

      const row = div.querySelectorAll('.calendar-row[data-coreui-selectable]')[1]
      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'Enter'
      row.dispatchEvent(keydownEvent)

      expect(calendar._startDate).toEqual(new Date(row.querySelector('.calendar-cell').dataset.coreuiDate))
    })
  })

  describe('navigation buttons', () => {
    it('should move focus to the month the panel showed when its btn-month is activated', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2026, 8, 1),
        calendars: 2,
        locale: 'en-US',
        startDate: new Date(2026, 2, 10)
      })

      div.querySelectorAll('.btn-month')[1].focus()
      div.querySelectorAll('.btn-month')[1].click()

      expect(calendar._view).toBe('months')
      expect(document.activeElement.getAttribute('data-coreui-date')).toBe('Thu Oct 01 2026')
    })

    it('should move focus into the months grid when btn-month is activated', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' })

      div.querySelector('.btn-month').focus()
      div.querySelector('.btn-month').click()

      expect(calendar._view).toBe('months')
      expect(document.activeElement.getAttribute('data-coreui-date')).toBe('Tue Sep 01 2026')
      expect(document.activeElement.getAttribute('tabindex')).toBe('0')
    })

    it('should move focus into the years grid when btn-year is activated', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' })

      div.querySelector('.btn-year').focus()
      div.querySelector('.btn-year').click()

      expect(calendar._view).toBe('years')
      expect(document.activeElement.getAttribute('data-coreui-date')).toBe(new Date(2026, 0, 1).toDateString())
      expect(document.activeElement.getAttribute('tabindex')).toBe('0')
    })

    it('should move focus to the year a panel showed when its btn-year is activated', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 11, 1), calendars: 2, locale: 'en-US' })
      const button = div.querySelectorAll('.btn-year')[1]

      button.focus()
      button.click()

      expect(calendar._view).toBe('years')
      expect(document.activeElement.getAttribute('data-coreui-date')).toBe(new Date(2027, 0, 1).toDateString())
    })

    it('should keep a year picked in a later panel in that panel', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 5, 1), calendars: 2, locale: 'en-US' })

      div.querySelectorAll('.btn-year')[1].click()

      const cell = [...div.querySelectorAll('.calendar')[1].querySelectorAll('.calendar-cell')]
        .find(element => element.dataset.coreuiDate === new Date(2035, 0, 1).toDateString())

      cell.focus()
      cell.click()

      const panels = [...div.querySelectorAll('.calendar')]

      expect(calendar._view).toBe('months')
      expect(panels.map(panel => panel.querySelector('.btn-year').textContent.trim())).toEqual(['2034', '2035'])
      expect(panels[1].contains(document.activeElement)).toBeTrue()
    })

    it('should move focus into the years grid from the months view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US', selectionType: 'month' })

      div.querySelector('.btn-year').focus()
      div.querySelector('.btn-year').click()

      expect(calendar._view).toBe('years')
      expect(document.activeElement.getAttribute('data-coreui-date')).toBe(new Date(2026, 0, 1).toDateString())
    })

    it('should keep the years view of a year selection, whose year button is disabled', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US', selectionType: 'year' })
      const button = div.querySelector('.btn-year')

      button.click()

      expect(button.disabled).toBeTrue()
      expect(calendar._view).toBe('years')
    })

    it('should stay in the years view while Enter repeats after btn-year', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' })

      div.querySelector('.btn-year').focus()
      div.querySelector('.btn-year').click()
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true, cancelable: true, code: 'Enter', key: 'Enter', repeat: true
      }))

      expect(calendar._view).toBe('years')
      expect(document.activeElement.getAttribute('data-coreui-date')).toBe(new Date(2026, 0, 1).toDateString())
    })

    it('should move focus to the month the panel showed when its btn-month is activated, even when that month cannot be picked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2026, 11, 1),
        calendars: 2,
        disabledDates: [[new Date(2027, 0, 1), new Date(2027, 0, 31)]],
        locale: 'en-US'
      })
      const button = div.querySelectorAll('.btn-month')[1]

      button.focus()
      button.click()

      expect(calendar._view).toBe('months')
      expect(document.activeElement.closest('.calendar')).toBe(div.querySelectorAll('.calendar')[1])
      expect(document.activeElement.dataset.coreuiDate).toEqual(new Date(2027, 0, 1).toDateString())
      expect(document.activeElement.getAttribute('aria-disabled')).toEqual('true')
      expect(document.activeElement.getAttribute('tabindex')).toBe('0')
    })

    it('should keep focus on btn-next when the focused button carries a class of its own', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' })
      const next = div.querySelector('.btn-next')

      next.focus()
      next.classList.add('focus-visible')
      next.click()

      expect(calendar._calendarDate.getMonth()).toBe(9)
      expect(document.activeElement).toBe(div.querySelector('.btn-next'))
    })

    it('should keep the navigation month and year when btn-next is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US' })
      const region = div.querySelector('.calendar-nav-date')

      div.querySelector('.btn-next').click()

      expect(div.querySelector('.calendar-nav-date')).toBe(region)
      expect(region.textContent).toContain('October')
      expect(calendar._calendarDate.getMonth()).toEqual(9)
    })

    it('should go to next month when btn-next is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })
      const initialMonth = calendar._calendarDate.getMonth()

      const btnNext = div.querySelector('.btn-next')
      btnNext.click()

      expect(calendar._calendarDate.getMonth()).toEqual(initialMonth + 1)
    })

    it('should go to previous month when btn-prev is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })
      const initialMonth = calendar._calendarDate.getMonth()

      const btnPrev = div.querySelector('.btn-prev')
      btnPrev.click()

      expect(calendar._calendarDate.getMonth()).toEqual(initialMonth - 1)
    })

    it('should go to next year when btn-double-next is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })
      const initialYear = calendar._calendarDate.getFullYear()

      const btnDoubleNext = div.querySelector('.btn-double-next')
      btnDoubleNext.click()

      expect(calendar._calendarDate.getFullYear()).toEqual(initialYear + 1)
    })

    it('should go to previous year when btn-double-prev is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })
      const initialYear = calendar._calendarDate.getFullYear()

      const btnDoublePrev = div.querySelector('.btn-double-prev')
      btnDoublePrev.click()

      expect(calendar._calendarDate.getFullYear()).toEqual(initialYear - 1)
    })

    it('should switch to months view when btn-month is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })

      const btnMonth = div.querySelector('.btn-month')
      btnMonth.click()

      expect(calendar._view).toEqual('months')
    })

    it('should switch to years view when btn-year is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })

      const btnYear = div.querySelector('.btn-year')
      btnYear.click()

      expect(calendar._view).toEqual('years')
    })

    it('should advance by the twelve years of a page when btn-double-next is clicked in years view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'year',
        calendarDate: new Date(2023, 5, 1)
      })
      const initialYear = calendar._calendarDate.getFullYear()

      const btnDoubleNext = div.querySelector('.btn-double-next')
      btnDoubleNext.click()

      expect(calendar._calendarDate.getFullYear()).toEqual(initialYear + 12)
      expect(div.querySelector('.calendar-nav-date').textContent.trim()).toMatch(/^2029\s–\s2040$/)
    })

    it('should go back by the twelve years of a page when btn-double-prev is clicked in years view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'year',
        calendarDate: new Date(2023, 5, 1)
      })
      const initialYear = calendar._calendarDate.getFullYear()

      const btnDoublePrev = div.querySelector('.btn-double-prev')
      btnDoublePrev.click()

      expect(calendar._calendarDate.getFullYear()).toEqual(initialYear - 12)
      expect(div.querySelector('.calendar-nav-date').textContent.trim()).toMatch(/^2005\s–\s2016$/)
    })

    it('should keep a year below 100 when paging back a page of years', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2000, 5, 1)
      calendarDate.setFullYear(95)
      const calendar = new Calendar(div, { selectionType: 'year', calendarDate })

      div.querySelector('.btn-double-prev').click()

      expect(calendar._calendarDate.getFullYear()).toEqual(83)
      expect(div.querySelector('.calendar-nav-date').textContent.trim()).toMatch(/^77\s–\s88$/)
    })

    it('should draw the days of both panels below year 100 in the years they show', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2000, 11, 1)
      calendarDate.setFullYear(99)
      new Calendar(div, { calendarDate, calendars: 2 }) // eslint-disable-line no-new

      const [december, january] = div.querySelectorAll('.calendar')
      const years = (panel, selector) => [...new Set([...panel.querySelectorAll(selector)].map(cell => cell.dataset.coreuiDate.slice(-4)))]

      expect(years(december, 'td.current')).toEqual(['0099'])
      expect(years(december, 'td.next')).toEqual(['0100'])
      expect(years(january, 'td.current')).toEqual(['0100'])
    })

    it.each([
      ['month', ['0026']],
      ['quarter', ['0026']]
    ])('should draw the %s cells below year 100 in the year the page shows', (selectionType, expected) => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2000, 0, 1)
      calendarDate.setFullYear(26)
      new Calendar(div, { calendarDate, selectionType }) // eslint-disable-line no-new

      expect([...new Set([...div.querySelectorAll('td[data-coreui-date]')].map(cell => cell.dataset.coreuiDate.slice(-4)))]).toEqual(expected)
    })

    it('should give each year cell below 100 the year it shows', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2000, 0, 1)
      calendarDate.setFullYear(26)
      new Calendar(div, { calendarDate, locale: 'en-US', selectionType: 'year' }) // eslint-disable-line no-new

      const cells = [...div.querySelectorAll('td[data-coreui-date]')]
      const years = cells.map(cell => Number(cell.dataset.coreuiDate.slice(-4)))

      expect(years).toContain(26)
      expect(Math.max(...years)).toBeLessThan(100)
      expect(years).toEqual(cells.map(cell => Number(cell.textContent)))
    })

    it('should move with the arrow keys from year 99 into year 100', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2000, 11, 1)
      calendarDate.setFullYear(99)
      new Calendar(div, { calendarDate }) // eslint-disable-line no-new

      const last = [...div.querySelectorAll('td.current[data-coreui-date]')].at(-1)

      last.focus()
      last.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' }))

      expect(document.activeElement.dataset.coreuiDate).toMatch(/^\w{3} Jan 01 0100$/)
    })

    it('should pick a week below year 100 and mark the row that holds the start date', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2000, 11, 1)
      calendarDate.setFullYear(99)
      const startDate = new Date(2000, 11, 8)
      startDate.setFullYear(99)
      new Calendar(div, { calendarDate, selectionType: 'week', startDate }) // eslint-disable-line no-new

      const selected = div.querySelector('.calendar-row.selected')

      expect([...selected.querySelectorAll('td[data-coreui-date]')].map(cell => cell.dataset.coreuiDate)).toContain(startDate.toDateString())

      const picked = []
      div.addEventListener('startDateChange.coreui.calendar', event => picked.push(event.dateObject))
      div.querySelectorAll('.calendar-row[data-coreui-selectable]')[3].querySelector('td').click()

      expect(picked.map(date => date.getFullYear())).toEqual([99])
    })

    it('should hand renderDayCell the days below year 100 after a pick', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2000, 11, 1)
      calendarDate.setFullYear(99)
      const day = new Date(2000, 11, 10)
      day.setFullYear(99)
      const years = new Set()
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate,
        renderDayCell(date) {
          years.add(date.getFullYear())
          return `${date.getDate()}`
        }
      })

      years.clear()
      div.querySelector(`[data-coreui-date="${day.toDateString()}"]`).click()

      expect([...years].toSorted((a, b) => a - b)).toEqual([99, 100])
    })

    it('should focus the month the calendar shows below year 100 after the month button', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2000, 11, 1)
      calendarDate.setFullYear(99)
      const startDate = new Date(2000, 2, 5)
      startDate.setFullYear(99)
      new Calendar(div, { calendarDate, startDate }) // eslint-disable-line no-new

      div.querySelector('td.current[data-coreui-date]').focus()
      div.querySelector('.btn-month').click()

      expect(document.activeElement.dataset.coreuiDate).toMatch(/^\w{3} Dec 01 0099$/)
    })

    it('should disable the years before 1 and keep the arrow keys from reaching them', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendarDate = new Date(2000, 0, 1)
      calendarDate.setFullYear(1)
      new Calendar(div, { calendarDate, selectionType: 'year' }) // eslint-disable-line no-new

      const cells = [...div.querySelectorAll('td[data-coreui-date]')]
      const year = cell => Number(cell.dataset.coreuiDate.split(' ').at(-1))
      const first = cells.find(cell => year(cell) === 1)

      expect(cells.map(cell => cell.getAttribute('aria-disabled') === 'true')).toEqual(cells.map(cell => year(cell) < 1))
      expect(cells.filter(cell => year(cell) < 1)).toHaveSize(6)

      first.focus()
      first.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowLeft' }))

      expect(document.activeElement).toBe(first)
    })

    it.each([
      ['America/Santiago', [2026, 8, 6], [2026, 9, 1]],
      ['Europe/Paris', [1919, 1, 15, 23, 30], [1919, 2, 1]],
      ['America/Santiago', [42, 6, 15], [42, 7, 1]]
    ])('should page to midnight of the 1st in %s from %j', async (timezoneId, from, to) => {
      await cdp().send('Emulation.setTimezoneOverride', { timezoneId })
      onTestFinished(() => cdp().send('Emulation.setTimezoneOverride', { timezoneId: '' }))
      const localDate = ([year, ...rest]) => {
        const date = new Date(2000, ...rest)
        date.setFullYear(year)
        return date
      }

      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: localDate(from) })

      div.querySelector('.btn-next').click()

      expect(calendar._calendarDate).toEqual(localDate(to))
    })

    it('should not show btn-prev and btn-next in months view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { selectionType: 'month' }) // eslint-disable-line no-new

      expect(div.querySelector('.btn-prev')).toBeNull()
      expect(div.querySelector('.btn-next')).toBeNull()
    })

    it('should not show btn-prev and btn-next in years view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { selectionType: 'year' }) // eslint-disable-line no-new

      expect(div.querySelector('.btn-prev')).toBeNull()
      expect(div.querySelector('.btn-next')).toBeNull()
    })
  })

  describe('view switching via cell click', () => {
    it('should switch from months view to days view when a month is clicked (selectionType day)', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })

        // Switch to months view first
        const btnMonth = div.querySelector('.btn-month')
        btnMonth.click()
        expect(calendar._view).toEqual('months')

        setTimeout(() => {
          // Click a month cell
          const monthCell = div.querySelector('.calendar-cell[data-coreui-selectable]')
          if (monthCell) {
            monthCell.click()
          }

          setTimeout(() => {
            expect(calendar._view).toEqual('days')
            resolve()
          }, 50)
        }, 10)
      })
    })

    it('should not open a month where nothing can be picked from the months view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 7, 1),
        disabledDates: [[new Date(2026, 8, 1), new Date(2026, 8, 30)]],
        locale: 'en-US'
      })

      div.querySelector('.btn-month').click()

      const september = div.querySelector(`[data-coreui-date="${new Date(2026, 8, 1).toDateString()}"]`)

      expect(september.getAttribute('aria-disabled')).toEqual('true')

      september.click()
      september.focus()
      september.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))

      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('2026')
      expect(document.activeElement).toBe(september)
    })

    it('should switch from years view to months view when a year is clicked (selectionType day)', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })

        // Switch to years view
        const btnYear = div.querySelector('.btn-year')
        btnYear.click()
        expect(calendar._view).toEqual('years')

        setTimeout(() => {
          // Click a year cell
          const yearCell = div.querySelector('.calendar-cell[data-coreui-selectable]')
          if (yearCell) {
            yearCell.click()
          }

          setTimeout(() => {
            expect(calendar._view).toEqual('months')
            resolve()
          }, 50)
        }, 10)
      })
    })

    it('should switch from years view to quarters view when selectionType is quarter', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, {
          selectionType: 'quarter',
          calendarDate: new Date(2023, 5, 1)
        })

        // Switch to years view
        const btnYear = div.querySelector('.btn-year')
        btnYear.click()
        expect(calendar._view).toEqual('years')

        setTimeout(() => {
          const yearCell = div.querySelector('.calendar-cell[data-coreui-selectable]')
          if (yearCell) {
            yearCell.click()
          }

          setTimeout(() => {
            expect(calendar._view).toEqual('quarters')
            resolve()
          }, 50)
        }, 10)
      })
    })
  })

  describe('mouse enter/leave', () => {
    it('should set _hoverDate on mouseenter over a cell', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, {
          range: true,
          calendarDate: new Date(2023, 5, 1)
        })

        setTimeout(() => {
          const cell = div.querySelector('.calendar-cell[data-coreui-selectable]')
          if (cell) {
            calendar._handleCalendarMouseEnter({ target: cell })
            expect(calendar._hoverDate).not.toBeNull()
          }

          resolve()
        }, 10)
      })
    })

    it('should clear _hoverDate on mouseleave from a cell', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, {
          range: true,
          calendarDate: new Date(2023, 5, 1)
        })

        setTimeout(() => {
          const cell = div.querySelector('.calendar-cell[data-coreui-selectable]')
          if (cell) {
            // First hover - call handler directly
            calendar._handleCalendarMouseEnter({ target: cell })
            expect(calendar._hoverDate).not.toBeNull()

            // Then leave - call handler directly
            calendar._handleCalendarMouseLeave()
            expect(calendar._hoverDate).toBeNull()
          }

          resolve()
        }, 10)
      })
    })

    it('should not set _hoverDate on disabled date mouseenter', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, {
          range: true,
          calendarDate: new Date(2023, 5, 1),
          minDate: new Date(2023, 5, 10)
        })

        setTimeout(() => {
          // Try to hover on a disabled cell
          const disabledCell = div.querySelector('.calendar-cell.disabled')
          if (disabledCell) {
            calendar._handleCalendarMouseEnter({ target: disabledCell })
            expect(calendar._hoverDate).toBeNull()
          }

          resolve()
        }, 10)
      })
    })

    it('should let mouseover and focusin listeners on the calendar read the date of a cell or a week row', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const seen = []
      const read = event => seen.push((event.target.closest('td[data-coreui-date]') ?? event.target.querySelector('td[data-coreui-date]')).dataset.coreuiDate)
      new Calendar(div, { calendarDate: new Date(2023, 5, 1), selectionType: 'week' }) // eslint-disable-line no-new
      div.addEventListener('mouseover', read)
      div.addEventListener('focusin', read)

      const cell = div.querySelector(`[data-coreui-date="${new Date(2023, 5, 20).toDateString()}"]`)
      cell.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
      cell.closest('tr').focus()

      expect(seen).toEqual([new Date(2023, 5, 20).toDateString(), new Date(2023, 5, 19).toDateString()])
    })

    it('should not rewrite the grid when hovering without a range to preview', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2023, 5, 1), calendars: 2 }) // eslint-disable-line no-new
      const records = []
      const observer = new MutationObserver(list => records.push(...list))
      observer.observe(div, { attributes: true, subtree: true })

      const cells = div.querySelectorAll('.calendar-cell[data-coreui-selectable]')
      cells[3].dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: cells[2] }))
      cells[3].dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: cells[4] }))
      await Promise.resolve()
      observer.disconnect()

      expect(records.length).toEqual(0)
    })

    it('should not rewrite the grid when hovering a single-date calendar with a picked date', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2023, 5, 1), startDate: new Date(2023, 5, 10) }) // eslint-disable-line no-new
      const records = []
      const observer = new MutationObserver(list => records.push(...list))
      observer.observe(div, { attributes: true, subtree: true })

      const cell = div.querySelector(`[data-coreui-date="${new Date(2023, 5, 20).toDateString()}"]`)
      cell.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))
      await Promise.resolve()
      observer.disconnect()

      expect(records.length).toEqual(0)
    })

    it('should not preview a range back to the end date before a first date is picked', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        range: true,
        startDate: new Date(2023, 5, 10),
        endDate: new Date(2023, 5, 25)
      })

      const cell = div.querySelector(`[data-coreui-date="${new Date(2023, 5, 5).toDateString()}"]`)
      cell.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(div.querySelectorAll('.calendar-cell.range-hover').length).toEqual(0)
    })

    it('should preview the range on hover without moving the tab stop', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        calendars: 2,
        range: true,
        startDate: new Date(2023, 5, 10),
        selectEndDate: true
      })
      const records = []
      const observer = new MutationObserver(list => records.push(...list))
      observer.observe(div, { attributeFilter: ['tabindex'], subtree: true })

      const cell = div.querySelector(`[data-coreui-date="${new Date(2023, 5, 20).toDateString()}"]`)
      cell.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))
      await Promise.resolve()
      observer.disconnect()

      expect(div.querySelectorAll('.calendar-cell.range-hover').length).toEqual(11)
      expect(records.length).toEqual(0)
      expect(div.querySelector('.calendar-cell[tabindex="0"]').dataset.coreuiDate).toEqual(new Date(2023, 5, 10).toDateString())
    })

    it('should clear the range preview once a date is picked', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        range: true,
        selectEndDate: true,
        startDate: new Date(2023, 5, 10)
      })
      const cell = div.querySelector(`[data-coreui-date="${new Date(2023, 5, 20).toDateString()}"]`)

      cell.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(div.querySelectorAll('.calendar-cell.range-hover').length).toEqual(11)

      div.querySelector(`[data-coreui-date="${new Date(2023, 5, 20).toDateString()}"]`).click()

      expect(div.querySelectorAll('.range-hover').length).toEqual(0)
    })

    it('should preview the range from the anchor, hide the old range meanwhile, and clear the preview once the range is picked', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        endDate: new Date(2023, 5, 25),
        range: true,
        startDate: new Date(2023, 5, 10)
      })
      const day = date => div.querySelector(`[data-coreui-date="${new Date(2023, 5, date).toDateString()}"]`)

      day(5).click()
      day(12).dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(div.querySelectorAll('.calendar-cell.range-hover').length).toEqual(8)
      expect(div.querySelectorAll('.calendar-cell.range').length).toEqual(0)
      expect([...div.querySelectorAll('.calendar-cell.selected')]).toEqual([day(5)])
      expect(div.querySelectorAll('.calendar-cell[aria-selected="true"]').length).toEqual(8)

      day(12).click()

      expect(div.querySelectorAll('.range-hover').length).toEqual(0)
      expect([...div.querySelectorAll('.calendar-cell.selected')]).toEqual([day(5), day(12)])
    })

    it('should clear the range preview once a date is picked with Enter', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        range: true,
        selectEndDate: true,
        startDate: new Date(2023, 5, 10)
      })
      const end = () => div.querySelector(`[data-coreui-date="${new Date(2023, 5, 20).toDateString()}"]`)

      end().focus()

      expect(div.querySelectorAll('.calendar-cell.range-hover').length).toEqual(11)

      end().dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))

      expect(div.querySelectorAll('.range-hover').length).toEqual(0)
    })

    it('should keep the week preview while the pointer moves onto a day of the adjacent month in the row', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        range: true,
        selectEndDate: true,
        selectionType: 'week',
        startDate: new Date(2023, 5, 5)
      })
      const current = div.querySelector(`td[data-coreui-date="${new Date(2023, 5, 30).toDateString()}"]`)
      const adjacent = div.querySelector(`td[data-coreui-date="${new Date(2023, 6, 1).toDateString()}"]`)

      current.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(div.querySelectorAll('tr.range-hover').length).toEqual(4)

      current.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: adjacent }))
      adjacent.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: current }))

      expect(div.querySelectorAll('tr.range-hover').length).toEqual(4)
    })
  })

  describe('_updateClassNamesAndAriaLabels', () => {
    it('should update class names for day cells', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 15)
      })

      // Update and check that selected class is applied
      calendar._updateClassNamesAndAriaLabels()
      const selectedCell = div.querySelector('.calendar-cell.selected')
      expect(selectedCell).not.toBeNull()
    })

    it('should update class names for month cells', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'month',
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 1)
      })

      calendar._updateClassNamesAndAriaLabels()
      const selectedCell = div.querySelector('.calendar-cell.selected')
      expect(selectedCell).not.toBeNull()
    })

    it('should update class names for quarter cells', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'quarter',
        calendarDate: new Date(2023, 3, 1),
        startDate: new Date(2023, 3, 1)
      })

      calendar._updateClassNamesAndAriaLabels()
      const selectedCell = div.querySelector('.calendar-cell.selected')
      expect(selectedCell).not.toBeNull()
    })

    it('should update class names for year cells', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'year',
        calendarDate: new Date(2023, 0, 1),
        startDate: new Date(2023, 0, 1)
      })

      calendar._updateClassNamesAndAriaLabels()
      const selectedCell = div.querySelector('.calendar-cell.selected')
      expect(selectedCell).not.toBeNull()
    })

    it('should update class names for week rows', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'week',
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 5)
      })

      calendar._updateClassNamesAndAriaLabels()
      const selectedRow = div.querySelector('.calendar-row.selected')
      expect(selectedRow).not.toBeNull()
    })

    it('should set aria-selected on selected cells', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 15)
      })

      calendar._updateClassNamesAndAriaLabels()
      const ariaSelectedCell = div.querySelector('.calendar-cell[aria-selected="true"]')
      expect(ariaSelectedCell).not.toBeNull()
    })

    it('should remove aria-selected from non-selected cells', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 15)
      })

      // Select a different date
      calendar._setStartDate(new Date(2023, 5, 20))
      calendar._updateClassNamesAndAriaLabels()

      const ariaSelectedCells = div.querySelectorAll('.calendar-cell[aria-selected="true"]')
      expect(ariaSelectedCells.length).toEqual(1)
    })

    it('should keep the view when a day 29-31 in the second panel is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Calendar(div, {
        calendarDate: new Date(2026, 3, 1), calendars: 2, locale: 'en-US', range: true
      })
      const second = div.querySelectorAll('.calendar')[1]
      const may31 = [...second.querySelectorAll('.calendar-cell[data-coreui-selectable]')]
        .find(cell => new Date(cell.dataset.coreuiDate).toDateString() === new Date(2026, 4, 31).toDateString())

      may31.click()
      div.querySelector('.btn-next').click()

      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('May 2026')
    })

    it('should keep a picked range when setSelectEndDate changes the end it picks', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US', range: true })
      const pick = day => [...div.querySelectorAll('.calendar-cell[data-coreui-selectable]')]
        .find(cell => new Date(cell.dataset.coreuiDate).toDateString() === new Date(2026, 8, day).toDateString())
        .click()

      pick(11)
      pick(16)
      calendar.setSelectEndDate(true)

      expect(calendar._startDate).toEqual(new Date(2026, 8, 11))
      expect(calendar._endDate).toEqual(new Date(2026, 8, 16))
      expect(calendar._selectEndDate).toBeTrue()
      expect(div.querySelectorAll('.calendar-cell.selected').length).toEqual(2)
    })

    it('should keep the month and the view when setSelectEndDate changes the end it picks', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), locale: 'en-US', range: true })

      div.querySelector('.btn-next').click()
      div.querySelector('.btn-next').click()
      calendar.setSelectEndDate(true)
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('November 2026')

      div.querySelector('.btn-month').click()
      calendar.setSelectEndDate(false)
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('2026')
    })

    it('should keep the month when setStartDate clears the start date', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { locale: 'en-US', startDate: new Date(2026, 8, 12) })

      div.querySelector('.btn-next').click()
      calendar.setStartDate(null)

      expect(calendar._startDate).toBeNull()
      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('October 2026')
    })

    it('should show the month of the date setEndDate names, not of a stale configured one', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { locale: 'en-US', range: true, startDate: new Date(2026, 0, 10) })

      calendar.setEndDate(new Date(2026, 8, 18))

      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('September 2026')
    })

    it('should keep the view when the first week row is picked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Calendar(div, {
        calendarDate: new Date(2026, 8, 1), locale: 'en-US', selectionType: 'week', showAdjacentDays: false
      })

      div.querySelector('.calendar-row[data-coreui-selectable]').click()
      div.querySelector('.btn-next').click()

      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('October 2026')
    })

    it('should mark a date that cannot be picked with aria-disabled', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2026, 7, 1),
        disabledDates: [new Date(2026, 7, 14)]
      })
      const cellFor = date => [...div.querySelectorAll('.calendar-cell')]
        .find(cell => new Date(cell.dataset.coreuiDate).toDateString() === date.toDateString())

      expect(cellFor(new Date(2026, 7, 14)).getAttribute('aria-disabled')).toEqual('true')
      expect(cellFor(new Date(2026, 7, 13)).hasAttribute('aria-disabled')).toBeFalse()
      expect(cellFor(new Date(2026, 6, 31)).getAttribute('aria-disabled')).toEqual('true')

      calendar._updateClassNamesAndAriaLabels()

      expect(cellFor(new Date(2026, 7, 14)).getAttribute('aria-disabled')).toEqual('true')
      expect(cellFor(new Date(2026, 7, 13)).hasAttribute('aria-disabled')).toBeFalse()
      expect(cellFor(new Date(2026, 7, 13)).hasAttribute('aria-selected')).toBeFalse()
    })

    it('should clear the selection from a date that cannot be picked when another date is picked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 1),
        disabledDates: [new Date(2026, 8, 10)],
        startDate: new Date(2026, 8, 10)
      })
      const cellFor = date => div.querySelector(`[data-coreui-date="${date.toDateString()}"]`)
      const picked = cellFor(new Date(2026, 8, 12))

      picked.focus()
      picked.click()
      picked.blur()

      expect(cellFor(new Date(2026, 8, 10)).hasAttribute('aria-selected')).toBeFalse()
      expect(cellFor(new Date(2026, 8, 10)).classList.contains('selected')).toBeFalse()
      expect(div.querySelector('.calendar-cell[tabindex="0"]')).toBe(picked)
    })

    it('should mark a week row that cannot be picked with aria-disabled, and leave its days alone', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 7, 1),
        minDate: new Date(2026, 7, 10),
        selectionType: 'week'
      })
      const rows = [...div.querySelectorAll('.calendar-row')]

      expect(rows[0].getAttribute('aria-disabled')).toEqual('true')
      expect(rows[2].hasAttribute('aria-disabled')).toBeFalse()
      expect(div.querySelectorAll('.calendar-cell[aria-disabled]').length).toEqual(0)
    })

    it('should mark a quarter and a year outside minDate with aria-disabled', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 0, 1),
        minDate: new Date(2026, 5, 15),
        selectionType: 'quarter'
      })

      expect(div.querySelector(`[data-coreui-date="${new Date(2026, 0, 1).toDateString()}"]`).getAttribute('aria-disabled')).toEqual('true')
      expect(div.querySelector(`[data-coreui-date="${new Date(2026, 3, 1).toDateString()}"]`).hasAttribute('aria-disabled')).toBeFalse()

      fixtureEl.innerHTML = '<div></div>'
      const years = fixtureEl.querySelector('div')
      new Calendar(years, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 0, 1),
        minDate: new Date(2024, 5, 15),
        selectionType: 'year'
      })

      expect(years.querySelector(`[data-coreui-date="${new Date(2023, 0, 1).toDateString()}"]`).getAttribute('aria-disabled')).toEqual('true')
      expect(years.querySelector(`[data-coreui-date="${new Date(2024, 0, 1).toDateString()}"]`).hasAttribute('aria-disabled')).toBeFalse()
    })

    it('should leave the month alone when a disabled adjacent day is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 7, 1),
        disabledDates: [new Date(2026, 8, 3)],
        locale: 'en-US',
        selectAdjacentDays: true
      })
      const trailing = [...div.querySelectorAll('.calendar-cell.next')]
        .find(cell => new Date(cell.dataset.coreuiDate).toDateString() === new Date(2026, 8, 3).toDateString())

      trailing.click()

      expect(div.querySelector('table').getAttribute('aria-label')).toEqual('August 2026')
    })

    it('should park the tab stop on the week row that holds the date the calendar opens on', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 7, 14), selectionType: 'week' }) // eslint-disable-line no-new
      const row = div.querySelector('.calendar-row[tabindex="0"]')

      expect(new Date(row.querySelector('.calendar-cell').dataset.coreuiDate)).toEqual(new Date(2026, 7, 10))
    })

    it('should mark a month outside minDate with aria-disabled in the months view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 0, 1),
        minDate: new Date(2026, 2, 15),
        selectionType: 'month'
      })

      expect(div.querySelector(`[data-coreui-date="${new Date(2026, 0, 1).toDateString()}"]`).getAttribute('aria-disabled')).toEqual('true')
      expect(div.querySelector(`[data-coreui-date="${new Date(2026, 2, 1).toDateString()}"]`).hasAttribute('aria-disabled')).toBeFalse()
    })

    it('should give a tabindex to every week row, month, quarter or year inside the limits, also one that cannot be picked', () => {
      fixtureEl.innerHTML = '<div></div><div></div><div></div><div></div>'

      const [weeks, months, quarters, years] = fixtureEl.querySelectorAll('div')
      const cellFor = (element, date) => element.querySelector(`[data-coreui-date="${date.toDateString()}"]`)
      const limits = { calendarDate: new Date(2026, 7, 1), maxDate: new Date(2026, 8, 5), minDate: new Date(2026, 7, 12) }

      const august = [[new Date(2026, 7, 1), new Date(2026, 7, 31)]]
      const thirdQuarter = [[new Date(2026, 6, 1), new Date(2026, 8, 30)]]

      new Calendar(weeks, { // eslint-disable-line no-new
        ...limits,
        disabledDates: [[new Date(2026, 7, 10), new Date(2026, 7, 16)]],
        firstDayOfWeek: 1,
        selectionType: 'week'
      })
      new Calendar(months, { ...limits, disabledDates: august, selectionType: 'month' }) // eslint-disable-line no-new
      new Calendar(quarters, { ...limits, disabledDates: thirdQuarter, selectionType: 'quarter' }) // eslint-disable-line no-new
      new Calendar(years, { // eslint-disable-line no-new
        ...limits,
        disabledDates: [new Date(2027, 0, 1)],
        maxDate: new Date(2027, 0, 1),
        selectionType: 'year'
      })

      expect(cellFor(weeks, new Date(2026, 7, 3)).closest('tr').hasAttribute('tabindex')).toBeFalse()
      expect(cellFor(weeks, new Date(2026, 7, 10)).closest('tr').hasAttribute('tabindex')).toBeTrue()
      expect(cellFor(weeks, new Date(2026, 7, 10)).closest('tr').getAttribute('aria-disabled')).toEqual('true')
      expect(cellFor(months, new Date(2026, 6, 1)).hasAttribute('tabindex')).toBeFalse()
      expect(cellFor(months, new Date(2026, 7, 1)).hasAttribute('tabindex')).toBeTrue()
      expect(cellFor(months, new Date(2026, 7, 1)).getAttribute('aria-disabled')).toEqual('true')
      expect(cellFor(months, new Date(2026, 9, 1)).hasAttribute('tabindex')).toBeFalse()
      expect(cellFor(quarters, new Date(2026, 3, 1)).hasAttribute('tabindex')).toBeFalse()
      expect(cellFor(quarters, new Date(2026, 6, 1)).hasAttribute('tabindex')).toBeTrue()
      expect(cellFor(quarters, new Date(2026, 6, 1)).getAttribute('aria-disabled')).toEqual('true')
      expect(cellFor(years, new Date(2025, 0, 1)).hasAttribute('tabindex')).toBeFalse()
      expect(cellFor(years, new Date(2027, 0, 1)).hasAttribute('tabindex')).toBeTrue()
      expect(cellFor(years, new Date(2027, 0, 1)).getAttribute('aria-disabled')).toEqual('true')
      expect(cellFor(years, new Date(2028, 0, 1)).hasAttribute('tabindex')).toBeFalse()
    })

    it('should apply range class for dates in range', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1),
        range: true,
        startDate: new Date(2023, 5, 10),
        endDate: new Date(2023, 5, 20)
      })

      calendar._updateClassNamesAndAriaLabels()
      const rangeCells = div.querySelectorAll('.calendar-cell.range')
      expect(rangeCells.length).toBeGreaterThan(0)
    })

    it('should apply range-hover class when hovering in range mode', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1),
        range: true,
        startDate: new Date(2023, 5, 10),
        selectEndDate: true
      })

      calendar._hoverDate = new Date(2023, 5, 20)
      calendar._updateClassNamesAndAriaLabels()
      const rangeHoverCells = div.querySelectorAll('.calendar-cell.range-hover')
      expect(rangeHoverCells.length).toBeGreaterThan(0)
    })

    it('should apply range-hover class for month selection with hover', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'month',
        calendarDate: new Date(2023, 0, 1),
        range: true,
        startDate: new Date(2023, 2, 1),
        selectEndDate: true
      })

      calendar._hoverDate = new Date(2023, 8, 1)
      calendar._updateClassNamesAndAriaLabels()
      const rangeHoverCells = div.querySelectorAll('.calendar-cell.range-hover')
      expect(rangeHoverCells.length).toBeGreaterThan(0)
    })

    it('should apply range-hover class for quarter selection with hover', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'quarter',
        calendarDate: new Date(2023, 0, 1),
        range: true,
        startDate: new Date(2023, 0, 1),
        selectEndDate: true
      })

      calendar._hoverDate = new Date(2023, 9, 1)
      calendar._updateClassNamesAndAriaLabels()
      const rangeHoverCells = div.querySelectorAll('.calendar-cell.range-hover')
      expect(rangeHoverCells.length).toBeGreaterThan(0)
    })

    it('should preview and pick a range up to a month that starts on a disabled day', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const picked = []
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 0, 1),
        disabledDates: date => date.getDay() === 0 || date.getDay() === 6,
        locale: 'en-US',
        range: true,
        selectEndDate: true,
        selectionType: 'month',
        startDate: new Date(2026, 8, 1)
      })
      div.addEventListener('endDateChange.coreui.calendar', event => picked.push(event.dateObject))

      const november = div.querySelector(`[data-coreui-date="${new Date(2026, 10, 1).toDateString()}"]`)
      november.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(november.classList.contains('range-hover')).toBeTrue()

      november.click()

      expect(picked).toEqual([new Date(2026, 10, 1)])
    })

    it('should pick the start of a range of months that spans disabled days', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const picked = []
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 0, 1),
        disabledDates: date => date.getDay() === 0 || date.getDay() === 6,
        endDate: new Date(2026, 10, 1),
        locale: 'en-US',
        range: true,
        selectionType: 'month'
      })
      div.addEventListener('startDateChange.coreui.calendar', event => picked.push(event.dateObject))

      div.querySelector(`[data-coreui-date="${new Date(2026, 8, 1).toDateString()}"]`).click()
      div.querySelector(`[data-coreui-date="${new Date(2026, 10, 1).toDateString()}"]`).click()

      expect(picked).toEqual([new Date(2026, 8, 1)])
    })

    it('should not preview a day range on the month cells', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 0, 1),
        range: true,
        startDate: new Date(2023, 0, 10),
        selectEndDate: true
      })

      div.querySelector('.btn-month').click()
      div.querySelector(`[data-coreui-date="${new Date(2023, 5, 1).toDateString()}"]`)
        .dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(div.querySelectorAll('.calendar-cell.range-hover').length).toEqual(0)
    })

    it('should apply range-hover class for year selection with hover', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'year',
        calendarDate: new Date(2023, 0, 1),
        range: true,
        startDate: new Date(2020, 0, 1),
        selectEndDate: true
      })

      calendar._hoverDate = new Date(2025, 0, 1)
      calendar._updateClassNamesAndAriaLabels()
      const rangeHoverCells = div.querySelectorAll('.calendar-cell.range-hover')
      expect(rangeHoverCells.length).toBeGreaterThan(0)
    })

    it('should apply range-hover class only to rows inside the hovered range in week selection mode', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1),
        range: true,
        selectionType: 'week',
        selectEndDate: true
      })

      const rows = div.querySelectorAll('.calendar-row')
      const rowDate = row => new Date(row.querySelector('.calendar-cell').dataset.coreuiDate)
      calendar._startDate = rowDate(rows[1])
      calendar._hoverDate = rowDate(rows[2])
      calendar._updateClassNamesAndAriaLabels()

      const rangeHoverRows = div.querySelectorAll('.calendar-row.range-hover')
      expect(rangeHoverRows.length).toBe(2)
      expect(rows[1].classList).toContain('range-hover')
      expect(rows[2].classList).toContain('range-hover')
      expect(rows[3].classList).not.toContain('range-hover')
    })

    it('should not apply range-hover class next to the end while no anchor is set (selectEndDate false)', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1),
        range: true,
        endDate: new Date(2023, 5, 25),
        selectEndDate: false
      })

      calendar._hoverDate = new Date(2023, 5, 10)
      calendar._updateClassNamesAndAriaLabels()
      const rangeHoverCells = div.querySelectorAll('.calendar-cell.range-hover')
      expect(rangeHoverCells.length).toEqual(0)
    })
  })

  describe('_cellDayAttributes', () => {
    it('should mark today with "today" class', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)
      const today = new Date()
      const attrs = calendar._cellDayAttributes(today, 'current')

      expect(attrs.className).toContain('today')
    })

    it('should mark today only in its own month, for the renderer as well', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)
      const attrs = calendar._cellDayAttributes(new Date(), 'next')

      expect(attrs.className).not.toContain('today')
      expect(attrs.meta.isToday).toBeFalse()
    })

    for (const selectionType of ['day', 'week']) {
      it(`should mark one cell as today when today also fills the next calendar in ${selectionType} selection`, () => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date(2026, 8, 30))
        onTestFinished(() => vi.useRealTimers())
        fixtureEl.innerHTML = '<div></div>'

        const div = fixtureEl.querySelector('div')
        const metas = []
        const calendar = new Calendar(div, {
          calendarDate: new Date(2026, 8, 1),
          calendars: 2,
          firstDayOfWeek: 1,
          renderDayCell(date, meta) {
            if (date.toDateString() === new Date(2026, 8, 30).toDateString()) {
              metas.push(meta)
            }

            return String(date.getDate())
          },
          selectionType
        })

        expect(calendar._view).toBe('days')
        expect(metas.map(({ isInCurrentMonth, isToday }) => ({ isInCurrentMonth, isToday }))).toEqual([
          { isInCurrentMonth: true, isToday: true },
          { isInCurrentMonth: false, isToday: false }
        ])
        expect(metas[1]).toEqual(jasmine.objectContaining({ isDisabled: selectionType === 'day', isInRange: false, isSelected: false }))
        expect(div.querySelectorAll('[aria-current="date"]')).toHaveSize(1)
        expect(div.querySelectorAll('.calendar-cell.today')).toHaveSize(1)
      })
    }

    for (const [selectionType, selectAdjacentDays, adjacentInRange] of [['day', false, false], ['day', true, true], ['week', false, true]]) {
      it(`should give a renderer isInRange where the range is drawn in ${selectionType} selection${selectAdjacentDays ? ' with selectAdjacentDays' : ''}`, () => {
        fixtureEl.innerHTML = '<div></div>'

        const div = fixtureEl.querySelector('div')
        const metas = []
        const calendar = new Calendar(div, {
          calendarDate: new Date(2026, 8, 1),
          calendars: 2,
          endDate: new Date(2026, 9, 12),
          firstDayOfWeek: 1,
          range: true,
          renderDayCell(date, meta) {
            if (date.toDateString() === new Date(2026, 9, 1).toDateString()) {
              metas.push(meta)
            }

            return String(date.getDate())
          },
          selectAdjacentDays,
          selectionType,
          startDate: new Date(2026, 8, 21)
        })
        const adjacent = div.querySelector(`td.next[data-coreui-date="${new Date(2026, 9, 1).toDateString()}"]`)

        expect(calendar._view).toBe('days')
        expect(metas.map(({ isInCurrentMonth, isInRange }) => ({ isInCurrentMonth, isInRange }))).toEqual([
          { isInCurrentMonth: false, isInRange: adjacentInRange },
          { isInCurrentMonth: true, isInRange: true }
        ])
        expect(adjacent.classList.contains('range') || adjacent.closest('tr').classList.contains('range')).toBe(adjacentInRange)
      })
    }

    it('should mark the days of an adjacent month as disabled only when they cannot be picked', () => {
      fixtureEl.innerHTML = '<div id="day"></div><div id="adjacent"></div><div id="week"></div>'

      const adjacentDay = id => fixtureEl.querySelector(`#${id} td.next`)
      const calendars = [
        new Calendar(fixtureEl.querySelector('#day'), { calendarDate: new Date(2026, 8, 1) }),
        new Calendar(fixtureEl.querySelector('#adjacent'), { calendarDate: new Date(2026, 8, 1), selectAdjacentDays: true }),
        new Calendar(fixtureEl.querySelector('#week'), { calendarDate: new Date(2026, 8, 1), selectionType: 'week' })
      ]

      expect(calendars.map(calendar => calendar._view)).toEqual(['days', 'days', 'days'])
      expect(adjacentDay('day').getAttribute('aria-disabled')).toEqual('true')
      expect(adjacentDay('adjacent').hasAttribute('aria-disabled')).toBeFalse()
      expect(adjacentDay('week').hasAttribute('aria-disabled')).toBeFalse()
    })

    it('should treat the adjacent copy of a date as disabled filler and keep the date pickable in its own panel', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const metas = new Map()
      const calendar = new Calendar(div, {
        calendarDate: new Date(2026, 8, 1),
        calendars: 2,
        endDate: new Date(2026, 9, 3),
        range: true,
        renderDayCell(date, { isDisabled, isInCurrentMonth, isSelected }) {
          if (date.toDateString() === new Date(2026, 9, 1).toDateString()) {
            metas.set(isInCurrentMonth, { isDisabled, isSelected })
          }

          return String(date.getDate())
        },
        startDate: new Date(2026, 9, 1)
      })
      const [filler, own] = div.querySelectorAll(`[data-coreui-date="${new Date(2026, 9, 1).toDateString()}"]`)

      expect(calendar._view).toBe('days')
      expect(filler.classList.contains('next')).toBeTrue()
      expect(filler.getAttribute('aria-disabled')).toEqual('true')
      expect(filler.hasAttribute('aria-selected')).toBeFalse()
      expect(own.hasAttribute('aria-disabled')).toBeFalse()
      expect(own.getAttribute('aria-selected')).toEqual('true')
      expect(own.hasAttribute('data-coreui-selectable')).toBeTrue()
      expect(metas.get(false)).toEqual({ isDisabled: true, isSelected: false })
      expect(metas.get(true)).toEqual({ isDisabled: false, isSelected: true })
    })

    it('should leave the empty cells of hidden adjacent days without aria-disabled', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), showAdjacentDays: false })
      const empty = div.querySelectorAll('td[role="gridcell"]:not([data-coreui-date])')

      expect(calendar._view).toBe('days')
      expect(empty.length).toBeGreaterThan(0)
      expect([...empty].filter(cell => cell.hasAttribute('aria-disabled'))).toHaveSize(0)
    })

    it('should mark every pickable day of a range as selected and the grid as multiselectable', () => {
      fixtureEl.innerHTML = '<div id="range"></div><div id="single"></div>'
      const ends = new Set()

      new Calendar(fixtureEl.querySelector('#range'), { // eslint-disable-line no-new
        calendarDate: new Date(2026, 7, 1),
        disabledDates: [new Date(2026, 7, 12)],
        endDate: new Date(2026, 7, 14),
        range: true,
        renderDayCell(date, { isSelected }) {
          if (isSelected) {
            ends.add(date.getDate())
          }

          return String(date.getDate())
        },
        startDate: new Date(2026, 7, 10)
      })
      new Calendar(fixtureEl.querySelector('#single'), { // eslint-disable-line no-new
        calendarDate: new Date(2026, 7, 1),
        endDate: new Date(2026, 7, 14),
        startDate: new Date(2026, 7, 10)
      })

      expect(fixtureEl.querySelector('#range table').getAttribute('aria-multiselectable')).toEqual('true')
      expect(fixtureEl.querySelector('#single table').hasAttribute('aria-multiselectable')).toBeFalse()
      expect(selectedDays('#range td')).toEqual([10, 11, 13, 14])
      expect(selectedDays('#single td')).toEqual([10, 14])
      expect([...ends]).toEqual([10, 14])
    })

    it('should mark the pickable days of adjacent months inside a range as selected', () => {
      fixtureEl.innerHTML = '<div id="pickable"></div><div id="filler"></div>'
      const config = {
        calendarDate: new Date(2026, 7, 1),
        endDate: new Date(2026, 8, 3),
        firstDayOfWeek: 1,
        range: true,
        startDate: new Date(2026, 7, 28)
      }

      new Calendar(fixtureEl.querySelector('#pickable'), { ...config, selectAdjacentDays: true }) // eslint-disable-line no-new
      new Calendar(fixtureEl.querySelector('#filler'), config) // eslint-disable-line no-new

      expect(selectedDays('#pickable td')).toEqual([28, 29, 30, 31, 1, 2, 3])
      expect(selectedDays('#filler td')).toEqual([28, 29, 30, 31])
    })

    it('should paint the range and its preview on the pickable days of adjacent months', () => {
      fixtureEl.innerHTML = '<div id="pickable"></div><div id="filler"></div>'
      const config = {
        calendarDate: new Date(2026, 7, 1),
        firstDayOfWeek: 1,
        range: true,
        selectEndDate: true,
        startDate: new Date(2026, 7, 28)
      }
      const days = selector => [...fixtureEl.querySelectorAll(selector)].map(cell => new Date(cell.dataset.coreuiDate).getDate())

      new Calendar(fixtureEl.querySelector('#pickable'), { ...config, endDate: new Date(2026, 8, 3), selectAdjacentDays: true }) // eslint-disable-line no-new
      new Calendar(fixtureEl.querySelector('#filler'), { ...config, endDate: new Date(2026, 8, 3) }) // eslint-disable-line no-new

      expect(days('#pickable td.range')).toEqual([28, 29, 30, 31, 1, 2, 3])
      expect(days('#filler td.range')).toEqual([28, 29, 30, 31])

      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { ...config, selectAdjacentDays: true }) // eslint-disable-line no-new
      div.querySelector(`td.next[data-coreui-date="${new Date(2026, 8, 2).toDateString()}"]`)
        .dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(days('td.range-hover')).toEqual([28, 29, 30, 31, 1, 2])

      fixtureEl.innerHTML = '<div></div>'
      const filler = fixtureEl.querySelector('div')
      new Calendar(filler, { ...config, calendars: 2 }) // eslint-disable-line no-new
      filler.querySelector(`td.current[data-coreui-date="${new Date(2026, 8, 2).toDateString()}"]`)
        .dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: filler }))

      expect(days('td.range-hover')).toEqual([28, 29, 30, 31, 1, 2])
      expect(days('td.range-hover:is(.previous, .next)')).toEqual([])
    })

    it('should keep the preview of a range visual', () => {
      fixtureEl.innerHTML = '<div></div>'

      const calendar = new Calendar(fixtureEl.querySelector('div'), {
        calendarDate: new Date(2026, 7, 1),
        range: true,
        selectEndDate: true,
        startDate: new Date(2026, 7, 10)
      })

      calendar._hoverDate = new Date(2026, 7, 14)
      calendar._updateClassNamesAndAriaLabels()

      expect(fixtureEl.querySelectorAll('.calendar-cell.range-hover')).toHaveSize(5)
      expect(selectedDays('td')).toEqual([10])
    })

    it('should mark only the ends of a range in a view that navigates', () => {
      fixtureEl.innerHTML = '<div></div>'

      const calendar = new Calendar(fixtureEl.querySelector('div'), {
        calendarDate: new Date(2024, 1, 1),
        endDate: new Date(2026, 5, 5),
        range: true,
        startDate: new Date(2024, 1, 10)
      })
      const selected = () => [...fixtureEl.querySelectorAll('td[aria-selected="true"]')].map(cell => new Date(cell.dataset.coreuiDate))

      fixtureEl.querySelector('.btn-month').click()

      expect(calendar._view).toEqual('months')
      expect(fixtureEl.querySelector('table').hasAttribute('aria-multiselectable')).toBeFalse()
      expect(selected().map(date => date.getMonth())).toEqual([1])

      fixtureEl.querySelector('.btn-year').click()

      expect(calendar._view).toEqual('years')
      expect(fixtureEl.querySelector('table').hasAttribute('aria-multiselectable')).toBeFalse()
      expect(selected().map(date => date.getFullYear())).toEqual([2024, 2026])
    })

    it('should mark every week row and period of a range as selected, except the ones that cannot be picked', () => {
      fixtureEl.innerHTML = '<div id="weeks"></div><div id="months"></div><div id="quarters"></div><div id="years"></div>'
      const periods = id => [...fixtureEl.querySelectorAll(`${id} td[aria-selected="true"]`)].map(cell => new Date(cell.dataset.coreuiDate))

      new Calendar(fixtureEl.querySelector('#weeks'), { // eslint-disable-line no-new
        calendarDate: new Date(2026, 7, 1),
        disabledDates: [[new Date(2026, 7, 17), new Date(2026, 7, 23)]],
        endDate: new Date(2026, 7, 26),
        firstDayOfWeek: 1,
        range: true,
        selectionType: 'week',
        startDate: new Date(2026, 7, 5)
      })
      new Calendar(fixtureEl.querySelector('#months'), { // eslint-disable-line no-new
        calendarDate: new Date(2026, 0, 1),
        disabledDates: date => date.getMonth() === 3,
        endDate: new Date(2026, 5, 1),
        range: true,
        selectionType: 'month',
        startDate: new Date(2026, 1, 1)
      })
      new Calendar(fixtureEl.querySelector('#quarters'), { // eslint-disable-line no-new
        calendarDate: new Date(2026, 0, 1),
        disabledDates: date => date.getMonth() > 2 && date.getMonth() < 6,
        endDate: new Date(2026, 9, 1),
        range: true,
        selectionType: 'quarter',
        startDate: new Date(2026, 0, 1)
      })
      new Calendar(fixtureEl.querySelector('#years'), { // eslint-disable-line no-new
        calendarDate: new Date(2026, 0, 1),
        disabledDates: date => date.getFullYear() === 2025,
        endDate: new Date(2027, 0, 1),
        range: true,
        selectionType: 'year',
        startDate: new Date(2024, 0, 1)
      })

      expect([...fixtureEl.querySelectorAll('#weeks tr[aria-selected="true"]')]
        .map(row => new Date(row.querySelector('td').dataset.coreuiDate).getDate())).toEqual([3, 10, 24])
      expect(periods('#months').map(date => date.getMonth())).toEqual([1, 2, 4, 5])
      expect(periods('#quarters').map(date => date.getMonth())).toEqual([0, 6, 9])
      expect(periods('#years').map(date => date.getFullYear())).toEqual([2024, 2026, 2027])
    })

    it('should describe the week row in the meta of its days in week selection', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 8, 30))
      onTestFinished(() => vi.useRealTimers())
      fixtureEl.innerHTML = '<div></div>'
      const metas = new Map()

      new Calendar(fixtureEl.querySelector('div'), { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 1),
        disabledDates: [new Date(2026, 8, 16), [new Date(2026, 8, 21), new Date(2026, 8, 27)]],
        endDate: new Date(2026, 9, 5),
        firstDayOfWeek: 1,
        range: true,
        renderDayCell(date, meta) {
          metas.set(date.toDateString(), meta)
          return String(date.getDate())
        },
        selectionType: 'week',
        startDate: new Date(2026, 8, 9)
      })

      const rows = [...fixtureEl.querySelectorAll('tbody tr')].map(row => {
        const days = [...row.querySelectorAll('td')].map(cell => metas.get(cell.dataset.coreuiDate))
        return ['isSelected', 'isInRange', 'isDisabled'].map(key => days.map(meta => Number(meta[key])).join('')).join(' ')
      })

      expect(rows).toEqual([
        '0000000 0000000 0000000',
        '1111111 1111111 0000000',
        '0000000 1111111 0000000',
        '0000000 1111111 1111111',
        '0000000 1111111 0000000',
        '1111111 1111111 0000000'
      ])
      expect(metas.get(new Date(2026, 9, 1).toDateString())).toEqual(jasmine.objectContaining({ isInCurrentMonth: false, isInRange: true }))
      expect([...metas].filter(([, meta]) => meta.isToday).map(([date]) => date)).toEqual([new Date(2026, 8, 30).toDateString()])
    })

    it('should leave a week row with no day of the month plain', () => {
      fixtureEl.innerHTML = '<div></div>'

      new Calendar(fixtureEl.querySelector('div'), { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 1),
        endDate: new Date(2026, 9, 5),
        firstDayOfWeek: 1,
        range: true,
        selectionType: 'week',
        showAdjacentDays: false,
        startDate: new Date(2026, 7, 31)
      })

      const last = [...fixtureEl.querySelectorAll('tbody tr')].at(-1)

      expect(last.querySelectorAll('td[data-coreui-date]')).toHaveSize(0)
      expect(last.className).toEqual('calendar-row')
      expect(last.hasAttribute('aria-selected')).toBeFalse()
    })

    it('should not mark as selectable non-day selectionType in days view', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { selectionType: 'week' })
      const date = new Date(2023, 5, 15)
      const attrs = calendar._cellDayAttributes(date, 'current')

      expect(attrs.selectable).toBeFalse()
    })

    it('should mark as selectable clickable day in current month', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'day',
        calendarDate: new Date(2023, 5, 1)
      })
      const date = new Date(2023, 5, 15)
      const attrs = calendar._cellDayAttributes(date, 'current')

      expect(attrs.selectable).toBeTrue()
    })

    it('should not mark as selectable disabled dates', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'day',
        calendarDate: new Date(2023, 5, 1),
        disabledDates: [new Date(2023, 5, 15)]
      })
      const date = new Date(2023, 5, 15)
      const attrs = calendar._cellDayAttributes(date, 'current')

      expect(attrs.selectable).toBeFalse()
      expect(attrs.className).toContain('disabled')
    })

    it('should mark as selectable adjacent days when selectAdjacentDays is true', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'day',
        calendarDate: new Date(2023, 5, 1),
        selectAdjacentDays: true
      })
      const date = new Date(2023, 4, 31) // previous month
      const attrs = calendar._cellDayAttributes(date, 'previous')

      expect(attrs.selectable).toBeTrue()
    })

    it('should not mark as selectable adjacent days when selectAdjacentDays is false', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'day',
        calendarDate: new Date(2023, 5, 1),
        selectAdjacentDays: false
      })
      const date = new Date(2023, 4, 31) // previous month
      const attrs = calendar._cellDayAttributes(date, 'previous')

      expect(attrs.selectable).toBeFalse()
    })

    it('should include meta information', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'day',
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 15)
      })
      const date = new Date(2023, 5, 15)
      const attrs = calendar._cellDayAttributes(date, 'current')

      expect(attrs.meta).toBeDefined()
      expect(attrs.meta.isSelected).toBeTrue()
      expect(attrs.meta.isInCurrentMonth).toBeTrue()
    })
  })

  describe('_cellPeriodAttributes with months', () => {
    it('should mark as selectable enabled months', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { selectionType: 'month' })
      const date = new Date(2023, 5, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.selectable).toBeTrue()
    })

    it('should not mark as selectable disabled months', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'month',
        minDate: new Date(2023, 6, 1)
      })
      const date = new Date(2023, 3, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.selectable).toBeFalse()
      expect(attrs.className).toContain('disabled')
    })

    it('should mark selected month', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'month',
        startDate: new Date(2023, 5, 1)
      })
      const date = new Date(2023, 5, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.ariaSelected).toBeTrue()
      expect(attrs.className).toContain('selected')
    })

    it('should include range class for months in range', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'month',
        range: true,
        startDate: new Date(2023, 2, 1),
        endDate: new Date(2023, 8, 1)
      })
      const date = new Date(2023, 5, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.className).toContain('range')
    })

    it('should include meta information', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'month',
        startDate: new Date(2023, 5, 1)
      })
      const date = new Date(2023, 5, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.meta).toBeDefined()
      expect(attrs.meta.isSelected).toBeTrue()
    })
  })

  describe('_cellPeriodAttributes with quarters', () => {
    it('should mark as selectable enabled quarters', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { selectionType: 'quarter' })
      const date = new Date(2023, 0, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.selectable).toBeTrue()
    })

    it('should not mark as selectable disabled quarters', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'quarter',
        minDate: new Date(2023, 6, 1)
      })
      const date = new Date(2023, 0, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.selectable).toBeFalse()
      expect(attrs.className).toContain('disabled')
    })

    it('should mark selected quarter', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'quarter',
        startDate: new Date(2023, 3, 1)
      })
      const date = new Date(2023, 3, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.ariaSelected).toBeTrue()
      expect(attrs.className).toContain('selected')
    })

    it('should include range class for quarters in range', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'quarter',
        range: true,
        startDate: new Date(2023, 0, 1),
        endDate: new Date(2023, 9, 1)
      })
      const date = new Date(2023, 3, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.className).toContain('range')
    })

    it('should include meta information', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'quarter',
        startDate: new Date(2023, 3, 1)
      })
      const date = new Date(2023, 3, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.meta).toBeDefined()
      expect(attrs.meta.isSelected).toBeTrue()
    })
  })

  describe('_cellPeriodAttributes with years', () => {
    it('should mark as selectable enabled years', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { selectionType: 'year' })
      const date = new Date(2023, 0, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.selectable).toBeTrue()
    })

    it('should not mark as selectable disabled years', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'year',
        minDate: new Date(2025, 0, 1)
      })
      const date = new Date(2023, 0, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.selectable).toBeFalse()
      expect(attrs.className).toContain('disabled')
    })

    it('should mark selected year', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'year',
        startDate: new Date(2023, 0, 1)
      })
      const date = new Date(2023, 0, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.ariaSelected).toBeTrue()
      expect(attrs.className).toContain('selected')
    })

    it('should include range class for years in range', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'year',
        range: true,
        startDate: new Date(2020, 0, 1),
        endDate: new Date(2025, 0, 1)
      })
      const date = new Date(2023, 0, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.className).toContain('range')
    })

    it('should include meta information', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'year',
        startDate: new Date(2023, 0, 1)
      })
      const date = new Date(2023, 0, 1)
      const attrs = calendar._cellPeriodAttributes(date)

      expect(attrs.meta).toBeDefined()
      expect(attrs.meta.isSelected).toBeTrue()
    })
  })

  describe('_rowWeekAttributes', () => {
    it('should not mark a row as selectable when selectionType is not week', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { selectionType: 'day' })
      const date = new Date(2023, 5, 5)
      const attrs = calendar._rowWeekAttributes(date)

      expect(attrs.selectable).toBeFalse()
      expect(attrs.ariaSelected).toBeFalse()
    })

    it('should mark as selectable enabled weeks when selectionType is week', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { selectionType: 'week' })
      const date = new Date(2023, 5, 5)
      const attrs = calendar._rowWeekAttributes(date)

      expect(attrs.selectable).toBeTrue()
    })

    it('should not mark as selectable disabled weeks', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'week',
        minDate: new Date(2023, 5, 10)
      })
      const date = new Date(2023, 5, 1)
      const attrs = calendar._rowWeekAttributes(date)

      expect(attrs.selectable).toBeFalse()
      expect(attrs.className).toContain('disabled')
    })

    it('should mark selected week', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'week',
        startDate: new Date(2023, 5, 5)
      })
      const date = new Date(2023, 5, 5)
      const attrs = calendar._rowWeekAttributes(date)

      expect(attrs.ariaSelected).toBeTrue()
      expect(attrs.className).toContain('selected')
    })

    it('should apply range class for weeks in range', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'week',
        range: true,
        startDate: new Date(2023, 5, 1),
        endDate: new Date(2023, 5, 20)
      })
      const date = new Date(2023, 5, 10)
      const attrs = calendar._rowWeekAttributes(date)

      expect(attrs.className).toContain('range')
    })

    it('should apply range-hover for week rows when hovering', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'week',
        range: true,
        startDate: new Date(2023, 5, 1),
        selectEndDate: true
      })

      calendar._hoverDate = new Date(2023, 5, 20)
      const date = new Date(2023, 5, 10)
      const attrs = calendar._rowWeekAttributes(date)

      expect(attrs.className).toContain('range-hover')
    })
  })

  describe('events', () => {
    it('should emit `calendarDateChange.coreui.calendar` when the calendar date changes', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)
      const listener = jasmine.createSpy('listener')

      div.addEventListener('calendarDateChange.coreui.calendar', listener)
      // For example, go to next month
      calendar._modifyCalendarDate(0, 1)

      expect(listener).toHaveBeenCalled()
    })

    it('should not emit `calendarDateChange.coreui.calendar` when a date is picked', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 7, 1), calendars: 2 }) // eslint-disable-line no-new
      const listener = jasmine.createSpy('listener')
      const [first, second] = div.querySelectorAll('.calendar')
      const enter = createEvent('keydown')
      enter.key = 'Enter'
      const space = createEvent('keydown')
      space.key = ' '
      Object.defineProperty(space, 'code', { value: 'Space' })

      div.addEventListener('calendarDateChange.coreui.calendar', listener)
      first.querySelector('.calendar-cell[data-coreui-selectable]').click()
      second.querySelector('.calendar-cell[data-coreui-selectable]').click()
      div.querySelector('.calendar-cell[data-coreui-selectable]').dispatchEvent(enter)
      div.querySelector('.calendar-cell[data-coreui-selectable]').dispatchEvent(space)

      expect(listener).not.toHaveBeenCalled()
    })

    it('should emit `startDateChange.coreui.calendar` when the start date is set', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)
      const listener = jasmine.createSpy('listener')

      div.addEventListener('startDateChange.coreui.calendar', listener)
      calendar._setStartDate(new Date())

      expect(listener).toHaveBeenCalled()
    })

    it('should report both ends once a range is picked, the start first, with the whole range written', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const events = []
      const calendar = new Calendar(div, {
        calendarDate: new Date(2026, 9, 1), endDate: new Date(2026, 9, 20), range: true, startDate: new Date(2026, 9, 10)
      })
      div.addEventListener('startDateChange.coreui.calendar', event => events.push(['start', event.dateObject, calendar._endDate]))
      div.addEventListener('endDateChange.coreui.calendar', event => events.push(['end', event.dateObject]))

      const cell = day => div.querySelector(`td.current[data-coreui-date="${new Date(2026, 9, day).toDateString()}"]`)
      cell(5).click()
      cell(20).click()

      expect(events).toEqual([['start', new Date(2026, 9, 5), new Date(2026, 9, 20)], ['end', new Date(2026, 9, 20)]])
    })

    it('should report nothing for the first date of a range and both ends for the second', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const events = []
      new Calendar(div, { calendarDate: new Date(2026, 9, 1), range: true }) // eslint-disable-line no-new
      div.addEventListener('startDateChange.coreui.calendar', event => events.push(['start', event.dateObject]))
      div.addEventListener('endDateChange.coreui.calendar', event => events.push(['end', event.dateObject]))

      const cell = day => div.querySelector(`td.current[data-coreui-date="${new Date(2026, 9, day).toDateString()}"]`)
      cell(10).click()

      expect(events).toEqual([])

      cell(5).click()

      expect(events).toEqual([['start', new Date(2026, 9, 5)], ['end', new Date(2026, 9, 10)]])
    })

    it('should report nothing for a first date picked while the range it replaces crosses a disabled day', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const events = []
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 9, 1), disabledDates: [new Date(2026, 9, 15)], endDate: new Date(2026, 9, 20), range: true
      })
      div.addEventListener('startDateChange.coreui.calendar', event => events.push(['start', event.dateObject]))
      div.addEventListener('endDateChange.coreui.calendar', event => events.push(['end', event.dateObject]))

      div.querySelector(`td.current[data-coreui-date="${new Date(2026, 9, 10).toDateString()}"]`).click()

      expect(events).toEqual([])
    })

    it('should keep a range whose end has a time of day when the day after the end is disabled', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const events = []
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 6, 1), disabledDates: [new Date(2026, 6, 4)], endDate: new Date(2026, 6, 3, 18), range: true
      })
      div.addEventListener('startDateChange.coreui.calendar', event => events.push(['start', event.dateObject]))
      div.addEventListener('endDateChange.coreui.calendar', event => events.push(['end', event.dateObject]))

      div.querySelector(`td.current[data-coreui-date="${new Date(2026, 6, 1).toDateString()}"]`).click()
      div.querySelector(`td.current[data-coreui-date="${new Date(2026, 6, 3).toDateString()}"]`).click()

      expect(events).toEqual([['start', new Date(2026, 6, 1)], ['end', new Date(2026, 6, 3, 18)]])
    })

    it('should report a day picked again', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const picked = []
      new Calendar(div, { calendarDate: new Date(2026, 9, 1), startDate: new Date(2026, 9, 10) }) // eslint-disable-line no-new
      div.addEventListener('startDateChange.coreui.calendar', event => picked.push(event.dateObject))

      div.querySelector(`td.current[data-coreui-date="${new Date(2026, 9, 10).toDateString()}"]`).click()

      expect(picked).toEqual([new Date(2026, 9, 10)])
    })

    it('should emit `calendarViewChange.coreui.calendar` when view changes', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)
      const listener = jasmine.createSpy('listener')

      div.addEventListener('calendarViewChange.coreui.calendar', listener)
      calendar._setCalendarView('months', 'navigation')

      expect(listener).toHaveBeenCalled()
    })

    it('should emit `selectEndChange.coreui.calendar` when selectEndDate changes', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { range: true })
      const listener = jasmine.createSpy('listener')

      div.addEventListener('selectEndChange.coreui.calendar', listener)
      calendar._setSelectEndDate(true)

      expect(listener).toHaveBeenCalled()
    })

    it('should emit `calendarMouseleave.coreui.calendar` when mouse leaves table', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Calendar(div) // eslint-disable-line no-new
        const listener = jasmine.createSpy('listener')

        div.addEventListener('calendarMouseleave.coreui.calendar', listener)

        setTimeout(() => {
          const table = div.querySelector('table')
          if (table) {
            // Dispatch mouseout from table with relatedTarget outside the table
            // EventHandler converts mouseleave delegation to mouseout internally
            const mouseoutEvent = new MouseEvent('mouseout', {
              bubbles: true,
              relatedTarget: div
            })
            table.dispatchEvent(mouseoutEvent)
            expect(listener).toHaveBeenCalled()
          }

          resolve()
        }, 10)
      })
    })
  })

  describe('_modifyCalendarDate', () => {
    it('should modify calendar date by months', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })

      calendar._modifyCalendarDate(0, 2)
      expect(calendar._calendarDate.getMonth()).toEqual(7)
    })

    it('should modify calendar date by years', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })

      calendar._modifyCalendarDate(2, 0)
      expect(calendar._calendarDate.getFullYear()).toEqual(2025)
    })

    it('should call callback after modifying date', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })
      const callback = jasmine.createSpy('callback')

      calendar._modifyCalendarDate(0, 1, callback)

      expect(callback).toHaveBeenCalled()
    })
  })

  describe('_handleCalendarClick', () => {
    it('should not pick a date that cannot be picked when it is clicked or activated with Enter or Space', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendarDate: new Date(2023, 5, 1),
        disabledDates: [new Date(2023, 5, 15)]
      })
      const picked = vi.fn()
      const cell = div.querySelector(`[data-coreui-date="${new Date(2023, 5, 15).toDateString()}"]`)

      div.addEventListener('startDateChange.coreui.calendar', picked)
      cell.click()
      cell.focus()
      cell.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))
      cell.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, code: 'Space', key: ' ' }))

      expect(picked).not.toHaveBeenCalled()
      expect(calendar._startDate).toBeNull()
      expect(cell.hasAttribute('aria-selected')).toBeFalse()
      expect(document.activeElement).toBe(cell)
    })

    it('should update calendar date when clicking a day in days view', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, {
          calendarDate: new Date(2023, 5, 1)
        })

        setTimeout(() => {
          const cell = div.querySelector('.calendar-cell[data-coreui-selectable]')
          if (cell) {
            cell.click()
            expect(calendar._startDate).not.toBeNull()
          }

          resolve()
        }, 10)
      })
    })
  })

  describe('_getDate', () => {
    it('should get date from cell data attribute', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })

      const cell = div.querySelector('.calendar-cell[data-coreui-selectable]')
      if (cell) {
        const date = calendar._getDate(cell)
        expect(date).toBeInstanceOf(Date)
      }
    })

    it('should get date from row first cell for week selection', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        selectionType: 'week',
        calendarDate: new Date(2023, 5, 1)
      })

      const row = div.querySelector('.calendar-row[data-coreui-selectable]')
      if (row) {
        const firstCell = row.querySelector('.calendar-cell')
        if (firstCell) {
          const date = calendar._getDate(firstCell)
          expect(date).toBeInstanceOf(Date)
        }
      }
    })
  })

  describe('weekday format', () => {
    it('should use string weekday format', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { weekdayFormat: 'narrow' }) // eslint-disable-line no-new

      const headers = div.querySelectorAll('thead th .calendar-header-cell-inner')
      expect(headers.length).toBeGreaterThan(0)
    })

    it('should use numeric weekday format (slice characters)', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { weekdayFormat: 3 }) // eslint-disable-line no-new

      const headers = div.querySelectorAll('thead th .calendar-header-cell-inner')
      expect(headers.length).toBeGreaterThan(0)
    })
  })

  describe('locale', () => {
    it('should render with specified locale', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { locale: 'de', calendarDate: new Date(2023, 0, 1) }) // eslint-disable-line no-new

      // Check that the month button text uses the German locale
      const btnMonth = div.querySelector('.btn-month')
      expect(btnMonth).not.toBeNull()
      expect(btnMonth.textContent.trim()).toEqual('Januar')
    })
  })

  describe('dispose', () => {
    it('should dispose Calendar instance', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)
      const spy = spyOn(EventHandler, 'off').and.callThrough()

      expect(calendar._element).toEqual(div)
      calendar.dispose()

      // Typically, you'd set `_element` to null after disposing
      expect(calendar._element).toBeNull()
      // Should remove all event handlers
      expect(spy.calls.count()).toBeGreaterThan(0)
    })

    it('should remove the panels it built', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendars: 2, showWeekNumber: true })

      calendar.dispose()

      expect(div.children).toHaveLength(0)
    })

    it('should follow its own options when built again after a dispose with others', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')

      new Calendar(div, { calendars: 2, selectionType: 'week', showWeekNumber: true }).dispose()
      new Calendar(div, { selectionType: 'day' }) // eslint-disable-line no-new

      expect(div.querySelectorAll('.calendar')).toHaveLength(1)
      expect(div.classList.contains('select-day')).toBeTrue()
      expect(div.classList.contains('select-week')).toBeFalse()
      expect(div.classList.contains('show-week-numbers')).toBeFalse()
    })

    it('should build one set of panels when re-initialised on the same element', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Calendar(div) // eslint-disable-line no-new
      new Calendar(div) // eslint-disable-line no-new

      expect(div.querySelectorAll('.calendar')).toHaveLength(1)
    })
  })

  describe('_updateCalendar', () => {
    it('should run the callback once the panels are rendered, before returning', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 5, 1) })

      div.querySelector('.btn-month').click()
      div.querySelector('.calendar-cell[data-coreui-selectable]').click()

      expect(calendar._view).toEqual('days')
      expect(document.activeElement).toEqual(div.querySelector('.calendar-cell[data-coreui-selectable]'))
    })
  })

  describe('jQueryInterface', () => {
    it('should create a calendar via jQueryInterface', () => {
      fixtureEl.innerHTML = '<div data-coreui-calendar></div>'
      const element = fixtureEl.querySelector('[data-coreui-calendar]')

      jQueryMock.fn.calendar = Calendar.jQueryInterface
      jQueryMock.elements = [element]
      jQueryMock.fn.calendar.call(jQueryMock)

      expect(Calendar.getInstance(element)).not.toBeNull()
    })

    it('should pass the arguments to the method', () => {
      fixtureEl.innerHTML = '<div data-coreui-calendar></div>'
      const element = fixtureEl.querySelector('[data-coreui-calendar]')

      jQueryMock.fn.calendar = Calendar.jQueryInterface
      jQueryMock.elements = [element]

      const instance = Calendar.getOrCreateInstance(element)
      const spy = spyOn(instance, 'setStartDate')

      jQueryMock.fn.calendar.call(jQueryMock, 'setStartDate', new Date(2026, 8, 15))

      expect(spy).toHaveBeenCalledWith(new Date(2026, 8, 15))
      instance.dispose()
    })

    it('should throw error on undefined method', () => {
      fixtureEl.innerHTML = '<div data-coreui-calendar></div>'
      const element = fixtureEl.querySelector('[data-coreui-calendar]')

      jQueryMock.fn.calendar = Calendar.jQueryInterface
      jQueryMock.elements = [element]

      expect(() => {
        jQueryMock.fn.calendar.call(jQueryMock, 'noMethod')
      }).toThrowError(TypeError, 'No method named "noMethod"')
    })
  })

  describe('getInstance', () => {
    it('should return calendar instance', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)

      expect(Calendar.getInstance(div)).toEqual(calendar)
      expect(Calendar.getInstance(div)).toBeInstanceOf(Calendar)
    })

    it('should return null when there is no calendar instance', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')

      expect(Calendar.getInstance(div)).toBeNull()
    })
  })

  describe('getOrCreateInstance', () => {
    it('should return calendar instance', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)

      expect(Calendar.getOrCreateInstance(div)).toEqual(calendar)
      expect(Calendar.getInstance(div)).toEqual(Calendar.getOrCreateInstance(div, {}))
      expect(Calendar.getOrCreateInstance(div)).toBeInstanceOf(Calendar)
    })

    it('should return new instance when there is no calendar instance', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      expect(Calendar.getInstance(div)).toBeNull()
      expect(Calendar.getOrCreateInstance(div)).toBeInstanceOf(Calendar)
    })

    it('should return new instance when there is no calendar instance with given configuration', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      expect(Calendar.getInstance(div)).toBeNull()
      const calendar = Calendar.getOrCreateInstance(div, {
        calendars: 3
      })
      expect(calendar).toBeInstanceOf(Calendar)
      expect(calendar._config.calendars).toEqual(3)
    })

    it('should return the same instance when exists, ignoring new configuration', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        calendars: 2
      })

      const calendar2 = Calendar.getOrCreateInstance(div, {
        calendars: 5
      })
      expect(calendar2).toEqual(calendar)
      // Original config is still used
      expect(calendar2._config.calendars).toEqual(2)
    })
  })

  describe('_classNames helper', () => {
    it('should join class names from truthy values', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div)

      const result = calendar._classNames({
        'class-a': true,
        'class-b': false,
        'class-c': true
      })

      expect(result).toContain('class-a')
      expect(result).not.toContain('class-b')
      expect(result).toContain('class-c')
    })
  })

  describe('date selection with startDate and endDate', () => {
    it('should initialize with startDate selected', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        startDate: new Date(2023, 5, 15)
      })

      const selectedCell = div.querySelector('.calendar-cell.selected')
      expect(selectedCell).not.toBeNull()
    })

    it('should initialize with range between startDate and endDate', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2023, 5, 1),
        range: true,
        startDate: new Date(2023, 5, 10),
        endDate: new Date(2023, 5, 20)
      })

      const rangeCells = div.querySelectorAll('.calendar-cell.range')
      expect(rangeCells.length).toBeGreaterThan(0)
    })
  })

  describe('first day of week', () => {
    it('should respect firstDayOfWeek configuration', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        firstDayOfWeek: 0, // Sunday
        calendarDate: new Date(2023, 5, 1)
      })

      // Should render without errors
      expect(div.querySelector('.calendar table thead')).not.toBeNull()
    })

    it('should number and pick a week row as the ISO week that holds most of its days', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const picked = []
      div.addEventListener('startDateChange.coreui.calendar', event => picked.push([event.date, event.dateObject]))
      for (const firstDayOfWeek of [0, 1, 2, 3, 4, 5, 6]) {
        const calendar = new Calendar(div, {
          calendarDate: new Date(2026, 8, 1), firstDayOfWeek, selectionType: 'week', showWeekNumber: true
        })
        const row = div.querySelector(`td[data-coreui-date="${new Date(2026, 8, 3).toDateString()}"]`).closest('tr')
        row.click()

        expect(row.querySelector('th').textContent).toEqual('36')
        expect(picked.length).toEqual(firstDayOfWeek + 1)
        expect(picked.at(-1)).toEqual(['2026W36', new Date(2026, 7, 31)])

        calendar.dispose()
      }
    })

    it('should select the row that holds most of the week startDate falls in', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      for (const firstDayOfWeek of [0, 1, 2, 3, 4, 5, 6]) {
        for (const startDate of ['2026W36', new Date(2026, 8, 6)]) {
          const calendar = new Calendar(div, {
            calendarDate: new Date(2026, 8, 1), firstDayOfWeek, selectionType: 'week', startDate
          })
          const rows = div.querySelectorAll('tr.selected')

          expect(rows.length).toEqual(1)
          expect(rows[0].querySelector(`td[data-coreui-date="${new Date(2026, 8, 3).toDateString()}"]`)).not.toBeNull()

          calendar.dispose()
        }
      }
    })

    it('should mark the rows of a range of weeks as in range', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const row = day => div.querySelector(`td[data-coreui-date="${new Date(2026, 8, day).toDateString()}"]`).closest('tr')

      for (const firstDayOfWeek of [0, 1, 2, 3, 4, 5, 6]) {
        const calendar = new Calendar(div, {
          calendarDate: new Date(2026, 8, 1), endDate: '2026W38', firstDayOfWeek, range: true, selectionType: 'week', startDate: '2026W36'
        })

        expect([...div.querySelectorAll('tr.range')]).toEqual([3, 10, 17].map(day => row(day)))

        calendar.dispose()
      }
    })

    it('should put the tab stop on the row of the selected week', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      for (const firstDayOfWeek of [0, 1, 2, 3, 4, 5, 6]) {
        const calendar = new Calendar(div, {
          calendarDate: new Date(2026, 7, 1), firstDayOfWeek, selectionType: 'week', startDate: '2026W36'
        })

        expect(div.querySelector('tr[tabindex="0"]')).toBe(div.querySelector(`td[data-coreui-date="${new Date(2026, 8, 3).toDateString()}"]`).closest('tr'))

        calendar.dispose()
      }
    })

    it('should put the tab stop on the selected month, not on the month the calendar opens on', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 8, 1), selectionType: 'month', startDate: new Date(2026, 2, 10) }) // eslint-disable-line no-new
      const stop = div.querySelector('td[tabindex="0"]')

      expect(stop.dataset.coreuiDate).toEqual(new Date(2026, 2, 1).toDateString())
      expect(stop.classList.contains('selected')).toBeTrue()
    })

    it('should disable a week row only when every day of its week is disabled', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const build = config => new Calendar(div, { calendarDate: new Date(2026, 8, 1), selectionType: 'week', ...config })
      const row = () => div.querySelector(`td[data-coreui-date="${new Date(2026, 8, 3).toDateString()}"]`).closest('tr')

      for (const firstDayOfWeek of [0, 1, 2, 3, 4, 5, 6]) {
        build({ disabledDates: [new Date(2026, 7, 31), new Date(2026, 8, 6)], firstDayOfWeek })

        expect(row().hasAttribute('data-coreui-selectable')).toBeTrue()

        Calendar.getInstance(div).dispose()
        build({ disabledDates: [[new Date(2026, 7, 31), new Date(2026, 8, 6)]], firstDayOfWeek })

        expect(row().getAttribute('aria-disabled')).toEqual('true')

        Calendar.getInstance(div).dispose()
      }

      build({ disabledDates: date => date.getDay() === 1, firstDayOfWeek: 1 })

      expect(div.querySelector('table').hasAttribute('aria-describedby')).toBeFalse()
    })

    it('should not let a row of a week outside the limits take the focus', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const build = config => new Calendar(div, { calendarDate: new Date(2026, 8, 1), selectionType: 'week', ...config })
      const row = day => div.querySelector(`td[data-coreui-date="${new Date(2026, 8, day).toDateString()}"]`).closest('tr')

      build({ firstDayOfWeek: 0, maxDate: new Date(2026, 8, 9) })

      expect([row(6).hasAttribute('tabindex'), row(13).hasAttribute('tabindex')]).toEqual([true, false])

      Calendar.getInstance(div).dispose()
      build({ firstDayOfWeek: 2, minDate: new Date(2026, 8, 9) })

      expect([row(1).hasAttribute('tabindex'), row(8).hasAttribute('tabindex')]).toEqual([false, true])
    })

    it('should not offer a month in the months view whose page holds no week inside the limits', () => {
      fixtureEl.innerHTML = '<div></div><div></div>'

      const [max, min] = fixtureEl.querySelectorAll('div')
      const cell = (div, date) => div.querySelector(`td[data-coreui-date="${date.toDateString()}"]`)
      new Calendar(max, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 9, 1), firstDayOfWeek: 0, maxDate: new Date(2026, 9, 29), selectionType: 'week'
      })
      new Calendar(min, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 3, 1), firstDayOfWeek: 4, minDate: new Date(2026, 3, 2), selectionType: 'week'
      })
      max.querySelector('.btn-month').click()
      min.querySelector('.btn-month').click()

      expect(cell(max, new Date(2026, 9, 1)).hasAttribute('aria-disabled')).toBeFalse()
      expect(cell(max, new Date(2026, 10, 1)).getAttribute('aria-disabled')).toEqual('true')
      expect(cell(min, new Date(2026, 3, 1)).hasAttribute('aria-disabled')).toBeFalse()
      expect(cell(min, new Date(2026, 2, 1)).getAttribute('aria-disabled')).toEqual('true')
    })

    it('should open on the month of today when no limit moves it', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 7, 31, 12))
      onTestFinished(() => vi.useRealTimers())
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { firstDayOfWeek: 2, locale: 'en-US', selectionType: 'week' }) // eslint-disable-line no-new

      expect(div.querySelector('.btn-month').textContent.trim()).toEqual('August')
      expect(div.querySelector('[aria-current="date"]')).not.toBeNull()
    })

    it('should put the tab stop on the week of maxDate when today is after it', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 1))
      onTestFinished(() => vi.useRealTimers())
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        firstDayOfWeek: 0, locale: 'en-US', maxDate: new Date(2026, 9, 22), selectionType: 'week'
      })
      const stop = div.querySelector('tr[tabindex="0"]')

      expect(stop.hasAttribute('aria-disabled')).toBeFalse()
      expect(stop.querySelector(`td[data-coreui-date="${new Date(2026, 9, 22).toDateString()}"]`)).not.toBeNull()
    })

    it('should mark the month that shows the row of the picked week in the months view', () => {
      for (const [firstDayOfWeek, august] of [[1, true], [2, false]]) {
        fixtureEl.innerHTML = '<div></div>'

        const div = fixtureEl.querySelector('div')
        const month = date => div.querySelector(`td[data-coreui-date="${date.toDateString()}"]`).classList.contains('selected')
        new Calendar(div, { calendarDate: new Date(2026, 8, 1), firstDayOfWeek, selectionType: 'week' }) // eslint-disable-line no-new
        div.querySelector(`td[data-coreui-date="${new Date(2026, 8, 3).toDateString()}"]`).closest('tr').click()
        div.querySelector('.btn-month').click()

        expect([month(new Date(2026, 7, 1)), month(new Date(2026, 8, 1))]).toEqual([august, !august])
        expect(div.querySelector('td[tabindex="0"]').classList.contains('selected')).toBeTrue()
      }
    })

    it('should keep the weeks of minDate and maxDate selectable', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      for (const limit of ['2026W36', new Date(2026, 8, 6)]) {
        for (const firstDayOfWeek of [0, 1, 2, 3, 4, 5, 6]) {
          const calendar = new Calendar(div, {
            calendarDate: new Date(2026, 8, 1), firstDayOfWeek, maxDate: limit, minDate: limit, selectionType: 'week'
          })
          const rows = div.querySelectorAll('tr[data-coreui-selectable]')

          expect(rows.length).toEqual(1)
          expect(rows[0].querySelector(`td[data-coreui-date="${new Date(2026, 8, 3).toDateString()}"]`)).not.toBeNull()
          expect(div.querySelector('table').hasAttribute('aria-describedby')).toBeFalse()

          calendar.dispose()
        }
      }
    })

    it('should keep the month of maxDate in the months view of a week selection', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { calendarDate: new Date(2026, 9, 1), maxDate: new Date(2026, 9, 1), selectionType: 'week' }) // eslint-disable-line no-new
      div.querySelector('.btn-month').click()

      expect(div.querySelector(`td[data-coreui-date="${new Date(2026, 9, 1).toDateString()}"]`).hasAttribute('aria-disabled')).toBeFalse()
      expect(div.querySelector(`td[data-coreui-date="${new Date(2026, 10, 1).toDateString()}"]`).getAttribute('aria-disabled')).toEqual('true')
    })

    it('should open on the page that holds the row of the selected week', () => {
      for (const [firstDayOfWeek, startDate, day, month] of [[0, new Date(2026, 10, 1), new Date(2026, 9, 29), 'October'], [1, new Date(2026, 10, 1), new Date(2026, 10, 1), 'November'], [4, '2026W36', new Date(2026, 8, 3), 'September']]) {
        fixtureEl.innerHTML = '<div></div>'

        const div = fixtureEl.querySelector('div')
        new Calendar(div, { // eslint-disable-line no-new
          firstDayOfWeek,
          locale: 'en-US',
          selectionType: 'week',
          showAdjacentDays: false,
          startDate
        })

        expect(div.querySelector('.btn-month').textContent.trim()).toEqual(month)
        expect(div.querySelector(`tr.selected td[data-coreui-date="${day.toDateString()}"]`)).not.toBeNull()
      }
    })

    it('should open on the page of the week of the limit today falls outside of', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      onTestFinished(() => vi.useRealTimers())

      for (const [today, limit] of [[new Date(2026, 9, 1), 'maxDate'], [new Date(2026, 7, 1), 'minDate']]) {
        vi.setSystemTime(today)
        fixtureEl.innerHTML = '<div></div>'

        const div = fixtureEl.querySelector('div')
        new Calendar(div, { // eslint-disable-line no-new
          firstDayOfWeek: 4,
          locale: 'en-US',
          [limit]: '2026W36',
          selectionType: 'week',
          showAdjacentDays: false
        })

        expect(div.querySelector('.btn-month').textContent.trim()).toEqual('September')
      }
    })

    it('should move to the page that holds the row of a week given later', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      for (const [name, setter] of [['startDate', 'setStartDate'], ['endDate', 'setEndDate']]) {
        const calendar = new Calendar(div, {
          firstDayOfWeek: 0,
          locale: 'en-US',
          selectionType: 'week',
          [name]: new Date(2026, 10, 15)
        })
        calendar[setter](new Date(2026, 10, 1))

        expect(div.querySelector('.btn-month').textContent.trim()).toEqual('October')
        calendar.dispose()
      }
    })

    it('should compare the ends of a range of weeks by their weeks', () => {
      fixtureEl.innerHTML = '<div></div><div></div>'

      const [before, after] = fixtureEl.querySelectorAll('div')
      const events = []
      for (const div of [before, after]) {
        div.addEventListener('startDateChange.coreui.calendar', event => events.push(['start', event.date]))
        div.addEventListener('endDateChange.coreui.calendar', event => events.push(['end', event.date]))
      }

      new Calendar(before, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 1),
        endDate: '2026W38',
        firstDayOfWeek: 4,
        range: true,
        selectionType: 'week',
        startDate: '2026W36'
      })
      before.querySelector(`td[data-coreui-date="${new Date(2026, 8, 17).toDateString()}"]`).closest('tr').click()
      before.querySelector(`td[data-coreui-date="${new Date(2026, 8, 18).toDateString()}"]`).closest('tr').click()

      expect(events).toEqual([['start', '2026W38'], ['end', '2026W38']])

      new Calendar(after, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 1),
        range: true,
        selectEndDate: true,
        selectionType: 'week',
        startDate: new Date(2026, 8, 16)
      })
      after.querySelector(`td[data-coreui-date="${new Date(2026, 8, 16).toDateString()}"]`).closest('tr').click()

      expect(events).toEqual([['start', '2026W38'], ['end', '2026W38'], ['start', '2026W38'], ['end', '2026W38']])
    })

    it('should keep a range of weeks across a week that holds a disabled day, and hold the second week as a new anchor across a disabled week', () => {
      fixtureEl.innerHTML = '<div></div><div></div>'

      const events = []
      const divs = fixtureEl.querySelectorAll('div')
      const row = (div, day) => div.querySelector(`td[data-coreui-date="${new Date(2026, 8, day).toDateString()}"]`).closest('tr')
      const disabled = [[new Date(2026, 8, 9)], [[new Date(2026, 8, 7), new Date(2026, 8, 13)]]]

      for (const [index, div] of [...divs].entries()) {
        div.addEventListener('startDateChange.coreui.calendar', event => events.push(['start', event.date]))
        div.addEventListener('endDateChange.coreui.calendar', event => events.push(['end', event.date]))
        new Calendar(div, { // eslint-disable-line no-new
          calendarDate: new Date(2026, 8, 1),
          disabledDates: disabled[index],
          range: true,
          selectionType: 'week'
        })
        row(div, 3).click()
        row(div, 17).click()
      }

      expect(events).toEqual([['start', '2026W36'], ['end', '2026W38']])
    })

    it('should pick a range of weeks across a week that holds a disabled day from a first week before the end', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const events = []
      div.addEventListener('startDateChange.coreui.calendar', event => events.push(['start', event.date]))
      div.addEventListener('endDateChange.coreui.calendar', event => events.push(['end', event.date]))
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 1),
        disabledDates: [new Date(2026, 8, 9)],
        endDate: '2026W38',
        range: true,
        selectionType: 'week'
      })
      div.querySelector(`td[data-coreui-date="${new Date(2026, 8, 3).toDateString()}"]`).closest('tr').click()
      div.querySelector(`td[data-coreui-date="${new Date(2026, 8, 17).toDateString()}"]`).closest('tr').click()

      expect(events).toEqual([['start', '2026W36'], ['end', '2026W38']])
    })

    it('should preview a range up to a week whose Monday is disabled', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 1),
        disabledDates: [new Date(2026, 8, 7)],
        range: true,
        selectEndDate: true,
        selectionType: 'week',
        startDate: '2026W35'
      })
      const row = div.querySelector(`td[data-coreui-date="${new Date(2026, 8, 10).toDateString()}"]`).closest('tr')
      row.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect(row.classList.contains('range-hover')).toBeTrue()
    })

    it('should preview a range of weeks from the row of its start', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        calendarDate: new Date(2026, 8, 1),
        firstDayOfWeek: 0,
        range: true,
        selectEndDate: true,
        selectionType: 'week',
        startDate: '2026W36'
      })
      const row = day => div.querySelector(`td[data-coreui-date="${new Date(2026, 8, day).toDateString()}"]`).closest('tr')
      row(17).dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: div }))

      expect([3, 10, 17, 24].map(day => row(day).classList.contains('range-hover'))).toEqual([true, true, true, false])
    })
  })

  describe('edge cases', () => {
    it('should handle month boundary transitions', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 11, 1) })

      // Navigate to next month (wraps to next year)
      calendar._modifyCalendarDate(0, 1)
      expect(calendar._calendarDate.getMonth()).toEqual(0)
      expect(calendar._calendarDate.getFullYear()).toEqual(2024)
    })

    it('should handle year boundary transitions', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2023, 0, 1) })

      // Navigate to previous month (wraps to previous year)
      calendar._modifyCalendarDate(0, -1)
      expect(calendar._calendarDate.getMonth()).toEqual(11)
      expect(calendar._calendarDate.getFullYear()).toEqual(2022)
    })

    it('should handle null startDate in _setStartDate', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, {
        startDate: new Date(2023, 5, 10)
      })

      calendar._setStartDate(null)
      expect(calendar._startDate).toBeNull()
    })
  })

  describe('navigation in multiple calendars with index', () => {
    it('should handle calendar index offset when clicking cells in second panel', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const calendar = new Calendar(div, {
          calendars: 2,
          calendarDate: new Date(2023, 5, 1)
        })

        setTimeout(() => {
          const panels = div.querySelectorAll('.calendar')
          if (panels.length >= 2) {
            const secondPanelCell = panels[1].querySelector('.calendar-cell[data-coreui-selectable]')
            if (secondPanelCell) {
              secondPanelCell.click()
              expect(calendar._startDate).not.toBeNull()
            }
          }

          resolve()
        }, 10)
      })
    })
  })

  describe('aria labels', () => {
    it('should use custom aria labels for navigation', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        ariaNavNextMonthLabel: 'Go to next month',
        ariaNavPrevMonthLabel: 'Go to previous month',
        ariaNavNextYearLabel: 'Go to next year',
        ariaNavPrevYearLabel: 'Go to previous year'
      })

      const btnNext = div.querySelector('.btn-next')
      const btnPrev = div.querySelector('.btn-prev')
      const btnDoubleNext = div.querySelector('.btn-double-next')
      const btnDoublePrev = div.querySelector('.btn-double-prev')

      expect(btnNext.getAttribute('aria-label')).toEqual('Go to next month')
      expect(btnPrev.getAttribute('aria-label')).toEqual('Go to previous month')
      expect(btnDoubleNext.getAttribute('aria-label')).toEqual('Go to next year')
      expect(btnDoublePrev.getAttribute('aria-label')).toEqual('Go to previous year')
    })

    it('should name the double arrows of the years view after a page of years', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), selectionType: 'year' })

      expect(div.querySelector('.btn-double-next').getAttribute('aria-label')).toEqual('Next 12 years')
      expect(div.querySelector('.btn-double-prev').getAttribute('aria-label')).toEqual('Previous 12 years')

      calendar.dispose()
      new Calendar(div, { // eslint-disable-line no-new
        ariaNavNextYearsLabel: 'Następne 12 lat', ariaNavPrevYearsLabel: 'Poprzednie 12 lat', calendarDate: new Date(2026, 8, 1), selectionType: 'year'
      })

      expect(div.querySelector('.btn-double-next').getAttribute('aria-label')).toEqual('Następne 12 lat')
      expect(div.querySelector('.btn-double-prev').getAttribute('aria-label')).toEqual('Poprzednie 12 lat')
    })

    it('should keep the year labels on the double arrows of the days, months and quarters views', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const calendar = new Calendar(div, { calendarDate: new Date(2026, 8, 1), selectionType: 'month' })

      expect(calendar._view).toBe('months')
      expect(div.querySelector('.btn-double-next').getAttribute('aria-label')).toEqual('Next year')
      expect(div.querySelector('.btn-double-prev').getAttribute('aria-label')).toEqual('Previous year')

      calendar.dispose()
      const quarters = new Calendar(div, { calendarDate: new Date(2026, 8, 1), selectionType: 'quarter' })

      expect(quarters._view).toBe('quarters')
      expect(div.querySelector('.btn-double-next').getAttribute('aria-label')).toEqual('Next year')

      quarters.dispose()
      new Calendar(div, { calendarDate: new Date(2026, 8, 1), selectionType: 'day' }) // eslint-disable-line no-new

      expect(div.querySelector('.btn-double-next').getAttribute('aria-label')).toEqual('Next year')
    })

    it('should escape aria labels so they cannot break out of the attribute', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        ariaNavNextYearLabel: '"><img src=x onerror="window.xss = true">'
      })

      expect(div.querySelector('.calendar-nav img')).toBeNull()
      expect(div.querySelector('.btn-double-next').getAttribute('aria-label'))
        .toEqual('"><img src=x onerror="window.xss = true">')
    })

    it('should escape the week numbers label', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      new Calendar(div, { // eslint-disable-line no-new
        showWeekNumber: true,
        weekNumbersLabel: '<img src=x onerror="window.xss = true">'
      })

      expect(div.querySelector('.calendar-header-cell-inner img')).toBeNull()
    })
  })

  describe('data-api', () => {
    it('should create a calendar for every element marked in the markup on load', () => {
      fixtureEl.innerHTML = '<div data-coreui-calendar></div>'
      const element = fixtureEl.querySelector('div')

      window.dispatchEvent(createEvent('load'))

      expect(Calendar.getInstance(element)).toBeInstanceOf(Calendar)
    })
  })
})
