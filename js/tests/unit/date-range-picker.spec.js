import { userEvent } from 'vitest/browser'
import { onTestFinished, vi } from 'vitest'
import DateInput from '../../src/date-input.js'
import DateRangeInput from '../../src/date-range-input.js'
import DateRangePicker from '../../src/date-range-picker.js'
import {
  captureErrors, clearFixture, getFixture, getValueFields, jQueryMock
} from '../helpers/fixture.js'

describe('DateRangePicker', () => {
  let fixtureEl
  const pickers = []

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    for (const picker of pickers) {
      picker.dispose()
    }

    pickers.length = 0
    clearFixture()
  })

  const buildPicker = (config = {}, html = '<div id="picker"></div>') => {
    fixtureEl.innerHTML = html
    const picker = new DateRangePicker(fixtureEl.querySelector('#picker'), config)
    pickers.push(picker)
    return picker
  }

  describe('calendar options', () => {
    it('should pass allowDisabledDatesInRange to the calendar', () => {
      fixtureEl.innerHTML = '<div></div>'

      const picker = new DateRangePicker(fixtureEl.querySelector('div'), { allowDisabledDatesInRange: true })

      picker.show()

      expect(picker._calendar._config.allowDisabledDatesInRange).toBeTrue()
    })

    it('should pass the placeholder to both fields', () => {
      const picker = buildPicker({ placeholder: ['Check-in', 'Check-out'] })
      const fields = [...picker._element.querySelectorAll('.form-date-time')]

      expect(fields.map(field => field.dataset.placeholder)).toEqual(['Check-in', 'Check-out'])
      expect(fields.map(field => field.getAttribute('aria-label'))).toEqual(['Check-in', 'Check-out'])
      expect(Object.hasOwn(picker._element.dataset, 'placeholder')).toBeFalse()
    })

    it('should keep a label equal to the default over the placeholder', () => {
      const picker = buildPicker({ ariaEndLabel: 'End date', ariaStartLabel: 'Start date', placeholder: ['Check-in', 'Check-out'] })
      const fields = [...picker._element.querySelectorAll('.form-date-time')]

      expect(fields.map(field => field.getAttribute('aria-label'))).toEqual(['Start date', 'End date'])
    })

    it('should pass the years-view arrow labels to the calendar', () => {
      const picker = buildPicker({
        ariaNavNextYearsLabel: 'Następne 12 lat', ariaNavPrevYearsLabel: 'Poprzednie 12 lat', locale: 'en-US', selectionType: 'year'
      })
      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup .btn-double-next').getAttribute('aria-label')).toEqual('Następne 12 lat')
      expect(fixtureEl.querySelector('.date-picker-popup .btn-double-prev').getAttribute('aria-label')).toEqual('Poprzednie 12 lat')
    })

    it('should pass ariaNothingToPickLabel to the calendar', () => {
      const picker = buildPicker({ ariaNothingToPickLabel: 'Brak dat do wyboru', disabledDates: () => true })
      picker.show()

      const grid = fixtureEl.querySelector('.date-picker-popup table')

      expect(document.getElementById(grid.getAttribute('aria-describedby')).textContent).toEqual('Brak dat do wyboru')
    })

    it('should pass ariaWeekNumberLabel to the calendar', () => {
      const picker = buildPicker({ ariaWeekNumberLabel: weekNumber => `Tydz. ${weekNumber}`, calendarDate: '2026-09-01', showWeekNumber: true })
      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup tbody .calendar-cell-week-number').getAttribute('aria-label')).toEqual('Tydz. 36')
    })

    it('should keep sanitizing the calendar when calendarOptions in the markup turn it off', () => {
      const icon = '<img src="data:," onerror="this.dataset.ran = 1">'
      const picker = buildPicker({}, `<div id="picker" data-coreui-calendar-options='{"sanitize": false, "navNextIcon": "${icon.replaceAll('"', '\\"')}"}'></div>`)
      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup img').hasAttribute('onerror')).toBeFalse()
    })

    it('should keep the calendar allow list when calendarOptions in data-coreui-config replace it', () => {
      const config = { calendarOptions: { allowList: { img: ['src', 'onerror'] }, navNextIcon: '<img src="data:," onerror="this.dataset.ran = 1">' } }
      const picker = buildPicker({}, `<div id="picker" data-coreui-config='${JSON.stringify(config)}'></div>`)
      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup img').hasAttribute('onerror')).toBeFalse()
    })

    it('should let calendarOptions from JavaScript turn the calendar sanitizer off', () => {
      const picker = buildPicker({ calendarOptions: { navNextIcon: '<img src="data:," loading="lazy">', sanitize: false } })
      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup img').getAttribute('loading')).toEqual('lazy')
    })
  })

  describe('setters', () => {
    it('should show an end setStartDate and setEndDate give in the open calendar and the toggle name, without an event', () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) })
      const el = fixtureEl.querySelector('#picker')
      const toggle = el.querySelector('[aria-haspopup]')
      const events = []
      for (const type of ['startDateChange.coreui.date-range-input', 'endDateChange.coreui.date-range-input', 'startDateChange.coreui.date-range-picker', 'endDateChange.coreui.date-range-picker']) {
        el.addEventListener(type, () => events.push(type))
      }

      picker.show()
      const before = toggle.getAttribute('aria-label')
      picker.setStartDate(new Date(2026, 6, 3))

      expect([...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell.selected')].map(cell => cell.textContent.trim())).toEqual(['3', '20'])
      expect(toggle.getAttribute('aria-label')).not.toEqual(before)

      picker.setEndDate(new Date(2026, 6, 24))

      expect([...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell.selected')].map(cell => cell.textContent.trim())).toEqual(['3', '24'])
      expect(events).toEqual([])
    })

    it('should go back to picking the start after a setter', () => {
      const picker = buildPicker({ locale: 'en-US', startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) })

      picker._input.getEndElement().click()
      picker.show()

      expect(picker._selectEndDate).toBeTrue()

      picker.setRange(new Date(2026, 6, 1), new Date(2026, 6, 5))

      expect(picker._selectEndDate).toBeFalse()
    })

    it('should show a range setRange gives in the open calendar and the toggle name, without an event', () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) })
      const el = fixtureEl.querySelector('#picker')
      const toggle = el.querySelector('[aria-haspopup]')
      const before = toggle.getAttribute('aria-label')
      const events = []
      for (const type of ['input', 'change', 'startDateChange.coreui.date-range-input', 'endDateChange.coreui.date-range-input', 'startDateChange.coreui.date-range-picker', 'endDateChange.coreui.date-range-picker']) {
        el.addEventListener(type, () => events.push(type))
      }

      picker.show()
      const update = spyOn(picker._calendar, '_updateCalendar').and.callThrough()
      picker.setRange(new Date(2026, 6, 3), new Date(2026, 6, 24))

      expect(update).toHaveBeenCalledTimes(1)

      expect([...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell.selected')].map(cell => cell.textContent.trim())).toEqual(['3', '24'])
      expect(toggle.getAttribute('aria-label')).not.toEqual(before)
      expect(toggle.getAttribute('aria-label')).toContain('Toggle calendar, ')
      expect(events).toEqual([])
    })

    it('should report a range picked in the calendar', () => {
      const picker = buildPicker({ locale: 'en-US', startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) })
      const seen = []
      for (const name of ['startDateChange', 'endDateChange']) {
        fixtureEl.querySelector('#picker').addEventListener(`${name}.coreui.date-range-picker`, () => seen.push(name))
      }

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Fri Jul 03 2026"]').click()

      expect(seen).toEqual([])

      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Sun Jul 05 2026"]').click()

      expect(seen).toEqual(['startDateChange', 'endDateChange'])
    })

    it('should reject a date of the wrong type with its own option error', () => {
      const picker = buildPicker()

      expect(() => picker.setStartDate(0)).toThrow('DATE-RANGE-PICKER: Option "startDate" provided type "number" but expected type "(date|string|null)".')
      expect(() => picker.setEndDate(0)).toThrow('DATE-RANGE-PICKER: Option "endDate" provided type "number" but expected type "(date|string|null)".')
      expect(() => picker.setRange(0, null)).toThrow('DATE-RANGE-PICKER: Option "startDate" provided type "number" but expected type "(date|string|null)".')
    })

    it('should change one end through setStartDate and setEndDate, keeping the other', () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) })

      picker.setStartDate(new Date(2026, 6, 10))

      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 6, 10), new Date(2026, 6, 20)])

      picker.setEndDate(new Date(2026, 6, 25))

      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 6, 10), new Date(2026, 6, 25)])
    })

    it('should not expose setConfig', () => {
      const picker = buildPicker()

      expect(typeof picker.setConfig).toEqual('undefined')
    })
  })

  describe('constructor', () => {
    it('should read empty ends from an errorChange listener while the fields are built', () => {
      const read = []
      const onError = () => {
        const picker = DateRangePicker.getInstance(fixtureEl.querySelector('#picker'))
        read.push([picker.getStartDate(), picker.getEndDate()])
      }

      fixtureEl.addEventListener('errorChange.coreui.date-input', onError)

      try {
        buildPicker({ maxDate: new Date(2026, 6, 14), startDate: new Date(2026, 6, 20) })
      } finally {
        fixtureEl.removeEventListener('errorChange.coreui.date-input', onError)
      }

      expect(read).toEqual([[null, null]])
    })

    it('should let a global picker default reach the calendar and win over a global field default', () => {
      const pickerSelection = DateRangePicker.Default.selectionType
      const pickerLabel = DateRangePicker.Default.ariaStartLabel
      const fieldLabel = DateRangeInput.Default.ariaStartLabel
      DateRangePicker.Default.selectionType = 'month'
      DateRangePicker.Default.ariaStartLabel = 'Od'
      DateRangeInput.Default.ariaStartLabel = 'Początek'

      try {
        const picker = buildPicker({ locale: 'en-US' })
        picker.show()

        expect(picker._calendar._config.selectionType).toEqual('month')
        expect(fixtureEl.querySelector('#picker .form-date-time').getAttribute('aria-label')).toEqual('Od')
      } finally {
        DateRangePicker.Default.selectionType = pickerSelection
        DateRangePicker.Default.ariaStartLabel = pickerLabel
        DateRangeInput.Default.ariaStartLabel = fieldLabel
      }
    })

    it('should keep a global field default the picker leaves alone', () => {
      const fieldLabel = DateRangeInput.Default.ariaStartLabel
      DateRangeInput.Default.ariaStartLabel = 'Początek'

      try {
        buildPicker({ locale: 'en-US' })

        expect(fixtureEl.querySelector('#picker .form-date-time').getAttribute('aria-label')).toEqual('Początek')
      } finally {
        DateRangeInput.Default.ariaStartLabel = fieldLabel
      }
    })

    it('should check the options it reads under its own name', () => {
      for (const [option, value] of [['format', 42], ['selectionType', 7]]) {
        expect(() => buildPicker({ [option]: value })).toThrowError(new RegExp(`^DATE-RANGE-PICKER: Option "${option}"`))
      }
    })

    it('should point aria-controls at the panel only while it exists', () => {
      const picker = buildPicker()
      const indicator = fixtureEl.querySelector('.form-control-action')

      expect(indicator.hasAttribute('aria-controls')).toBeFalse()

      picker.show()

      expect(indicator.getAttribute('aria-controls')).toEqual(picker._menu.id)

      picker.hide()

      expect(indicator.hasAttribute('aria-controls')).toBeFalse()
    })

    it('should compose two section fields, a separator, and one multi-month calendar', () => {
      const picker = buildPicker()

      const el = fixtureEl.querySelector('#picker')
      expect(el.classList.contains('date-range-picker')).toBeTrue()
      expect(el.querySelectorAll('.form-date-time')).toHaveSize(2)
      expect(el.querySelector('.form-control-icon svg')).not.toBeNull()

      // the calendar itself is built on first open
      expect(picker._calendar).toBeNull()
      picker.show()

      const popup = fixtureEl.querySelector('.date-picker-popup')
      expect(popup.querySelectorAll('.date-picker-calendar')).toHaveSize(1)
      expect(popup.querySelectorAll('.calendar-nav')).toHaveSize(2)
    })

    it('should seed the lazily built calendar with the current range and selection side', () => {
      const picker = buildPicker({
        startDate: new Date(2026, 5, 1),
        endDate: new Date(2026, 5, 15)
      })

      picker.show()

      expect(picker._calendar._config.startDate).toEqual(new Date(2026, 5, 1))
      expect(picker._calendar._config.endDate).toEqual(new Date(2026, 5, 15))
      expect(picker._calendar._config.range).toBeTrue()
    })

    it('should initialize the fields with the configured range', () => {
      const picker = buildPicker({
        startDate: new Date(2026, 5, 1),
        endDate: new Date(2026, 5, 15)
      })

      expect(picker.getStartDate()).toEqual(new Date(2026, 5, 1))
      expect(picker.getEndDate()).toEqual(new Date(2026, 5, 15))
    })

    it('should generate named value fields for both ends', () => {
      buildPicker({ startName: 'trip-start', endName: 'trip-end' })

      expect(fixtureEl.querySelector('textarea[name="trip-start"]')).not.toBeNull()
      expect(fixtureEl.querySelector('textarea[name="trip-end"]')).not.toBeNull()
    })

    it('should build its field inside the element rather than on it', () => {
      const picker = buildPicker()
      const el = fixtureEl.querySelector('#picker')

      expect(el.classList.contains('form-control-group')).toBeFalse()
      expect(el.classList.contains('date-range-picker')).toBeTrue()
      expect(picker._frameElement.classList.contains('form-control-group')).toBeTrue()
      expect(picker._frameElement.classList.contains('form-date-range')).toBeTrue()
      expect(picker._frameElement.parentElement).toBe(el)
      expect(el.querySelector('.form-control-action').getAttribute('aria-expanded')).toEqual('false')
    })

    it('should render the LTR separator arrow by default', () => {
      const picker = buildPicker()

      expect(picker._frameElement.querySelector('.form-control-icon svg')).not.toBeNull()
      expect(picker._input._config.separatorIcon).toEqual(picker._config.separatorIcon)
    })

    it('should render the mirrored separator arrow inside an RTL ancestor', () => {
      const picker = buildPicker({}, '<div dir="rtl"><div id="picker"></div></div>')

      expect(picker._frameElement.querySelector('.form-control-icon path').getAttribute('d'))
        .toEqual(new DOMParser().parseFromString(picker._config.separatorIconRtl, 'image/svg+xml').querySelector('path').getAttribute('d'))
      expect(fixtureEl.querySelector('.form-control-icon svg')).not.toBeNull()
    })

    it('should clone a ranges template into the dropdown body', () => {
      const picker = buildPicker({}, [
        '<div id="picker">',
        '  <template data-coreui-template="ranges">',
        '    <button type="button" class="btn btn-sm" id="lastWeek">Last week</button>',
        '  </template>',
        '</div>'
      ].join(''))

      picker.show()

      const ranges = fixtureEl.querySelector('.date-picker-popup .date-picker-ranges')
      expect(ranges).not.toBeNull()
      expect(ranges.querySelector('#lastWeek')).not.toBeNull()
      expect(ranges.nextElementSibling.classList.contains('date-picker-calendars')).toBeTrue()
    })
  })

  describe('limits given as text', () => {
    it('should be read in the locale of the picker by the fields, the calendar and the page it opens on', () => {
      const popup = () => document.querySelector('.date-picker-popup')
      buildPicker({ locale: 'en-GB', maxDate: '12/06/2026', minDate: '05/06/2026', startDate: '10/06/2026' }).show()
      const cell = day => popup().querySelector(`td.current[data-coreui-date="${new Date(2026, 5, day).toDateString()}"]`)

      expect([4, 5, 12, 13].map(day => cell(day).getAttribute('aria-disabled'))).toEqual(['true', null, null, 'true'])

      pickers.pop().dispose()
      buildPicker({ locale: 'en-GB', maxDate: '05/06/2020' }).show()

      expect(popup().querySelector('table').getAttribute('aria-label')).toEqual('June 2020')
    })
  })

  describe('selection types', () => {
    const periods = [
      ['week', '2025W10', '2025W12', new Date(2025, 2, 3), new Date(2025, 2, 17)],
      ['month', '2025-03', '2025-05', new Date(2025, 2, 1), new Date(2025, 4, 1)],
      ['quarter', '2025Q2', '2025Q4', new Date(2025, 3, 1), new Date(2025, 9, 1)],
      ['year', '2025', '2027', new Date(2025, 0, 1), new Date(2027, 0, 1)]
    ]

    for (const [selectionType, start, end, startDate, endDate] of periods) {
      it(`should read the ${selectionType}s it reports as ${start} and ${end} in the options, the setters and reset()`, () => {
        const picker = buildPicker({
          endDate: end, locale: 'en-US', selectionType, startDate: start
        })

        expect([picker.getStartDate(), picker.getEndDate()]).toEqual([startDate, endDate])

        picker.setRange(null, null)
        picker.setRange(start, end)

        expect([picker.getStartDate(), picker.getEndDate()]).toEqual([startDate, endDate])

        picker.setRange(null, null)
        picker.setStartDate(start)
        picker.setEndDate(end)

        expect([picker.getStartDate(), picker.getEndDate()]).toEqual([startDate, endDate])

        picker.setRange(null, null)
        picker.reset()

        expect([picker.getStartDate(), picker.getEndDate()]).toEqual([startDate, endDate])

        picker.setRange(null, null)
        picker.getContext().setRange(start, end)

        expect([picker.getStartDate(), picker.getEndDate()]).toEqual([startDate, endDate])
      })

      it(`should limit the fields by ${selectionType}s given as ${start} and ${end} in minDate and maxDate`, () => {
        const picker = buildPicker({
          locale: 'en-US', maxDate: end, minDate: start, selectionType
        })

        expect(picker.getContext().isDateSelectable(startDate)).toBeTrue()
        expect(picker.getContext().isDateSelectable(endDate)).toBeTrue()
        expect(picker.getContext().isDateSelectable(new Date(2020, 0, 1))).toBeFalse()
        expect(picker.getContext().isDateSelectable(new Date(2030, 0, 1))).toBeFalse()
      })
    }

    it('should read years written in markup, which reach the config as numbers', () => {
      const picker = buildPicker({}, '<div id="picker" data-coreui-end-date="2027" data-coreui-locale="en-US" data-coreui-min-date="2024" data-coreui-selection-type="year" data-coreui-start-date="2025"></div>')

      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2025, 0, 1), new Date(2027, 0, 1)])
      expect(picker.getContext().isDateSelectable(new Date(2020, 0, 1))).toBeFalse()
    })

    it('should open a week range on the row of today', () => {
      const picker = buildPicker({ selectionType: 'week' })
      picker.show()

      expect(document.activeElement.tagName).toEqual('TR')
      expect(document.activeElement.querySelector('[aria-current="date"]')).not.toBeNull()
    })

    it('should mask a week range like the native week input', () => {
      buildPicker({
        locale: 'en-US',
        selectionType: 'week',
        startDate: new Date(2026, 6, 14),
        endDate: new Date(2026, 7, 5)
      })

      const values = getValueFields(fixtureEl.querySelector('#picker')).map(input => input.value)
      expect(values).toEqual(['Week 29, 2026', 'Week 32, 2026'])
    })

    it('should mask a quarter range with the quarter names', () => {
      buildPicker({
        selectionType: 'quarter',
        startDate: new Date(2026, 1, 10),
        endDate: new Date(2026, 10, 15)
      })

      const values = getValueFields(fixtureEl.querySelector('#picker')).map(input => input.value)
      expect(values).toEqual(['Q1 2026', 'Q4 2026'])
    })
  })

  describe('range anchor', () => {
    const day = date => document.querySelector(`.date-picker-popup td.current[data-coreui-date="${new Date(2026, 7, date).toDateString()}"]`)
    const range = {
      calendarDate: new Date(2026, 7, 1), calendars: 1, endDate: new Date(2026, 7, 20), locale: 'en-US', startDate: new Date(2026, 7, 10)
    }
    const keydown = (element, key) => element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))

    it('should leave the range as it was when the panel closes after the first date, and open without the anchor', () => {
      const picker = buildPicker(range)
      const events = []
      fixtureEl.querySelector('#picker').addEventListener('startDateChange.coreui.date-range-picker', () => events.push('start'))

      picker.show()
      day(5).click()
      picker.hide()
      picker.show()

      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 7, 10), new Date(2026, 7, 20)])
      expect(events).toEqual([])
      expect([...document.querySelectorAll('.date-picker-popup .calendar-cell.selected')]).toEqual([day(10), day(20)])
    })

    it('should drop the anchor on the first Escape and close the panel on the second', () => {
      const picker = buildPicker(range)

      picker.show()
      day(5).focus()
      day(5).click()
      keydown(day(5), 'Escape')

      expect(picker._popup.isShown).toBeTrue()
      expect(picker._calendar._anchorDate).toBeNull()

      keydown(day(5), 'Escape')

      expect(picker._popup.isShown).toBeFalse()
      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 7, 10), new Date(2026, 7, 20)])
    })

    it('should close the panel on a range picked from an empty picker', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 7, 1), calendars: 1, locale: 'en-US' })

      picker.show()
      day(10).click()

      expect(picker._popup.isShown).toBeTrue()

      day(12).click()

      expect(picker._popup.isShown).toBeFalse()
      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 7, 10), new Date(2026, 7, 12)])
    })

    it('should close the panel on a range whose end does not change', () => {
      const picker = buildPicker(range)

      picker.show()
      day(5).click()
      day(20).click()

      expect(picker._popup.isShown).toBeFalse()
      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 7, 5), new Date(2026, 7, 20)])
    })

    it('should go back from end mode when the panel closes', () => {
      const picker = buildPicker(range)

      picker._input.getEndElement().click()
      picker.show()
      picker.hide()

      expect(picker._selectEndDate).toBeFalse()
    })

    it('should turn on end mode when the panel opens from the end field, and give the end the focus', () => {
      const picker = buildPicker(range)
      const end = picker._input.getEndElement().querySelector('.form-date-time-section')

      end.focus()
      keydown(end, 'F4')

      expect(picker._popup.isShown).toBeTrue()
      expect(picker._selectEndDate).toBeTrue()
      expect(document.activeElement).toBe(day(20))
    })

    it('should start a new range from the end field over a start the field refuses, and say so on the tab stop', () => {
      const picker = buildPicker({ ...range, disabledDates: [new Date(2026, 7, 10)], startDate: new Date(2026, 7, 10) })
      const el = fixtureEl.querySelector('#picker')
      const events = []
      const end = picker._input.getEndElement().querySelector('.form-date-time-section')

      for (const name of ['startDateChange', 'endDateChange']) {
        el.addEventListener(`${name}.coreui.date-range-picker`, () => events.push(name))
      }

      end.focus()
      keydown(end, 'F4')

      expect(picker._selectEndDate).toBeFalse()
      expect(day(10).getAttribute('aria-selected')).toEqual('true')

      const stop = fixtureEl.querySelector('.date-picker-popup td[tabindex="0"]')

      expect(document.getElementById(stop.getAttribute('aria-describedby')).textContent).toEqual('Pick the start of the range')

      day(25).click()

      expect(events).toEqual([])
      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 7, 10), new Date(2026, 7, 20)])
    })

    it('should open from the end field on a page within the limits for an end after them', () => {
      const picker = buildPicker({ ...range, endDate: new Date(2026, 9, 5), maxDate: new Date(2026, 7, 31) })
      const end = picker._input.getEndElement().querySelector('.form-date-time-section')

      end.focus()
      keydown(end, 'F4')

      expect(picker._selectEndDate).toBeTrue()
      expect(day(31)).not.toBeNull()
      expect([picker.getContext().startError, picker.getContext().endError]).toEqual([null, 'maxDate'])
    })

    it('should open on the end date in end mode when the end is not on the first page', () => {
      const picker = buildPicker({ endDate: new Date(2026, 8, 3), locale: 'en-US', startDate: new Date(2026, 7, 28) })
      const end = picker._input.getEndElement().querySelector('.form-date-time-section')

      end.focus()
      keydown(end, 'F4')

      expect(document.activeElement.dataset.coreuiDate).toEqual(new Date(2026, 8, 3).toDateString())

      picker.hide()
      picker.setRange(new Date(2026, 7, 10), new Date(2026, 9, 5))
      picker._input.getEndElement().click()
      picker.show()

      expect(document.activeElement.dataset.coreuiDate).toEqual(new Date(2026, 9, 5).toDateString())
    })

    it('should drop the anchor when focus moves to the start field', () => {
      const picker = buildPicker(range)

      picker.show()
      day(5).click()
      picker._input.getStartElement().querySelector('.form-date-time-section').dispatchEvent(new FocusEvent('focusin', { bubbles: true }))

      expect(picker._calendar._anchorDate).toBeNull()
      expect([...document.querySelectorAll('.date-picker-popup .calendar-cell.selected')]).toEqual([day(10), day(20)])
    })

    it('should hold a date before the start as a new anchor in end mode and keep the panel open', () => {
      const picker = buildPicker(range)

      picker._input.getEndElement().click()
      picker.show()
      day(5).click()

      expect(picker._popup.isShown).toBeTrue()
      expect(picker._selectEndDate).toBeFalse()
      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 7, 10), new Date(2026, 7, 20)])

      day(8).click()

      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 7, 5), new Date(2026, 7, 8)])
    })
  })

  describe('range selection', () => {
    it('should keep the time typed in a field when a pick in the calendar completes the range', () => {
      const picker = buildPicker({ calendars: 1, endDate: new Date(2026, 6, 16, 10), format: 'dd.MM.yyyy HH:mm', startDate: new Date(2026, 6, 14, 9), startName: 'from', type: 'datetime' }, '<form><div id="picker"></div></form>')
      const form = fixtureEl.querySelector('form')
      const hour = fixtureEl.querySelector('[data-coreui-range-start] [data-coreui-section="hour"]')
      const day = () => document.querySelector(`.date-picker-popup td.current[data-coreui-date="${new Date(2026, 6, 15).toDateString()}"]`)

      picker.show()
      hour.focus()
      hour.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowUp' }))
      hour.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowUp' }))

      for (let pick = 0; pick < 2; pick++) {
        day().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        day().focus()
        day().dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
        day().click()
      }

      expect([picker.getStartDate(), new FormData(form).get('from'), form.checkValidity()]).toEqual([new Date(2026, 6, 15, 11), '15.07.2026 11:00', false])
    })

    it('should show in the calendar a start date the field takes from a listener during a calendar pick', () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 10) })
      const el = fixtureEl.querySelector('#picker')

      el.addEventListener('dateChange.coreui.date-input', event => {
        if (event.date?.getDate() === 5) {
          DateInput.getInstance(event.target).setDate(new Date(2026, 6, 3))
        }
      })
      picker.show()
      const cell = day => [...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell[data-coreui-selectable]')].find(cell => cell.textContent.trim() === day)
      cell('5').click()
      cell('20').click()

      expect(picker.getStartDate()).toEqual(new Date(2026, 6, 3))
      expect([...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell.selected')].map(cell => cell.textContent.trim())).toEqual(['3', '20'])
    })

    it('should show in the calendar an end date the field takes from a listener during a calendar pick', () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 10) })
      const el = fixtureEl.querySelector('#picker')
      const pick = day => [...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell[data-coreui-selectable]')]
        .find(cell => cell.textContent.trim() === day)
        .click()

      el.addEventListener('dateChange.coreui.date-input', event => {
        if (event.date?.getDate() === 22) {
          DateInput.getInstance(event.target).setDate(new Date(2026, 6, 24))
        }
      })
      picker.show()
      pick('5')
      pick('22')

      expect(picker.getEndDate()).toEqual(new Date(2026, 6, 24))
      expect([...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell.selected')].map(cell => cell.textContent.trim())).toEqual(['5', '24'])
    })

    it('should show the whole range the fields hold in the calendar before the first change event', () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 10), locale: 'en-US', startDate: new Date(2026, 6, 1) })
      const el = fixtureEl.querySelector('#picker')
      const selected = []
      const record = () => selected.push([...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell.selected')].map(cell => cell.textContent.trim()))

      el.addEventListener('startDateChange.coreui.date-range-picker', record)
      el.addEventListener('endDateChange.coreui.date-range-picker', record)
      picker.show()
      picker.getContext().setRange(new Date(2026, 6, 5), new Date(2026, 6, 20))

      expect(selected).toEqual([['5', '20'], ['5', '20']])
    })

    it('should report both ends in the format of the selection type', () => {
      const picker = buildPicker({ locale: 'en-US', selectionType: 'month' })
      const formatted = []

      for (const name of ['startDateChange', 'endDateChange']) {
        fixtureEl.querySelector('#picker').addEventListener(`${name}.coreui.date-range-picker`, event => formatted.push([name, event.formattedDate]))
      }

      picker.getContext().setRange(new Date(2026, 6, 5), new Date(2026, 8, 20))

      expect(formatted).toEqual([['startDateChange', '2026-07'], ['endDateChange', '2026-09']])
    })

    it('should report the start date before the field error', () => {
      const max = new Date(2026, 6, 14)
      buildPicker({
        endDate: max, format: 'dd.MM.yyyy', maxDate: max, startDate: max
      })
      const el = fixtureEl.querySelector('#picker')
      const [day] = el.querySelectorAll('.form-date-time-section')
      const log = []

      el.addEventListener('startDateChange.coreui.date-range-picker', event => log.push(`start:${event.date?.getDate() ?? null}:${event.error}`))
      el.addEventListener('errorChange.coreui.date-input', event => log.push(`error:${event.error}`))
      day.focus()
      day.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))

      expect(log).toEqual(['start:15:maxDate', 'error:maxDate'])
    })

    it('should update both fields, emit both events, and close after the end date', () => {
      const picker = buildPicker()
      const el = fixtureEl.querySelector('#picker')
      const events = []
      el.addEventListener('startDateChange.coreui.date-range-picker', event => events.push(['start', event.date]))
      el.addEventListener('endDateChange.coreui.date-range-picker', event => events.push(['end', event.date]))

      picker.show()
      const popup = fixtureEl.querySelector('.date-picker-popup')
      const cells = popup.querySelectorAll('.calendar-cell[data-coreui-selectable]')
      cells[0].click()
      const remaining = popup.querySelectorAll('.calendar-cell[data-coreui-selectable]')
      remaining[5].click()

      expect(picker.getStartDate()).not.toBeNull()
      expect(picker.getEndDate()).not.toBeNull()
      expect(events.some(([type]) => type === 'start')).toBeTrue()
      expect(events.some(([type]) => type === 'end')).toBeTrue()
      expect(picker._popup.isShown).toBeFalse()
    })

    it.each([
      ['close the panel after an end the field refuses, and keep it as the end', '<div id="picker"></div>', false],
      ['show the end the field refuses in the calendar', '<div id="picker"><template data-coreui-template="footer"><button type="button" data-coreui-picker-action="close">OK</button></template></div>', true]
    ])('should %s', (_, html, isShown) => {
      const picker = buildPicker({
        calendarDate: new Date(2026, 6, 1), calendars: 1, inputOptions: { maxDate: new Date(2026, 6, 25) }, locale: 'en-US'
      }, html)
      const pick = day => [...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell[data-coreui-selectable]')]
        .find(cell => cell.textContent.trim() === day)
        .click()

      picker.show()
      pick('10')
      pick('28')

      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 6, 10), new Date(2026, 6, 28)])
      expect(picker._popup.isShown).toBe(isShown)
      expect([picker._calendar._startDate, picker._calendar._endDate]).toEqual([new Date(2026, 6, 10), new Date(2026, 6, 28)])
    })

    it('should keep the month of an end picked after navigating, with a footer', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 6, 1), calendars: 1, locale: 'en-US' }, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="close">OK</button>',
        '  </template>',
        '</div>'
      ].join(''))
      const pick = day => [...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell[data-coreui-selectable]')]
        .find(cell => cell.textContent.trim() === day && !cell.classList.contains('previous') && !cell.classList.contains('next'))
        .click()

      picker.show()
      pick('10')
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      pick('20')

      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 6, 10), new Date(2026, 7, 20)])
      expect(picker._calendar._calendarDate.getMonth()).toBe(7)
    })

    it('should keep the months shown after an end picked in the second panel when the mask moves the start, with a footer', () => {
      const picker = buildPicker({
        calendarDate: new Date(2026, 6, 1), format: 'MMMM yyyy', locale: 'en-US', startDate: new Date(2026, 6, 1)
      }, '<div id="picker"><template data-coreui-template="footer"><button type="button" data-coreui-picker-action="close">OK</button></template></div>')
      const cells = day => [...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell[data-coreui-selectable]')]
        .filter(cell => cell.textContent.trim() === day && !cell.classList.contains('previous') && !cell.classList.contains('next'))

      picker.show()
      cells('10')[0].click()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      cells('1')[1].click()

      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 6, 1), new Date(2026, 9, 1)])
      expect([picker._calendar._startDate, picker._calendar._endDate]).toEqual([new Date(2026, 6, 1), new Date(2026, 9, 1)])
      expect(picker._calendar._calendarDate.getMonth()).toBe(8)
    })

    it('should show in the open calendar a range an endDateChange listener sets, with a footer', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 6, 1), calendars: 1, locale: 'en-US' }, '<div id="picker"><template data-coreui-template="footer"><button type="button" data-coreui-picker-action="close">OK</button></template></div>')
      const pick = day => [...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell[data-coreui-selectable]')]
        .find(cell => cell.textContent.trim() === day && !cell.classList.contains('previous') && !cell.classList.contains('next'))
        .click()

      fixtureEl.querySelector('#picker').addEventListener('endDateChange.coreui.date-range-picker', () => {
        picker.setRange(new Date(2026, 6, 10), new Date(2026, 6, 24))
      }, { once: true })
      picker.show()
      pick('10')
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      pick('20')

      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 6, 10), new Date(2026, 6, 24)])
      expect(picker._calendar._calendarDate.getMonth()).toBe(6)
    })

    it('should stay open after the end date when a footer is projected', () => {
      const picker = buildPicker({}, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="close">OK</button>',
        '  </template>',
        '</div>'
      ].join(''))

      picker.show()
      const popup = fixtureEl.querySelector('.date-picker-popup')
      const cells = popup.querySelectorAll('.calendar-cell[data-coreui-selectable]')
      cells[0].click()
      popup.querySelectorAll('.calendar-cell[data-coreui-selectable]')[5].click()

      expect(picker.getEndDate()).not.toBeNull()
      expect(picker._popup.isShown).toBeTrue()

      popup.querySelector('[data-coreui-picker-action="close"]').click()
      expect(picker._popup.isShown).toBeFalse()
    })

    it('should render a projected footer in the date picker footer and name the popup the indicator controls', () => {
      const picker = buildPicker({}, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="close">OK</button>',
        '  </template>',
        '</div>'
      ].join(''))
      const indicator = fixtureEl.querySelector('.form-control-action')

      picker.show()

      expect(document.querySelector('.date-picker-popup > .date-picker-footer [data-coreui-picker-action="close"]')).not.toBeNull()
      expect(indicator.getAttribute('aria-controls')).toMatch(/^date-range-picker-popup-\d+$/)
      expect(document.getElementById(indicator.getAttribute('aria-controls'))).toEqual(document.querySelector('.date-picker-popup'))
    })

    it('should keep the picked range in the calendar when the end field is focused', () => {
      const picker = buildPicker({}, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="close">OK</button>',
        '  </template>',
        '</div>'
      ].join(''))

      picker.show()
      const popup = fixtureEl.querySelector('.date-picker-popup')
      popup.querySelectorAll('.calendar-cell[data-coreui-selectable]')[3].click()
      popup.querySelectorAll('.calendar-cell[data-coreui-selectable]')[8].click()

      const sections = fixtureEl.querySelectorAll('#picker .form-date-time-section')
      sections[sections.length - 1].dispatchEvent(new FocusEvent('focusin', { bubbles: true }))

      expect(popup.querySelectorAll('.calendar-cell.selected').length).toEqual(2)
    })

    it('should stay silent when the calendar picks the start it already holds', () => {
      const picker = buildPicker({ locale: 'en-US', startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) }, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="close">OK</button>',
        '  </template>',
        '</div>'
      ].join(''))
      const el = fixtureEl.querySelector('#picker')
      const events = []
      el.addEventListener('startDateChange.coreui.date-range-picker', event => events.push(['start', event.date]))
      el.addEventListener('endDateChange.coreui.date-range-picker', event => events.push(['end', event.date]))

      picker.show()
      fixtureEl.querySelector('#picker .form-date-time-section').dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Tue Jul 14 2026"]').click()

      expect(events).toEqual([])
      expect(picker.getStartDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should stay silent when the calendar picks the end it already holds', () => {
      const picker = buildPicker({ locale: 'en-US', startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) }, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="close">OK</button>',
        '  </template>',
        '</div>'
      ].join(''))
      const el = fixtureEl.querySelector('#picker')
      const events = []
      el.addEventListener('startDateChange.coreui.date-range-picker', event => events.push(['start', event.date]))
      el.addEventListener('endDateChange.coreui.date-range-picker', event => events.push(['end', event.date]))

      picker.show()
      const sections = fixtureEl.querySelectorAll('#picker .form-date-time-section')
      sections[sections.length - 1].dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Mon Jul 20 2026"]').click()

      expect(events).toEqual([])
      expect(picker.getEndDate()).toEqual(new Date(2026, 6, 20))
    })

    it('should stay silent when the field refuses a pick for a date that was already empty', () => {
      const picker = buildPicker({
        locale: 'en-US',
        calendarOptions: { calendarDate: new Date(2026, 6, 1) },
        inputOptions: { minDate: new Date(2026, 6, 20) }
      })
      const el = fixtureEl.querySelector('#picker')
      const events = []
      el.addEventListener('startDateChange.coreui.date-range-picker', event => events.push(['start', event.date]))

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Fri Jul 10 2026"]').click()

      expect(events).toEqual([])
      expect(picker.getStartDate()).toBeNull()
    })

    it('should aim the calendar at the end date when the end field is clicked, not when focus only reaches it', () => {
      const picker = buildPicker()
      const sections = fixtureEl.querySelectorAll('#picker .form-date-time-section')

      sections[sections.length - 1].dispatchEvent(new FocusEvent('focusin', { bubbles: true }))

      expect(picker._selectEndDate).toBeFalse()

      sections[sections.length - 1].click()

      expect(picker._selectEndDate).toBeTrue()

      sections[0].dispatchEvent(new FocusEvent('focusin', { bubbles: true }))

      expect(picker._selectEndDate).toBeFalse()
    })

    it('should aim the calendar at the end date when the end field has a floating label and its label is clicked', () => {
      const picker = buildPicker({ endFloatingLabel: 'End', startFloatingLabel: 'Start' })
      const label = picker._input.getEndElement().parentElement.querySelector('label')

      label.click()

      expect(picker._selectEndDate).toBeTrue()
    })

    it('should keep the panel inside the picker', () => {
      const picker = buildPicker()
      picker.show()

      expect(fixtureEl.querySelector('#picker').contains(fixtureEl.querySelector('.date-picker-popup'))).toBeTrue()
    })

    it('should select a full range after the start field was focused', () => {
      const picker = buildPicker()
      const el = fixtureEl.querySelector('#picker')

      // focusing a section of the start field steers the calendar to
      // start-date selection — it must NOT reset the range configuration
      el.querySelector('.form-date-time-section').dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      picker.show()

      const popup = fixtureEl.querySelector('.date-picker-popup')
      expect(popup.querySelectorAll('.calendar-nav')).toHaveSize(2)

      const cells = popup.querySelectorAll('.calendar-cell[data-coreui-selectable]')
      cells[0].click()
      popup.querySelectorAll('.calendar-cell[data-coreui-selectable]')[5].click()

      expect(picker.getStartDate()).not.toBeNull()
      expect(picker.getEndDate()).not.toBeNull()
      expect(picker.getEndDate().getTime()).toBeGreaterThan(picker.getStartDate().getTime())
    })

    it('should keep the popup open when navigating months', () => {
      const picker = buildPicker()

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()

      expect(picker._popup.isShown).toBeTrue()
      picker.hide()
    })
  })

  describe('announcements', () => {
    afterEach(() => {
      vi.useRealTimers()

      for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
        announcer.remove()
      }
    })

    it('should name the toggle with the range it holds and leave the picks of a closing panel to it', async () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 7, 1), calendars: 1, locale: 'en-US' })
      const toggle = fixtureEl.querySelector('[aria-haspopup]')

      expect(toggle.getAttribute('aria-label')).toEqual('Toggle calendar')

      toggle.focus()
      picker.show()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      const added = []
      const collect = records => {
        for (const record of records) {
          added.push(...[...record.addedNodes].filter(node => node.parentElement?.matches('[aria-live]')).map(node => node.textContent))
        }
      }

      const observer = new MutationObserver(collect)
      observer.observe(document.body, { childList: true, subtree: true })
      document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, 20).toDateString()}"]`).click()
      await Promise.resolve()
      document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, 23).toDateString()}"]`).click()
      vi.advanceTimersByTime(2000)
      collect(observer.takeRecords())
      observer.disconnect()

      expect(added).not.toContain('Selected range: Thursday, August 20, 2026 to Sunday, August 23, 2026')
      expect(toggle.getAttribute('aria-label')).toMatch(/^Toggle calendar, Thursday, August 20\s–\sSunday, August 23, 2026$/)

      picker.setRange(new Date(2026, 8, 1), new Date(2026, 8, 1))
      expect(toggle.getAttribute('aria-label')).toEqual('Toggle calendar, Tuesday, September 1, 2026')

      picker.clear()
      expect(toggle.getAttribute('aria-label')).toEqual('Toggle calendar')
    })

    it('should name the toggle with the calendar options given to the picker', () => {
      buildPicker({
        endDate: new Date(2026, 7, 24), firstDayOfWeek: 0, locale: 'en-US', selectionType: 'week', showWeekNumber: true, startDate: new Date(2026, 7, 10)
      })

      expect(fixtureEl.querySelector('[aria-haspopup]').getAttribute('aria-label')).toMatch(/^Toggle calendar, Week 33 – Week 35, August 9\s–\s29, 2026$/)
    })

    it('should announce a range picked in a panel that closes onto the field', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 7, 1), calendars: 1, locale: 'en-US' })
      const section = fixtureEl.querySelector('.form-date-time-section')

      section.focus()
      picker.show()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, 11).toDateString()}"]`).click()
      document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, 13).toDateString()}"]`).click()
      const messages = () => [...document.querySelectorAll('body > [data-coreui-live-announcer] > [aria-live="polite"] > *')].map(message => message.textContent)
      const message = 'Selected range: Tuesday, August 11, 2026 to Thursday, August 13, 2026'

      vi.advanceTimersByTime(450)
      expect(messages()).not.toContain(message)

      vi.advanceTimersByTime(100)
      expect(picker._popup.isShown).toBeFalse()
      expect(document.activeElement).toBe(section)
      expect(messages()).toContain(message)
    })

    it('should keep the panel open and the range, and announce nothing, for the first date of a new range', () => {
      const picker = buildPicker({
        calendarDate: new Date(2026, 7, 1), calendars: 1, endDate: new Date(2026, 7, 23), locale: 'en-US', startDate: new Date(2026, 7, 20)
      })

      picker.show()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, 18).toDateString()}"]`).click()
      vi.advanceTimersByTime(110)

      expect(picker._popup.isShown).toBeTrue()
      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 7, 20), new Date(2026, 7, 23)])
      expect(document.querySelectorAll('.date-picker-popup > [data-coreui-live-announcer] > [aria-live="polite"] > *').length).toEqual(0)
    })

    it('should announce the range a panel that stays open completes', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 7, 1), calendars: 1, locale: 'en-US' }, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="close">OK</button>',
        '  </template>',
        '</div>'
      ].join(''))

      fixtureEl.querySelector('[aria-haspopup]').focus()
      picker.show()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, 20).toDateString()}"]`).click()
      document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, 23).toDateString()}"]`).click()
      vi.advanceTimersByTime(110)

      expect([...document.querySelectorAll('.date-picker-popup > [data-coreui-live-announcer] > [aria-live="polite"] > *')].map(message => message.textContent)).toContain(
        'Selected range: Thursday, August 20, 2026 to Sunday, August 23, 2026'
      )
    })
  })

  describe('show/hide', () => {
    it('should toggle on indicator click and fire lifecycle events', async () => {
      const picker = buildPicker()
      const el = fixtureEl.querySelector('#picker')
      const calls = []
      for (const name of ['show', 'shown', 'hide', 'hidden']) {
        el.addEventListener(`${name}.coreui.date-range-picker`, () => calls.push(name))
      }

      const next = name => new Promise(resolve => {
        el.addEventListener(`${name}.coreui.date-range-picker`, resolve, { once: true })
      })

      const shown = next('shown')
      el.querySelector('.form-control-action').click()
      expect(el.classList.contains('show')).toBeTrue()
      expect(el.querySelector('.form-control-action').getAttribute('aria-expanded')).toEqual('true')
      expect(el.querySelector('.form-control-action').getAttribute('aria-controls')).toEqual(picker._menu.id)
      expect(calls).toEqual(['show'])
      await shown

      const hidden = next('hidden')
      el.querySelector('.form-control-action').click()
      expect(el.classList.contains('show')).toBeFalse()
      expect(el.querySelector('.form-control-action').getAttribute('aria-expanded')).toEqual('false')
      expect(calls).toEqual(['show', 'shown', 'hide'])
      await hidden

      expect(calls).toEqual(['show', 'shown', 'hide', 'hidden'])
      expect(picker._popup.isShown).toBeFalse()
    })

    it('should not open when show is prevented', async () => {
      const picker = buildPicker()
      const el = fixtureEl.querySelector('#picker')
      const shown = jasmine.createSpy('shown')
      el.addEventListener('show.coreui.date-range-picker', event => event.preventDefault())
      el.addEventListener('shown.coreui.date-range-picker', shown)

      picker.show()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(picker._popup.isShown).toBeFalse()
      expect(el.classList.contains('show')).toBeFalse()
      expect(shown).not.toHaveBeenCalled()
    })

    it('should stay open when hide is prevented', async () => {
      const picker = buildPicker()
      const el = fixtureEl.querySelector('#picker')
      const hidden = jasmine.createSpy('hidden')
      el.addEventListener('hide.coreui.date-range-picker', event => event.preventDefault())
      el.addEventListener('hidden.coreui.date-range-picker', hidden)

      picker.show()
      picker.hide()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(picker._popup.isShown).toBeTrue()
      expect(el.classList.contains('show')).toBeTrue()
      expect(hidden).not.toHaveBeenCalled()
    })

    it('should disable the indicator button when the picker is disabled', () => {
      buildPicker({ disabled: true })

      const indicator = fixtureEl.querySelector('.form-control-action')
      expect(indicator.disabled).toBeTrue()
    })

    it('should not open when disabled', () => {
      const picker = buildPicker({ disabled: true })

      picker.show()

      expect(picker._popup.isShown).toBeFalse()
    })

    it('should keep the panel closed and turn off its button and cleaner while readonly', () => {
      const picker = buildPicker({ cleaner: true, readonly: true })
      const showSpy = jasmine.createSpy('show')
      fixtureEl.querySelector('#picker').addEventListener('show.coreui.date-range-picker', showSpy)
      const indicator = fixtureEl.querySelector('.form-control-action')

      indicator.click()
      picker.show()

      expect(picker._popup.isShown).toBeFalse()
      expect(showSpy).not.toHaveBeenCalled()
      expect(indicator.disabled).toBeTrue()
      expect(fixtureEl.querySelector('.form-control-cleaner').disabled).toBeTrue()
      expect(fixtureEl.querySelector('.form-date-time-section').getAttribute('aria-readonly')).toEqual('true')
    })

    it('should make both fields read-only from the picker option over inputOptions', () => {
      buildPicker({ inputOptions: { readonly: false }, readonly: true })

      const sections = [...fixtureEl.querySelectorAll('.form-date-time-section')]
      expect(sections.length).toBeGreaterThan(0)
      expect(sections.every(section => section.getAttribute('aria-readonly') === 'true')).toBeTrue()
    })
  })

  describe('reopening', () => {
    it('should open an end outside the limits on the nearest page the limits allow', () => {
      buildPicker({ calendars: 1, endDate: new Date(2026, 11, 10), maxDate: new Date(2026, 9, 31), startDate: new Date(2026, 0, 10) })
      const end = fixtureEl.querySelector('[data-coreui-range-end] .form-date-time-section')

      end.focus()
      end.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'F4' }))

      expect(document.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('October 2026')
    })

    const shownMonth = () => ['.btn-month', '.btn-year'].map(selector => fixtureEl.querySelector(`.date-picker-popup ${selector}`)?.textContent).join(' ')
    const endSection = picker => picker._input.getEndElement().querySelector('.form-date-time-section')
    const range = {
      calendarDate: new Date(2026, 6, 1), calendars: 1, endDate: new Date(2026, 9, 20), locale: 'en-US', startDate: new Date(2026, 7, 10)
    }

    it('should open on the days of the start month after the years view and a month change', () => {
      const picker = buildPicker(range)

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-year').click()
      picker.hide()
      picker.show()

      expect(shownMonth()).toEqual('August 2026')
      expect(fixtureEl.querySelector('.date-picker-popup .calendar-cell-inner').classList.contains('day')).toBeTrue()
    })

    it('should open on the end month from the end field, also with calendarDate', () => {
      const picker = buildPicker(range)

      picker.show()
      picker.hide()
      endSection(picker).click()
      picker.show()

      expect(shownMonth()).toEqual('October 2026')
    })

    it('should open on the start month and on the end month from the end field over a calendarDate in calendarOptions', () => {
      const { calendarDate, ...rest } = range
      const picker = buildPicker({ ...rest, calendarOptions: { calendarDate } })

      picker.show()

      expect(shownMonth()).toEqual('August 2026')

      picker.hide()
      endSection(picker).click()
      picker.show()

      expect(shownMonth()).toEqual('October 2026')
    })

    it('should open on the months view of a month range picker', () => {
      const picker = buildPicker({ ...range, selectionType: 'month' })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-year').click()
      picker.hide()
      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup .calendar-cell-inner').classList.contains('month')).toBeTrue()
    })

    it('should not fire calendar change events when it starts the calendar over', () => {
      const picker = buildPicker(range)
      const el = fixtureEl.querySelector('#picker')
      const events = []

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-year').click()
      picker.hide()

      for (const name of ['calendarDateChange', 'calendarViewChange']) {
        el.addEventListener(`${name}.coreui.calendar`, () => events.push(name))
      }

      endSection(picker).click()
      picker.show()

      expect(events).toEqual([])
    })

    it('should announce no page when it starts the calendar over', () => {
      const picker = buildPicker(range)
      const messages = () => [...document.querySelectorAll('.date-picker-popup > [data-coreui-live-announcer] > [aria-live="polite"] > *')].map(message => message.textContent)

      onTestFinished(() => {
        vi.useRealTimers()

        for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
          announcer.remove()
        }
      })

      picker.show()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      vi.advanceTimersByTime(110)
      const next = fixtureEl.querySelector('.date-picker-popup .btn-next')
      next.focus()
      next.click()
      vi.advanceTimersByTime(110)

      expect(messages()).toEqual(['September 2026'])

      picker.hide()
      picker.show()
      vi.advanceTimersByTime(110)

      expect(messages()).toEqual([])
    })

    it('should open on calendarDate only while the range is empty', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 6, 1), calendars: 1, locale: 'en-US' })

      picker.show()

      expect(shownMonth()).toEqual('July 2026')

      picker.hide()
      picker.setEndDate(new Date(2026, 9, 20))
      picker.show()

      expect(shownMonth()).toEqual('October 2026')
    })
  })

  describe('a format without a year', () => {
    const day = number => [...document.querySelectorAll('.date-picker-popup .calendar-cell')]
      .find(cell => cell.textContent.trim() === String(number) && !cell.classList.contains('previous') && !cell.classList.contains('next'))

    beforeEach(() => {
      vi.useFakeTimers({ now: new Date(2026, 11, 22, 9), toFake: ['Date'] })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should pick a range across New Year', () => {
      const picker = buildPicker({ calendars: 1, format: 'MM/dd', locale: 'en-US' })
      picker.show()
      day(28).click()
      document.querySelector('.date-picker-popup .btn-next').click()
      day(3).click()

      expect([picker.getStartDate(), picker.getEndDate(), picker.getContext().endError]).toEqual([new Date(2026, 11, 28), new Date(2027, 0, 3), null])
      expect(fixtureEl.querySelector('.is-invalid')).toBeNull()
    })

    it('should open empty in referenceYear', () => {
      buildPicker({ calendars: 1, format: 'MM/dd', locale: 'en-US', referenceYear: 2027 }).show()

      expect(document.querySelector('.date-picker-popup .calendar-nav-date').textContent.replaceAll(/\s+/g, ' ')).toContain('December 2027')
    })
  })

  describe('picker toggle', () => {
    it('should return focus to the toggle after a range when the click that opened the panel left it without focus', () => {
      buildPicker({ calendarDate: new Date(2026, 7, 1), locale: 'en-US' })
      const toggle = fixtureEl.querySelector('[aria-haspopup]')

      toggle.click()

      for (const day of [14, 18]) {
        document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, day).toDateString()}"]`).click()
      }

      expect(document.activeElement).toBe(toggle)
    })

    it('should not render the toggle when pickerIcon is off', () => {
      buildPicker({ startDate: new Date(2026, 5, 1), pickerIcon: false })

      expect(fixtureEl.querySelector('.form-control-action')).toBeNull()
    })

    it('should open and close without a toggle', () => {
      const picker = buildPicker({ startDate: new Date(2026, 5, 1), pickerIcon: false })

      picker.show()

      expect(picker._popup.isShown).toBeTrue()

      picker.hide()

      expect(picker._popup.isShown).toBeFalse()
      expect(fixtureEl.querySelector('.form-control-action')).toBeNull()
    })

    it('should name the toggle after what it opens', () => {
      buildPicker({ startDate: new Date(2026, 5, 1) })

      expect(fixtureEl.querySelector('.form-control-action').getAttribute('aria-label')).toEqual('Toggle calendar')
    })

    it('should make the picker a group the page can name', () => {
      buildPicker({}, '<span id="period-label">Reporting period</span><div id="picker" aria-labelledby="period-label"></div>')
      const element = fixtureEl.querySelector('#picker')

      expect(element.getAttribute('role')).toEqual('group')
      expect(element.querySelector('.form-date-range').getAttribute('role')).toEqual('none')
      expect(element.querySelector('.form-date-range').hasAttribute('aria-labelledby')).toBeFalse()
    })

    it('should move focus to the first empty section of its own start date when a label of the picker is clicked', () => {
      buildPicker({ format: 'dd.MM.yyyy' }, '<textarea id="notes"></textarea><span id="period-label" class="form-label">Reporting period</span><label for="picker">Period</label><div id="picker" aria-labelledby="period-label"></div>')
      const start = fixtureEl.querySelector('#picker .form-date-time-section')

      for (const label of fixtureEl.querySelectorAll('.form-label, label')) {
        document.activeElement.blur()
        label.click()

        expect(document.activeElement).toEqual(start)
      }
    })

    it('should leave the focus where it is when a label of a disabled picker is clicked', () => {
      buildPicker({ disabled: true, format: 'dd.MM.yyyy' }, '<textarea id="notes"></textarea><span id="period-label" class="form-label">Reporting period</span><div id="picker" aria-labelledby="period-label"></div>')

      fixtureEl.querySelector('#period-label').click()

      expect(document.activeElement).toEqual(document.body)
    })

    it('should write role group over a role in the markup', () => {
      buildPicker({}, '<div id="picker" role="region" aria-label="Reporting period"></div>')

      expect(fixtureEl.querySelector('#picker').getAttribute('role')).toEqual('group')
    })

    it('should move the aria-describedby of the picker to both fields and give it back on dispose', () => {
      const picker = buildPicker({}, '<div id="picker" aria-describedby="period-help"></div>')
      const element = fixtureEl.querySelector('#picker')

      for (const field of element.querySelectorAll('.form-date-time')) {
        expect(field.getAttribute('aria-describedby')).toEqual('period-help')
      }

      expect(element.hasAttribute('aria-describedby')).toBeFalse()

      picker.dispose()

      expect(element.getAttribute('aria-describedby')).toEqual('period-help')
    })
  })

  describe('panel', () => {
    it('should name the panel by ariaPopupLabel', () => {
      expect(buildPicker()._menu.getAttribute('aria-label')).toEqual('Calendar')
      expect(buildPicker({ ariaPopupLabel: 'Your stay' })._menu.getAttribute('aria-label')).toEqual('Your stay')
    })
  })

  describe('cleaner', () => {
    it('should keep the cleaner a Tab stop, since select all clears only the focused end', async () => {
      buildPicker({ startDate: new Date(2026, 5, 1), endDate: new Date(2026, 5, 15) })
      const sections = fixtureEl.querySelectorAll('.form-date-time-section')

      sections[sections.length - 1].focus()
      await userEvent.keyboard('{Tab}')

      expect(document.activeElement).toBe(fixtureEl.querySelector('.form-control-cleaner'))
    })

    it('should name the cleaner after the value it clears', () => {
      buildPicker({ startDate: new Date(2026, 5, 1), endDate: new Date(2026, 5, 15) })

      expect(fixtureEl.querySelector('.form-control-cleaner').getAttribute('aria-label')).toEqual('Clear date range')
    })

    it('should clear both dates when the cleaner is clicked', () => {
      const picker = buildPicker({ startDate: new Date(2026, 5, 1), endDate: new Date(2026, 5, 15) })

      fixtureEl.querySelector('.form-control-cleaner').click()

      expect(picker.getStartDate()).toBeNull()
      expect(picker.getEndDate()).toBeNull()
    })

    it('should move focus to the start field once the cleaner has cleared the range', () => {
      buildPicker({ startDate: new Date(2026, 5, 1), endDate: new Date(2026, 5, 15) })
      const cleaner = fixtureEl.querySelector('.form-control-cleaner')

      cleaner.focus()
      cleaner.click()

      expect(document.activeElement).toBe(fixtureEl.querySelector('[data-coreui-range-start] .form-date-time-section'))
    })

    it('should not render a cleaner when the option is off', () => {
      buildPicker({ cleaner: false, startDate: new Date(2026, 5, 1) })

      expect(fixtureEl.querySelector('.form-control-cleaner')).toBeNull()
    })
  })

  describe('validation state', () => {
    const sectionStates = () => [...fixtureEl.querySelectorAll('.form-date-time-section')]
      .map(section => [section.getAttribute('aria-invalid'), section.getAttribute('aria-describedby')])

    it('should take a state the markup gives on the picker element with a data attribute as the given state of both ends, with the message after it, and let a valid range submit', () => {
      buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) }, '<form><div class="form-field"><div id="picker" data-coreui-validation-state="invalid"></div><div class="invalid-feedback">Already booked.</div></div></form>')
      const { id } = fixtureEl.querySelector('.invalid-feedback')

      expect(sectionStates()).toEqual(Array.from({ length: 6 }, () => ['true', id]))
      expect(fixtureEl.querySelector('.form-date-range')).toHaveClass('is-invalid')
      expect(fixtureEl.querySelector('#picker')).toHaveClass('is-invalid')
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should show a state given by the option or by setValidationState on the picker element, with the message after it', () => {
      const picker = buildPicker({
        endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14), validationState: 'invalid'
      }, '<form><div id="picker"></div><div class="invalid-feedback">Already booked.</div></form>')
      const feedback = fixtureEl.querySelector('.invalid-feedback')

      expect(fixtureEl.querySelector('#picker')).toHaveClass('is-invalid')
      expect(sectionStates()).toEqual(Array.from({ length: 6 }, () => ['true', feedback.id]))

      picker.setValidationState('valid')
      picker.setValidationState('invalid')

      expect(fixtureEl.querySelector('#picker')).toHaveClass('is-invalid')
      expect(sectionStates()).toEqual(Array.from({ length: 6 }, () => ['true', feedback.id]))
    })

    it('should show the order error on the picker element when only the start moves past the end', () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) })
      const element = fixtureEl.querySelector('#picker')

      picker.setRange(new Date(2026, 6, 25), new Date(2026, 6, 20))

      expect(element).toHaveClass('is-invalid')
    })

    it('should show the order error on the picker element when only the end moves before the start', () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) })

      picker.setRange(new Date(2026, 6, 14), new Date(2026, 6, 10))

      expect(fixtureEl.querySelector('#picker')).toHaveClass('is-invalid')
    })

    it('should show the limit error of an end on the picker element and take it off once the user clears it', () => {
      buildPicker({
        endDate: new Date(2026, 6, 20), locale: 'en-US', maxDate: new Date(2026, 6, 25), startDate: new Date(2026, 6, 14)
      })
      const element = fixtureEl.querySelector('#picker')
      const year = [...fixtureEl.querySelectorAll('[data-coreui-range-end] .form-date-time-section')].at(-1)
      const press = key => year.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

      year.focus()
      press('ArrowUp')

      expect(element).toHaveClass('is-invalid')

      press('Backspace')

      expect(element).not.toHaveClass('is-invalid')
    })

    it('should show the limit error of an end that keeps its date on the picker element, and take it off with the cleaner', () => {
      const picker = buildPicker({ locale: 'en-US', maxDate: new Date(2026, 6, 25) })
      const element = fixtureEl.querySelector('#picker')

      picker.setRange(null, new Date(2026, 6, 30))

      expect(picker.getEndDate()).toEqual(new Date(2026, 6, 30))
      expect(element).toHaveClass('is-invalid')

      fixtureEl.querySelector('.form-control-cleaner').click()

      expect(element).not.toHaveClass('is-invalid')
    })

    it('should show the order error on the picker element over a given valid state', () => {
      const picker = buildPicker({
        endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14), validationState: 'valid'
      }, '<div id="picker"></div><div class="invalid-feedback">Check-out has to be on or after check-in.</div>')
      const element = fixtureEl.querySelector('#picker')
      const feedback = fixtureEl.querySelector('.invalid-feedback')

      expect(element).toHaveClass('is-valid')

      picker.setRange(new Date(2026, 6, 20), new Date(2026, 6, 14))

      expect(element).toHaveClass('is-invalid')
      expect(element).not.toHaveClass('is-valid')
      expect(sectionStates()).toEqual(Array.from({ length: 6 }, () => ['true', feedback.id]))

      picker.setRange(new Date(2026, 6, 14), new Date(2026, 6, 20))

      expect(element).toHaveClass('is-valid')
    })

    it('should keep a given state through a range the page sets in a change listener during a template action', () => {
      const picker = buildPicker({
        endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14), validationState: 'invalid'
      }, '<form><div id="picker"></div></form>')

      fixtureEl.querySelector('#picker').addEventListener('endDateChange.coreui.date-range-picker', () => {
        picker.setRange(new Date(2026, 6, 2), new Date(2026, 6, 8))
      }, { once: true })
      picker.getContext().setRange(new Date(2026, 6, 1), new Date(2026, 6, 7))

      expect(picker.getStartDate()).toEqual(new Date(2026, 6, 2))
      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()
    })

    it('should keep the given state when a template action picks a range and when code sets one', () => {
      const picker = buildPicker({
        endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14), validationState: 'invalid'
      }, '<form><div id="picker"></div></form>')
      const form = fixtureEl.querySelector('form')

      picker.setRange(new Date(2026, 6, 15), new Date(2026, 6, 21))

      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()

      picker.getContext().setRange(new Date(2026, 6, 1), new Date(2026, 6, 7))

      expect(form.checkValidity()).toBeTrue()
      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()
      expect(fixtureEl.querySelector('#picker')).toHaveClass('is-invalid')
    })

    it('should take no state from a class or an aria-invalid the page writes on the picker element', async () => {
      buildPicker({ locale: 'en-US' }, '<div id="picker" aria-invalid="true"></div><div class="invalid-feedback">Already booked.</div>')

      fixtureEl.querySelector('#picker').classList.add('is-invalid')
      await Promise.resolve()

      expect(sectionStates()).toEqual(Array.from({ length: 6 }, () => [null, null]))
    })

    it('should keep the fields invalid while the end is before the start once the page clears the given state after a change of the user', () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 14), locale: 'en-US', startDate: new Date(2026, 6, 20) }, '<div id="picker" data-coreui-validation-state="invalid"></div>')

      const [day] = fixtureEl.querySelectorAll('[data-coreui-range-end] .form-date-time-section')
      day.focus()
      day.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      picker.setValidationState(null)

      expect(sectionStates()).toHaveSize(6)
      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()
      expect(fixtureEl.querySelector('.form-date-range')).toHaveClass('is-invalid')
    })

    it.each([
      ['picks a date in the calendar', picker => {
        picker.show()
        fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Mon Jul 20 2026"]').click()
      }],
      ['picks an end date in the calendar', picker => {
        fixtureEl.querySelector('[data-coreui-range-end] .form-date-time-section').focus()
        picker.show()
        fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Mon Jul 27 2026"]').click()
      }],
      ['clears the range with the cleaner', () => {
        fixtureEl.querySelector('.form-control-cleaner').click()
      }],
      ['types in one end', () => {
        const [month] = fixtureEl.querySelectorAll('[data-coreui-range-start] .form-date-time-section')
        month.focus()
        month.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      }]
    ])('should keep the given state on both ends and the frame when the user %s', (_, act) => {
      for (const markup of ['data-coreui-validation-state="invalid"', 'data-coreui-invalid="true"']) {
        const picker = buildPicker({ endDate: new Date(2026, 6, 24), locale: 'en-US', startDate: new Date(2026, 6, 14) }, `<form><div id="picker" ${markup}></div></form>`)

        act(picker)

        expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
        expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()
        expect(fixtureEl.querySelector('.form-date-range')).toHaveClass('is-invalid')
        picker.dispose()
      }
    })

    it.each([
      ['keep the given state through a native form reset', false],
      ['keep the given state when a reset listener cancels the reset', true]
    ])('should %s', async (_, cancel) => {
      buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) }, '<form><div id="picker" data-coreui-validation-state="invalid"></div></form>')
      const form = fixtureEl.querySelector('form')

      form.addEventListener('reset', event => {
        if (cancel) {
          event.preventDefault()
        }
      })
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(fixtureEl.querySelector('#picker').classList.contains('is-invalid')).toBeTrue()
      expect(fixtureEl.querySelector('.form-date-range').classList.contains('is-invalid')).toBeTrue()
      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()
    })

    it('should show the restored order to the date change listeners of a native reset', async () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) }, '<form><div id="picker"></div></form>')
      const element = fixtureEl.querySelector('#picker')
      const seen = []

      picker.setRange(new Date(2026, 6, 14), new Date(2026, 6, 10))

      expect(element).toHaveClass('is-invalid')

      element.addEventListener('endDateChange.coreui.date-range-picker', () => {
        seen.push([element.classList.contains('is-invalid'), sectionStates().some(([ariaInvalid]) => ariaInvalid === 'true')])
      })
      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(seen).toEqual([[false, false]])
    })

    it('should restore both ends before the first change event of a native reset', async () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) }, '<form><div id="picker"></div></form>')
      const element = fixtureEl.querySelector('#picker')
      const seen = []
      const record = event => seen.push([event.type, picker.getStartDate(), picker.getEndDate(), element.classList.contains('is-invalid')])

      picker.setRange(new Date(2026, 6, 1), new Date(2026, 6, 5))
      element.addEventListener('startDateChange.coreui.date-range-picker', record)
      element.addEventListener('endDateChange.coreui.date-range-picker', record)
      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(seen).toEqual([
        ['startDateChange.coreui.date-range-picker', new Date(2026, 6, 14), new Date(2026, 6, 20), false],
        ['endDateChange.coreui.date-range-picker', new Date(2026, 6, 14), new Date(2026, 6, 20), false]
      ])
    })

    it('should go back to picking the start after a native reset', async () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) }, '<form><div id="picker"></div><button type="reset">Reset</button></form>')
      const button = fixtureEl.querySelector('[type="reset"]')

      picker.setRange(new Date(2026, 6, 1), new Date(2026, 6, 5))
      picker._input.getEndElement().click()
      button.focus()
      button.click()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })
      picker.show()

      expect(picker._calendar._config.selectEndDate).toBeFalse()
      expect(picker._calendar._config.calendarDate).toBeNull()
    })

    it('should leave the restore of a cancelled native reset to the page', async () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) }, '<form><div id="picker"></div></form>')
      const form = fixtureEl.querySelector('form')

      picker.setRange(new Date(2026, 6, 1), new Date(2026, 6, 5))
      form.addEventListener('reset', event => event.preventDefault())
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect([picker.getStartDate(), picker.getEndDate()]).toEqual([new Date(2026, 6, 1), new Date(2026, 6, 5)])
    })

    it('should keep a state the page gives the picker after a native reset started', async () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) }, '<form><div id="picker" data-coreui-validation-state="valid"></div></form>')

      fixtureEl.querySelector('form').reset()
      picker.setValidationState('invalid')
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(fixtureEl.querySelector('#picker')).toHaveClass('is-invalid')
      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()
    })

    it('should change the state through setValidationState and keep it through changes made by code', () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) }, '<form><div id="picker"></div></form>')

      picker.setValidationState('invalid')
      picker.setRange(new Date(2026, 6, 15), new Date(2026, 6, 21))
      picker.clear()
      picker.reset()

      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()

      picker.setValidationState(null)

      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === null)).toBeTrue()
    })
  })

  describe('slot context', () => {
    it('should expose the range contract', () => {
      const picker = buildPicker()
      const context = picker.getContext()

      expect(Object.keys(context).toSorted()).toEqual(['clear', 'close', 'disabled', 'endDate', 'endError', 'isDateSelectable', 'reset', 'setRange', 'startDate', 'startError'])
    })

    it('should answer date selectability through the context', () => {
      const picker = buildPicker({
        disabledDates: [new Date(2026, 6, 15)],
        maxDate: new Date(2026, 6, 20),
        minDate: new Date(2026, 6, 10)
      })
      const { isDateSelectable } = picker.getContext()

      expect(isDateSelectable(new Date(2026, 6, 14))).toBeTrue()
      expect(isDateSelectable(new Date(2026, 6, 15))).toBeFalse()
      expect(isDateSelectable(new Date(2026, 6, 21))).toBeFalse()
      expect(isDateSelectable(new Date(2026, 6, 9))).toBeFalse()
      expect(isDateSelectable(null)).toBeFalse()
      expect(isDateSelectable('2026-07-14')).toBeFalse()
    })

    it('should set a range through the context and emit both events', () => {
      const picker = buildPicker()
      const el = fixtureEl.querySelector('#picker')
      const events = []
      el.addEventListener('startDateChange.coreui.date-range-picker', () => events.push('start'))
      el.addEventListener('endDateChange.coreui.date-range-picker', () => events.push('end'))

      picker.getContext().setRange(new Date(2026, 5, 1), new Date(2026, 5, 7))

      expect(picker.getStartDate()).toEqual(new Date(2026, 5, 1))
      expect(picker.getEndDate()).toEqual(new Date(2026, 5, 7))
      expect(events).toEqual(['start', 'end'])
    })

    it('should clear the range through the context', () => {
      const picker = buildPicker({
        startDate: new Date(2026, 5, 1),
        endDate: new Date(2026, 5, 15)
      })

      picker.getContext().clear()

      expect(picker.getStartDate()).toBeNull()
      expect(picker.getEndDate()).toBeNull()
    })

    it('should show the range in the calendar when the context sets it again after browsing', () => {
      const picker = buildPicker({ calendars: 1, locale: 'en-US' })

      picker.show()
      picker.getContext().setRange(new Date(2026, 8, 10), new Date(2026, 8, 20))
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      picker.getContext().setRange(new Date(2026, 8, 10), new Date(2026, 8, 20))

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('September 2026')
    })

    it('should show the start date when the context sets both ends of a range', () => {
      const picker = buildPicker({ calendars: 1, locale: 'en-US' })

      picker.show()
      picker.getContext().setRange(new Date(2026, 7, 26), new Date(2026, 8, 25))

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('August 2026')
    })

    it('should show the initial range in the calendar when the context resets it after browsing', () => {
      const picker = buildPicker({
        calendars: 1,
        endDate: new Date(2026, 8, 20),
        locale: 'en-US',
        startDate: new Date(2026, 8, 10)
      })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      picker.getContext().reset()

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('September 2026')
    })

    it('should show the start date over the calendarDate option', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 6, 1), calendars: 1, locale: 'en-US' })

      picker.show()
      picker.getContext().setRange(new Date(2026, 8, 10), new Date(2026, 8, 20))

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('September 2026')
    })

    it('should show the end date when the context sets only the end', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 8, 1), calendars: 1, locale: 'en-US' })

      picker.show()
      picker.getContext().setRange(null, new Date(2027, 0, 15))

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('January 2027')
    })

    it('should show the end date when the context sets only the end again after browsing', () => {
      const picker = buildPicker({ calendars: 1, locale: 'en-US' })

      picker.show()
      picker.getContext().setRange(null, new Date(2027, 0, 15))
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      picker.getContext().setRange(null, new Date(2027, 0, 15))

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('January 2027')
    })

    it('should show the end date when the context sets a start the picker rejects', () => {
      const picker = buildPicker({ calendars: 1, locale: 'en-US', minDate: new Date(2026, 8, 1) })

      picker.show()
      picker.getContext().setRange(new Date(2026, 7, 26), new Date(2026, 8, 25))
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      picker.getContext().setRange(new Date(2026, 7, 26), new Date(2026, 8, 25))

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('September 2026')
    })

    it('should keep the navigation month and year when the context turns the calendar', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 8, 1), calendars: 1, locale: 'en-US' })

      picker.show()
      const region = fixtureEl.querySelector('.date-picker-popup .calendar-nav-date')
      picker.getContext().setRange(new Date(2027, 0, 10), new Date(2027, 0, 20))

      expect(fixtureEl.querySelector('.date-picker-popup .calendar-nav-date')).toBe(region)
      expect(region.textContent).toContain('January')
    })

    it('should keep the months view when the context sets a range', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 8, 1), calendars: 1, locale: 'en-US' })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-month').click()
      picker.getContext().setRange(new Date(2027, 0, 10), new Date(2027, 0, 20))

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('2027')
    })

    it('should leave the calendar where it is when the context clears the range', () => {
      const picker = buildPicker({
        calendars: 1,
        endDate: new Date(2026, 8, 20),
        locale: 'en-US',
        startDate: new Date(2026, 8, 10)
      })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      picker.getContext().clear()

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('November 2026')
    })
  })

  describe('jQueryInterface', () => {
    it('should create date-range-picker', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'
      const el = fixtureEl.querySelector('#host')

      jQueryMock.fn.dateRangePicker = DateRangePicker.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.dateRangePicker.call(jQueryMock)

      expect(DateRangePicker.getInstance(el)).not.toBeNull()
      DateRangePicker.getInstance(el).dispose()
    })

    it('should pass the arguments to the method', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'
      const el = fixtureEl.querySelector('#host')

      jQueryMock.fn.dateRangePicker = DateRangePicker.jQueryInterface
      jQueryMock.elements = [el]

      const instance = DateRangePicker.getOrCreateInstance(el)
      const spy = spyOn(instance, 'setRange')

      jQueryMock.fn.dateRangePicker.call(jQueryMock, 'setRange', new Date(2027, 0, 15), new Date(2027, 0, 20))

      expect(spy).toHaveBeenCalledWith(new Date(2027, 0, 15), new Date(2027, 0, 20))
      instance.dispose()
    })

    it('should not re-create date-range-picker', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'
      const el = fixtureEl.querySelector('#host')
      const picker = new DateRangePicker(el)

      jQueryMock.fn.dateRangePicker = DateRangePicker.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.dateRangePicker.call(jQueryMock)

      expect(DateRangePicker.getInstance(el)).toEqual(picker)
      picker.dispose()
    })

    it('should call a public method by name', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'
      const el = fixtureEl.querySelector('#host')
      const picker = new DateRangePicker(el)
      const spy = spyOn(picker, 'show')

      jQueryMock.fn.dateRangePicker = DateRangePicker.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.dateRangePicker.call(jQueryMock, 'show')

      expect(spy).toHaveBeenCalled()
      picker.dispose()
    })

    it('should throw error on undefined method', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'
      const el = fixtureEl.querySelector('#host')
      const picker = new DateRangePicker(el)

      jQueryMock.fn.dateRangePicker = DateRangePicker.jQueryInterface
      jQueryMock.elements = [el]

      expect(() => {
        jQueryMock.fn.dateRangePicker.call(jQueryMock, 'undefinedMethod')
      }).toThrowError(TypeError, 'No method named "undefinedMethod"')

      picker.dispose()
    })
  })

  describe('fieldset', () => {
    it('should disable its fields and refuse to show inside a disabled fieldset', () => {
      const picker = buildPicker({}, '<fieldset disabled><div id="picker"></div></fieldset>')

      picker.show()

      expect(picker._element.classList.contains('show')).toBeFalse()
      expect([...picker._element.querySelectorAll('.form-date-time-section')].every(section => section.tabIndex === -1)).toBeTrue()

      fixtureEl.querySelector('fieldset').disabled = false
      picker.show()

      expect(picker._element.classList.contains('show')).toBeTrue()
    })
  })

  describe('dispose', () => {
    it('should open nothing and throw nothing when a listener disposes it as opening ends the entry of the start', () => {
      const picker = buildPicker({ endDate: new Date(2026, 6, 20), startDate: new Date(2026, 6, 14) })
      const month = fixtureEl.querySelector('[data-coreui-range-start] [data-coreui-section="month"]')

      fixtureEl.querySelector('#picker').addEventListener('startDateChange.coreui.date-range-picker', () => picker.dispose())
      month.focus()
      month.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: '1' }))

      expect(() => picker.show()).not.toThrow()
      expect(document.querySelector('.date-picker-popup.show')).toBeNull()
    })

    it('should follow its own options when built again after an open picker with others', () => {
      fixtureEl.innerHTML = '<div id="picker"></div>'
      const element = fixtureEl.querySelector('#picker')
      const first = new DateRangePicker(element, { size: 'lg' })

      first.show()
      first.dispose()
      pickers.push(new DateRangePicker(element, { disabled: true }))

      expect(element.getAttribute('role')).toEqual('group')
      expect(element.classList.contains('show')).toBeFalse()
      expect(element.querySelectorAll('.form-date-time')).toHaveLength(2)
      expect(element.querySelector('.form-control-action').disabled).toBeTrue()
    })

    it('should drop the listeners on the controls it built', () => {
      fixtureEl.innerHTML = '<div id="picker"></div>'
      const picker = new DateRangePicker(fixtureEl.querySelector('#picker'))
      const indicator = fixtureEl.querySelector('.form-control-action')
      const cleaner = fixtureEl.querySelector('.form-control-cleaner')
      const errors = []
      const onError = event => {
        event.preventDefault()
        errors.push(event.error)
      }

      window.addEventListener('error', onError)
      picker.dispose()
      indicator.click()
      cleaner.click()
      window.removeEventListener('error', onError)

      expect(errors).toEqual([])
    })

    it('should remove the controls it built', () => {
      fixtureEl.innerHTML = '<div id="picker"></div>'
      const el = fixtureEl.querySelector('#picker')
      const picker = new DateRangePicker(el)

      picker.dispose()

      expect(el.children).toHaveLength(0)
      expect(el.classList.contains('form-control-group')).toBe(false)
    })

    it('should build one set of controls when re-initialised on the same element', () => {
      fixtureEl.innerHTML = '<div id="picker"></div>'
      const el = fixtureEl.querySelector('#picker')
      new DateRangePicker(el) // eslint-disable-line no-new
      pickers.push(new DateRangePicker(el))

      expect(el.querySelectorAll('.form-date-time')).toHaveLength(2)
      expect(el.querySelectorAll('.form-control-icon')).toHaveLength(1)
      expect(el.querySelectorAll('.form-control-cleaner')).toHaveLength(1)
      expect(el.querySelectorAll('.form-control-action')).toHaveLength(1)
    })

    describe('from a listener of its own event', () => {
      const mountWith = type => {
        const picker = buildPicker({ locale: 'en-US', startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) })
        const element = fixtureEl.querySelector('#picker')

        element.addEventListener(`${type}.coreui.date-range-picker`, () => picker.dispose(), { once: true })

        return { element, picker }
      }

      const day = date => fixtureEl.querySelector(`.date-picker-popup .calendar-cell[data-coreui-date^="${date}"]`)

      const pickRange = () => {
        day('Fri Jul 03 2026').click()
        day('Sun Jul 05 2026').click()
      }

      const later = () => {
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      }

      it('should open from the toggle without an error when a show listener disposes it', () => {
        const { element, picker } = mountWith('show')

        expect(captureErrors(() => picker._toggleElement.click())).toEqual([])
        expect(DateRangePicker.getInstance(element)).toBeNull()
        expect(fixtureEl.querySelector('.date-picker-popup')).toBeNull()
        expect(captureErrors(later)).toEqual([])
      })

      it('should not throw from show() when a show listener disposes it', () => {
        const { picker } = mountWith('show')

        expect(() => picker.show()).not.toThrow()
        expect(captureErrors(later)).toEqual([])
      })

      for (const [name, close] of [
        ['picking a range', pickRange],
        ['Escape', () => day('Fri Jul 03 2026').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))],
        ['a click outside', () => document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))]
      ]) {
        it(`should close on ${name} without an error when a hide listener disposes it`, () => {
          const { element, picker } = mountWith('hide')

          picker.show()

          expect(captureErrors(close)).toEqual([])
          expect(DateRangePicker.getInstance(element)).toBeNull()
          expect(captureErrors(later)).toEqual([])
        })
      }

      it('should not throw from hide() when a hide listener disposes it', () => {
        const { picker } = mountWith('hide')

        picker.show()

        expect(() => picker.hide()).not.toThrow()
        expect(captureErrors(later)).toEqual([])
      })

      for (const type of ['startDateChange', 'endDateChange']) {
        it(`should pick a range without an error when a ${type} listener disposes it`, () => {
          const { element, picker } = mountWith(type)

          picker.show()

          expect(captureErrors(pickRange)).toEqual([])
          expect(DateRangePicker.getInstance(element)).toBeNull()
          expect(captureErrors(later)).toEqual([])
        })
      }
    })
  })

  describe('clear event', () => {
    const start = config => {
      fixtureEl.innerHTML = '<div></div>'
      const element = fixtureEl.querySelector('div')
      const picker = new DateRangePicker(element, config)
      const seen = []

      element.addEventListener('clear.coreui.date-range-picker', () => seen.push('clear'))

      return { picker, seen }
    }

    it('should fire when clear() removes a range, also one with only an end', () => {
      const whole = start({ endDate: new Date(2026, 0, 20), startDate: new Date(2026, 0, 15) })

      whole.picker.clear()
      expect(whole.seen).toEqual(['clear'])

      const endOnly = start({ endDate: new Date(2026, 0, 20) })

      endOnly.picker.clear()
      expect(endOnly.seen).toEqual(['clear'])
    })

    it('should not fire from the cleaner on an empty field', () => {
      const { picker, seen } = start({})

      picker._cleanerElement.click()

      expect(seen).toEqual([])
    })

    it('should not fire without a range', () => {
      const { picker, seen } = start({})

      picker.clear()

      expect(seen).toEqual([])
    })

    it('should fire after the date change events', () => {
      fixtureEl.innerHTML = '<div></div>'
      const element = fixtureEl.querySelector('div')
      const picker = new DateRangePicker(element, { endDate: new Date(2026, 0, 20), startDate: new Date(2026, 0, 15) })
      const seen = []

      for (const name of ['startDateChange', 'endDateChange', 'clear']) {
        element.addEventListener(`${name}.coreui.date-range-picker`, () => seen.push(name))
      }

      picker.clear()

      expect(seen.at(-1)).toBe('clear')
      expect(seen.length).toBeGreaterThan(1)
    })

    it('should fire from the cleaner and from a clear action in the footer', () => {
      for (const click of [picker => picker._cleanerElement.click(), picker => {
        picker.show()
        document.querySelector('[data-coreui-picker-action="clear"]').click()
      }]) {
        fixtureEl.innerHTML = '<div id="x"><template data-coreui-template="footer"><button type="button" data-coreui-picker-action="clear">Clear</button></template></div>'
        const element = fixtureEl.querySelector('#x')
        const picker = new DateRangePicker(element, { endDate: new Date(2026, 0, 20), startDate: new Date(2026, 0, 15) })
        const seen = []

        element.addEventListener('clear.coreui.date-range-picker', () => seen.push('clear'))
        click(picker)

        expect(seen).toEqual(['clear'])
        picker.dispose()
      }
    })
  })
})
