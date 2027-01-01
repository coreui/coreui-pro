import { cdp, userEvent } from 'vitest/browser'
import { onTestFinished, vi } from 'vitest'
import DateInput from '../../src/date-input.js'
import DatePicker from '../../src/date-picker.js'
import Dialog from '../../src/dialog.js'
import {
  captureErrors, clearFixture, getFixture, getValueField, jQueryMock
} from '../helpers/fixture.js'

describe('DatePicker', () => {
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
    const picker = new DatePicker(fixtureEl.querySelector('#picker'), config)
    pickers.push(picker)
    return picker
  }

  const pickMinutes = (value, scope = fixtureEl) => {
    const select = scope.querySelector('select.date-picker-time-select.minutes')
    select.value = String(value)
    select.dispatchEvent(new Event('change'))
  }

  describe('calendar options', () => {
    it('should pass the years-view arrow labels to the calendar', () => {
      const picker = buildPicker({
        ariaNavNextYearsLabel: 'Następne 12 lat', ariaNavPrevYearsLabel: 'Poprzednie 12 lat', date: '2026-08-10', selectionType: 'year'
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
      const picker = buildPicker({ ariaWeekNumberLabel: weekNumber => `Tydz. ${weekNumber}`, date: '2026-09-10', showWeekNumber: true })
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

  // The native <input type="date"> entry contract: opening puts focus on the
  // selected date; without one, on today; and when a max date has pushed both
  // out of reach, on the last date still selectable.
  describe('field-to-calendar sync', () => {
    it('should reflect a date entered in the field in the calendar', () => {
      const picker = buildPicker({ date: '2026-08-10' })
      picker.show()
      picker.hide()

      // the same path a typed value takes: the field validates and emits
      picker._input.setDate('2026-08-20', true)

      picker.show()

      const selected = fixtureEl.querySelector('.date-picker-popup [aria-selected="true"]')
      expect(new Date(selected.dataset.coreuiDate).getDate()).toEqual(20)
    })
  })

  describe('focus entry', () => {
    it('should land on the selected date, not on the first day of the grid', () => {
      const picker = buildPicker({ date: '2026-08-10' })
      picker.show()

      const active = document.activeElement
      expect(active.getAttribute('aria-selected')).toEqual('true')
      expect(new Date(active.dataset.coreuiDate).getDate()).toEqual(10)
    })

    it('should land on today when nothing is selected', () => {
      const picker = buildPicker()
      picker.show()

      expect(document.activeElement.getAttribute('aria-current')).toEqual('date')
    })

    it('should land on the limit today falls outside of', () => {
      // A fixed past view keeps this deterministic: today is never in it, so
      // the only anchor left is the max date closing the range.
      const picker = buildPicker({ calendarDate: '2020-05-20', maxDate: '2020-05-10' })
      picker.show()

      expect(new Date(document.activeElement.dataset.coreuiDate).getDate()).toEqual(10)
    })

    it('should land on the row of today in week selection', () => {
      const picker = buildPicker({ selectionType: 'week' })
      picker.show()

      expect(document.activeElement.tagName).toEqual('TR')
      expect(document.activeElement.querySelector('[aria-current="date"]')).not.toBeNull()
    })

    it('should land on the first week the limits allow when the week of today is before minDate', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 6, 15))
      onTestFinished(() => vi.useRealTimers())
      const picker = buildPicker({ locale: 'en-US', minDate: new Date(2026, 6, 22), selectionType: 'week' })
      picker.show()

      const today = fixtureEl.querySelector('.date-picker-popup [aria-current="date"]')
      const active = document.activeElement

      expect(today.closest('tr').getAttribute('aria-disabled')).toEqual('true')
      expect(active.tagName).toEqual('TR')
      expect(active.hasAttribute('data-coreui-selectable')).toBeTrue()
      expect([...active.querySelectorAll('[data-coreui-date]')].map(cell => new Date(cell.dataset.coreuiDate).getDate())).toContain(22)
    })

    it('should enter the calendar on today even when today cannot be picked', () => {
      const picker = buildPicker({ disabledDates: [new Date()] })
      picker.show()

      expect(document.activeElement.getAttribute('aria-current')).toEqual('date')
      expect(document.activeElement.getAttribute('aria-disabled')).toEqual('true')
      expect(document.activeElement.hasAttribute('data-coreui-selectable')).toBeFalse()
    })
  })

  describe('constructor', () => {
    it('should compose an input group, an indicator, and an empty calendar container', () => {
      const picker = buildPicker()

      const el = fixtureEl.querySelector('#picker')
      expect(el.classList.contains('date-picker')).toBeTrue()
      expect(el.classList.contains('form-control-group')).toBeTrue()
      expect(el.querySelector('.form-control-action')).not.toBeNull()

      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup .date-picker-calendar')).not.toBeNull()
    })

    it('should read an empty date from an errorChange listener while the field is built', () => {
      const read = []
      const onError = () => read.push(DatePicker.getInstance(fixtureEl.querySelector('#picker')).getDate())

      fixtureEl.addEventListener('errorChange.coreui.date-input', onError)
      onTestFinished(() => fixtureEl.removeEventListener('errorChange.coreui.date-input', onError))
      buildPicker({ date: new Date(2026, 6, 20), maxDate: new Date(2026, 6, 14) })

      expect(read).toEqual([null])
    })

    it('should check the options it reads under its own name', () => {
      for (const [option, value] of [['format', 42], ['monthNames', 'Jan'], ['selectionType', 7]]) {
        expect(() => buildPicker({ [option]: value })).toThrowError(new RegExp(`^DATE-PICKER: Option "${option}"`))
      }
    })

    it('should pass a format function and custom month names to the field', () => {
      const monthNames = ['Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze', 'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru']
      buildPicker({
        locale: 'en-US',
        format: 'MMMM yyyy',
        monthNames,
        date: new Date(2026, 0, 15)
      })

      expect(getValueField(fixtureEl.querySelector('#picker')).value).toEqual('Sty 2026')

      buildPicker({ locale: 'en-US', format: () => [{ type: 'year', length: 4 }], date: new Date(2026, 0, 15) })

      expect(getValueField(fixtureEl.querySelector('#picker')).value).toEqual('2026')
    })

    it('should not build the calendar until the popup opens', () => {
      const picker = buildPicker()

      expect(picker._calendar).toBeNull()
      expect(fixtureEl.querySelector('.date-picker-popup')).toBeNull()
      expect(fixtureEl.querySelector('.calendar')).toBeNull()

      picker.show()

      expect(picker._calendar).not.toBeNull()
      expect(fixtureEl.querySelector('.date-picker-popup .calendar')).not.toBeNull()
    })

    it('should seed the lazily built calendar with the current value', () => {
      const picker = buildPicker()
      picker.setDate(new Date(2026, 5, 15))

      picker.show()

      expect(picker._calendar._config.startDate).toEqual(new Date(2026, 5, 15))
    })

    it('should initialize the section input with the configured date', () => {
      const picker = buildPicker({ date: new Date(2026, 5, 15) })

      expect(picker.getDate()).toEqual(new Date(2026, 5, 15))
    })

    it('should render the indicator icon as inline SVG on currentColor', () => {
      buildPicker()

      const indicator = fixtureEl.querySelector('.form-control-action')
      const svg = indicator.querySelector('svg')
      expect(svg).not.toBeNull()
      expect(svg.getAttribute('fill')).toEqual('currentColor')
      expect(indicator.getAttribute('aria-label')).toEqual('Toggle calendar')
    })

    it('should accept a custom indicator icon and sanitize it', () => {
      buildPicker({
        pickerIcon: '<svg xmlns="http://www.w3.org/2000/svg"><script>window.hacked = true</script><circle r="8" /></svg>'
      })

      const indicator = fixtureEl.querySelector('.form-control-action')
      expect(indicator.querySelector('circle')).not.toBeNull()
      expect(indicator.querySelector('script')).toBeNull()
      expect(window.hacked).toBeUndefined()
    })

    it('should not render a footer without a template child', () => {
      const picker = buildPicker()

      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup')).not.toBeNull()
      expect(fixtureEl.querySelector('.date-picker-footer')).toBeNull()
    })

    it('should clone a footer template into the dropdown', () => {
      const picker = buildPicker({}, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="today">Today</button>',
        '    <button type="button" data-coreui-picker-action="close">OK</button>',
        '  </template>',
        '</div>'
      ].join(''))

      picker.show()

      const footer = fixtureEl.querySelector('.date-picker-popup .date-picker-footer')
      expect(footer).not.toBeNull()
      expect(footer.querySelectorAll('[data-coreui-picker-action]')).toHaveSize(2)
    })
  })

  describe('toggle name', () => {
    const toggle = () => fixtureEl.querySelector('[aria-haspopup]')

    it('should name the toggle with the date the picker holds', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' })

      expect(toggle().getAttribute('aria-label')).toEqual('Toggle calendar, Monday, August 10, 2026')

      picker.setDate(new Date(2026, 7, 14))
      expect(toggle().getAttribute('aria-label')).toEqual('Toggle calendar, Friday, August 14, 2026')

      picker.clear()
      expect(toggle().getAttribute('aria-label')).toEqual('Toggle calendar')
    })

    it('should name the toggle with the picked unit and, with the time selects, the time', () => {
      buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US', selectionType: 'month' })
      expect(toggle().getAttribute('aria-label')).toEqual('Toggle calendar, August 2026')

      buildPicker({ date: new Date(2026, 7, 10, 10, 30), locale: 'en-US', timepicker: true })
      expect(toggle().getAttribute('aria-label')).toEqual('Toggle calendar and time selection, Monday, August 10, 2026, 10:30:00 AM')
    })

    it('should name the toggle with the calendar options given to the picker', () => {
      buildPicker({
        date: new Date(2026, 7, 10), firstDayOfWeek: 0, locale: 'en-US', selectionType: 'week', showWeekNumber: true
      })

      expect(toggle().getAttribute('aria-label')).toMatch(/^Toggle calendar, Week 33, August 9\s–\s15, 2026$/)
    })

    it('should leave a toggle the page named itself alone', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' }, [
        '<div id="picker">',
        '  <button type="button" data-coreui-picker-toggle aria-label="Wybierz datę"></button>',
        '</div>'
      ].join(''))
      const own = fixtureEl.querySelector('[data-coreui-picker-toggle]')

      picker.setDate(new Date(2026, 7, 14))

      expect(own.getAttribute('aria-label')).toEqual('Wybierz datę')
    })

    it('should leave a toggle that shows its own text or is labelled by the page without a name of its own', () => {
      for (const own of [
        '<button type="button" data-coreui-picker-toggle>Pick a date</button>',
        '<span id="toggle-name">Pick</span><button type="button" data-coreui-picker-toggle aria-labelledby="toggle-name"></button>'
      ]) {
        buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' }, `<div id="picker">${own}</div>`)

        expect(fixtureEl.querySelector('[data-coreui-picker-toggle]').hasAttribute('aria-label')).toBeFalse()
      }
    })
  })

  describe('page announcements', () => {
    const popupMessages = () => [...document.querySelectorAll('.date-picker-popup > [data-coreui-live-announcer] > [aria-live="polite"] > *')].map(message => message.textContent)

    afterEach(() => {
      vi.useRealTimers()

      for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
        announcer.remove()
      }
    })

    it('should announce a page turn inside the panel, which hides the rest of the page', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' })

      picker.show()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      vi.advanceTimersByTime(110)

      expect(document.querySelector('.date-picker-popup').getAttribute('aria-modal')).toEqual('true')
      expect(document.querySelectorAll('[data-coreui-live-announcer] > * > *')).toHaveSize(0)

      const next = document.querySelector('.date-picker-popup .btn-next')
      next.focus()
      next.click()
      vi.advanceTimersByTime(110)

      expect(popupMessages()).toEqual(['September 2026'])
    })

    const pickedMessages = (picker, date) => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      const added = []
      const collect = records => {
        for (const record of records) {
          added.push(...[...record.addedNodes].filter(node => node.parentElement?.matches('[aria-live]') && !node.closest('[inert]')).map(node => node.textContent))
        }
      }

      const observer = new MutationObserver(collect)
      observer.observe(document.body, { childList: true, subtree: true })
      picker.show()
      document.querySelector(`.date-picker-popup [data-coreui-date="${date.toDateString()}"]`).click()
      vi.advanceTimersByTime(2000)
      collect(observer.takeRecords())
      observer.disconnect()

      return added.filter(message => message.startsWith('Selected'))
    }

    it('should leave a date picked in a panel that closes to the name of the toggle', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' })
      const toggle = fixtureEl.querySelector('[aria-haspopup]')
      toggle.focus()

      expect(pickedMessages(picker, new Date(2026, 7, 14))).toEqual([])
      expect(document.activeElement).toBe(toggle)
      expect(toggle.getAttribute('aria-label')).toEqual('Toggle calendar, Friday, August 14, 2026')
    })

    it('should announce a date picked in a panel that closes onto the field', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' })
      const section = fixtureEl.querySelector('.form-date-time-section')
      section.focus()

      expect(pickedMessages(picker, new Date(2026, 7, 14))).toEqual(['Selected date: Friday, August 14, 2026'])
      expect(document.activeElement).toBe(section)
    })

    it('should hold the message of a pick that closes the panel until the focus has been read', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' })
      const selected = () => [...document.querySelectorAll('[aria-live] > *')].filter(message => message.textContent.startsWith('Selected')).length
      fixtureEl.querySelector('.form-date-time-section').focus()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      picker.show()
      document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, 14).toDateString()}"]`).click()

      vi.advanceTimersByTime(450)
      expect(selected()).toEqual(0)

      vi.advanceTimersByTime(100)
      expect(selected()).toEqual(1)
    })

    it('should announce a date picked in a panel opened from code with nothing focused', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' })
      document.activeElement.blur()

      expect(pickedMessages(picker, new Date(2026, 7, 14))).toEqual(['Selected date: Friday, August 14, 2026'])
      expect(document.activeElement).toBe(fixtureEl.querySelector('.form-date-time-section'))
    })

    it('should announce a date picked in a panel that closes onto a toggle the page named itself', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' }, '<div id="picker"><button type="button" data-coreui-picker-toggle>Pick a date</button></div>')
      fixtureEl.querySelector('[data-coreui-picker-toggle]').focus()

      expect(pickedMessages(picker, new Date(2026, 7, 14))).toEqual(['Selected date: Friday, August 14, 2026'])
    })

    it('should announce a date picked in a panel that stays open', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US', timepicker: true })

      fixtureEl.querySelector('[aria-haspopup]').focus()
      picker.show()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, 14).toDateString()}"]`).click()
      vi.advanceTimersByTime(110)

      expect(document.querySelector('.date-picker-popup').classList).toContain('show')
      expect(popupMessages()).toEqual(['Selected date: Friday, August 14, 2026'])
    })

    it('should announce a page turned from a control of the panel outside the calendar', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' }, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="today">Today</button>',
        '  </template>',
        '</div>'
      ].join(''))

      picker.show()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      document.querySelector('.date-picker-footer [data-coreui-picker-action="today"]').focus()
      picker.getContext().setDate(new Date(2027, 0, 10))
      vi.advanceTimersByTime(110)

      expect(popupMessages()).toEqual(['January 2027'])
    })
  })

  describe('form payload', () => {
    it('should not submit a floating-label picker the page did not name', () => {
      buildPicker({ date: new Date(2026, 0, 15), floatingLabel: 'Pick a date', format: 'dd.MM.yyyy' }, '<form id="form"><div id="picker"></div></form>')

      expect([...new FormData(fixtureEl.querySelector('#form')).keys()]).toEqual([])
    })

    it('should submit under the configured name', () => {
      buildPicker({
        date: new Date(2026, 0, 15), floatingLabel: 'Pick a date', format: 'dd.MM.yyyy', name: 'when'
      }, '<form id="form"><div id="picker"></div></form>')

      expect([...new FormData(fixtureEl.querySelector('#form')).entries()])
        .toEqual([['when', '15.01.2026']])
    })
  })

  describe('show/hide', () => {
    it('should name the time selection by ariaTimeLabel, not by the ariaLabel of the field', () => {
      const timeBody = config => {
        const picker = buildPicker({ timepicker: true, ...config })
        picker.show()

        return picker._menu.querySelector('.date-picker-time-body')
      }

      expect(timeBody({ ariaLabel: 'Departure' }).getAttribute('aria-label')).toEqual('Time')

      const body = timeBody({ ariaTimeLabel: 'Godzina' })
      expect(body.getAttribute('aria-label')).toEqual('Godzina')
      expect(body.getAttribute('role')).toEqual('group')
    })

    it('should give the time selects the form it names', () => {
      const forms = config => {
        buildPicker({ timepicker: true, ...config }, '<form id="named"></form><form id="around"><div id="picker"></div></form>').show()

        return [...document.querySelectorAll('.date-picker-time-select')].map(select => select.form?.id)
      }

      expect(new Set(forms({ form: 'named' }))).toEqual(new Set(['named']))
      expect(new Set(forms())).toEqual(new Set(['around']))
    })

    it('should name the panel by ariaPopupLabel', () => {
      expect(buildPicker()._menu.getAttribute('aria-label')).toEqual('Calendar')
      expect(buildPicker({ ariaPopupLabel: 'Arrival day' })._menu.getAttribute('aria-label')).toEqual('Arrival day')
      expect(buildPicker({ timepicker: true })._menu.getAttribute('aria-label')).toEqual('Calendar and time selection')
      expect(buildPicker({ ariaPopupLabel: 'Arrival', timepicker: true })._menu.getAttribute('aria-label')).toEqual('Arrival')
    })

    it('should toggle on indicator click and fire lifecycle events', async () => {
      const picker = buildPicker()
      const el = fixtureEl.querySelector('#picker')
      const calls = []
      for (const name of ['show', 'shown', 'hide', 'hidden']) {
        el.addEventListener(`${name}.coreui.date-picker`, () => calls.push(name))
      }

      const next = name => new Promise(resolve => {
        el.addEventListener(`${name}.coreui.date-picker`, resolve, { once: true })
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
      el.addEventListener('show.coreui.date-picker', event => event.preventDefault())
      el.addEventListener('shown.coreui.date-picker', shown)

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
      el.addEventListener('hide.coreui.date-picker', event => event.preventDefault())
      el.addEventListener('hidden.coreui.date-picker', hidden)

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

    it('should keep the calendar closed while readonly, from the button, the keyboard and show()', () => {
      const picker = buildPicker({ cleaner: true, date: new Date(2026, 6, 14), readonly: true })
      const showSpy = jasmine.createSpy('show')
      fixtureEl.querySelector('#picker').addEventListener('show.coreui.date-picker', showSpy)
      const section = fixtureEl.querySelector('.form-date-time-section')

      fixtureEl.querySelector('.form-control-action').click()
      section.focus()
      for (const init of [{ key: 'F4' }, { key: 'ArrowDown', altKey: true }]) {
        section.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }))
      }

      picker.show()

      expect(picker._popup.isShown).toBeFalse()
      expect(showSpy).not.toHaveBeenCalled()
    })

    it('should disable the indicator button and the cleaner and keep the field readable while readonly', () => {
      buildPicker({ cleaner: true, date: new Date(2026, 6, 14), readonly: true })

      const cleaner = fixtureEl.querySelector('.form-control-cleaner')
      const indicator = fixtureEl.querySelector('.form-control-action')
      const section = fixtureEl.querySelector('.form-date-time-section')
      expect(indicator.disabled).toBeTrue()
      expect(cleaner.disabled).toBeTrue()
      expect(section.getAttribute('aria-readonly')).toEqual('true')
      expect(section.tabIndex).toEqual(0)
    })

    it('should take readonly from the picker option over inputOptions, both ways', () => {
      buildPicker({ date: new Date(2026, 6, 14), inputOptions: { readonly: false }, readonly: true })
      expect(fixtureEl.querySelector('.form-date-time-section').getAttribute('aria-readonly')).toEqual('true')

      buildPicker({ date: new Date(2026, 6, 14), inputOptions: { readonly: true } })
      expect(fixtureEl.querySelector('.form-date-time-section').hasAttribute('aria-readonly')).toBeFalse()
    })

    it('should leave the opening keys to the page while readonly', () => {
      buildPicker({ date: new Date(2026, 6, 14), readonly: true })
      const section = fixtureEl.querySelector('.form-date-time-section')

      section.focus()
      const prevented = [{ key: 'F4' }, { key: 'ArrowDown', altKey: true }].map(init => {
        const event = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true })
        section.dispatchEvent(event)
        return event.defaultPrevented
      })

      expect(prevented).toEqual([false, false])
    })
  })

  describe('reopening', () => {
    const shownMonth = () => ['.btn-month', '.btn-year'].map(selector => fixtureEl.querySelector(`.date-picker-popup ${selector}`)?.textContent).join(' ')

    it('should open on the days of the selected month after the years view and a month change', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 15), locale: 'en-US' })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-year').click()
      picker.hide()
      picker.show()

      expect(shownMonth()).toEqual('July 2026')
      expect(fixtureEl.querySelector('.date-picker-popup [aria-selected="true"]').dataset.coreuiDate).toEqual(new Date(2026, 6, 15).toDateString())
    })

    it('should open on the selected month, not on calendarDate', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 6, 1), date: new Date(2026, 8, 10), locale: 'en-US' })

      picker.show()

      expect(shownMonth()).toEqual('September 2026')
    })

    it('should open on the selected month over a calendarDate in calendarOptions', () => {
      const picker = buildPicker({ calendarOptions: { calendarDate: new Date(2026, 6, 1) }, date: new Date(2026, 8, 10), locale: 'en-US' })

      picker.show()

      expect(shownMonth()).toEqual('September 2026')
    })

    it('should open on calendarDate again once the value is cleared', () => {
      const picker = buildPicker({ calendarDate: new Date(2026, 6, 1), date: new Date(2026, 8, 10), locale: 'en-US' })

      picker.show()
      picker.hide()
      picker.clear()
      picker.show()

      expect(shownMonth()).toEqual('July 2026')
    })

    it('should open on the months view of a month picker', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 15), locale: 'en-US', selectionType: 'month' })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-year').click()
      picker.hide()
      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup .calendar-cell-inner').classList.contains('month')).toBeTrue()
    })

    it('should not fire calendar change events when it starts the calendar over', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 15), locale: 'en-US' })
      const el = fixtureEl.querySelector('#picker')
      const events = []

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-year').click()
      picker.hide()

      for (const name of ['calendarDateChange', 'calendarViewChange']) {
        el.addEventListener(`${name}.coreui.calendar`, () => events.push(name))
      }

      picker.show()

      expect(events).toEqual([])
    })

    it('should announce no page when it starts the calendar over', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 15), locale: 'en-US' })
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

      expect(messages()).toEqual(['August 2026'])

      picker.hide()
      picker.show()
      vi.advanceTimersByTime(110)

      expect(messages()).toEqual([])
    })

    it('should keep the time selects across openings', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 15, 10, 30), timepicker: true })

      picker.show()
      const selection = picker._selection
      picker.hide()
      picker.show()

      expect(picker._selection).toBe(selection)
      expect(fixtureEl.querySelectorAll('.date-picker-popup select.minutes')).toHaveSize(1)
    })
  })

  describe('markup roles', () => {
    const OWN_MARKUP = `<div id="picker" data-coreui-locale="en-US">
        <div data-coreui-picker-field></div>
        <button type="button" class="btn btn-subtle btn-sm" data-coreui-picker-cleaner><svg viewBox="0 0 16 16"><path d="M0 0h16"/></svg></button>
        <button type="button" class="btn btn-subtle btn-sm" data-coreui-picker-toggle>Pick a date <svg viewBox="0 0 16 16"><path d="M0 0h16"/></svg></button>
      </div>`

    it('should leave a disabled class on an adopted field to the picker, which stays enabled', () => {
      buildPicker({}, OWN_MARKUP.replace('<div data-coreui-picker-field>', '<div data-coreui-picker-field class="disabled">'))
      const field = fixtureEl.querySelector('[data-coreui-picker-field]')

      expect(getValueField(field).disabled).toBeFalse()
      expect(field.querySelector('.form-date-time-section').hasAttribute('aria-disabled')).toBeFalse()
    })

    it('should leave the tabindex of an adopted cleaner to the author', () => {
      buildPicker({ date: new Date(2026, 6, 14) }, OWN_MARKUP.replace('data-coreui-picker-cleaner>', 'tabindex="0" data-coreui-picker-cleaner>'))

      expect(fixtureEl.querySelector('[data-coreui-picker-cleaner]').getAttribute('tabindex')).toBe('0')

      fixtureEl.replaceChildren()
      buildPicker({ date: new Date(2026, 6, 14) }, OWN_MARKUP)

      expect(fixtureEl.querySelector('[data-coreui-picker-cleaner]').hasAttribute('tabindex')).toBeFalse()
    })

    it('should keep an adopted toggle when pickerIcon is off', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), pickerIcon: false }, OWN_MARKUP)
      const el = fixtureEl.querySelector('#picker')
      const toggle = el.querySelector('[data-coreui-picker-toggle]')

      expect(toggle).not.toBeNull()
      expect(toggle.hasAttribute('aria-label')).toBeFalse()

      picker.show()

      expect(toggle.getAttribute('aria-expanded')).toEqual('true')
    })

    it('should adopt the field, toggle and cleaner the author wrote instead of building its own', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14) }, OWN_MARKUP)
      const el = fixtureEl.querySelector('#picker')

      expect(el.querySelector('.form-control-action')).toBeNull()
      expect(el.querySelector('.form-control-cleaner')).toBeNull()
      expect(el.querySelector('[data-coreui-picker-field] .form-date-time-section')).not.toBeNull()
      expect(getValueField(el).value).toEqual('07/14/2026')

      el.querySelector('[data-coreui-picker-toggle]').click()
      expect(picker._popup.isShown).toBeTrue()
      el.querySelector('[data-coreui-picker-toggle]').click()
      expect(picker._popup.isShown).toBeFalse()

      el.querySelector('[data-coreui-picker-cleaner]').click()
      expect(picker.getDate()).toBeNull()
    })

    it('should name an adopted button by its label option only when it shows no text', () => {
      buildPicker({}, `<div id="picker" data-coreui-locale="en-US">
        <div data-coreui-picker-field></div>
        <button type="button" data-coreui-picker-cleaner><span aria-hidden="true">×</span></button>
        <button type="button" data-coreui-picker-toggle><svg viewBox="0 0 16 16"><title>Calendar</title><path d="M0 0h16"/></svg></button>
      </div>`)

      expect(fixtureEl.querySelector('[data-coreui-picker-cleaner]').getAttribute('aria-label')).toEqual('Clear date')
      expect(fixtureEl.querySelector('[data-coreui-picker-toggle]').getAttribute('aria-label')).toEqual('Toggle calendar')

      buildPicker({}, OWN_MARKUP)

      expect(fixtureEl.querySelector('[data-coreui-picker-toggle]').hasAttribute('aria-label')).toBeFalse()
    })

    it('should hide the icons of adopted buttons over an aria-hidden in the markup', () => {
      buildPicker({}, OWN_MARKUP.replaceAll('<svg', '<svg aria-hidden="false"'))

      for (const svg of fixtureEl.querySelectorAll('#picker svg')) {
        expect(svg.getAttribute('aria-hidden')).toEqual('true')
      }
    })

    it('should give an adopted toggle the accessibility it would have given its own', () => {
      const picker = buildPicker({}, OWN_MARKUP)
      const el = fixtureEl.querySelector('#picker')
      const toggle = el.querySelector('[data-coreui-picker-toggle]')

      expect(toggle.hasAttribute('aria-label')).toBeFalse()
      expect(toggle.getAttribute('aria-haspopup')).toEqual('dialog')
      expect(toggle.getAttribute('aria-expanded')).toEqual('false')
      expect(toggle.hasAttribute('aria-controls')).toBeFalse()

      picker.show()

      expect(toggle.getAttribute('aria-controls')).toEqual(picker._menu.id)
      expect(el.querySelector('[data-coreui-picker-cleaner]').getAttribute('aria-label')).toEqual('Clear date')

      for (const svg of el.querySelectorAll('svg')) {
        expect(svg.getAttribute('aria-hidden')).toEqual('true')
      }

      expect(toggle.getAttribute('aria-expanded')).toEqual('true')

      picker.hide()

      expect(toggle.hasAttribute('aria-controls')).toBeFalse()
      expect(toggle.getAttribute('aria-expanded')).toEqual('false')
    })

    it('should keep the aria-label of a field the author wrote over floatingLabel', () => {
      buildPicker({ floatingLabel: 'When' }, '<div id="picker"><div data-coreui-picker-field aria-label="Arrival date"></div></div>')

      expect(fixtureEl.querySelector('[data-coreui-picker-field]').getAttribute('aria-label')).toEqual('Arrival date')
    })

    it('should pass the placeholder to its field', () => {
      const picker = buildPicker({ placeholder: 'Pick a date' })
      const field = picker._element.querySelector('.form-date-time')

      expect(field.dataset.placeholder).toEqual('Pick a date')
      expect(field.getAttribute('aria-label')).toEqual('Pick a date')
      expect(Object.hasOwn(picker._element.dataset, 'placeholder')).toBeFalse()
    })

    it('should keep a label equal to the default over the placeholder', () => {
      const picker = buildPicker({ ariaLabel: 'Date input', placeholder: 'Pick a date' })

      expect(picker._element.querySelector('.form-date-time').getAttribute('aria-label')).toEqual('Date input')
    })

    it('should give its field the aria-label of inputOptions over floatingLabel', () => {
      buildPicker({ floatingLabel: 'When', inputOptions: { ariaLabel: 'Arrival date' } })

      expect(fixtureEl.querySelector('.form-date-time').getAttribute('aria-label')).toEqual('Arrival date')
    })

    it('should move focus to the first empty section of its field when a label of the picker is clicked', () => {
      buildPicker({ format: 'dd.MM.yyyy' }, '<label for="picker" class="form-label">Delivery</label><span id="delivery-label" class="form-label">Delivery date</span><div id="picker" aria-labelledby="delivery-label"></div>')
      const firstSection = fixtureEl.querySelector('.form-date-time-section')

      for (const label of fixtureEl.querySelectorAll('.form-label')) {
        document.activeElement.blur()
        label.click()

        expect(document.activeElement).toEqual(firstSection)
      }
    })

    it('should pass the aria-labelledby of the picker to its field', () => {
      buildPicker({}, '<span id="delivery-label">Delivery date</span><div id="picker" aria-labelledby="delivery-label"></div>')

      expect(fixtureEl.querySelector('.form-date-time').getAttribute('aria-labelledby')).toEqual('delivery-label')
    })

    it('should move the aria-label, aria-labelledby and aria-describedby of the picker to its field, and give them back on dispose', () => {
      const picker = buildPicker({}, '<span id="delivery-help">Weekdays only</span><div id="picker" aria-label="Delivery date" aria-describedby="delivery-help"></div>')
      const element = fixtureEl.querySelector('#picker')
      const field = element.querySelector('.form-date-time')

      expect(field.getAttribute('aria-label')).toEqual('Delivery date')
      expect(field.getAttribute('aria-describedby')).toEqual('delivery-help')
      expect(field.querySelector('.form-date-time-section').getAttribute('aria-describedby')).toEqual('delivery-help')
      expect(element.hasAttribute('aria-label')).toBeFalse()
      expect(element.hasAttribute('aria-describedby')).toBeFalse()

      picker.dispose()

      expect(element.getAttribute('aria-label')).toEqual('Delivery date')
      expect(element.getAttribute('aria-describedby')).toEqual('delivery-help')
    })

    it('should take the aria-labelledby off the picker once its field carries it', () => {
      buildPicker({}, '<div id="picker" aria-labelledby="delivery-label"></div>')

      expect(fixtureEl.querySelector('#picker').hasAttribute('aria-labelledby')).toBeFalse()
    })

    it('should move both an aria-label and an aria-labelledby of the picker, so the browser picks the name', () => {
      buildPicker({}, '<div id="picker" aria-label="Arrival" aria-labelledby="delivery-label"></div>')
      const field = fixtureEl.querySelector('.form-date-time')

      expect(field.getAttribute('aria-label')).toEqual('Arrival')
      expect(field.getAttribute('aria-labelledby')).toEqual('delivery-label')
      expect(fixtureEl.querySelector('#picker').hasAttribute('aria-labelledby')).toBeFalse()
    })

    it('should keep an aria-labelledby the author wrote on the field, and take a forwarded one back on dispose', () => {
      const own = buildPicker({}, '<div id="picker" aria-labelledby="delivery-label"><div data-coreui-picker-field aria-labelledby="own-label"></div></div>')

      expect(fixtureEl.querySelector('[data-coreui-picker-field]').getAttribute('aria-labelledby')).toEqual('own-label')

      own.dispose()
      const forwarded = buildPicker({}, '<div id="picker" aria-labelledby="delivery-label"><div data-coreui-picker-field></div></div>')
      const field = fixtureEl.querySelector('[data-coreui-picker-field]')

      expect(field.getAttribute('aria-labelledby')).toEqual('delivery-label')

      forwarded.dispose()

      expect(field.hasAttribute('aria-labelledby')).toBeFalse()
    })

    it.each([
      ['a floating label', { floatingLabel: 'Pick a date' }, '<div id="picker" aria-labelledby="delivery-label"></div>'],
      ['an ariaLabel in inputOptions', { inputOptions: { ariaLabel: 'Arrival date' } }, '<div id="picker" aria-labelledby="delivery-label"></div>'],
      ['a role on the picker', {}, '<div id="picker" role="group" aria-labelledby="delivery-label"></div>']
    ])('should move the aria-labelledby of the picker to its field over %s', (_, config, html) => {
      buildPicker(config, html)

      expect(fixtureEl.querySelector('.form-date-time').getAttribute('aria-labelledby')).toEqual('delivery-label')
      expect(fixtureEl.querySelector('#picker').hasAttribute('aria-labelledby')).toBeFalse()
    })

    it('should leave the name of the picker on it when the field the author wrote has its own', () => {
      buildPicker({}, '<div id="picker" aria-label="Delivery" aria-labelledby="delivery-label"><div data-coreui-picker-field aria-label="Arrival date"></div></div>')
      const field = fixtureEl.querySelector('[data-coreui-picker-field]')
      const element = fixtureEl.querySelector('#picker')

      expect(field.getAttribute('aria-label')).toEqual('Arrival date')
      expect(field.hasAttribute('aria-labelledby')).toBeFalse()
      expect(element.getAttribute('aria-label')).toEqual('Delivery')
      expect(element.getAttribute('aria-labelledby')).toEqual('delivery-label')
    })

    it('should add the description of the picker after one the field the author wrote carries', () => {
      const picker = buildPicker({}, '<div id="picker" aria-describedby="delivery-help"><div data-coreui-picker-field aria-describedby="own-help"></div></div>')
      const field = fixtureEl.querySelector('[data-coreui-picker-field]')

      expect(field.getAttribute('aria-describedby')).toEqual('own-help delivery-help')

      picker.dispose()

      expect(field.getAttribute('aria-describedby')).toEqual('own-help')
      expect(fixtureEl.querySelector('#picker').getAttribute('aria-describedby')).toEqual('delivery-help')
    })

    it('should list a description the field already carries once', () => {
      const picker = buildPicker({}, '<div id="picker" aria-describedby="delivery-help"><div data-coreui-picker-field aria-describedby="delivery-help own-help"></div></div>')
      const field = fixtureEl.querySelector('[data-coreui-picker-field]')

      expect(field.getAttribute('aria-describedby')).toEqual('delivery-help own-help')

      picker.dispose()

      expect(field.getAttribute('aria-describedby')).toEqual('delivery-help own-help')
    })

    it('should put back an aria-controls the author wrote', () => {
      const picker = buildPicker({}, '<div id="picker"><div data-coreui-picker-field></div><button type="button" aria-controls="help" data-coreui-picker-toggle></button></div>')
      const toggle = fixtureEl.querySelector('[data-coreui-picker-toggle]')

      picker.show()

      expect(toggle.getAttribute('aria-controls')).toEqual(picker._menu.id)

      picker.hide()

      expect(toggle.getAttribute('aria-controls')).toEqual('help')

      picker.dispose()

      expect(toggle.getAttribute('aria-controls')).toEqual('help')
    })

    it('should keep the name the author gave the toggle', () => {
      buildPicker({}, '<div id="picker"><div data-coreui-picker-field></div><button type="button" aria-label="Open" data-coreui-picker-toggle></button></div>')

      expect(fixtureEl.querySelector('[data-coreui-picker-toggle]').getAttribute('aria-label')).toEqual('Open')
    })

    it('should disable an adopted toggle and cleaner when the picker is disabled', () => {
      buildPicker({ disabled: true }, OWN_MARKUP)

      expect(fixtureEl.querySelector('[data-coreui-picker-toggle]').disabled).toBeTrue()
      expect(fixtureEl.querySelector('[data-coreui-picker-cleaner]').disabled).toBeTrue()
      expect(fixtureEl.querySelector('[data-coreui-picker-toggle]').hasAttribute('aria-disabled')).toBeFalse()
    })

    it('should disable an adopted toggle and cleaner when the picker is readonly', () => {
      buildPicker({ readonly: true }, OWN_MARKUP)

      expect(fixtureEl.querySelector('[data-coreui-picker-toggle]').disabled).toBeTrue()
      expect(fixtureEl.querySelector('[data-coreui-picker-cleaner]').disabled).toBeTrue()
      expect(fixtureEl.querySelector('[data-coreui-picker-toggle]').hasAttribute('aria-disabled')).toBeFalse()
    })

    it('should mark an adopted toggle and cleaner that are not buttons as disabled from the options on every start', () => {
      const markup = `<div id="picker" data-coreui-locale="en-US">
          <div data-coreui-picker-field></div>
          <span role="button" tabindex="0" data-coreui-picker-cleaner>Clear</span>
          <span data-coreui-picker-toggle>Pick a date</span>
        </div>`

      for (const config of [{ disabled: true }, { readonly: true }]) {
        const picker = buildPicker(config, markup)
        const cleaner = fixtureEl.querySelector('[data-coreui-picker-cleaner]')
        const toggle = fixtureEl.querySelector('[data-coreui-picker-toggle]')

        expect([cleaner.getAttribute('aria-disabled'), toggle.hasAttribute('aria-disabled')]).toEqual(['true', false])
        expect([cleaner, toggle].every(action => action.classList.contains('disabled'))).toBeTrue()

        picker.dispose()
        pickers.length = 0
        pickers.push(new DatePicker(fixtureEl.querySelector('#picker')))

        expect(cleaner.hasAttribute('aria-disabled')).toBeFalse()
        expect([cleaner, toggle].some(action => action.classList.contains('disabled'))).toBeFalse()

        pickers.pop().dispose()
      }
    })

    it('should keep the value when an adopted cleaner that is not a button is clicked while disabled or readonly', () => {
      for (const config of [{ disabled: true }, { readonly: true }]) {
        const picker = buildPicker({ date: new Date(2026, 6, 14), ...config }, `<div id="picker" data-coreui-locale="en-US">
            <div data-coreui-picker-field></div>
            <span role="button" tabindex="0" data-coreui-picker-cleaner>Clear</span>
          </div>`)

        fixtureEl.querySelector('[data-coreui-picker-cleaner]').click()

        expect(picker.getDate()).toEqual(new Date(2026, 6, 14))
      }
    })

    it('should leave the author\'s elements in place on dispose', () => {
      const picker = buildPicker({}, OWN_MARKUP)
      const el = fixtureEl.querySelector('#picker')

      picker.dispose()
      pickers.length = 0

      expect(el.querySelector('[data-coreui-picker-field]')).not.toBeNull()
      expect(el.querySelector('[data-coreui-picker-toggle]')).not.toBeNull()
      expect(el.querySelector('[data-coreui-picker-cleaner]')).not.toBeNull()
    })

    it('should keep the field and the calendar on the one date the picker owns', () => {
      const picker = buildPicker({ locale: 'en-US', date: new Date(2026, 6, 14) })
      const emitted = []
      fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-picker', event => emitted.push(event.date))

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Mon Jul 20 2026"]').click()
      expect(picker.getDate()).toEqual(new Date(2026, 6, 20))
      expect(picker._calendar._startDate).toEqual(new Date(2026, 6, 20))

      picker.getContext().setDate(new Date(2026, 6, 20))
      expect(emitted.length).toBe(1)

      picker.setDate(new Date(2026, 6, 21))
      expect(getValueField(fixtureEl.querySelector('#picker')).value).toEqual('07/21/2026')
      expect(picker._calendar._startDate).toEqual(new Date(2026, 6, 21))
      expect(emitted.length).toBe(1)
    })
  })

  describe('inside a dialog', () => {
    it('should take the first Escape for itself and leave the second to the dialog', async () => {
      const picker = buildPicker({}, '<dialog class="dialog dialog-instant" id="dialog"><div id="picker"></div></dialog>')
      const dialogEl = fixtureEl.querySelector('#dialog')
      const dialog = new Dialog(dialogEl)
      const hidden = new Promise(resolve => {
        dialogEl.addEventListener('hidden.coreui.dialog', resolve)
      })

      await dialog.show()
      picker.show()
      expect(picker._popup.isShown).toBeTrue()

      await userEvent.keyboard('{Escape}')
      expect(picker._popup.isShown).toBeFalse()
      expect(dialogEl.open).toBeTrue()

      await userEvent.keyboard('{Escape}')
      await hidden
      expect(dialogEl.open).toBeFalse()

      dialog.dispose()
    })
  })

  describe('dateChange payload', () => {
    it('should report reset() and today() as changes', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14) })
      const emitted = []
      fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-picker', event => emitted.push(event.date))

      picker.setDate(new Date(2026, 6, 20))
      picker.reset()
      picker.today()

      expect(emitted.length).toBe(2)
      expect(emitted[0]).toEqual(new Date(2026, 6, 14))
      expect(emitted[1]).toEqual(picker.getDate())
    })

    it('should report the date before the field error on a write of its own', () => {
      const max = new Date(2026, 6, 14)
      const picker = buildPicker({ date: max, format: 'dd.MM.yyyy', maxDate: max })
      const el = fixtureEl.querySelector('#picker')
      const log = []

      el.addEventListener('dateChange.coreui.date-picker', event => log.push(`date:${event.date.getDate()}:${event.error}`))
      el.addEventListener('errorChange.coreui.date-input', event => log.push(`error:${event.error}`))
      picker.getContext().setDate(new Date(2026, 6, 20))

      expect(log).toEqual(['date:20:maxDate', 'error:maxDate'])
    })

    it('should reject a date of the wrong type with its own option error', () => {
      const picker = buildPicker()

      expect(() => picker.setDate(0)).toThrow('DATE-PICKER: Option "date" provided type "number" but expected type "(date|string|null)".')
    })

    it('should show a date setDate gives in the open calendar and the toggle name, without an event', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US' })
      const el = fixtureEl.querySelector('#picker')
      const events = []
      for (const type of ['input', 'change', 'dateChange.coreui.date-input', 'dateChange.coreui.date-picker']) {
        el.addEventListener(type, () => events.push(type))
      }

      picker.show()
      picker.setDate(new Date(2026, 8, 3))

      expect(fixtureEl.querySelector('.date-picker-popup .calendar-cell.selected').textContent.trim()).toEqual('3')
      expect(fixtureEl.querySelector('[aria-haspopup]').getAttribute('aria-label')).toEqual('Toggle calendar, Thursday, September 3, 2026')
      expect(events).toEqual([])
    })

    it('should report the date before the field error from the keyboard, and only the error from setDate', () => {
      const max = new Date(2026, 6, 14)
      const picker = buildPicker({ date: max, format: 'dd.MM.yyyy', maxDate: max })
      const el = fixtureEl.querySelector('#picker')
      const [day] = el.querySelectorAll('.form-date-time-section')
      const log = []

      el.addEventListener('dateChange.coreui.date-picker', event => log.push(`date:${event.date?.getDate() ?? null}:${event.error}`))
      el.addEventListener('errorChange.coreui.date-input', event => log.push(`error:${event.error}`))
      day.focus()
      day.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
      picker.setDate(max)
      picker.setDate(new Date(2026, 6, 20))

      expect(log).toEqual(['date:15:maxDate', 'error:maxDate', 'error:null', 'error:maxDate'])
    })

    it('should show in the time panel a date a dateChange listener sets during a panel pick', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14, 10, 0), locale: 'en-GB', timepicker: true })

      fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-picker', event => {
        if (event.date?.getMinutes() === 30) {
          picker.setDate(new Date(2026, 6, 14, 8, 15))
        }
      })
      picker.show()
      pickMinutes(30)

      expect(picker.getDate()).toEqual(new Date(2026, 6, 14, 8, 15))
      expect(fixtureEl.querySelector('select.date-picker-time-select.minutes').value).toEqual('15')
    })

    it('should keep a time picked on a disabled day as the value, show it in the time panel and build the next pick on it', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 19, 9, 0))
      onTestFinished(() => vi.useRealTimers())

      const picker = buildPicker({ disabledDates: date => date.getDay() === 0 || date.getDay() === 6, locale: 'en-GB', timepicker: true })
      const select = part => fixtureEl.querySelector(`.date-picker-popup select.date-picker-time-select.${part}`)

      picker.show()
      select('hours').value = '14'
      select('hours').dispatchEvent(new Event('change'))

      expect(picker.getDate()).toEqual(new Date(2026, 11, 19, 14, 0))
      expect([select('hours').value, select('minutes').value]).toEqual(['14', '0'])
      expect(fixtureEl.querySelector('.form-date-time')).toHaveClass('is-invalid')

      pickMinutes(30)

      expect(picker.getDate()).toEqual(new Date(2026, 11, 19, 14, 30))
      expect([select('hours').value, select('minutes').value]).toEqual(['14', '30'])
    })

    it('should not offer a time while the day does not exist', () => {
      const picker = buildPicker({ date: new Date(2026, 0, 31, 10, 0), format: 'MM/dd/yyyy HH:mm', locale: 'en-GB', timepicker: true })
      const month = fixtureEl.querySelector('.form-date-time-section')
      const offered = () => [...fixtureEl.querySelectorAll('.date-picker-popup select.date-picker-time-select.hours option:not([value=""])')].filter(option => !option.disabled).length
      const step = () => month.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowUp' }))

      picker.show()
      expect([offered(), picker.getContext().error]).toEqual([24, null])

      month.focus()
      step()
      expect([offered(), picker.getContext().error, picker.getDate()]).toEqual([0, 'invalidDate', null])

      step()
      expect([offered(), picker.getContext().error, picker.getDate()]).toEqual([24, null, new Date(2026, 2, 31, 10, 0)])
    })

    it('should not offer a time when it opens on a day that does not exist, and offer it again after a day of the calendar', () => {
      const picker = buildPicker({ date: new Date(2026, 0, 31, 10, 0), format: 'MM/dd/yyyy HH:mm', locale: 'en-GB', timepicker: true })
      const month = fixtureEl.querySelector('.form-date-time-section')
      const offered = () => [...fixtureEl.querySelectorAll('.date-picker-popup select.date-picker-time-select.hours option:not([value=""])')].filter(option => !option.disabled).length

      month.focus()
      month.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowUp' }))
      picker.show()
      expect(offered()).toEqual(0)

      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-selectable]').click()
      expect([offered(), picker.getDate().getHours()]).toEqual([24, 10])
    })

    it('should offer a time while only the hour does not exist, and take the picked one', async () => {
      await cdp().send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Warsaw' })
      onTestFinished(() => cdp().send('Emulation.setTimezoneOverride', { timezoneId: '' }))

      const picker = buildPicker({ date: new Date(2026, 2, 29, 1, 30), format: 'MM/dd/yyyy HH:mm', locale: 'en-GB', timepicker: true })
      const sections = fixtureEl.querySelectorAll('.form-date-time-section')
      const select = () => fixtureEl.querySelector('.date-picker-popup select.date-picker-time-select.hours')
      const read = () => [select().value, [...select().options].filter(option => option.value && !option.disabled).length, picker.getContext().error, picker.getDate()]
      const press = (index, key) => {
        sections[index].focus()
        sections[index].dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
      }

      picker.show()
      press(3, 'ArrowUp')
      expect(read()).toEqual(['2', 24, 'invalidDate', null])

      press(0, 'ArrowDown')
      expect(read()).toEqual(['2', 0, 'invalidDate', null])

      press(0, 'ArrowUp')
      expect(read()).toEqual(['2', 24, 'invalidDate', null])

      select().value = '4'
      select().dispatchEvent(new Event('change', { bubbles: true }))
      expect([sections[3].textContent, picker.getContext().error, picker.getDate()]).toEqual(['04', null, new Date(2026, 2, 29, 4, 30)])

      select().value = '2'
      select().dispatchEvent(new Event('change', { bubbles: true }))
      expect(read()).toEqual(['3', 24, null, new Date(2026, 2, 29, 3, 30)])
    })

    it('should not offer a time next to a typed day that does not exist while the time is empty', () => {
      const picker = buildPicker({ format: 'MM/dd/yyyy HH:mm', locale: 'en-GB', timepicker: true })

      fixtureEl.querySelector('.form-date-time-section').focus()

      for (const key of '02312026') {
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
      }

      picker.show()

      const hours = [...fixtureEl.querySelectorAll('.date-picker-popup select.date-picker-time-select.hours option:not([value=""])')]

      expect([hours.filter(option => !option.disabled).length, picker.getContext().error]).toEqual([0, 'invalidDate'])
    })

    it('should show in the time panel a time the field takes from a listener during a panel pick', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14, 10, 0), locale: 'en-GB', timepicker: true })

      fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-input', event => {
        if (event.date?.getMinutes() === 30) {
          DateInput.getInstance(event.target).setDate(new Date(2026, 6, 14, 8, 15))
        }
      })
      picker.show()
      pickMinutes(30)

      expect(picker.getDate()).toEqual(new Date(2026, 6, 14, 8, 15))
      expect(fixtureEl.querySelector('select.date-picker-time-select.minutes').value).toEqual('15')
    })

    it('should show in the calendar a date a listener sets through setDate during a calendar pick', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US', timepicker: true })

      fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-input', event => {
        if (event.date && event.date.getDate() !== 3) {
          picker.setDate(new Date(2026, 6, 3, event.date.getHours()))
        }
      })
      picker.show();
      [...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell[data-coreui-selectable]')]
        .find(cell => cell.textContent.trim() === '20')
        .click()

      expect(picker.getDate().getDate()).toEqual(3)
      expect(fixtureEl.querySelector('.date-picker-popup .calendar-cell.selected').textContent.trim()).toEqual('3')
    })

    it('should show in the calendar a date a native input listener sets during a calendar pick', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US' })

      getValueField(fixtureEl.querySelector('#picker')).addEventListener('input', () => {
        DateInput.getInstance(fixtureEl.querySelector('#picker .form-date-time')).setDate(new Date(2026, 6, 3))
      }, { once: true })
      picker.show();
      [...fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell[data-coreui-selectable]')]
        .find(cell => cell.textContent.trim() === '20')
        .click()

      expect(picker.getDate()).toEqual(new Date(2026, 6, 3))
      expect(fixtureEl.querySelector('.date-picker-popup .calendar-cell.selected').textContent.trim()).toEqual('3')
    })

    it('should show the new date in the calendar before dateChange fires', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US' })
      const selected = []

      fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-picker', () => {
        selected.push(fixtureEl.querySelector('.date-picker-popup .calendar-cell.selected').textContent.trim())
      })
      picker.show()
      picker.getContext().setDate(new Date(2026, 6, 20))

      expect(selected).toEqual(['20'])
    })

    it('should keep a date an errorChange listener sets while setDate runs, without an event', () => {
      const max = new Date(2026, 6, 14)
      const picker = buildPicker({ date: max, format: 'dd.MM.yyyy', maxDate: max })
      const el = fixtureEl.querySelector('#picker')
      const emitted = []

      el.addEventListener('dateChange.coreui.date-picker', event => emitted.push(event.date))
      el.addEventListener('errorChange.coreui.date-input', event => {
        if (event.error === 'maxDate') {
          picker.setDate(max)
        }
      })
      picker.setDate(new Date(2026, 6, 20))

      expect(picker.getDate()).toEqual(max)
      expect([...el.querySelectorAll('.form-date-time-section')].map(section => section.textContent)).toEqual(['14', '07', '2026'])
      expect(emitted).toEqual([])
    })

    it('should carry the same shape whether the day comes from the calendar or the field', () => {
      const picker = buildPicker({ locale: 'en-US', date: new Date(2026, 6, 14) })
      const el = fixtureEl.querySelector('#picker')
      const emitted = []
      el.addEventListener('dateChange.coreui.date-picker', event => emitted.push(event))

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-selectable]').click()
      picker._input.setDate(new Date(2026, 6, 20), true)

      expect(emitted.length).toBe(2)
      for (const event of emitted) {
        expect(event.date).toBeInstanceOf(Date)
        expect(event.formattedDate).toBeInstanceOf(Date)
        expect('dateObject' in event).toBeFalse()
      }
    })

    it('should report a calendar selection the field refuses as the value, with its error', () => {
      const picker = buildPicker({
        locale: 'en-US', date: new Date(2026, 6, 14),
        inputOptions: { maxDate: new Date(2026, 6, 14) }, calendarOptions: { maxDate: new Date(2026, 6, 31) }
      })
      const el = fixtureEl.querySelector('#picker')
      let emitted = null
      el.addEventListener('dateChange.coreui.date-picker', event => {
        emitted = event
      })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Mon Jul 20 2026"]').click()

      expect([emitted.date, emitted.error]).toEqual([new Date(2026, 6, 20), 'maxDate'])
      expect(picker.getDate()).toEqual(new Date(2026, 6, 20))
    })

    it('should keep working after setDate throws on a bad argument', () => {
      const picker = buildPicker({ locale: 'en-US' })
      const el = fixtureEl.querySelector('#picker')
      const emitted = []
      el.addEventListener('dateChange.coreui.date-picker', event => emitted.push(event.date))

      expect(() => picker.setDate(undefined)).toThrowError(TypeError)

      picker.getContext().setDate(new Date(2026, 6, 20))
      picker._input.setDate(new Date(2026, 6, 21), true)

      expect(emitted).toEqual([new Date(2026, 6, 20), new Date(2026, 6, 21)])
      expect(picker.getDate()).toEqual(new Date(2026, 6, 21))
    })

    it('should report a change of the time a time-bearing format holds', () => {
      const picker = buildPicker({ locale: 'en-US', format: 'MM/dd/yyyy HH:mm', date: new Date(2026, 6, 14, 9, 0) })
      const el = fixtureEl.querySelector('#picker')
      const emitted = []
      el.addEventListener('dateChange.coreui.date-picker', event => emitted.push(event.date))

      picker.getContext().setDate(new Date(2026, 6, 14, 10, 30))

      expect(emitted).toEqual([new Date(2026, 6, 14, 10, 30)])
    })
  })

  describe('date selection', () => {
    it('should update the input, emit dateChange, and close when a calendar day is selected', () => {
      const picker = buildPicker({ date: new Date(2026, 5, 15) })
      const el = fixtureEl.querySelector('#picker')
      let emitted = null
      el.addEventListener('dateChange.coreui.date-picker', event => {
        emitted = event.date
      })

      picker.show()
      const dayCell = fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-selectable]')
      dayCell.click()

      expect(emitted).not.toBeNull()
      expect(picker.getDate()).toEqual(emitted)
      expect(picker._popup.isShown).toBeFalse()
    })
  })

  describe('selection types', () => {
    const periods = [
      ['week', '2025W10', new Date(2025, 2, 3), 'Week 10, 2025'],
      ['month', '2025-03', new Date(2025, 2, 1), '03/2025'],
      ['quarter', '2025Q2', new Date(2025, 3, 1), 'Q2 2025'],
      ['year', '2025', new Date(2025, 0, 1), '2025']
    ]

    for (const [selectionType, value, date, text] of periods) {
      it(`should read the ${selectionType} it reports as ${value} in date, setDate() and reset()`, () => {
        const picker = buildPicker({ date: value, locale: 'en-US', selectionType })
        const el = fixtureEl.querySelector('#picker')

        expect(picker.getDate()).toEqual(date)
        expect(getValueField(el).value).toEqual(text)

        picker.setDate(null)
        picker.setDate(value)

        expect(picker.getDate()).toEqual(date)

        picker.setDate(null)
        picker.reset()

        expect(picker.getDate()).toEqual(date)

        picker.setDate(null)
        picker.getContext().setDate(value)

        expect(picker.getDate()).toEqual(date)
      })

      it(`should limit the field by a ${selectionType} given as ${value} in minDate and in maxDate`, () => {
        const later = new Date(2030, 0, 1)
        const earlier = new Date(2020, 0, 1)
        const atMin = buildPicker({ locale: 'en-US', minDate: value, selectionType })

        expect(atMin.getContext().isDateSelectable(later)).toBeTrue()
        expect(atMin.getContext().isDateSelectable(earlier)).toBeFalse()

        const atMax = buildPicker({ locale: 'en-US', maxDate: value, selectionType })

        expect(atMax.getContext().isDateSelectable(date)).toBeTrue()
        expect(atMax.getContext().isDateSelectable(earlier)).toBeTrue()
        expect(atMax.getContext().isDateSelectable(later)).toBeFalse()
      })
    }

    it('should still read a day given in a period selection as its period', () => {
      const picker = buildPicker({
        date: '2025-03-15', locale: 'en-US', maxDate: '2025-06-30', selectionType: 'month'
      })

      expect(picker.getDate()).toEqual(new Date(2025, 2, 1))
      expect(picker.getContext().isDateSelectable(new Date(2025, 8, 1))).toBeFalse()

      picker.show()

      expect(document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2025, 5, 1).toDateString()}"]`).getAttribute('aria-disabled')).not.toEqual('true')
      expect(document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2025, 8, 1).toDateString()}"]`).getAttribute('aria-disabled')).toEqual('true')
    })

    it('should read a year written in markup, which reaches the config as a number', () => {
      const picker = buildPicker({}, '<div id="picker" data-coreui-date="2025" data-coreui-locale="en-US" data-coreui-max-date="2027" data-coreui-selection-type="year"></div>')

      expect(picker.getDate()).toEqual(new Date(2025, 0, 1))
      expect(picker.getContext().isDateSelectable(new Date(2030, 0, 1))).toBeFalse()
    })

    it('should still reject a number outside year selection', () => {
      for (const selectionType of ['day', 'month']) {
        fixtureEl.innerHTML = `<div id="picker" data-coreui-date="2025" data-coreui-selection-type="${selectionType}"></div>`

        expect(() => new DatePicker(fixtureEl.querySelector('#picker'))).toThrowError('DATE-PICKER: Option "date" provided type "number" but expected type "(date|string|null)".')
      }
    })

    it('should mask week selection like the native week input', () => {
      const picker = buildPicker({ locale: 'en-US', selectionType: 'week', date: new Date(2026, 6, 14) })

      expect(getValueField(fixtureEl.querySelector('#picker')).value).toEqual('Week 29, 2026')
      expect(picker.getDate()).toEqual(new Date(2026, 6, 13))
    })

    it('should localize the fixed week label', () => {
      buildPicker({ locale: 'pl-PL', selectionType: 'week', date: new Date(2026, 6, 14) })

      expect(getValueField(fixtureEl.querySelector('#picker')).value).toEqual('Tydzień 29, 2026')
    })

    it('should let an explicit format override the week mask', () => {
      buildPicker({ format: 'yyyy-Www', selectionType: 'week', date: new Date(2026, 6, 14) })

      expect(getValueField(fixtureEl.querySelector('#picker')).value).toEqual('2026-W29')
    })

    it('should fill the week sections when a calendar week is selected', () => {
      const picker = buildPicker({ locale: 'en-US', selectionType: 'week', date: new Date(2026, 6, 14) })
      const el = fixtureEl.querySelector('#picker')
      let emitted = null
      el.addEventListener('dateChange.coreui.date-picker', event => {
        emitted = event
      })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .calendar-row[data-coreui-selectable] .calendar-cell').click()

      expect(emitted.date).toBeInstanceOf(Date)
      expect(emitted.formattedDate).toMatch(/^\d{4}W\d{2}$/)
      expect(getValueField(el).value).toEqual(`Week ${emitted.formattedDate.slice(5)}, ${emitted.formattedDate.slice(0, 4)}`)
    })

    it('should pick a week whose Monday is disabled on any first day of the week', () => {
      for (const firstDayOfWeek of [0, 1, 2, 3, 4, 5, 6]) {
        const picker = buildPicker({
          calendarDate: new Date(2026, 8, 1), disabledDates: [new Date(2026, 7, 31)], firstDayOfWeek, locale: 'en-US', selectionType: 'week'
        })
        const emitted = []
        fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-picker', event => emitted.push(event.formattedDate))

        picker.show()
        fixtureEl.querySelector(`.date-picker-popup td[data-coreui-date="${new Date(2026, 8, 3).toDateString()}"]`).closest('tr').click()

        expect(emitted).toEqual(['2026W36'])
        expect(fixtureEl.querySelector('#picker [aria-invalid="true"]')).toBeNull()
      }
    })

    it('should pick the week of minDate and maxDate on any first day of the week', () => {
      for (const firstDayOfWeek of [0, 1, 2, 3, 4, 5, 6]) {
        const picker = buildPicker({
          calendarDate: new Date(2026, 8, 1), firstDayOfWeek, locale: 'en-US', maxDate: new Date(2026, 8, 2), minDate: new Date(2026, 8, 2), selectionType: 'week'
        })
        const emitted = []
        fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-picker', event => emitted.push(event.formattedDate))

        picker.show()
        fixtureEl.querySelector(`.date-picker-popup td[data-coreui-date="${new Date(2026, 8, 3).toDateString()}"]`).closest('tr').click()

        expect(emitted).toEqual(['2026W36'])
        expect(getValueField(fixtureEl.querySelector('#picker')).value).toEqual('Week 36, 2026')
      }
    })

    it('should keep the ISO week-numbering year around January 1st', () => {
      const picker = buildPicker({ locale: 'en-US', selectionType: 'week', date: new Date(2027, 0, 1) })

      expect(getValueField(fixtureEl.querySelector('#picker')).value).toEqual('Week 53, 2026')
      expect(picker.getDate()).toEqual(new Date(2026, 11, 28))
    })

    it('should report a month below year 1000 with the year in four digits', () => {
      const calendarDate = new Date(2000, 0, 1)
      calendarDate.setFullYear(26)
      const picker = buildPicker({ calendarDate, locale: 'en-US', selectionType: 'month' })
      let emitted = null
      fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-picker', event => {
        emitted = event
      })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup [data-coreui-date$=" May 01 0026"]').click()

      expect(emitted.formattedDate).toBe('0026-05')
    })

    it('should mask quarter selection with the quarter name', () => {
      const picker = buildPicker({ selectionType: 'quarter', date: new Date(2026, 10, 15) })

      expect(getValueField(fixtureEl.querySelector('#picker')).value).toEqual('Q4 2026')
      expect(picker.getDate()).toEqual(new Date(2026, 9, 1))
    })

    it('should fill the quarter sections when a calendar quarter is selected', () => {
      const picker = buildPicker({ selectionType: 'quarter', date: new Date(2026, 10, 15) })
      const el = fixtureEl.querySelector('#picker')

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-selectable]').click()

      expect(getValueField(el).value).toMatch(/^Q[1-4] \d{4}$/)
    })
  })

  describe('a format without a year', () => {
    const page = () => document.querySelector('.date-picker-popup .calendar-nav-date').textContent.replaceAll(/\s+/g, ' ').trim()
    const day = text => [...document.querySelectorAll('.date-picker-popup .calendar-cell')]
      .find(cell => cell.textContent.trim() === text && !cell.classList.contains('previous') && !cell.classList.contains('next'))
    const build = config => {
      const picker = buildPicker({ format: 'MM/dd', locale: 'en-US', ...config })
      picker.show()

      return picker
    }

    beforeEach(() => {
      vi.useFakeTimers({ now: new Date(2026, 11, 22, 9), toFake: ['Date'] })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should keep the year of the clicked day', () => {
      const weekend = date => [0, 6].includes(date.getDay())
      const picker = build({ calendarOptions: { disabledDates: weekend }, inputOptions: { disabledDates: weekend }, minDate: new Date(2026, 0, 1) })
      day('10').click()

      expect([picker.getDate(), picker.getContext().error]).toEqual([new Date(2026, 11, 10), null])

      picker.show()

      expect(page()).toContain('December 2026')
      expect(fixtureEl.querySelector('.form-control-action').getAttribute('aria-label')).toContain('2026')
    })

    it('should report the same day clicked in another year', () => {
      const picker = build({ date: new Date(2026, 11, 10) })
      const dates = []
      picker._element.addEventListener('dateChange.coreui.date-picker', event => dates.push(event.date))
      picker._calendar.setCalendarDate(new Date(2027, 11, 1))
      day('10').click()

      expect(dates).toEqual([new Date(2027, 11, 10)])
    })

    it('should open empty in referenceYear, within the limits', () => {
      const picker = build({ referenceYear: 2027 })

      expect(page()).toContain('December 2027')

      day('10').click()

      expect(picker.getDate()).toEqual(new Date(2027, 11, 10))

      build({ maxDate: new Date(2027, 5, 30), minDate: new Date(2027, 2, 1), referenceYear: 2027 })

      expect(page()).toContain('June 2027')

      build({ calendarOptions: { calendarDate: new Date(2027, 7, 1) }, referenceYear: 2027 })

      expect(page()).toContain('August 2027')
    })

    it('should open empty within the limits of calendarOptions', () => {
      build({ calendarOptions: { minDate: new Date(2027, 2, 1) } })

      expect(page()).toContain('March 2027')

      build({ calendarOptions: { maxDate: new Date(2027, 5, 30) }, referenceYear: 2027 })

      expect(page()).toContain('June 2027')
    })

    it('should type into an empty field in referenceYear, and set today in the current year', () => {
      const picker = build({ referenceYear: 2027 })
      const [month, day] = fixtureEl.querySelectorAll('.form-date-time-section')

      for (const [section, keys] of [[month, '03'], [day, '15']]) {
        section.focus()

        for (const key of keys) {
          section.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
        }
      }

      expect(picker.getDate()).toEqual(new Date(2027, 2, 15))

      picker.today()

      expect(picker.getDate().getFullYear()).toEqual(2026)
    })

    it('should set a time on today in referenceYear', () => {
      const picker = build({ format: 'MM/dd HH:mm', minDate: new Date(2027, 0, 1, 9, 30), referenceYear: 2027, timepicker: true })
      const hours = document.querySelector('select.date-picker-time-select.hours')

      expect(hours.querySelector('option[value="8"]').disabled).toBeFalse()

      hours.value = '8'
      hours.dispatchEvent(new Event('change', { bubbles: true }))

      expect(picker.getDate()).toEqual(new Date(2027, 11, 22, 8))
    })
  })

  describe('time selects', () => {
    it('should disable the day period no listed hour falls in', () => {
      const picker = buildPicker({ locale: 'en-US', selectionOptions: { hours: [13, 14, 15] }, timepicker: true })
      picker.show()
      const meridiem = fixtureEl.querySelector('select.date-picker-time-select.meridiem')

      expect(meridiem.querySelector('option[value="am"]').disabled).toBeTrue()
      expect(meridiem.querySelector('option[value="pm"]').disabled).toBeFalse()
      expect(meridiem.value).toEqual('')
    })

    it('should keep the hour cycle of its field over selectionOptions', () => {
      const picker = buildPicker({
        format: 'MM/dd/yyyy HH:mm', locale: 'en-US', selectionOptions: { hourCycle: 'h12' }, timepicker: true
      })
      picker.show()

      expect(fixtureEl.querySelector('select.date-picker-time-select.meridiem')).toBeNull()
      expect(fixtureEl.querySelector('select.date-picker-time-select.hours option[value="13"]')).not.toBeNull()
    })

    it('should let selectionOptions set the hour cycle when the field has no hours', () => {
      const picker = buildPicker({
        format: 'dd.MM.yyyy', locale: 'en-US', selectionOptions: { hourCycle: 'h23' }, timepicker: true
      })
      picker.show()

      expect(fixtureEl.querySelector('select.date-picker-time-select.meridiem')).toBeNull()
    })

    it('should keep its own time and onChange over selectionOptions', () => {
      const onChange = vi.fn()
      const picker = buildPicker({
        date: new Date(2026, 6, 14, 10, 15),
        locale: 'en-GB',
        selectionOptions: { onChange, time: new Date(2026, 0, 1, 8, 0) },
        timepicker: true
      })
      picker.show()
      const hours = fixtureEl.querySelector('select.date-picker-time-select.hours')

      expect(hours.value).toEqual('10')

      hours.value = '11'
      hours.dispatchEvent(new Event('change', { bubbles: true }))

      expect(picker.getDate().getHours()).toEqual(11)
      expect(onChange).not.toHaveBeenCalled()
    })

    it('should check the limits against the hour a listed entry stands for', () => {
      const picker = buildPicker({
        date: new Date(2026, 9, 15, 9),
        locale: 'en-US',
        maxDate: new Date(2026, 9, 15, 12),
        selectionOptions: { hours: [8, 9, 10, 11, 12, 13, 14, 15, 16] },
        timepicker: true
      })
      picker.show()
      const hours = fixtureEl.querySelector('select.date-picker-time-select.hours')

      expect(hours.querySelector('option[value="1"]').disabled).toBeTrue()
      expect(hours.querySelector('option[value="9"]').disabled).toBeFalse()
    })

    it('should show the date again in the time selects when setDate leaves it unchanged', () => {
      const date = new Date(2026, 6, 14, 10, 15)
      const picker = buildPicker({ date, locale: 'en-GB', timepicker: true })
      picker.show()
      const minutes = fixtureEl.querySelector('select.date-picker-time-select.minutes')
      minutes.value = '30'

      picker.setDate(new Date(date))

      expect(fixtureEl.querySelector('select.date-picker-time-select.minutes').value).toEqual('15')
    })
  })

  describe('picker shortcut', () => {
    it('should open the calendar without moving the focused section', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14) })
      const section = fixtureEl.querySelectorAll('.form-date-time-section')[1]

      section.focus()
      section.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'ArrowDown', altKey: true, bubbles: true, cancelable: true
      }))

      expect(picker._popup.isShown).toBeTrue()
      expect(picker.getDate().getDate()).toEqual(14)
    })

    it('should not open the calendar from the keyboard while disabled', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), disabled: true })
      const section = fixtureEl.querySelector('.form-date-time-section')
      const showSpy = jasmine.createSpy('show')
      fixtureEl.querySelector('#picker').addEventListener('show.coreui.date-picker', showSpy)

      section.focus()
      for (const init of [{ key: 'F4' }, { key: 'ArrowDown', altKey: true }]) {
        section.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }))
      }

      expect(picker._popup.isShown).toBeFalse()
      expect(showSpy).not.toHaveBeenCalled()
      expect(fixtureEl.querySelector('.form-control-action').getAttribute('aria-expanded')).toEqual('false')
    })

    it('should still step the section when the arrow carries no modifier', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14) })
      const section = fixtureEl.querySelectorAll('.form-date-time-section')[1]

      section.focus()
      section.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'ArrowDown', bubbles: true, cancelable: true
      }))

      expect(picker._popup.isShown).toBeFalse()
      expect(picker.getDate().getDate()).toEqual(13)
    })
  })

  describe('picker toggle', () => {
    it('should return focus to the toggle after a pick when the click that opened the panel left it without focus', () => {
      buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' })
      const toggle = fixtureEl.querySelector('[aria-haspopup]')
      const focus = vi.spyOn(toggle, 'focus')

      toggle.click()

      expect(focus).toHaveBeenCalledWith({ preventScroll: true })
      expect(document.querySelector('.date-picker-popup').contains(document.activeElement)).toBeTrue()

      document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, 14).toDateString()}"]`).click()

      expect(document.activeElement).toBe(toggle)
    })

    it('should return focus to the toggle clicked while a section kept the focus', () => {
      buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' })
      const toggle = fixtureEl.querySelector('[aria-haspopup]')

      fixtureEl.querySelector('.form-date-time-section').focus()
      toggle.click()
      document.querySelector(`.date-picker-popup [data-coreui-date="${new Date(2026, 7, 14).toDateString()}"]`).click()

      expect(document.activeElement).toBe(toggle)
    })

    it('should not open when the page disposes the picker as the toggle takes the focus', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10) })
      const toggle = fixtureEl.querySelector('[aria-haspopup]')
      toggle.addEventListener('focus', () => picker.dispose())

      expect(captureErrors(() => toggle.click())).toEqual([])
      expect(document.querySelector('.date-picker-popup')).toBeNull()
    })

    it('should name the toggle with the picked date before focus returns to it after a pointer pick', () => {
      buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' })
      const toggle = fixtureEl.querySelector('[aria-haspopup]')
      let nameAtFocus

      toggle.focus()
      toggle.click()
      toggle.addEventListener('focus', () => {
        nameAtFocus = toggle.getAttribute('aria-label')
      })
      const day = document.querySelector(`.date-picker-popup td.current[data-coreui-date="${new Date(2026, 7, 14).toDateString()}"]`)
      for (const type of ['pointerdown', 'pointerup']) {
        day.dispatchEvent(new PointerEvent(type, { bubbles: true }))
      }

      day.click()

      expect([document.activeElement, nameAtFocus]).toEqual([toggle, 'Toggle calendar, Friday, August 14, 2026'])
    })

    it('should not render the toggle when pickerIcon is off', () => {
      buildPicker({ date: new Date(2026, 6, 14), pickerIcon: false })

      expect(fixtureEl.querySelector('.form-control-action')).toBeNull()
    })

    it('should open and close without a toggle', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), pickerIcon: false })

      picker.show()

      expect(picker._popup.isShown).toBeTrue()

      picker.hide()

      expect(picker._popup.isShown).toBeFalse()
      expect(fixtureEl.querySelector('.form-control-action')).toBeNull()
    })
  })

  describe('cleaner', () => {
    it('should clear on select all and Backspace without the clear event the cleaner fires', async () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14) })
      const el = fixtureEl.querySelector('#picker')
      const clears = []
      el.addEventListener('clear.coreui.date-picker', () => clears.push(true))

      fixtureEl.querySelector('.form-date-time-section').focus()
      await userEvent.keyboard('{Control>}a{/Control}{Backspace}')

      expect(picker.getDate()).toBeNull()
      expect(clears).toEqual([])
    })

    it('should keep the cleaner out of the Tab order, so Tab goes from the field to the toggle', async () => {
      buildPicker({ date: new Date(2026, 6, 14) })

      fixtureEl.querySelector('.form-date-time-section').focus()
      await userEvent.keyboard('{Tab}')

      expect(fixtureEl.querySelector('.form-control-cleaner').tabIndex).toBe(-1)
      expect(document.activeElement).toBe(fixtureEl.querySelector('.form-control-action'))
    })

    it('should name the cleaner after the value it clears', () => {
      buildPicker({ date: new Date(2026, 6, 14) })

      expect(fixtureEl.querySelector('.form-control-cleaner').getAttribute('aria-label')).toEqual('Clear date')
    })

    it('should move focus to the field once the cleaner has cleared the value', () => {
      buildPicker({ date: new Date(2026, 6, 14) })
      const cleaner = fixtureEl.querySelector('.form-control-cleaner')

      cleaner.focus()
      cleaner.click()

      expect(document.activeElement).toBe(fixtureEl.querySelector('.form-date-time-section'))
    })

    it('should move focus to the field once the cleaner has cleared the value inside a shadow root', () => {
      fixtureEl.innerHTML = '<div></div>'
      const root = fixtureEl.querySelector('div').attachShadow({ mode: 'open' })
      root.innerHTML = '<div id="picker"></div>'
      pickers.push(new DatePicker(root.querySelector('#picker'), { date: new Date(2026, 6, 14) }))
      const cleaner = root.querySelector('.form-control-cleaner')

      cleaner.focus()
      cleaner.click()

      expect(root.activeElement).toBe(root.querySelector('.form-date-time-section'))
    })

    it('should leave focus where a dateChange listener moved it when the cleaner clears the value', () => {
      buildPicker({ date: new Date(2026, 6, 14) })
      const other = document.createElement('input')
      fixtureEl.append(other)
      fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-picker', event => {
        if (!event.date) {
          other.focus()
        }
      })
      const cleaner = fixtureEl.querySelector('.form-control-cleaner')

      cleaner.focus()
      cleaner.click()

      expect(document.activeElement).toBe(other)
    })

    it('should not throw when a dateChange listener disposes the picker the cleaner cleared', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14) })
      const errors = []
      const onError = event => {
        errors.push(event.error)
        event.preventDefault()
      }

      fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-picker', event => {
        if (!event.date) {
          picker.dispose()
        }
      })
      window.addEventListener('error', onError)
      fixtureEl.querySelector('.form-control-cleaner').click()
      window.removeEventListener('error', onError)

      expect(errors).toEqual([])
    })

    it('should clear the value when the cleaner is clicked', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14) })

      fixtureEl.querySelector('.form-control-cleaner').click()

      expect(picker.getDate()).toBeNull()
    })

    it('should not open the popup when the cleaner is clicked', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14) })

      fixtureEl.querySelector('.form-control-cleaner').click()

      expect(picker._popup.isShown).toBeFalse()
    })

    it('should hide the cleaner while the field is empty', () => {
      buildPicker()

      // the field reports emptiness; the rule that acts on it is CSS, so the
      // hook itself is what the test can assert
      expect(fixtureEl.querySelector('.form-date-time').classList.contains('form-date-time-filled')).toBeFalse()
      expect(fixtureEl.querySelector('.form-control-cleaner')).not.toBeNull()
    })

    it('should mark the field filled once it holds a value', () => {
      buildPicker({ date: new Date(2026, 6, 14) })

      expect(fixtureEl.querySelector('.form-date-time').classList.contains('form-date-time-filled')).toBeTrue()
    })

    it('should not render a cleaner when the option is off', () => {
      buildPicker({ cleaner: false, date: new Date(2026, 6, 14) })

      expect(fixtureEl.querySelector('.form-control-cleaner')).toBeNull()
    })

    it('should disable the cleaner when the picker is disabled', () => {
      buildPicker({ date: new Date(2026, 6, 14), disabled: true })

      expect(fixtureEl.querySelector('.form-control-cleaner').disabled).toBeTrue()
    })
  })

  describe('validation state', () => {
    const sectionStates = () => [...fixtureEl.querySelectorAll('.form-date-time-section')]
      .map(section => [section.getAttribute('aria-invalid'), section.getAttribute('aria-describedby')])
    const footer = '<template data-coreui-template="footer"><button type="button" data-coreui-picker-action="today">Today</button><button type="button" data-coreui-picker-action="clear">Clear</button><button type="button" data-coreui-picker-action="close">OK</button></template>'

    it('should take a state the markup gives on the picker element with a data attribute as the given state, with the message after it, and let a valid date submit', () => {
      buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US' }, '<form><div id="picker" data-coreui-validation-state="invalid"></div><div class="invalid-feedback">Already booked.</div></form>')
      const { id } = fixtureEl.querySelector('.invalid-feedback')
      const count = fixtureEl.querySelectorAll('.form-date-time-section').length

      expect(count).toBeGreaterThan(0)
      expect(sectionStates()).toEqual(Array.from({ length: count }, () => ['true', id]))
      expect(fixtureEl.querySelector('.form-date-time').classList.contains('is-invalid')).toBeTrue()
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should draw a given state on the field and leave the picker element without a state class', () => {
      buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US', validationState: 'invalid' })

      expect(fixtureEl.querySelector('.form-date-time')).toHaveClass('is-invalid')
      expect(fixtureEl.querySelector('#picker')).not.toHaveClass('is-invalid')
    })

    it('should take no state from a class or an aria-invalid the page writes on the picker element', async () => {
      buildPicker({ locale: 'en-US' }, '<div id="picker" aria-invalid="true"></div>')

      fixtureEl.querySelector('#picker').classList.add('is-invalid')
      await Promise.resolve()

      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === null)).toBeTrue()
    })

    it('should change the state through setValidationState and leave the other options as they are', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US' }, '<form><div id="picker" data-coreui-validation-state="invalid"></div></form>')

      picker.setValidationState('valid')

      expect(picker._config.locale).toEqual('en-US')
      expect(fixtureEl.querySelector('.form-date-time').classList.contains('is-valid')).toBeTrue()
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()

      picker.setValidationState('invalid')

      expect(fixtureEl.querySelector('.form-date-time').classList.contains('is-invalid')).toBeTrue()
      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()

      picker.setValidationState(null)

      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === null)).toBeTrue()
    })

    it('should drop a state given with the invalid alias in setValidationState(null)', () => {
      const picker = buildPicker({ invalid: true })

      picker.setValidationState(null)

      expect(fixtureEl.querySelector('#picker')).not.toHaveClass('is-invalid')
    })

    it('should not expose setConfig', () => {
      const picker = buildPicker()

      expect(typeof picker.setConfig).toEqual('undefined')
    })

    it.each([
      ['picks a day in the calendar', picker => {
        picker.show()
        fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Mon Jul 20 2026"]').click()
      }],
      ['clears the field with the cleaner', () => {
        fixtureEl.querySelector('.form-control-cleaner').click()
      }],
      ['presses a footer action', picker => {
        picker.show()
        fixtureEl.querySelector('.date-picker-popup [data-coreui-picker-action="today"]').click()
      }],
      ['clears the field from the footer', picker => {
        picker.show()
        fixtureEl.querySelector('.date-picker-popup [data-coreui-picker-action="clear"]').click()
      }],
      ['types in the field', () => {
        const [section] = fixtureEl.querySelectorAll('.form-date-time-section')
        section.focus()
        section.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
      }]
    ])('should keep the given state when the user %s, and leave a state class the markup carried', (_, act) => {
      for (const [markup, field] of [['class="is-invalid" data-coreui-validation-state="invalid"', ''], ['data-coreui-invalid="true"', ''], ['data-coreui-validation-state="invalid"', '<div data-coreui-picker-field class="is-invalid"></div>']]) {
        const picker = buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US' }, `<form><div id="picker" ${markup}>${field}${footer}</div></form>`)
        const element = fixtureEl.querySelector('#picker')

        act(picker)

        expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
        expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()

        picker.dispose()

        expect(element.classList.contains('is-invalid')).toBe(markup.startsWith('class='))
        expect(Boolean(fixtureEl.querySelector('.is-invalid'))).toBe(markup.startsWith('class=') || field !== '')
      }
    })

    it('should keep a state given before a native reset and one the page gives after it started', async () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US' }, '<form><div id="picker" data-coreui-validation-state="invalid"></div></form>')
      const form = fixtureEl.querySelector('form')
      const nextTask = () => new Promise(resolve => {
        setTimeout(resolve)
      })

      form.reset()
      await nextTask()

      expect(form.checkValidity()).toBeTrue()
      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()

      picker.setValidationState(null)
      form.reset()
      picker.setValidationState('invalid')
      await nextTask()

      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()
    })

    it('should put back on a native reset the date the field started with, also from inputOptions', async () => {
      const picker = buildPicker({ inputOptions: { date: new Date(2026, 6, 14) }, locale: 'en-US' }, '<form><div id="picker"></div></form>')

      picker.setDate(new Date(2026, 6, 20))
      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(picker.getDate()).toEqual(new Date(2026, 6, 14))

      picker.setDate(new Date(2026, 6, 20))
      picker.reset()

      expect(picker.getDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should keep the given state when the user picks the day it already holds', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US', validationState: 'invalid' }, '<form><div id="picker"></div></form>')

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Tue Jul 14 2026"]').click()

      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()
    })

    it('should leave the value field valid at the change events under a given state, and keep a state the page sets in them', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US', validationState: 'invalid' }, '<form><div id="picker"></div></form>')
      const seen = []

      document.addEventListener('change', event => seen.push(event.target.validity.valid), { capture: true, once: true })
      fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-picker', () => picker.setValidationState('warning'))
      picker.show()
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Mon Jul 20 2026"]').click()

      expect(seen).toEqual([true])
      expect(fixtureEl.querySelector('.form-date-time').classList.contains('is-warning')).toBeTrue()
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should keep a given state through a date the page sets in a change listener during a user pick', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US', validationState: 'invalid' }, '<form><div id="picker"></div></form>')
      const element = fixtureEl.querySelector('#picker')

      element.addEventListener('dateChange.coreui.date-picker', event => {
        if (event.date?.getDate() === 20) {
          picker.setDate(new Date(2026, 6, 21))
        }
      })
      picker.show()
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Mon Jul 20 2026"]').click()

      expect(picker.getDate()).toEqual(new Date(2026, 6, 21))
      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()
    })

    it('should leave the validation options of inputOptions out, so the picker owns the state', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), inputOptions: { validationState: 'invalid' }, locale: 'en-US' }, '<form><div id="picker"></div></form>')

      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()

      picker.setValidationState('invalid')
      picker.show()
      fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Mon Jul 20 2026"]').click()

      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should leave a state class the page put on the picker element', () => {
      const picker = buildPicker({ locale: 'en-US' })
      const element = fixtureEl.querySelector('#picker')

      element.classList.add('is-invalid')
      picker.setValidationState('invalid')
      picker.setValidationState(null)

      expect(element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should leave a state class the markup carried next to the state of an option, and on dispose', () => {
      const picker = buildPicker({ locale: 'en-US', validationState: 'valid' }, '<div id="picker" class="is-invalid"></div>')
      const element = fixtureEl.querySelector('#picker')

      expect(fixtureEl.querySelector('.form-date-time').classList.contains('is-valid')).toBeTrue()
      expect(element.classList.contains('is-invalid')).toBeTrue()

      picker.dispose()

      expect(element.classList.contains('is-invalid')).toBeTrue()
      expect(element.classList.contains('is-valid')).toBeFalse()
    })

    it('should keep the given state through a close and through changes made by code', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14), locale: 'en-US', validationState: 'invalid' }, `<form><div id="picker">${footer}</div></form>`)

      picker.show()
      fixtureEl.querySelector('.date-picker-popup [data-coreui-picker-action="close"]').click()
      picker.setDate(new Date(2026, 6, 20))
      picker.clear()
      picker.reset()

      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()
    })

    it('should keep the message on the sections while the popup with time selects is open and after it closes', async () => {
      const picker = buildPicker({ invalid: true, locale: 'en-US', timepicker: true }, '<div id="picker"></div><div class="invalid-feedback">Already booked.</div>')
      const { id } = fixtureEl.querySelector('.invalid-feedback')
      const describedBy = () => sectionStates().map(([, description]) => description)
      const count = describedBy().length

      picker.show()
      await Promise.resolve()

      expect(fixtureEl.querySelector('.popup select')).not.toBeNull()
      expect(describedBy()).toEqual(Array.from({ length: count }, () => id))

      picker.hide()
      await new Promise(resolve => {
        fixtureEl.querySelector('#picker').addEventListener('hidden.coreui.date-picker', resolve, { once: true })
      })

      expect(describedBy()).toEqual(Array.from({ length: count }, () => id))
    })

    it('should keep the given state when the user picks a time', async () => {
      const picker = buildPicker({ invalid: true, locale: 'en-US', timepicker: true }, '<div id="picker"></div><div class="invalid-feedback">Already booked.</div>')

      picker.show()
      await Promise.resolve()
      pickMinutes(5)

      expect(sectionStates().every(([ariaInvalid]) => ariaInvalid === 'true')).toBeTrue()
    })
  })

  describe('context error', () => {
    it('should give the footer the reason the field refuses the date', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 20), maxDate: new Date(2026, 6, 14) })

      expect(picker.getContext().error).toEqual('maxDate')

      picker.setDate(new Date(2026, 6, 10))

      expect(picker.getContext().error).toBeNull()
    })
  })

  describe('an entry in a section', () => {
    it('should report nothing while the user types the same year over the whole selected value', () => {
      buildPicker({ date: new Date(2026, 0, 1), selectionType: 'year' })
      const host = fixtureEl.querySelector('#picker')
      const year = host.querySelector('[data-coreui-section="year"]')
      const events = []

      host.addEventListener('dateChange.coreui.date-picker', event => events.push(event.formattedDate))
      year.focus()
      year.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ctrlKey: true, key: 'a' }))

      for (const digit of '2026') {
        year.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: digit }))
      }

      expect(events).toEqual([])
    })

    const open = async (config, html = '<div></div>') => {
      const host = document.createElement('div')
      host.innerHTML = html
      document.body.append(host)
      onTestFinished(() => host.remove())

      const picker = new DatePicker(host.firstElementChild, { date: new Date(2026, 4, 5), format: 'dd.MM.yyyy', locale: 'en-US', ...config })
      const events = []

      onTestFinished(() => picker.dispose())
      host.firstElementChild.addEventListener('dateChange.coreui.date-picker', event => events.push(event.date.toDateString()))
      picker.show()

      return { events, host, picker, sections: host.querySelectorAll('.form-date-time-section') }
    }

    const cell = date => document.querySelector(`.date-picker-popup td[data-coreui-date="${date.toDateString()}"]`)

    it('should pick the day a touch lands on when the browser sends the mouse events and the click a task after the pointer is up', async () => {
      const { picker, sections } = await open()
      const day = cell(new Date(2026, 4, 20))

      await userEvent.click(sections[1])
      await userEvent.keyboard('1')

      for (const type of ['pointerdown', 'pointerup']) {
        day.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch' }))
      }

      await new Promise(resolve => {
        setTimeout(resolve)
      })
      day.focus()
      day.click()

      expect(picker.getDate()).toEqual(new Date(2026, 4, 20))
    })

    it('should move the calendar with a key in the field after a press in the panel that no release ended', async () => {
      const { sections } = await open()
      const month = sections[1]

      document.querySelector('.date-picker-popup .calendar-cell').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      month.focus()
      month.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowUp' }))

      expect(document.querySelector('.date-picker-popup .calendar-nav-date').textContent).toContain('June')
    })

    it('should show the page of the date a time select sets during a press in the panel', () => {
      const picker = buildPicker({ locale: 'en-US', timepicker: true })
      picker.show()
      document.querySelector('.date-picker-popup .btn-next').click()
      const hours = fixtureEl.querySelector('select.date-picker-time-select.hours')

      hours.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      hours.value = '11'
      hours.dispatchEvent(new Event('change', { bubbles: true }))

      expect(document.querySelector('.date-picker-popup .calendar-nav-date').textContent).toContain(new Date().toLocaleString('en-US', { month: 'long' }))
    })

    it('should keep the focus on a time select when the click lands on something in the calendar that takes none', async () => {
      await open({ timepicker: true })
      const hours = document.querySelector('.date-picker-popup select.hours')

      hours.focus()
      await userEvent.click(document.querySelector('.date-picker-popup .calendar-header-cell-inner'), { force: true })

      expect(document.activeElement).toBe(hours)

      await userEvent.click(document.querySelector('.date-picker-popup .btn-next'), { force: true })

      expect(document.activeElement).toBe(document.querySelector('.date-picker-popup .btn-next'))
    })

    it('should keep the focus on a time select when the click lands on a blank part of the footer', async () => {
      await open({ timepicker: true }, '<div><template data-coreui-template="footer"><button type="button">OK</button></template></div>')
      const hours = document.querySelector('.date-picker-popup select.hours')

      hours.focus()
      await userEvent.click(document.querySelector('.date-picker-popup .date-picker-footer'), { force: true })

      expect(document.activeElement).toBe(hours)
    })

    it('should publish an entry still waiting for a digit and keep the calendar under the pointer, so a click picks what it lands on', async () => {
      const { events, picker, sections } = await open()

      await userEvent.click(sections[1])
      await userEvent.keyboard('1')
      await userEvent.click(cell(new Date(2026, 4, 20)))

      expect([picker.getDate(), picker._popup.isShown]).toEqual([new Date(2026, 4, 20), false])
      expect(events).toEqual([new Date(2026, 0, 5).toDateString(), new Date(2026, 4, 20).toDateString()])
    })

    it('should keep the page of the calendar under a click on its navigation, and the selection the entry gave', async () => {
      const { picker, sections } = await open()

      await userEvent.click(sections[1])
      await userEvent.keyboard('1')
      await userEvent.click(document.querySelector('.date-picker-popup .btn-next'))

      expect(picker.getDate()).toEqual(new Date(2026, 0, 5))
      expect(document.querySelector('.date-picker-popup .calendar-nav-date').textContent).toContain('June')

      await new Promise(resolve => {
        setTimeout(resolve)
      })
      await userEvent.click(document.querySelector('.date-picker-popup .btn-prev'))

      expect(cell(new Date(2026, 4, 5)).getAttribute('aria-selected')).not.toBe('true')
    })

    it('should keep the digit of a time the entry waits on when a day is clicked', async () => {
      const { picker, sections } = await open({ date: new Date(2026, 9, 15, 9, 0), format: 'dd.MM.yyyy HH:mm', timepicker: true })

      await userEvent.click(sections[4])
      await userEvent.keyboard('5')
      await userEvent.click(cell(new Date(2026, 9, 20)))

      expect(picker.getDate()).toEqual(new Date(2026, 9, 20, 9, 5))
    })

    it('should take the entry of a section to an action in the footer', async () => {
      const footer = '<div><template data-coreui-template="footer"><button type="button" data-coreui-picker-action="close">OK</button></template></div>'
      const { picker, sections } = await open({}, footer)

      await userEvent.click(sections[1])
      await userEvent.keyboard('1')
      await userEvent.click(document.querySelector('.date-picker-popup [data-coreui-picker-action="close"]'))

      expect([picker.getDate(), picker._popup.isShown]).toEqual([new Date(2026, 0, 5), false])
    })
  })

  describe('min/max validation', () => {
    it('should open on the nearest page within the limits for a date outside them, select it there and take the focus into the calendar', () => {
      for (const [date, minDate, page] of [[new Date(2026, 5, 20), new Date(2026, 6, 10), 6], [new Date(2026, 6, 5), new Date(2026, 6, 10), 6]]) {
        const picker = buildPicker({ date, locale: 'en-US', minDate })
        const section = fixtureEl.querySelector('#picker .form-date-time-section')

        section.focus()
        section.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'F4' }))

        const shown = fixtureEl.querySelector(`.date-picker-popup .calendar-cell.current[data-coreui-date="${minDate.toDateString()}"]`)
        const selected = fixtureEl.querySelector('.date-picker-popup .calendar-cell[aria-selected="true"]')

        expect(shown).not.toBeNull()
        expect(minDate.getMonth()).toEqual(page)
        expect(selected?.dataset.coreuiDate ?? null).toEqual(date.getMonth() === page ? date.toDateString() : null)
        expect(document.activeElement.matches('.date-picker-popup .calendar-cell[tabindex="0"]')).toBeTrue()

        picker.dispose()
      }
    })

    it('should offer no time on a day after maxDate, so a time pick cannot move the day', () => {
      const picker = buildPicker({ date: new Date(2027, 0, 15, 14, 0), locale: 'en-GB', maxDate: new Date(2026, 11, 31), timepicker: true })

      picker.show()

      for (const part of ['hours', 'minutes']) {
        const options = [...fixtureEl.querySelectorAll(`.date-picker-popup select.date-picker-time-select.${part} option`)].filter(option => option.value !== '')

        expect(options.every(option => option.disabled)).toBeTrue()
      }

      expect(picker.getDate()).toEqual(new Date(2027, 0, 15, 14, 0))
    })

    it('should propagate field validation to a programmatic date beyond maxDate', () => {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const twoDaysAgo = new Date()
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)
      const picker = buildPicker({ date: twoDaysAgo, maxDate: yesterday })
      const el = fixtureEl.querySelector('#picker')
      let emitted = 'not-fired'
      el.addEventListener('dateChange.coreui.date-picker', event => {
        emitted = event.date
      })

      const today = new Date()

      picker.setDate(today)

      expect(picker.getDate().toDateString()).toEqual(today.toDateString())
      expect(emitted).toEqual('not-fired')
      expect(el.querySelector('.form-date-time').classList.contains('is-invalid')).toBeTrue()
    })

    it('should report a date the field refuses from the context over an empty field, with its error', () => {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const picker = buildPicker({ maxDate: yesterday })
      const el = fixtureEl.querySelector('#picker')
      const today = new Date()
      let emitted = null
      el.addEventListener('dateChange.coreui.date-picker', event => {
        emitted = event
      })

      picker.getContext().setDate(today)

      expect(picker.getDate().toDateString()).toEqual(today.toDateString())
      expect([emitted.date.toDateString(), emitted.error]).toEqual([today.toDateString(), 'maxDate'])
    })

    it('should emit dateChange for a value entered in the field, without the popup', () => {
      const picker = buildPicker()
      const el = fixtureEl.querySelector('#picker')
      let emitted = 'not-fired'
      el.addEventListener('dateChange.coreui.date-picker', event => {
        emitted = event.date
      })

      picker._input.setDate('2026-08-20', true)

      expect(new Date(emitted).getDate()).toEqual(20)
    })

    it('should disable a projected today action when today is not selectable', () => {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const picker = buildPicker({ maxDate: yesterday }, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="today">Today</button>',
        '  </template>',
        '</div>'
      ].join(''))

      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup [data-coreui-picker-action="today"]').disabled).toBeTrue()
    })

    it('should leave the other footer actions enabled when today is not selectable', () => {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const picker = buildPicker({ maxDate: yesterday }, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="today">Today</button>',
        '    <button type="button" data-coreui-picker-action="clear">Clear</button>',
        '  </template>',
        '</div>'
      ].join(''))

      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup [data-coreui-picker-action="today"]').disabled).toBeTrue()
      expect(fixtureEl.querySelector('.date-picker-popup [data-coreui-picker-action="clear"]').disabled).toBeFalse()
    })

    it('should keep a projected today action enabled when today is selectable', () => {
      const picker = buildPicker({}, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="today">Today</button>',
        '  </template>',
        '</div>'
      ].join(''))

      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup [data-coreui-picker-action="today"]').disabled).toBeFalse()
    })

    it('should not re-enable a today action disabled in the template', () => {
      const picker = buildPicker({}, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="today" disabled>Today</button>',
        '  </template>',
        '</div>'
      ].join(''))

      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup [data-coreui-picker-action="today"]').disabled).toBeTrue()
    })

    it('should select a programmatic date within range without an event', () => {
      const picker = buildPicker({ maxDate: new Date(2026, 6, 31) })
      const el = fixtureEl.querySelector('#picker')
      let emitted = null
      el.addEventListener('dateChange.coreui.date-picker', event => {
        emitted = event.date
      })

      picker.setDate(new Date(2026, 6, 14))

      expect(picker.getDate()).toEqual(new Date(2026, 6, 14))
      expect(emitted).toBeNull()
      expect(el.querySelector('.form-date-time').classList.contains('is-invalid')).toBeFalse()
    })
  })

  describe('limits given as text', () => {
    it('should be read in the locale of the picker by the field and the calendar', () => {
      const picker = buildPicker({ date: '10/06/2026', locale: 'en-GB', maxDate: '12/06/2026', minDate: '05/06/2026' })
      picker.show()
      const cell = day => document.querySelector(`.date-picker-popup td.current[data-coreui-date="${new Date(2026, 5, day).toDateString()}"]`)

      expect([4, 5, 12, 13].map(day => cell(day).getAttribute('aria-disabled'))).toEqual(['true', null, null, 'true'])

      cell(4).click()
      expect(picker.getDate()).toEqual(new Date(2026, 5, 10))
    })

    it('should give the page an empty picker opens on', () => {
      const page = () => document.querySelector('.date-picker-popup table').getAttribute('aria-label')
      const limits = { locale: 'en-GB', maxDate: '05/06/2020' }
      buildPicker(limits).show()

      expect(page()).toEqual('June 2020')
      pickers.pop().dispose()

      buildPicker({ calendarOptions: limits, locale: 'en-US' }).show()
      expect(page()).toEqual('June 2020')
    })
  })

  describe('calendar navigation', () => {
    it('should keep the popup open when navigating months', () => {
      const picker = buildPicker({ date: new Date(2026, 5, 15) })
      const el = fixtureEl.querySelector('#picker')

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()

      expect(picker._popup.isShown).toBeTrue()
      expect(el.classList.contains('show')).toBeTrue()
    })
  })

  describe('slot context', () => {
    it('should expose the contract actions and state', () => {
      const picker = buildPicker({ date: new Date(2026, 5, 15) })
      const context = picker.getContext()

      expect(Object.keys(context).toSorted()).toEqual(['clear', 'close', 'date', 'disabled', 'error', 'isDateSelectable', 'reset', 'setDate', 'today'])
      expect(context.date).toEqual(new Date(2026, 5, 15))
      expect(context.disabled).toBeFalse()
    })

    it('should clear the value through the context', () => {
      const picker = buildPicker({ date: new Date(2026, 5, 15) })

      picker.getContext().clear()

      expect(picker.getDate()).toBeNull()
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

    it('should check selectability at the mask granularity', () => {
      // a raw comparison of "now" against a midnight maxDate would fail here
      const midnight = new Date()
      midnight.setHours(0, 0, 0, 0)
      const picker = buildPicker({ maxDate: midnight })

      expect(picker.getContext().isDateSelectable(new Date())).toBeTrue()
    })

    it('should set today through the context', () => {
      const picker = buildPicker()

      picker.getContext().today()

      const today = new Date()
      const date = picker.getDate()
      expect(date.getFullYear()).toEqual(today.getFullYear())
      expect(date.getMonth()).toEqual(today.getMonth())
      expect(date.getDate()).toEqual(today.getDate())
    })

    it('should keep the month the calendar shows when typing changes only the time', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 14, 10, 0), locale: 'en-US', timepicker: true })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      const hour = fixtureEl.querySelector('#picker .form-date-time-section[data-coreui-section="hour"]')
      hour.focus()
      hour.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))

      expect(picker.getDate()).toEqual(new Date(2026, 6, 14, 11, 0))
      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('August 2026')
    })

    it('should show the date in the calendar when the context sets it again after browsing', () => {
      const picker = buildPicker({ date: new Date(2026, 8, 25), locale: 'en-US' })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      picker.getContext().setDate(new Date(2026, 8, 25))

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('September 2026')
    })

    it('should show the initial date in the calendar when the context resets it after browsing', () => {
      const picker = buildPicker({ date: new Date(2026, 8, 25), locale: 'en-US' })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      picker.getContext().reset()

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('September 2026')
    })

    it('should leave the calendar where it is when the context sets an invalid date', () => {
      const picker = buildPicker({ date: new Date(2026, 6, 10), locale: 'en-US' })

      picker.show()
      fixtureEl.querySelector('.date-picker-popup .btn-next').click()
      picker.getContext().setDate(new Date(Number.NaN))

      expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('August 2026')
    })

    it('should show today in the calendar when the context sets it again after browsing', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 8, 25, 9, 41, 27))

      try {
        const picker = buildPicker({ date: new Date(2026, 8, 25), locale: 'en-US' })

        picker.show()
        fixtureEl.querySelector('.date-picker-popup .btn-next').click()
        fixtureEl.querySelector('.date-picker-popup .btn-next').click()
        picker.getContext().today()

        expect(fixtureEl.querySelector('.date-picker-popup table').getAttribute('aria-label')).toBe('September 2026')
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('footer actions', () => {
    it('should show the initial month again when a pointer clicks the reset button of the footer', () => {
      const picker = buildPicker({ date: new Date(2026, 8, 25), locale: 'en-US' }, '<div id="picker"><template data-coreui-template="footer"><button type="button" data-coreui-picker-action="reset">Reset</button></template></div>')
      const caption = () => document.querySelector('.date-picker-popup table').getAttribute('aria-label')

      picker.show()
      const next = document.querySelector('.date-picker-popup .btn-next')
      for (const type of ['pointerdown', 'pointerup']) {
        next.dispatchEvent(new PointerEvent(type, { bubbles: true }))
      }

      next.click()

      expect(caption()).toBe('October 2026')

      const reset = document.querySelector('.date-picker-popup [data-coreui-picker-action="reset"]')
      for (const type of ['pointerdown', 'pointerup']) {
        reset.dispatchEvent(new PointerEvent(type, { bubbles: true }))
      }

      reset.click()

      expect([picker.getDate(), caption()]).toEqual([new Date(2026, 8, 25), 'September 2026'])
    })

    it('should run context actions from data attributes', () => {
      const picker = buildPicker({ date: new Date(2026, 5, 15) }, [
        '<div id="picker">',
        '  <template data-coreui-template="footer">',
        '    <button type="button" data-coreui-picker-action="clear">Clear</button>',
        '  </template>',
        '</div>'
      ].join(''))

      picker.show()
      fixtureEl.querySelector('[data-coreui-picker-action="clear"]').click()

      expect(picker.getDate()).toBeNull()
    })
  })

  describe('jQueryInterface', () => {
    it('should create date-picker', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'
      const el = fixtureEl.querySelector('#host')

      jQueryMock.fn.datePicker = DatePicker.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.datePicker.call(jQueryMock)

      expect(DatePicker.getInstance(el)).not.toBeNull()
      DatePicker.getInstance(el).dispose()
    })

    it('should pass the arguments to the method', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'
      const el = fixtureEl.querySelector('#host')

      jQueryMock.fn.datePicker = DatePicker.jQueryInterface
      jQueryMock.elements = [el]

      const instance = DatePicker.getOrCreateInstance(el)
      const spy = spyOn(instance, 'setDate')

      jQueryMock.fn.datePicker.call(jQueryMock, 'setDate', new Date(2027, 0, 15))

      expect(spy).toHaveBeenCalledWith(new Date(2027, 0, 15))
      instance.dispose()
    })

    it('should not re-create date-picker', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'
      const el = fixtureEl.querySelector('#host')
      const picker = new DatePicker(el)

      jQueryMock.fn.datePicker = DatePicker.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.datePicker.call(jQueryMock)

      expect(DatePicker.getInstance(el)).toEqual(picker)
      picker.dispose()
    })

    it('should call a public method by name', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'
      const el = fixtureEl.querySelector('#host')
      const picker = new DatePicker(el)
      const spy = spyOn(picker, 'show')

      jQueryMock.fn.datePicker = DatePicker.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.datePicker.call(jQueryMock, 'show')

      expect(spy).toHaveBeenCalled()
      picker.dispose()
    })

    it('should throw error on undefined method', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'
      const el = fixtureEl.querySelector('#host')
      const picker = new DatePicker(el)

      jQueryMock.fn.datePicker = DatePicker.jQueryInterface
      jQueryMock.elements = [el]

      expect(() => {
        jQueryMock.fn.datePicker.call(jQueryMock, 'undefinedMethod')
      }).toThrowError(TypeError, 'No method named "undefinedMethod"')

      picker.dispose()
    })
  })

  describe('fieldset', () => {
    const buildInFieldset = (fieldsetAttributes = '') => buildPicker({ date: '2026-03-04', locale: 'en-GB' }, `<fieldset ${fieldsetAttributes}><div id="picker"></div></fieldset>`)
    const shown = picker => new Promise(resolve => {
      picker._element.addEventListener('shown.coreui.date-picker', resolve, { once: true })
    })

    it('should disable the field and refuse to show inside a disabled fieldset', () => {
      const picker = buildInFieldset('disabled')
      const [section] = picker._element.querySelectorAll('.form-date-time-section')

      picker.show()

      expect(picker._element.classList.contains('show')).toBeFalse()
      expect(section.tabIndex).toBe(-1)
      expect(picker._toggleElement.matches(':disabled')).toBeTrue()
      expect(picker._toggleElement.hasAttribute('disabled')).toBeFalse()
      expect(picker.getContext().disabled).toBeTrue()
    })

    it('should close an open popup after the task that disables the fieldset', async () => {
      const picker = buildInFieldset()
      const opened = shown(picker)

      picker.show()
      await opened
      fixtureEl.querySelector('fieldset').disabled = true
      await Promise.resolve()

      expect(picker._element.classList.contains('show')).toBeFalse()
    })

    it('should not give the focus back to a disabled section when the fieldset closes the popup', async () => {
      const picker = buildInFieldset()
      const opened = shown(picker)
      const [section] = picker._element.querySelectorAll('.form-date-time-section')

      section.focus()
      picker.show()
      await opened
      fixtureEl.querySelector('fieldset').disabled = true
      await Promise.resolve()
      await Promise.resolve()

      expect(document.activeElement.classList.contains('form-date-time-section')).toBeFalse()
    })

    it('should list two watchers in form.elements, for the picker and its field', () => {
      buildPicker({}, '<form><div id="picker"></div></form>')

      expect([...fixtureEl.querySelector('form').elements].filter(element => element.localName === 'coreui-fieldset-watch').length).toBe(2)
    })

    it('should keep an open popup when the fieldset is disabled and enabled in one task', async () => {
      const picker = buildInFieldset()
      const fieldset = fixtureEl.querySelector('fieldset')
      const opened = shown(picker)

      picker.show()
      await opened
      fieldset.disabled = true
      fieldset.disabled = false
      await Promise.resolve()

      expect(picker._element.classList.contains('show')).toBeTrue()
    })

    it('should show again once the fieldset is enabled', () => {
      const picker = buildInFieldset('disabled')

      fixtureEl.querySelector('fieldset').disabled = false
      picker.show()

      expect(picker._element.classList.contains('show')).toBeTrue()
      expect(picker.getContext().disabled).toBeFalse()
    })

    it('should leave a wrapping label naming the field', () => {
      buildPicker({}, '<label>Due <div id="picker"></div></label>')

      expect(fixtureEl.querySelector('label').control.localName).not.toEqual('coreui-fieldset-watch')
    })

    it('should remove its watchers on dispose', async () => {
      const picker = buildInFieldset('disabled')

      picker.dispose()
      await Promise.resolve()

      expect(fixtureEl.querySelectorAll('coreui-fieldset-watch').length).toBe(0)
    })
  })

  describe('dispose', () => {
    it('should take back the name and the reference it wrote on a toggle the author supplied', () => {
      const picker = buildPicker({}, `<div id="picker">
        <div data-coreui-picker-field></div>
        <button data-coreui-picker-toggle><svg viewBox="0 0 16 16"></svg></button>
      </div>`)
      const toggle = fixtureEl.querySelector('[data-coreui-picker-toggle]')

      picker.show()

      expect(toggle.getAttribute('aria-controls')).not.toBeNull()

      picker.dispose()
      pickers.length = 0

      expect(toggle.hasAttribute('aria-controls')).toBeFalse()
      expect(toggle.hasAttribute('aria-label')).toBeFalse()
      expect(toggle.getAttribute('aria-haspopup')).toEqual('dialog')
    })

    it('should take back the dated name it gave a toggle the author supplied', () => {
      const picker = buildPicker({ date: new Date(2026, 7, 10), locale: 'en-US' }, `<div id="picker">
        <div data-coreui-picker-field></div>
        <button data-coreui-picker-toggle><svg viewBox="0 0 16 16"></svg></button>
      </div>`)
      const toggle = fixtureEl.querySelector('[data-coreui-picker-toggle]')

      expect(toggle.getAttribute('aria-label')).toEqual('Toggle calendar, Monday, August 10, 2026')

      picker.dispose()
      pickers.length = 0

      expect(toggle.hasAttribute('aria-label')).toBeFalse()

      pickers.push(new DatePicker(fixtureEl.querySelector('#picker'), { date: new Date(2026, 7, 14), locale: 'en-US' }))

      expect(toggle.getAttribute('aria-label')).toEqual('Toggle calendar, Friday, August 14, 2026')
    })

    it('should take back the name and the reference it wrote even when the picker was open', () => {
      const picker = buildPicker({}, `<div id="picker">
        <div data-coreui-picker-field></div>
        <button data-coreui-picker-toggle>Pick</button>
      </div>`)
      const toggle = fixtureEl.querySelector('[data-coreui-picker-toggle]')

      picker.show()
      picker.dispose()
      pickers.length = 0

      expect(toggle.hasAttribute('aria-controls')).toBeFalse()
      expect(toggle.hasAttribute('aria-label')).toBeFalse()
    })

    it('should keep a value the page changed while the picker lived', () => {
      const picker = buildPicker({}, `<div id="picker">
        <div data-coreui-picker-field></div>
        <button data-coreui-picker-toggle>Pick</button>
      </div>`)
      const toggle = fixtureEl.querySelector('[data-coreui-picker-toggle]')

      toggle.setAttribute('aria-label', 'Wybierz datę')
      picker.dispose()
      pickers.length = 0

      expect(toggle.getAttribute('aria-label')).toEqual('Wybierz datę')
    })

    it('should take back the name it gave a cleaner the author supplied', () => {
      const picker = buildPicker({}, `<div id="picker">
        <div data-coreui-picker-field></div>
        <button data-coreui-picker-cleaner><svg viewBox="0 0 16 16"></svg></button>
        <button data-coreui-picker-toggle>Pick</button>
      </div>`)
      const cleaner = fixtureEl.querySelector('[data-coreui-picker-cleaner]')

      expect(cleaner.getAttribute('aria-label')).not.toBeNull()

      picker.dispose()
      pickers.length = 0

      expect(cleaner.hasAttribute('aria-label')).toBeFalse()
    })

    it('should give back a name the author wrote rather than dropping it', () => {
      const picker = buildPicker({}, `<div id="picker">
        <div data-coreui-picker-field></div>
        <button data-coreui-picker-toggle aria-label="Open the calendar" aria-haspopup="menu"></button>
      </div>`)
      const toggle = fixtureEl.querySelector('[data-coreui-picker-toggle]')

      expect(toggle.getAttribute('aria-haspopup')).toEqual('dialog')

      picker.dispose()
      pickers.length = 0

      expect(toggle.getAttribute('aria-label')).toEqual('Open the calendar')
    })

    it('should follow its own options when built again after a disabled picker, and let the author button work again', () => {
      fixtureEl.innerHTML = `<div id="picker">
        <div data-coreui-picker-field></div>
        <button data-coreui-picker-toggle>Pick</button>
      </div>`
      const element = fixtureEl.querySelector('#picker')
      const toggle = fixtureEl.querySelector('[data-coreui-picker-toggle]')
      const disabled = new DatePicker(element, { disabled: true, size: 'lg' })

      expect(toggle.disabled).toBeTrue()

      disabled.dispose()
      pickers.push(new DatePicker(element, { size: 'sm' }))

      expect(toggle.disabled).toBeFalse()
      expect(element.classList.contains('form-control-sm')).toBeTrue()
      expect(element.classList.contains('form-control-lg')).toBeFalse()
      expect(getValueField(element).disabled).toBeFalse()
    })

    it('should replace a size the markup carried', () => {
      buildPicker({ size: 'sm' }, '<div class="form-control-lg" id="picker"></div>')
      const element = fixtureEl.querySelector('#picker')

      expect(element.classList.contains('form-control-lg')).toBeFalse()
      expect(element.classList.contains('form-control-sm')).toBeTrue()
    })

    it('should tolerate a second dispose', () => {
      fixtureEl.innerHTML = '<div id="picker"></div>'
      const picker = new DatePicker(fixtureEl.querySelector('#picker'))

      picker.dispose()

      expect(() => picker.dispose()).not.toThrow()
    })

    it('should drop the listeners on the controls it built', () => {
      fixtureEl.innerHTML = '<div id="picker"></div>'
      const picker = new DatePicker(fixtureEl.querySelector('#picker'))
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
      const picker = new DatePicker(el)

      picker.dispose()

      expect(el.children).toHaveLength(0)
    })

    it('should remove the floating label wrapper it built', () => {
      fixtureEl.innerHTML = '<div id="picker"></div>'
      const el = fixtureEl.querySelector('#picker')
      const picker = new DatePicker(el, { floatingLabel: 'Date' })

      picker.dispose()

      expect(el.children).toHaveLength(0)
    })

    it('should build one set of controls when re-initialised on the same element', () => {
      fixtureEl.innerHTML = '<div id="picker"></div>'
      const el = fixtureEl.querySelector('#picker')
      new DatePicker(el) // eslint-disable-line no-new
      pickers.push(new DatePicker(el))

      expect(el.querySelectorAll('.form-date-time')).toHaveLength(1)
      expect(el.querySelectorAll('.form-control-cleaner')).toHaveLength(1)
      expect(el.querySelectorAll('.form-control-action')).toHaveLength(1)
    })

    describe('from a listener of its own event', () => {
      const mountWith = type => {
        const picker = buildPicker({ locale: 'en-US', date: new Date(2026, 6, 14) })
        const element = fixtureEl.querySelector('#picker')

        element.addEventListener(`${type}.coreui.date-picker`, () => picker.dispose(), { once: true })

        return { element, picker }
      }

      const day = () => fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Mon Jul 20 2026"]')

      const later = () => {
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      }

      it('should open from the toggle without an error when a show listener disposes it', () => {
        const { element, picker } = mountWith('show')

        expect(captureErrors(() => picker._toggleElement.click())).toEqual([])
        expect(DatePicker.getInstance(element)).toBeNull()
        expect(fixtureEl.querySelector('.date-picker-popup')).toBeNull()
        expect(captureErrors(later)).toEqual([])
      })

      it('should not throw from show() when a show listener disposes it', () => {
        const { picker } = mountWith('show')

        expect(() => picker.show()).not.toThrow()
        expect(captureErrors(later)).toEqual([])
      })

      for (const [name, close] of [
        ['a day click', () => day().click()],
        ['Escape', () => day().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))],
        ['a click outside', () => document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))]
      ]) {
        it(`should close on ${name} without an error when a hide listener disposes it`, () => {
          const { element, picker } = mountWith('hide')

          picker.show()

          expect(captureErrors(close)).toEqual([])
          expect(DatePicker.getInstance(element)).toBeNull()
          expect(captureErrors(later)).toEqual([])
        })
      }

      it('should not throw from hide() when a hide listener disposes it', () => {
        const { picker } = mountWith('hide')

        picker.show()

        expect(() => picker.hide()).not.toThrow()
        expect(captureErrors(later)).toEqual([])
      })

      it('should pick a day without an error when a dateChange listener disposes it', () => {
        const { element, picker } = mountWith('dateChange')

        picker.show()

        expect(captureErrors(() => day().click())).toEqual([])
        expect(DatePicker.getInstance(element)).toBeNull()
        expect(captureErrors(later)).toEqual([])
      })
    })
  })

  describe('timepicker', () => {
    it('should compose a date-time field with a calendar and a time body', () => {
      const picker = buildPicker({ timepicker: true })
      const el = fixtureEl.querySelector('#picker')

      expect(el.classList.contains('date-picker')).toBeTrue()

      // both bodies are built on first open
      expect(picker._calendar).toBeNull()
      expect(picker._selection).toBeNull()

      picker.show()

      const popup = fixtureEl.querySelector('.date-picker-popup')
      expect(popup.querySelector('.date-picker-calendar')).not.toBeNull()
      expect(popup.querySelector('.date-picker-timepickers .date-picker-time-body')).not.toBeNull()
      expect(popup.querySelector('.calendar')).not.toBeNull()
      expect(popup.querySelectorAll('select.date-picker-time-select').length).toBeGreaterThan(0)
      expect(popup.querySelector('.time-picker-col')).toBeNull()
      expect([...popup.querySelector('.date-picker-body').children].map(child => child.className)).toEqual(['date-picker-calendars', 'date-picker-timepickers'])
    })

    it('should take the field type from timepicker, not from a type option', () => {
      const getSectionTypes = () => [...fixtureEl.querySelectorAll('#picker .form-date-time-section')].map(section => section.dataset.coreuiSection)

      buildPicker({ locale: 'pl-PL', type: 'time' })
      expect(getSectionTypes()).toEqual(['day', 'month', 'year'])

      buildPicker({ locale: 'pl-PL', timepicker: true, type: 'time' })
      expect(getSectionTypes()).toEqual(['day', 'month', 'year', 'hour', 'minute', 'second'])
    })

    it('should keep the time selects to a single tab stop and move between them with the arrows', () => {
      const picker = buildPicker({ timepicker: true })
      picker.show()

      const body = fixtureEl.querySelector('.date-picker-popup .date-picker-time-body')
      const selects = [...body.querySelectorAll('select.date-picker-time-select')]
      expect(selects.length).toBeGreaterThan(1)
      expect(body.querySelectorAll('[tabindex="0"]').length).toEqual(1)

      selects[0].focus()
      selects[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      expect(document.activeElement).toEqual(selects[1])
      expect(body.querySelectorAll('[tabindex="0"]').length).toEqual(1)

      const last = selects[selects.length - 1]
      last.focus()
      last.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      expect(document.activeElement).toEqual(last)
    })

    it('should keep the time when a calendar day is selected', () => {
      const picker = buildPicker({ timepicker: true, date: new Date(2026, 5, 15, 14, 30, 0) })

      picker.show()
      fixtureEl.querySelectorAll('.date-picker-popup .calendar-cell[data-coreui-selectable]')[0].click()

      const value = picker.getDate()
      expect(value.getHours()).toEqual(14)
      expect(value.getMinutes()).toEqual(30)
    })

    it('should keep the date when a time cell is selected', () => {
      const picker = buildPicker({ timepicker: true, date: new Date(2026, 5, 15, 10, 0, 0) })

      picker.show()
      pickMinutes(45)

      const value = picker.getDate()
      expect(value.getFullYear()).toEqual(2026)
      expect(value.getMonth()).toEqual(5)
      expect(value.getDate()).toEqual(15)
      expect(value.getMinutes()).toEqual(45)
    })

    it('should emit dateChange from both halves', () => {
      const picker = buildPicker({ timepicker: true, date: new Date(2026, 5, 15, 10, 0, 0) })
      const el = fixtureEl.querySelector('#picker')
      const emitted = []
      el.addEventListener('dateChange.coreui.date-picker', event => emitted.push(event.date))

      picker.show()
      const popup = fixtureEl.querySelector('.date-picker-popup')
      popup.querySelectorAll('.calendar-cell[data-coreui-selectable]')[0].click()
      pickMinutes(15, popup)

      expect(emitted.length).toBeGreaterThanOrEqual(2)
    })

    it('should not auto-close — a date-time value needs both halves', () => {
      const picker = buildPicker({ timepicker: true })

      picker.show()
      fixtureEl.querySelectorAll('.calendar-cell[data-coreui-selectable]')[0].click()

      expect(picker._popup.isShown).toBeTrue()
    })

    it('should keep the focused select alive when its own value changes', () => {
      const picker = buildPicker({ timepicker: true, locale: 'en-US', date: new Date(2026, 8, 22, 14, 30) })
      picker.show()

      const minutes = fixtureEl.querySelector('select.date-picker-time-select.minutes')
      minutes.focus()
      minutes.value = '45'
      minutes.dispatchEvent(new Event('change'))

      expect(minutes.isConnected).toBeTrue()
      expect(document.activeElement).toEqual(minutes)
      expect(picker.getDate().getMinutes()).toEqual(45)
    })

    it('should let a maxDate without a time of day cover its whole day', () => {
      const picker = buildPicker({
        timepicker: true, locale: 'en-US', maxDate: '2026-09-22', date: '2026-09-22 10:00'
      })

      expect(picker.getDate()).not.toBeNull()

      picker.show()
      pickMinutes(45)

      expect(picker.getDate().getMinutes()).toEqual(45)
      expect(fixtureEl.querySelectorAll('.date-picker-popup select.date-picker-time-select option:not([value=""]):disabled')).toHaveSize(0)
    })

    it('should let the day of a minDate with a time be picked and disable the time before it on that day', () => {
      buildPicker({
        timepicker: true, locale: 'pl-PL', minDate: new Date(2026, 9, 15, 10, 30), date: new Date(2026, 9, 15, 12)
      }).show()
      const popup = fixtureEl.querySelector('.date-picker-popup')
      const disabled = part => [...popup.querySelectorAll(`select.date-picker-time-select.${part} option:not([value=""])`)]
        .filter(option => option.disabled)
        .map(option => Number(option.value))

      expect(popup.querySelector(`.calendar-cell[data-coreui-date="${new Date(2026, 9, 15).toDateString()}"]`).hasAttribute('aria-disabled')).toBeFalse()
      expect(disabled('hours')).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
      expect(disabled('minutes')).toEqual([])

      const hours = popup.querySelector('select.date-picker-time-select.hours')
      hours.value = '10'
      hours.dispatchEvent(new Event('change'))

      expect(disabled('minutes')).toEqual(Array.from({ length: 30 }, (_, minute) => minute))
    })

    it.each([
      ['clears the field', null, ''],
      ['writes another time', new Date(2026, 9, 15, 14), '14']
    ])('should show what a dateChange listener writes after a time picked into the limits, when it %s', (_, written, hour) => {
      const picker = buildPicker({
        timepicker: true, locale: 'pl-PL', minDate: new Date(2026, 9, 15, 10, 30), date: new Date(2026, 9, 15, 12)
      })
      fixtureEl.querySelector('#picker').addEventListener('dateChange.coreui.date-picker', () => picker.setDate(written), { once: true })
      picker.show()
      const hours = fixtureEl.querySelector('.date-picker-popup select.date-picker-time-select.hours')

      hours.value = '10'
      hours.dispatchEvent(new Event('change'))

      expect(picker.getDate()).toEqual(written)
      expect(picker._selection.getTime()).toEqual(written)
      expect(fixtureEl.querySelector('.date-picker-popup select.date-picker-time-select.hours').value).toEqual(hour)
    })

    it('should read limits given as strings with a time', () => {
      buildPicker({
        timepicker: true, locale: 'pl-PL', minDate: '2026-10-15 10:30', date: new Date(2026, 9, 15, 12)
      }).show()
      const popup = fixtureEl.querySelector('.date-picker-popup')
      const cell = day => popup.querySelector(`.calendar-cell[data-coreui-date="${new Date(2026, 9, day).toDateString()}"]`)

      expect(cell(14).getAttribute('aria-disabled')).toEqual('true')
      expect(cell(15).hasAttribute('aria-disabled')).toBeFalse()
      expect(popup.querySelectorAll('select.date-picker-time-select.hours option:not([value=""]):disabled')).toHaveSize(10)
    })

    it('should disable the time after a maxDate with a time on its day only', () => {
      const picker = buildPicker({
        timepicker: true, locale: 'pl-PL', maxDate: new Date(2026, 9, 20, 17, 45), date: new Date(2026, 9, 19, 12)
      })
      picker.show()
      const disabled = () => [...fixtureEl.querySelectorAll('.date-picker-popup select.date-picker-time-select.hours option:not([value=""])')]
        .filter(option => option.disabled)
        .map(option => Number(option.value))

      expect(disabled()).toEqual([])

      picker.setDate(new Date(2026, 9, 20, 12))

      expect(disabled()).toEqual([18, 19, 20, 21, 22, 23])
    })

    it('should disable the morning on a minDate day that starts after noon in a 12-hour locale', () => {
      buildPicker({
        timepicker: true, locale: 'en-US', minDate: new Date(2026, 9, 15, 13), date: new Date(2026, 9, 15, 14)
      }).show()
      const option = (part, value) => fixtureEl.querySelector(`.date-picker-popup select.date-picker-time-select.${part} option[value="${value}"]`)

      expect(option('meridiem', 'am').disabled).toBeTrue()
      expect(option('meridiem', 'pm').disabled).toBeFalse()
      expect(option('hours', '12').disabled).toBeTrue()
      expect(option('hours', '1').disabled).toBeFalse()
    })

    it('should move the time to the minDate when its day is picked with an earlier time', () => {
      const picker = buildPicker({
        timepicker: true, locale: 'pl-PL', minDate: new Date(2026, 9, 15, 10, 30), date: new Date(2026, 9, 16, 8)
      })
      picker.show()
      fixtureEl.querySelector(`.date-picker-popup .calendar-cell[data-coreui-date="${new Date(2026, 9, 15).toDateString()}"]`).click()

      expect(picker.getDate()).toEqual(new Date(2026, 9, 15, 10, 30))
      expect(fixtureEl.querySelector('.form-date-time').classList.contains('is-invalid')).toBeFalse()
      expect(fixtureEl.querySelector('select.date-picker-time-select.hours').value).toEqual('10')
      expect(fixtureEl.querySelector('select.date-picker-time-select.minutes').value).toEqual('30')
    })

    it('should move a time picked in the panel to the minDate and keep the day', () => {
      const picker = buildPicker({
        timepicker: true, locale: 'pl-PL', minDate: new Date(2026, 9, 15, 10, 30), date: new Date(2026, 9, 15, 11, 15)
      })
      picker.show()
      const select = part => fixtureEl.querySelector(`select.date-picker-time-select.${part}`)
      const pick = (part, value) => {
        select(part).value = String(value)
        select(part).dispatchEvent(new Event('change'))
      }

      pick('hours', 10)

      expect(picker.getDate()).toEqual(new Date(2026, 9, 15, 10, 30))
      expect(select('minutes').value).toEqual('30')

      pick('minutes', 45)

      expect(picker.getDate()).toEqual(new Date(2026, 9, 15, 10, 45))
    })

    it('should work on the minDate day while no date is picked and today lies before it', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 9, 1, 9))
      onTestFinished(() => vi.useRealTimers())
      const picker = buildPicker({ timepicker: true, locale: 'pl-PL', minDate: new Date(2026, 9, 15, 10, 30) })
      picker.show()
      const hours = fixtureEl.querySelector('select.date-picker-time-select.hours')

      expect(fixtureEl.querySelectorAll('select.date-picker-time-select.hours option:not([value=""]):disabled')).toHaveSize(10)

      hours.value = '12'
      hours.dispatchEvent(new Event('change'))

      expect(picker.getDate()).toEqual(new Date(2026, 9, 15, 12))
    })

    it('should leave every select on its placeholder while no date is picked', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 9, 1, 9))
      onTestFinished(() => vi.useRealTimers())
      const picker = buildPicker({ timepicker: true, locale: 'pl-PL', minDate: new Date(2026, 9, 15, 10, 30) })
      picker.show()
      const selects = () => [...fixtureEl.querySelectorAll('select.date-picker-time-select')]

      expect(selects().map(select => select.value)).toEqual(['', '', ''])
      expect(selects().map(select => select.options[0].textContent)).toEqual(['--', '--', '--'])
      expect(selects()[0].options[0].disabled).toBeTrue()

      selects()[0].value = '10'
      selects()[0].dispatchEvent(new Event('change'))

      expect(picker.getDate()).toEqual(new Date(2026, 9, 15, 10, 30))
      expect(selects().map(select => select.value)).toEqual(['10', '30', '0'])
      expect(selects().map(select => select.options[0].hidden)).toEqual([true, true, true])

      picker.clear()

      expect(selects().map(select => select.value)).toEqual(['', '', ''])
      expect(selects()[0].options[0].hidden).toBeFalse()
    })

    it('should build a first pick on the start time of a 12-hour list', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 9, 1, 9))
      onTestFinished(() => vi.useRealTimers())
      const picker = buildPicker({ timepicker: true, locale: 'en-US', minDate: new Date(2026, 9, 15, 13) })
      picker.show()
      const select = part => fixtureEl.querySelector(`select.date-picker-time-select.${part}`)

      expect(select('meridiem').value).toEqual('')

      select('minutes').value = '30'
      select('minutes').dispatchEvent(new Event('change'))

      expect([picker.getDate().getHours(), picker.getDate().getMinutes()]).toEqual([13, 30])
      expect([select('hours').value, select('meridiem').value]).toEqual(['1', 'pm'])
    })

    describe('unfinished entry', () => {
      const select = part => fixtureEl.querySelector(`select.date-picker-time-select.${part}`)
      const shown = () => [...fixtureEl.querySelectorAll('select.date-picker-time-select')].map(({ value }) => value)
      const text = () => [...fixtureEl.querySelectorAll('.form-date-time-section')].map(({ textContent }) => textContent).join(' ')
      const enabled = part => [...select(part).options].filter(option => option.value && !option.disabled).map(({ value }) => value)

      const pick = (part, value) => {
        select(part).value = value
        select(part).dispatchEvent(new Event('change', { bubbles: true }))
      }

      const type = entry => {
        const sections = [...fixtureEl.querySelectorAll('.form-date-time-section')]

        for (const [index, keys] of Object.entries(entry)) {
          sections[index].focus()

          for (const key of keys.split(' ')) {
            sections[index].dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
          }
        }

        document.activeElement.blur()
      }

      const open = (entry, config = {}) => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date(2026, 11, 22, 12))
        onTestFinished(() => vi.useRealTimers())
        const picker = buildPicker({ format: 'MM/dd/yyyy HH:mm', locale: 'en-US', seconds: false, timepicker: true, ...config })
        type(entry)
        picker.show()

        return picker
      }

      const DAY = { 0: '0 2', 1: '1 5' }
      const FULL_DAY = { ...DAY, 2: '2 0 2 6' }

      const press = (part, value) => {
        select(part).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        select(part).focus()
        pick(part, value)
      }

      it('should take the option a press picks right after typing in the field', () => {
        const picker = open(FULL_DAY)

        fixtureEl.querySelectorAll('.form-date-time-section')[3].focus()
        press('hours', '4')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 15, 4))
        expect(shown()).toEqual(['4', '0'])
      })

      it('should take the option a press picks while the field waits for a digit', () => {
        const picker = open({ ...FULL_DAY, 3: '1 0', 4: '3 0' })
        const minutes = fixtureEl.querySelectorAll('.form-date-time-section')[4]

        minutes.focus()
        minutes.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: '2' }))
        press('hours', '4')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 15, 4, 2))
        expect(shown()).toEqual(['4', '2'])
      })

      it('should set a time on the typed day', () => {
        const picker = open(FULL_DAY)

        pick('hours', '4')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 15, 4))
        expect(shown()).toEqual(['4', '0'])
      })

      it('should write only the time while the typed day is unfinished', () => {
        const picker = open(DAY)
        const changes = vi.fn()
        fixtureEl.addEventListener('dateChange.coreui.date-picker', changes)

        pick('hours', '4')
        pick('minutes', '30')

        expect(text()).toEqual('02 15 YYYY 04 30')
        expect(shown()).toEqual(['4', '30'])
        expect(picker.getDate()).toBeNull()
        expect(changes).not.toHaveBeenCalled()

        type({ 2: '2 0 2 7' })

        expect(picker.getDate()).toEqual(new Date(2027, 1, 15, 4, 30))
        expect(shown()).toEqual(['4', '30'])
      })

      it('should set a time on today while no part of the day is typed', () => {
        const picker = open({ 3: '0 4', 4: '1 5' })

        expect(shown()).toEqual(['4', '15'])

        pick('hours', '5')

        expect(picker.getDate()).toEqual(new Date(2026, 11, 22, 5, 15))
      })

      it('should keep every typed part of the time', () => {
        const picker = open({ ...FULL_DAY, 3: '1 4' })

        expect(shown()).toEqual(['14', ''])

        pick('minutes', '30')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 15, 14, 30))
      })

      it('should read a typed hour and AM/PM together', () => {
        const config = { format: 'MM/dd/yyyy hh:mm a' }
        let picker = open({ ...FULL_DAY, 3: '0 4', 4: '1 5' }, config)

        expect(shown()).toEqual(['4', '15', ''])

        pick('meridiem', 'pm')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 15, 16, 15))

        picker = open({ ...FULL_DAY, 5: 'p' }, config)

        expect(shown()).toEqual(['', '', 'pm'])

        pick('hours', '4')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 15, 16))

        picker = open({ ...FULL_DAY, 5: 'p' }, config)
        pick('minutes', '30')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 15, 12, 30))
      })

      it('should keep the typed part of the time with a day picked in the calendar', () => {
        const picker = open({ 3: '1 4' })

        fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Thu Dec 10 2026"]').click()

        expect(picker.getDate()).toEqual(new Date(2026, 11, 10, 14))
      })

      it('should disable the time on a typed day outside the limits and show the error', () => {
        const picker = open(FULL_DAY, { minDate: new Date(2026, 1, 16, 10, 30) })
        const errorField = fixtureEl.querySelector('.form-date-time > textarea')

        expect(enabled('hours')).toEqual([])
        expect(picker.getContext().error).toEqual('minDate')
        expect(errorField.validationMessage).toEqual(Object.assign(document.createElement('input'), { type: 'date', min: '2026-02-16', value: '2026-02-15' }).validationMessage)

        type({ 1: '1 6' })

        expect(enabled('hours')[0]).toEqual('10')
        expect(picker.getContext().error).toBeNull()

        type({ 3: '1 0' })

        expect(enabled('minutes')[0]).toEqual('30')
      })

      it('should move a time on the typed day to the limit', () => {
        const picker = open({ ...FULL_DAY, 1: '1 6' }, { minDate: new Date(2026, 1, 16, 10, 30) })

        pick('hours', '10')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 16, 10, 30))
      })

      it('should move an hour the list does not offer to the first one of the picked AM/PM', () => {
        const picker = open({ ...FULL_DAY, 3: '0 6', 5: 'a' }, { format: 'MM/dd/yyyy hh:mm a', hours: [9, 10, 11, 12, 13, 14, 15, 16, 17] })

        pick('meridiem', 'pm')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 15, 12))
      })

      it('should read a typed hour without AM/PM in the only period that offers it', () => {
        const config = { format: 'MM/dd/yyyy hh:mm a', hours: [9, 10, 11, 12, 13, 14, 15, 16, 17] }
        let picker = open({ ...FULL_DAY, 3: '0 2' }, config)

        expect(enabled('meridiem')).toEqual(['pm'])

        pick('minutes', '30')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 15, 14, 30))

        picker = open({ 3: '0 2' }, config)
        fixtureEl.querySelector('.date-picker-popup .calendar-cell[data-coreui-date^="Thu Dec 10 2026"]').click()

        expect(picker.getDate()).toEqual(new Date(2026, 11, 10, 14))

        picker = open({ ...FULL_DAY, 3: '0 2' }, { format: config.format, minDate: new Date(2026, 1, 15, 13) })
        pick('minutes', '30')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 15, 14, 30))
      })

      it('should offer the seconds before the minutes', () => {
        open({ ...FULL_DAY, 3: '1 0' }, { format: 'MM/dd/yyyy HH:mm:ss', minDate: new Date(2026, 1, 15, 10, 30), seconds: true })

        expect(enabled('minutes')[0]).toEqual('30')
        expect(enabled('seconds').length).toEqual(60)
      })

      it('should focus the day when it blocks the submit', () => {
        open(FULL_DAY, { minDate: new Date(2026, 1, 16) })

        fixtureEl.querySelector('.form-date-time > textarea').focus()

        expect(document.activeElement).toBe(fixtureEl.querySelector('.form-date-time-section'))
      })

      it('should keep the typed seconds', () => {
        const picker = open({ ...FULL_DAY, 5: '2 0' }, { format: 'MM/dd/yyyy HH:mm:ss', seconds: true })

        pick('hours', '4')

        expect(picker.getDate()).toEqual(new Date(2026, 1, 15, 4, 0, 20))
      })

      it('should wait for the end of an entry in a section', () => {
        open(FULL_DAY)
        const hours = fixtureEl.querySelectorAll('.form-date-time-section')[3]

        hours.focus()
        hours.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: '1' }))

        expect(shown()).toEqual(['', ''])

        hours.blur()

        expect(shown()).toEqual(['1', ''])
      })

      it('should offer every time while the typed day is unfinished', () => {
        const picker = open(DAY, { minDate: new Date(2027, 1, 15, 10) })

        expect(enabled('hours').length).toEqual(24)

        pick('hours', '4')
        type({ 2: '2 0 2 7' })

        expect(picker.getDate()).toEqual(new Date(2027, 1, 15, 4))
        expect(picker.getContext().error).toEqual('minDate')
      })

      it('should set a time on the typed day of the reference year', () => {
        const picker = open(DAY, { format: 'MM/dd HH:mm', referenceYear: 2028 })

        pick('hours', '4')

        expect(picker.getDate()).toEqual(new Date(2028, 1, 15, 4))
      })

      it('should follow the entry in place', () => {
        const picker = open({ 3: '0 4', 4: '1 5' })

        picker.clear()

        expect(shown()).toEqual(['', ''])

        const hours = select('hours')

        type({ 3: '0 7' })

        expect(shown()).toEqual(['7', ''])
        expect(select('hours')).toBe(hours)
      })
    })

    it('should keep the placeholder through a form reset while no date is picked', () => {
      buildPicker({ timepicker: true, locale: 'en-GB' }, '<form><div id="picker"></div></form>').show()

      fixtureEl.querySelector('form').reset()

      expect(fixtureEl.querySelector('select.date-picker-time-select.hours').value).toEqual('')
    })

    it('should stand a select on its placeholder for a time its list does not offer', () => {
      buildPicker({
        timepicker: true, locale: 'en-GB', date: new Date(2026, 9, 15, 10, 7), selectionOptions: { minutes: [0, 15, 30, 45] }
      }).show()
      const minutes = fixtureEl.querySelector('select.date-picker-time-select.minutes')

      expect(minutes.value).toEqual('')
      expect(minutes.options[0].hidden).toBeFalse()
    })

    it('should judge no minute by the limits while no date is picked', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 9, 1, 9))
      onTestFinished(() => vi.useRealTimers())
      buildPicker({ timepicker: true, locale: 'pl-PL', minDate: new Date(2026, 9, 15, 10, 30) }).show()

      expect(fixtureEl.querySelectorAll('select.date-picker-time-select.minutes option:not([value=""]):disabled')).toHaveSize(0)
    })

    it('should disable an hour none of whose offered minutes is allowed', () => {
      buildPicker({
        timepicker: true, locale: 'pl-PL', minutes: [0, 15, 30, 45], minDate: new Date(2026, 9, 15, 10, 50), date: new Date(2026, 9, 15, 12)
      }).show()
      const option = value => fixtureEl.querySelector(`select.date-picker-time-select.hours option[value="${value}"]`)

      expect(option(10).disabled).toBeTrue()
      expect(option(11).disabled).toBeFalse()
    })

    it('should let a field without seconds hold the minute of a minDate with seconds', () => {
      const picker = buildPicker({
        timepicker: true, locale: 'pl-PL', seconds: false, minDate: new Date(2026, 9, 15, 10, 30, 20), date: new Date(2026, 9, 15, 12)
      })
      picker.show()
      const hours = fixtureEl.querySelector('select.date-picker-time-select.hours')
      hours.value = '10'
      hours.dispatchEvent(new Event('change'))

      expect(picker.getDate()).toEqual(new Date(2026, 9, 15, 10, 30))
      expect(fixtureEl.querySelector('.form-date-time').classList.contains('is-invalid')).toBeFalse()
    })

    it('should mark a time before a minDate with a time of day invalid', () => {
      const picker = buildPicker({
        timepicker: true, locale: 'en-US', minDate: new Date(2026, 8, 22, 12), date: new Date(2026, 8, 22, 10)
      })

      expect(fixtureEl.querySelector('.form-date-time').classList.contains('is-invalid')).toBeTrue()
      expect(picker.getDate()).toEqual(new Date(2026, 8, 22, 10))
    })

    it('should accept a narrowed seconds list while the time half is off', () => {
      expect(() => buildPicker({ locale: 'en-US', seconds: [0, 30] })).not.toThrow()
    })

    it('should render one select per part, and drop the seconds when they are off', () => {
      const picker = buildPicker({ timepicker: true, locale: 'en-US' })
      picker.show()

      const classes = () => [...fixtureEl.querySelectorAll('select.date-picker-time-select')]
        .map(select => [...select.classList].find(name => name !== 'date-picker-time-select'))

      expect(classes()).toEqual(['hours', 'minutes', 'seconds', 'meridiem'])

      picker.dispose()
      const withoutSeconds = buildPicker({ timepicker: true, locale: 'en-US', seconds: false })
      withoutSeconds.show()

      expect(classes()).toEqual(['hours', 'minutes', 'meridiem'])
    })

    it('should take the hour cycle from the mask, not from the locale', () => {
      const picker = buildPicker({ timepicker: true, locale: 'en-US', format: 'MM/dd/yyyy HH:mm:ss' })
      picker.show()

      expect(fixtureEl.querySelectorAll('select.date-picker-time-select.hours option:not([value=""])').length).toEqual(24)
      expect(fixtureEl.querySelector('select.date-picker-time-select.meridiem')).toBeNull()
    })

    it('should take the hour cycle from a mask given to the field', () => {
      const picker = buildPicker({ timepicker: true, locale: 'en-US', inputOptions: { format: 'MM/dd/yyyy HH:mm' } })
      picker.show()

      expect(fixtureEl.querySelectorAll('select.date-picker-time-select.hours option:not([value=""])').length).toEqual(24)
      expect(fixtureEl.querySelector('select.date-picker-time-select.meridiem')).toBeNull()
    })

    it('should take the hour cycle of the locale field when there is no mask', () => {
      for (const locale of ['ko-KR', 'en-CA']) {
        const picker = buildPicker({ timepicker: true, locale })
        picker.show()

        expect(fixtureEl.querySelectorAll('select.date-picker-time-select.hours option:not([value=""])').length).toEqual(12)
        expect(fixtureEl.querySelector('select.date-picker-time-select.meridiem')).not.toBeNull()
        picker.dispose()
      }
    })

    it('should emit dateChange for a time-only change', () => {
      const picker = buildPicker({ timepicker: true, locale: 'en-US', date: new Date(2026, 5, 15, 10, 0, 0) })
      const el = fixtureEl.querySelector('#picker')
      const emitted = []
      el.addEventListener('dateChange.coreui.date-picker', event => emitted.push(event.date))

      picker.show()
      pickMinutes(15)

      expect(emitted).toEqual([new Date(2026, 5, 15, 10, 15, 0)])
    })

    it('should mask the field as a date and a time', () => {
      const picker = buildPicker({ timepicker: true, locale: 'en-US', date: new Date(2026, 5, 15, 14, 30, 0) })

      expect(getValueField(fixtureEl.querySelector('#picker')).value).toEqual('06/15/2026, 02:30:00 PM')
      expect(picker.getDate()).not.toBeNull()
    })

    it('should name the field actions after the date and the time', () => {
      buildPicker({ timepicker: true, locale: 'en-US' })

      expect(fixtureEl.querySelector('.form-control-action').getAttribute('aria-label'))
        .toEqual('Toggle calendar and time selection')
      expect(fixtureEl.querySelector('.form-control-cleaner').getAttribute('aria-label'))
        .toEqual('Clear date and time')
    })

    it('should carry a global picker default to the calendar', () => {
      const { selectionType } = DatePicker.Default
      DatePicker.Default.selectionType = 'month'

      try {
        const picker = buildPicker({ locale: 'en-US', date: new Date(2026, 6, 14) })
        picker.show()

        expect(getValueField(fixtureEl.querySelector('#picker')).value).toEqual('07/2026')
        expect(picker._calendar._config.selectionType).toEqual('month')
      } finally {
        DatePicker.Default.selectionType = selectionType
      }
    })

    it('should keep a globally localised action label when the time is on', () => {
      const { ariaCleanerLabel } = DatePicker.Default
      DatePicker.Default.ariaCleanerLabel = 'Wyczyść'

      try {
        buildPicker({ timepicker: true, locale: 'en-US' })

        expect(fixtureEl.querySelector('.form-control-cleaner').getAttribute('aria-label')).toEqual('Wyczyść')
      } finally {
        DatePicker.Default.ariaCleanerLabel = ariaCleanerLabel
      }
    })

    it('should pass an empty description label to the calendar, which leaves the grid undescribed', () => {
      const picker = buildPicker({ ariaNothingToPickLabel: '', disabledDates: () => true, locale: 'en-US' })
      picker.show()

      expect(fixtureEl.querySelector('.date-picker-popup table').hasAttribute('aria-describedby')).toBeFalse()
    })

    it('should give an adopted toggle the same wording as a generated one', () => {
      buildPicker({ timepicker: true, locale: 'en-US' }, '<div id="picker"><button data-coreui-picker-toggle></button></div>')

      expect(fixtureEl.querySelector('[data-coreui-picker-toggle]').getAttribute('aria-label'))
        .toEqual('Toggle calendar and time selection')
    })

    it('should keep the value when the time half reports without a date set', () => {
      const picker = buildPicker({ timepicker: true })

      picker.show()
      pickMinutes(10)

      expect(picker.getDate().getMinutes()).toEqual(10)
    })
  })

  describe('clear event', () => {
    const start = date => {
      fixtureEl.innerHTML = '<div></div>'
      const element = fixtureEl.querySelector('div')
      const picker = new DatePicker(element, { date })
      const seen = []

      for (const name of ['dateChange', 'clear']) {
        element.addEventListener(`${name}.coreui.date-picker`, () => seen.push(name))
      }

      return { picker, seen }
    }

    it('should fire after dateChange when clear() removes a date', () => {
      const { picker, seen } = start(new Date(2026, 0, 15))

      picker.clear()

      expect(seen).toEqual(['dateChange', 'clear'])
    })

    it('should not fire without a date', () => {
      const { picker, seen } = start(null)

      picker.clear()

      expect(seen).not.toContain('clear')
    })

    it('should fire from the cleaner for a given date the field rejects', () => {
      fixtureEl.innerHTML = '<div></div>'
      const element = fixtureEl.querySelector('div')
      const picker = new DatePicker(element, { date: new Date(2026, 0, 15), minDate: new Date(2026, 5, 1) })
      const seen = []

      element.addEventListener('clear.coreui.date-picker', () => seen.push('clear'))
      picker._cleanerElement.click()

      expect(seen).toEqual(['clear'])
    })

    it('should fire from clear() for a given date the field rejects', () => {
      fixtureEl.innerHTML = '<div></div>'
      const element = fixtureEl.querySelector('div')
      const picker = new DatePicker(element, { date: new Date(2026, 0, 15), minDate: new Date(2026, 5, 1) })
      const seen = []

      element.addEventListener('clear.coreui.date-picker', () => seen.push('clear'))
      picker.clear()

      expect(seen).toEqual(['clear'])
    })

    it('should fire from the cleaner and from a clear action in the footer', () => {
      for (const click of [picker => picker._cleanerElement.click(), picker => {
        picker.show()
        document.querySelector('[data-coreui-picker-action="clear"]').click()
      }]) {
        fixtureEl.innerHTML = '<div id="x"><template data-coreui-template="footer"><button type="button" data-coreui-picker-action="clear">Clear</button></template></div>'
        const element = fixtureEl.querySelector('#x')
        const picker = new DatePicker(element, { date: new Date(2026, 0, 15) })
        const seen = []

        element.addEventListener('clear.coreui.date-picker', () => seen.push('clear'))
        click(picker)

        expect(seen).toEqual(['clear'])
        picker.dispose()
      }
    })
  })
})
