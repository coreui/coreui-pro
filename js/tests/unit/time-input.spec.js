import { vi } from 'vitest'
import TimeInput from '../../src/time-input.js'
import {
  clearFixture, getFixture, getValueField, jQueryMock
} from '../helpers/fixture.js'

describe('TimeInput', () => {
  let fixtureEl

  const createTimeInput = (config = {}) => {
    fixtureEl.innerHTML = '<div id="mytimeinput"></div>'
    const element = fixtureEl.querySelector('div')
    return new TimeInput(element, { format: 'HH:mm', ...config })
  }

  const getSections = element => element.querySelectorAll('.form-date-time-section')

  const pressKey = (target, key, init = {}) => {
    target.dispatchEvent(new KeyboardEvent('keydown', {
      key, bubbles: true, cancelable: true, ...init
    }))
  }

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  describe('form payload', () => {
    it('should not submit a field the page only gave an id', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="time-input" id="start"></div></form>'
      const element = fixtureEl.querySelector('.time-input')
      // eslint-disable-next-line no-new
      new TimeInput(element, { date: '10:30:00', format: 'HH:mm' })

      expect([...new FormData(fixtureEl.querySelector('#form')).keys()]).toEqual([])
    })

    it('should submit under the configured name', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="time-input" id="start"></div></form>'
      const element = fixtureEl.querySelector('.time-input')
      // eslint-disable-next-line no-new
      new TimeInput(element, { date: '10:30:00', format: 'HH:mm', name: 'at' })

      expect([...new FormData(fixtureEl.querySelector('#form')).entries()])
        .toEqual([['at', '10:30']])
    })

    it('should stop submitting once disposed', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="time-input"></div></form>'
      const element = fixtureEl.querySelector('.time-input')
      const instance = new TimeInput(element, { date: '10:30:00', format: 'HH:mm', name: 'at' })

      instance.dispose()

      expect([...new FormData(fixtureEl.querySelector('#form')).keys()]).toEqual([])
    })
  })

  describe('validation', () => {
    it('should take the state from validationState without blocking a valid time, and keep it when the user edits the time', () => {
      fixtureEl.innerHTML = '<form><div class="time-input"></div></form>'
      const form = fixtureEl.querySelector('form')
      const timeInput = new TimeInput(fixtureEl.querySelector('.time-input'), { date: '10:30', format: 'HH:mm', validationState: 'invalid' })
      const [hour] = getSections(timeInput._element)

      expect(timeInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(hour.getAttribute('aria-invalid')).toEqual('true')
      expect(form.checkValidity()).toBeTrue()

      hour.focus()
      pressKey(hour, 'ArrowUp')

      expect(timeInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(hour.getAttribute('aria-invalid')).toEqual('true')
    })
  })

  describe('setters', () => {
    it('should take a time from setDate without timeChange', () => {
      const timeInput = createTimeInput({ date: '10:30' })
      const events = []
      for (const type of ['input', 'change', 'timeChange.coreui.time-input']) {
        timeInput._element.addEventListener(type, () => events.push(type))
      }

      timeInput.setDate('14:45')

      expect([...getSections(timeInput._element)].map(section => section.textContent)).toEqual(['14', '45'])
      expect(events).toEqual([])
    })
  })

  describe('fieldset', () => {
    it('should follow a toggle of the fieldset and stay enabled in its first legend', () => {
      fixtureEl.innerHTML = '<fieldset><div id="field"></div><legend><div id="legend"></div></legend></fieldset><fieldset disabled><legend><div id="first"></div></legend></fieldset>'
      const timeInput = new TimeInput(fixtureEl.querySelector('#field'), { format: 'HH:mm' })
      const inLegend = new TimeInput(fixtureEl.querySelector('#first'), { format: 'HH:mm' })
      const [hours] = timeInput._element.querySelectorAll('.form-date-time-section')

      fixtureEl.querySelector('fieldset').disabled = true
      expect(hours.getAttribute('aria-disabled')).toEqual('true')

      fixtureEl.querySelector('fieldset').disabled = false
      expect(hours.isContentEditable).toBeTrue()
      expect(inLegend._element.querySelector('.form-date-time-section').isContentEditable).toBeTrue()
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(TimeInput.DATA_KEY).toEqual('coreui.time-input')
    })
  })

  describe('NAME', () => {
    it('should return plugin name', () => {
      expect(TimeInput.NAME).toEqual('time-input')
    })
  })

  describe('constructor', () => {
    it('should create hour and minute sections from the format', () => {
      const timeInput = createTimeInput()
      const [hour, minute] = getSections(timeInput._element)

      expect(getSections(timeInput._element)).toHaveSize(2)
      expect(hour.textContent).toEqual('HH')
      expect(minute.textContent).toEqual('mm')
      expect(hour.getAttribute('aria-label')).toEqual('Hour')
      expect(minute.getAttribute('aria-label')).toEqual('Minute')
      expect(hour.getAttribute('aria-valuemin')).toEqual('0')
      expect(hour.getAttribute('aria-valuemax')).toEqual('23')
    })

    it('should keep the aria-label the page wrote on the element', () => {
      fixtureEl.innerHTML = '<div aria-label="Opening time"></div>'
      const timeInput = new TimeInput(fixtureEl.querySelector('div'))

      expect(timeInput._element.getAttribute('aria-label')).toEqual('Opening time')
    })

    it('should keep the default name when the ariaLabel option is empty', () => {
      fixtureEl.innerHTML = '<div></div>'
      const timeInput = new TimeInput(fixtureEl.querySelector('div'), { ariaLabel: '' })

      expect(timeInput._element.getAttribute('aria-label')).toEqual('Time input')
    })

    it('should name the field by its placeholder', () => {
      fixtureEl.innerHTML = '<div></div>'
      const timeInput = new TimeInput(fixtureEl.querySelector('div'), { placeholder: 'Select time' })

      expect(timeInput._element.dataset.placeholder).toEqual('Select time')
      expect(timeInput._element.getAttribute('aria-label')).toEqual('Select time')
    })

    it('should keep the default section names when their options are empty', () => {
      fixtureEl.innerHTML = '<div></div>'
      const timeInput = new TimeInput(fixtureEl.querySelector('div'), {
        ariaHourLabel: '', ariaMeridiemLabel: '', ariaMinuteLabel: '', ariaSecondLabel: '', locale: 'en-US', seconds: true
      })

      expect([...getSections(timeInput._element)].map(section => section.getAttribute('aria-label'))).toEqual(['Hour', 'Minute', 'Second', 'AM/PM'])
    })

    it('should derive a meridiem section from a 12-hour locale', () => {
      fixtureEl.innerHTML = '<div></div>'
      const timeInput = new TimeInput(fixtureEl.querySelector('div'), { locale: 'en-US' })
      const sections = getSections(timeInput._element)
      const meridiem = sections[sections.length - 1]

      expect(meridiem.getAttribute('aria-label')).toEqual('AM/PM')
      expect(meridiem.getAttribute('inputmode')).toEqual('text')
    })

    it('should include seconds when enabled', () => {
      fixtureEl.innerHTML = '<div></div>'
      const timeInput = new TimeInput(fixtureEl.querySelector('div'), { locale: 'pl-PL', seconds: true })

      expect(getSections(timeInput._element)).toHaveSize(3)
    })

    it('should keep a date name the page gives it', () => {
      fixtureEl.innerHTML = '<div></div>'
      const timeInput = new TimeInput(fixtureEl.querySelector('div'), { ariaLabel: 'Date input' })

      expect(timeInput._element.getAttribute('aria-label')).toEqual('Date input')
    })

    it('should keep the time sections when the type option asks for a date', () => {
      fixtureEl.innerHTML = '<div></div>'
      const element = fixtureEl.querySelector('div')
      const getSectionTypes = () => [...getSections(element)].map(section => section.dataset.coreuiSection)

      const timeInput = new TimeInput(element, { locale: 'pl-PL', type: 'date' })

      expect(getSectionTypes()).toEqual(['hour', 'minute'])

      timeInput.dispose()
      // eslint-disable-next-line no-new
      new TimeInput(element, { locale: 'pl-PL', type: 'datetime' })

      expect(getSectionTypes()).toEqual(['hour', 'minute'])
      expect(element.getAttribute('aria-label')).toEqual('Time input')
    })

    it('should fill sections from the initial date', () => {
      const timeInput = createTimeInput({ date: new Date(2026, 6, 14, 14, 30) })
      const [hour, minute] = getSections(timeInput._element)

      expect(hour.textContent).toEqual('14')
      expect(minute.textContent).toEqual('30')
      expect(getValueField(timeInput._element).value).toEqual('14:30')
    })

    it('should accept a time string as the initial value', () => {
      const timeInput = createTimeInput({ date: '09:30' })

      expect(timeInput.getDate()).toEqual(new Date(1970, 0, 1, 9, 30))
      expect(getValueField(timeInput._element).value).toEqual('09:30')
    })

    it('should accept 12-hour time strings with a day period', () => {
      const timeInput = createTimeInput({ date: '2:30 PM' })

      expect(timeInput.getDate()).toEqual(new Date(1970, 0, 1, 14, 30))
    })

    it('should accept time strings with seconds', () => {
      const timeInput = createTimeInput({ format: 'HH:mm:ss', date: '09:30:15' })

      expect(timeInput.getDate()).toEqual(new Date(1970, 0, 1, 9, 30, 15))
    })

    it('should leave the value alone when the arrow carries the picker modifier', () => {
      const timeInput = createTimeInput({ date: '09:30' })
      const [hour] = getSections(timeInput._element)

      hour.focus()
      pressKey(hour, 'ArrowDown', { altKey: true })

      expect(hour.textContent).toEqual('09')
    })

    it('should accept time strings as min and max, and keep a time outside them as the value', () => {
      const timeInput = createTimeInput({ date: '09:30', minDate: '09:00', maxDate: '17:00' })
      const [hour] = getSections(timeInput._element)

      hour.focus()
      pressKey(hour, 'ArrowDown')

      expect(timeInput._element.classList.contains('is-invalid')).toBeTrue()
      expect([timeInput.getDate().getHours(), timeInput.getDate().getMinutes()]).toEqual([8, 30])
    })
  })

  describe('disabledDates', () => {
    const at = (hours, minutes = 0) => new Date(1970, 0, 1, hours, minutes)

    it('should refuse only the disabled time and block the submit for it', () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const element = fixtureEl.querySelector('div')
      const form = fixtureEl.querySelector('form')
      const errors = []
      const timeInput = new TimeInput(element, { date: '09:30', format: 'HH:mm', disabledDates: [at(9, 30)] })
      const [, minute] = getSections(element)

      expect(element.classList.contains('is-invalid')).toBeTrue()
      expect(form.checkValidity()).toBeFalse()

      element.addEventListener('timeChange.coreui.time-input', event => errors.push(event.error))
      minute.focus()
      pressKey(minute, 'ArrowUp')

      expect(timeInput.getDate()).toEqual(at(9, 31))
      expect(errors).toEqual([null])
      expect(element.classList.contains('is-invalid')).toBeFalse()
      expect(form.checkValidity()).toBeTrue()
    })

    it('should refuse the times of a range', () => {
      const timeInput = createTimeInput({ date: '11:45', disabledDates: [[at(12), at(13)]] })
      const element = timeInput._element
      const [hour] = getSections(element)

      expect(element.classList.contains('is-invalid')).toBeFalse()

      hour.focus()
      pressKey(hour, 'ArrowUp')

      expect(timeInput.getDate()).toEqual(at(12, 45))
      expect(element.classList.contains('is-invalid')).toBeTrue()
    })
  })

  describe('typing', () => {
    it('should complete the minute section when the digit is unambiguous', () => {
      const timeInput = createTimeInput()
      const [, minute] = getSections(timeInput._element)

      minute.focus()
      pressKey(minute, '7')

      expect(minute.textContent).toEqual('07')
    })

    it('should emit timeChange with a 1970-01-01 date when complete', () => {
      const timeInput = createTimeInput()
      const element = timeInput._element
      const spy = jasmine.createSpy('timeChange')
      element.addEventListener('timeChange.coreui.time-input', spy)

      const [hour, minute] = getSections(element)

      hour.focus()
      pressKey(hour, '1')
      pressKey(hour, '4')
      pressKey(minute, '3')
      pressKey(minute, '0')

      expect(spy).toHaveBeenCalled()
      expect(spy.calls.mostRecent().args[0].date).toEqual(new Date(1970, 0, 1, 14, 30))
      expect(timeInput.getDate()).toEqual(new Date(1970, 0, 1, 14, 30))
    })

    it('should wrap the hour with arrow keys', () => {
      const timeInput = createTimeInput({ date: '23:30' })
      const [hour] = getSections(timeInput._element)

      hour.focus()
      pressKey(hour, 'ArrowUp')
      expect(hour.textContent).toEqual('00')

      pressKey(hour, 'ArrowDown')
      expect(hour.textContent).toEqual('23')
    })

    it('should start an empty hour at the boundary', () => {
      const timeInput = createTimeInput()
      const [hour] = getSections(timeInput._element)

      hour.focus()
      pressKey(hour, 'ArrowDown')

      expect(hour.textContent).toEqual('23')
    })
  })

  describe('12-hour cycle', () => {
    it('should match day periods with letters and convert the value', () => {
      const timeInput = createTimeInput({ format: 'hh:mm A', locale: 'en-US', date: new Date(2026, 6, 14, 9, 30) })
      const sections = getSections(timeInput._element)
      const [hour, , meridiem] = sections

      expect(hour.textContent).toEqual('09')
      expect(meridiem.textContent).toEqual('AM')

      meridiem.focus()
      pressKey(meridiem, 'p')

      expect(meridiem.textContent).toEqual('PM')
      expect(timeInput.getDate()).toEqual(new Date(1970, 0, 1, 21, 30))
    })

    it('should ignore a digit the day period has no name for', () => {
      const timeInput = createTimeInput({ format: 'hh:mm A', locale: 'en-US', date: new Date(2026, 6, 14, 9, 30) })
      const meridiem = getSections(timeInput._element)[2]

      meridiem.focus()
      pressKey(meridiem, '3')
      pressKey(meridiem, '0')

      expect(meridiem.textContent).toEqual('AM')
      expect(meridiem.getAttribute('aria-valuetext')).toEqual('AM')
      expect(timeInput.getDate()).toEqual(new Date(1970, 0, 1, 9, 30))
    })

    it('should toggle the day period with arrow keys', () => {
      const timeInput = createTimeInput({ format: 'hh:mm A', locale: 'en-US', date: new Date(2026, 6, 14, 9, 30) })
      const sections = getSections(timeInput._element)
      const meridiem = sections[sections.length - 1]

      meridiem.focus()
      pressKey(meridiem, 'ArrowUp')

      expect(meridiem.textContent).toEqual('PM')
    })
  })

  describe('paste', () => {
    it('should fill sections from a pasted time', () => {
      const timeInput = createTimeInput()
      const event = new Event('paste', { bubbles: true, cancelable: true })
      event.clipboardData = { getData: () => '14:30' }
      getSections(timeInput._element)[0].dispatchEvent(event)

      expect(timeInput.getDate()).toEqual(new Date(1970, 0, 1, 14, 30))
    })
  })

  describe('setters', () => {
    it('should keep the time the user typed through disable() and enable()', () => {
      const timeInput = createTimeInput()
      const onChange = vi.fn()

      getSections(timeInput._element)[0].focus()
      for (const digit of '1430') {
        pressKey(document.activeElement, digit)
      }

      timeInput._element.addEventListener('timeChange.coreui.time-input', onChange)
      timeInput.disable()
      timeInput.enable()

      expect(timeInput.getDate()).toEqual(new Date(1970, 0, 1, 14, 30))
      expect([...getSections(timeInput._element)].map(section => section.textContent)).toEqual(['14', '30'])
      expect(onChange).not.toHaveBeenCalled()
    })

    it('should show a time given to setDate', () => {
      const timeInput = createTimeInput()

      timeInput.setDate(new Date(2026, 6, 14, 9, 5))

      expect(timeInput.getDate()).toEqual(new Date(1970, 0, 1, 9, 5))
      expect([...getSections(timeInput._element)].map(section => section.textContent)).toEqual(['09', '05'])
    })

    it('should disable and enable the field, keeping its time', () => {
      const timeInput = createTimeInput({ date: new Date(2026, 6, 14, 14, 30) })

      timeInput.disable()

      expect(timeInput._element.classList.contains('disabled')).toBeTrue()
      expect(getValueField(timeInput._element).disabled).toBeTrue()

      timeInput.enable()

      expect(timeInput._element.classList.contains('disabled')).toBeFalse()
      expect(getValueField(timeInput._element).disabled).toBeFalse()
      expect([...getSections(timeInput._element)].map(section => section.textContent)).toEqual(['14', '30'])
    })

    it('should change the state through setValidationState', () => {
      const timeInput = createTimeInput()

      timeInput.setValidationState('invalid')

      expect(timeInput._element.classList.contains('is-invalid')).toBeTrue()

      timeInput.setValidationState(null)

      expect(timeInput._element.classList.contains('is-invalid')).toBeFalse()
    })

    it('should not expose setConfig', () => {
      const timeInput = createTimeInput()

      expect(typeof timeInput.setConfig).toEqual('undefined')
    })
  })

  describe('dispose', () => {
    it('should leave the disabled state to the option when built again, not to a class in the markup', () => {
      fixtureEl.innerHTML = '<div class="disabled"></div>'
      const element = fixtureEl.querySelector('div')

      new TimeInput(element, { disabled: true }).dispose()
      // eslint-disable-next-line no-new
      new TimeInput(element)

      expect(getValueField(element).disabled).toBeFalse()
      expect(element.classList.contains('disabled')).toBeFalse()
    })
  })

  describe('data-api', () => {
    it('should initialise elements carrying the attribute on load', () => {
      fixtureEl.innerHTML = '<div data-coreui-time-input></div>'
      const element = fixtureEl.querySelector('div')

      window.dispatchEvent(new Event('load'))

      expect(TimeInput.getInstance(element)).toBeInstanceOf(TimeInput)
      TimeInput.getInstance(element).dispose()
    })
  })

  describe('jQueryInterface', () => {
    it('should create a time input', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      jQueryMock.fn.timeInput = TimeInput.jQueryInterface
      jQueryMock.elements = [div]

      jQueryMock.fn.timeInput.call(jQueryMock)

      expect(TimeInput.getInstance(div)).not.toBeNull()
    })
    it('should pass the arguments to the method', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      jQueryMock.fn.timeInput = TimeInput.jQueryInterface
      jQueryMock.elements = [div]

      const instance = TimeInput.getOrCreateInstance(div)
      const spy = spyOn(instance, 'setValidationState')

      jQueryMock.fn.timeInput.call(jQueryMock, 'setValidationState', 'invalid')

      expect(spy).toHaveBeenCalledWith('invalid')
      instance.dispose()
    })
  })
})
