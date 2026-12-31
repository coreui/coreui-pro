import { onTestFinished, vi } from 'vitest'
import { cdp, userEvent } from 'vitest/browser'
import DateInput from '../../src/date-input.js'
import TimeInput from '../../src/time-input.js'
import Form from '../../src/form.js'
import { getFieldHandler } from '../../src/util/field-label.js'
import {
  clearFixture, getFixture, getValueField, getValueFields, jQueryMock
} from '../helpers/fixture.js'

describe('DateInput', () => {
  let fixtureEl

  const createDateInput = (config = {}) => {
    fixtureEl.innerHTML = '<div id="mydateinput"></div>'
    const element = fixtureEl.querySelector('div')
    return new DateInput(element, { format: 'dd.MM.yyyy', ...config })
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

  describe('a format without a year', () => {
    const NOW = new Date(2026, 11, 22, 9)
    let changes
    let natives

    const mount = (config = {}) => {
      fixtureEl.innerHTML = '<form><div class="date-input"></div></form>'
      const element = fixtureEl.querySelector('.date-input')
      const dateInput = new DateInput(element, { format: 'MM/dd', locale: 'en-US', name: 'day', ...config })
      changes = []
      natives = []
      element.addEventListener('dateChange.coreui.date-input', event => changes.push(event.date))
      element.addEventListener('change', event => natives.push(event.target.value))

      return dateInput
    }

    const sections = () => [...fixtureEl.querySelectorAll('.form-date-time-section')]
    const shown = () => sections().map(section => section.textContent).join('/')
    const submitted = () => new FormData(fixtureEl.querySelector('form')).get('day')
    const type = (keys, index = 0) => {
      sections()[index].focus()

      for (const key of keys) {
        pressKey(document.activeElement, key)
      }
    }

    const selectAll = () => pressKey(document.activeElement, 'a', { ctrlKey: true })
    const paste = text => {
      const clipboardData = new DataTransfer()
      clipboardData.setData('text', text)
      sections()[0].focus()
      sections()[0].dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }))
    }

    beforeEach(() => {
      vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should work in the current year while it is empty', () => {
      const dateInput = mount()
      type('0315')

      expect([dateInput.getDate(), submitted()]).toEqual([new Date(2026, 2, 15), '03/15'])
    })

    it('should step an empty day or week down to the last one of the current year', () => {
      const dateInput = mount()
      type(['0', '2', 'ArrowDown'])
      expect([shown(), dateInput.getDate()]).toEqual(['02/28', new Date(2026, 1, 28)])

      vi.setSystemTime(new Date(2027, 5, 1))
      const weekInput = mount({ format: 'ww' })
      type(['ArrowDown'])
      expect([shown(), weekInput.getDate()]).toEqual(['52', new Date(2027, 11, 27)])
    })

    it('should work in referenceYear while it is empty', () => {
      const dateInput = mount({ referenceYear: 2027 })
      type('0315')

      expect(dateInput.getDate()).toEqual(new Date(2027, 2, 15))
    })

    it('should take the year in which the entry becomes a date, and keep it', () => {
      const dateInput = mount()
      vi.setSystemTime(new Date(2027, 0, 4))
      type('0108')

      expect(dateInput.getDate()).toEqual(new Date(2027, 0, 8))

      vi.setSystemTime(new Date(2028, 0, 4))
      changes.length = 0
      sections()[0].focus()
      document.activeElement.blur()

      expect([dateInput.getDate(), changes]).toEqual([new Date(2027, 0, 8), []])
    })

    it('should keep the year of the value while a section changes', () => {
      const dateInput = mount({ date: new Date(1990, 4, 17), referenceYear: 2000 })
      type(['ArrowUp'], 1)

      expect(dateInput.getDate()).toEqual(new Date(1990, 4, 18))

      type(['Backspace', '2', '0'], 1)

      expect(dateInput.getDate()).toEqual(new Date(1990, 4, 20))
    })

    it('should keep the year of the value when the whole entry is typed over', () => {
      const dateInput = mount({ date: new Date(1990, 4, 17) })
      sections()[0].focus()
      selectAll()
      type('0315')

      expect(dateInput.getDate()).toEqual(new Date(1990, 2, 15))
    })

    for (const [name, empty] of [
      ['clear()', dateInput => dateInput.clear()],
      ['setDate(null)', dateInput => dateInput.setDate(null)],
      ['Backspace in every section', () => {
        type(['Backspace'], 1)
        type(['Backspace'])
      }],
      ['Delete over the whole entry', () => {
        sections()[0].focus()
        selectAll()
        pressKey(document.activeElement, 'Delete')
      }]
    ]) {
      it(`should start over in the current year after ${name}`, () => {
        const dateInput = mount({ date: new Date(1990, 4, 17) })
        empty(dateInput)
        type('0315')

        expect(dateInput.getDate()).toEqual(new Date(2026, 2, 15))
      })
    }

    it('should keep the year of the value for pasted text without a year, and take the year the text has', () => {
      const dateInput = mount({ date: new Date(1990, 4, 17) })
      paste('05/18')

      expect(dateInput.getDate()).toEqual(new Date(1990, 4, 18))

      paste('12/10 14:30')

      expect(dateInput.getDate()).toEqual(new Date(1990, 11, 10))

      paste('05/17/1985')

      expect(dateInput.getDate()).toEqual(new Date(1985, 4, 17))
    })

    it('should take the year of a date from inputDateParse', () => {
      const dateInput = mount({ date: new Date(1990, 4, 17), inputDateParse: () => new Date(2026, 4, 18) })
      paste('05/18')

      expect(dateInput.getDate()).toEqual(new Date(2026, 4, 18))
    })

    it('should report a change of the year alone, without native events for the same text', () => {
      const dateInput = mount({ date: new Date(1990, 4, 17) })
      dateInput.setDate(new Date(1991, 4, 17), true)

      expect([changes, natives, submitted()]).toEqual([[new Date(1991, 4, 17)], [], '05/17'])
    })

    it('should put back the year of the initial date on reset', () => {
      const dateInput = mount({ date: new Date(1990, 4, 17) })
      dateInput.clear()
      type('0517')

      expect(dateInput.getDate()).toEqual(new Date(2026, 4, 17))

      dateInput.reset()

      expect(dateInput.getDate()).toEqual(new Date(1990, 4, 17))
    })

    it('should keep the 29th of February of a common year as an impossible date', () => {
      const dateInput = mount()
      type('0229')

      expect([shown(), submitted(), dateInput.getDate(), fixtureEl.querySelector('form').checkValidity()]).toEqual(['02/29', '', null, false])

      const dayFirst = mount({ format: 'dd/MM' })
      type('2902')

      expect([shown(), dayFirst.getDate()]).toEqual(['29/02', null])
    })

    it('should judge an impossible date in the year in which it was finished', () => {
      const dateInput = mount()
      type('0229')
      vi.setSystemTime(new Date(2028, 5, 1))
      type(['ArrowUp'])

      expect(dateInput.getDate()).toEqual(new Date(2026, 2, 29))
    })

    it('should judge the 29th of February by the known year of the field', () => {
      const dateInput = mount({ referenceYear: 2027 })
      type('0229')

      expect([shown(), dateInput.getDate()]).toEqual(['02/29', null])

      const filled = mount({ date: new Date(2027, 1, 10) })
      type('29', 1)

      expect([shown(), filled.getDate(), changes]).toEqual(['02/29', null, [null]])
    })

    it('should hold the 29th of February in a leap referenceYear', () => {
      const dateInput = mount({ referenceYear: 2000 })
      type('0229')

      expect([shown(), submitted(), dateInput.getDate()]).toEqual(['02/29', '02/29', new Date(2000, 1, 29)])
    })

    it('should keep the 31st while the month steps over February', () => {
      const dateInput = mount({ date: new Date(2026, 0, 31), minDate: new Date(2026, 0, 1) })
      type(['ArrowUp'])

      expect([shown(), dateInput.getDate(), changes]).toEqual(['02/31', null, [null]])
      expect(fixtureEl.querySelector('form').checkValidity()).toBeFalse()

      type(['ArrowUp'])

      expect([shown(), dateInput.getDate()]).toEqual(['03/31', new Date(2026, 2, 31)])
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should compare the limits with the year of the date', () => {
      for (const format of ['MM/dd', 'MM/dd HH:mm']) {
        const dateInput = mount({ format, maxDate: new Date(2026, 7, 31), minDate: new Date(2026, 5, 1) })

        expect([new Date(2026, 6, 15, 12), new Date(2026, 2, 15, 12), new Date(2026, 8, 15, 12), new Date(2025, 6, 15, 12)].map(date => dateInput.isDateSelectable(date)))
          .toEqual([true, false, false, false])
      }
    })

    it('should keep the year of a month, a quarter and a week', () => {
      for (const [format, date, expected] of [
        ['MM', new Date(1990, 6, 15), new Date(1990, 6, 1)],
        ['q', new Date(1990, 6, 15), new Date(1990, 6, 1)],
        ['MM/dd HH:mm', new Date(1990, 6, 15, 10, 30), new Date(1990, 6, 15, 10, 30)],
        ['ww', new Date(2025, 11, 29), new Date(2025, 11, 29)],
        ['ww', new Date(2027, 0, 1), new Date(2026, 11, 28)]
      ]) {
        expect(mount({ date, format }).getDate()).toEqual(expected)
      }
    })

    it('should count the week of an empty field in the current ISO year', () => {
      vi.setSystemTime(new Date(2027, 0, 1))
      const dateInput = mount({ format: 'ww' })
      type('10')

      expect(dateInput.getDate()).toEqual(new Date(2026, 2, 2))
    })

    it('should keep week 53 of a short year as an impossible date', () => {
      const dateInput = mount({ format: 'ww', referenceYear: 2027 })
      type('53')

      expect([shown(), submitted(), dateInput.getDate()]).toEqual(['53', '', null])
      expect(fixtureEl.querySelector('form').checkValidity()).toBeFalse()
    })

    it('should keep a time field on 1 January 1970', () => {
      expect(mount({ date: new Date(2026, 6, 15, 10, 30), format: 'HH:mm', referenceYear: 2027 }).getDate()).toEqual(new Date(1970, 0, 1, 10, 30))
    })
  })

  describe('form payload', () => {
    it('should not submit a field the page only gave an id', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="date-input" id="start"></div></form>'
      const dateInputEl = fixtureEl.querySelector('.date-input')
      // eslint-disable-next-line no-new
      new DateInput(dateInputEl, { date: new Date(2026, 0, 15), format: 'dd.MM.yyyy' })

      expect([...new FormData(fixtureEl.querySelector('#form')).keys()]).toEqual([])
    })

    it('should submit under the configured name', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="date-input" id="start"></div></form>'
      const dateInputEl = fixtureEl.querySelector('.date-input')
      // eslint-disable-next-line no-new
      new DateInput(dateInputEl, { date: new Date(2026, 0, 15), format: 'dd.MM.yyyy', name: 'from' })

      expect([...new FormData(fixtureEl.querySelector('#form')).entries()])
        .toEqual([['from', '15.01.2026']])
    })

    it('should submit under a name given as a data attribute', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="date-input" id="start" data-coreui-name="from"></div></form>'
      const dateInputEl = fixtureEl.querySelector('.date-input')
      // eslint-disable-next-line no-new
      new DateInput(dateInputEl, { date: new Date(2026, 0, 15), format: 'dd.MM.yyyy' })

      expect([...new FormData(fixtureEl.querySelector('#form')).entries()])
        .toEqual([['from', '15.01.2026']])
    })

    it('should submit the date getDate returns while a section is still being typed', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="date-input"></div></form>'
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { date: new Date(2024, 1, 28), format: 'dd.MM.yyyy', name: 'from' })
      const year = getSections(dateInput._element)[2]

      year.focus()
      pressKey(year, '2')

      const date = dateInput.getDate()

      expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2, 1, 28])
      expect([...new FormData(fixtureEl.querySelector('#form')).entries()]).toEqual([['from', '28.02.0002']])
    })

    it('should submit a date the field rejects, as getDate does', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="date-input"></div></form>'
      const dateInputEl = fixtureEl.querySelector('.date-input')
      const dateInput = new DateInput(dateInputEl, {
        date: new Date(2026, 0, 15), format: 'dd.MM.yyyy', maxDate: new Date(2026, 0, 10), name: 'from'
      })

      expect(dateInput.getDate()).toEqual(new Date(2026, 0, 15))
      expect([...new FormData(fixtureEl.querySelector('#form')).entries()]).toEqual([['from', '15.01.2026']])
    })

    it('should stop submitting once disposed', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="date-input"></div></form>'
      const dateInputEl = fixtureEl.querySelector('.date-input')
      const dateInput = new DateInput(dateInputEl, { date: new Date(2026, 0, 15), format: 'dd.MM.yyyy', name: 'ghost' })

      dateInput.dispose()

      expect([...new FormData(fixtureEl.querySelector('#form')).keys()]).toEqual([])
    })
  })

  describe('constraint validation', () => {
    const mountForm = (config, attributes = '') => {
      fixtureEl.innerHTML = `<form ${attributes}><div class="date-input"></div><button type="submit">Send</button></form>`
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy', name: 'when', ...config })

      return { dateInput, form: fixtureEl.querySelector('form'), input: getValueField(fixtureEl) }
    }

    it('should keep the value in a textarea out of the tab order and away from assistive technologies', () => {
      const { input } = mountForm({})

      expect(input.tagName).toEqual('TEXTAREA')
      expect(input.tabIndex).toEqual(-1)
      expect(input.getAttribute('aria-hidden')).toEqual('true')
      expect(input.autocomplete).toEqual('off')
    })

    it('should make a required empty field, and a required field holding a rejected date, block the form', () => {
      const { dateInput, form } = mountForm({ maxDate: new Date(2026, 0, 10), required: true })

      expect(form.checkValidity()).toBeFalse()

      dateInput.setDate(new Date(2026, 0, 15))

      expect(form.checkValidity()).toBeFalse()
      expect(mountForm({ date: new Date(2026, 0, 15), required: true }).form.checkValidity()).toBeTrue()
    })

    it('should leave a read-only or disabled field out of the form validation', () => {
      for (const config of [{ readonly: true }, { disabled: true }]) {
        const { form } = mountForm({ required: true, ...config })

        expect(form.checkValidity()).toBeTrue()
      }
    })

    it('should hand the focus the browser gives the value field to the first empty section', () => {
      const { dateInput } = mountForm({ date: new Date(2026, 0, 15) })

      dateInput.setDate(null)
      getValueField(fixtureEl).focus()

      expect(document.activeElement).toEqual(fixtureEl.querySelector('.form-date-time-section'))
    })

    it('should mark itself invalid when a validation reports its value field, outside a submit as well', () => {
      const { form } = mountForm({ required: true }, 'data-coreui-validate novalidate')
      const host = fixtureEl.querySelector('.form-date-time')

      expect(form.checkValidity()).toBeFalse()
      expect(host).toHaveClass('is-invalid')
      expect([...getSections(host)].map(section => section.getAttribute('aria-invalid'))).toEqual(['true', 'true', 'true'])
      expect(host.hasAttribute('aria-invalid')).toBeFalse()
    })

    it('should judge the date a reset restores when a submit follows it in the same task', () => {
      const { dateInput, form } = mountForm({ date: new Date(2026, 0, 15), required: true })
      let submitted = false
      form.addEventListener('submit', event => {
        submitted = true
        event.preventDefault()
      })

      dateInput.clear()
      form.reset()
      form.requestSubmit()

      expect(submitted).toBeTrue()
    })

    it('should report a change of its value to the form from the value field, also when a reset puts the initial date back', async () => {
      const { dateInput, form } = mountForm({ date: new Date(2026, 0, 15) })
      const events = []
      form.addEventListener('input', event => events.push(`${event.type}:${event.target.tagName}`))
      form.addEventListener('change', event => events.push(`${event.type}:${event.target.tagName}`))

      dateInput.clear()

      expect(events).toEqual(['input:TEXTAREA', 'change:TEXTAREA'])

      events.length = 0
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(dateInput.getDate()).toEqual(new Date(2026, 0, 15))
      expect(events).toEqual(['input:TEXTAREA', 'change:TEXTAREA'])
    })

    it('should not report a change while it is built or set to the same date as the user would', () => {
      const events = []
      const listener = event => events.push(event.type)
      fixtureEl.addEventListener('input', listener)
      fixtureEl.addEventListener('change', listener)

      const { dateInput } = mountForm({ date: new Date(2026, 0, 15) })
      dateInput.setDate(new Date(2026, 0, 15), true)

      fixtureEl.removeEventListener('input', listener)
      fixtureEl.removeEventListener('change', listener)

      expect(events).toEqual([])
    })

    it('should hand the focus to the first empty section of a partly filled field', () => {
      const { input } = mountForm({})
      const [day, month] = fixtureEl.querySelectorAll('.form-date-time-section')

      day.focus()
      pressKey(day, '1')
      pressKey(day, '5')
      document.activeElement.blur()
      getValueField(fixtureEl).focus()

      expect(input.isConnected).toBeTrue()
      expect(document.activeElement).toEqual(month)
    })

    it('should make an incomplete required field block the form', () => {
      const { form } = mountForm({ required: true })
      const [day] = fixtureEl.querySelectorAll('.form-date-time-section')
      day.focus()
      pressKey(day, '1')
      pressKey(day, '5')

      expect(form.checkValidity()).toBeFalse()
    })

    it('should make a required empty time field block the form', () => {
      fixtureEl.innerHTML = '<form><div class="time-input"></div></form>'
      // eslint-disable-next-line no-new
      new TimeInput(fixtureEl.querySelector('.time-input'), { required: true })

      expect(fixtureEl.querySelector('form').checkValidity()).toBeFalse()
    })

    it('should keep the success state of a valid-mode field after a validation that saw it empty', async () => {
      const { dateInput, form } = mountForm({ date: new Date(2026, 0, 15), required: true }, 'data-coreui-validate="valid" novalidate')
      const host = fixtureEl.querySelector('.form-date-time')
      form.addEventListener('submit', event => event.preventDefault())
      form.requestSubmit()
      await Promise.resolve()

      expect(host).toHaveClass('is-valid')

      dateInput.clear()
      form.checkValidity()

      expect(host).toHaveClass('is-invalid')

      const [day, month, year] = fixtureEl.querySelectorAll('.form-date-time-section')
      day.focus()
      for (const [section, keys] of [[day, '15'], [month, '01'], [year, '2026']]) {
        section.focus()
        for (const key of keys) {
          pressKey(section, key)
        }
      }

      expect(dateInput.getDate()).toEqual(new Date(2026, 0, 15))
      expect(host).toHaveClass('is-valid')
    })

    it('should keep focus on the section the user activates inside a wrapping label', () => {
      fixtureEl.innerHTML = '<form><label>Due <div class="date-input"></div></label></form>'
      // eslint-disable-next-line no-new
      new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy' })
      const year = fixtureEl.querySelector('[data-coreui-section="year"]')

      year.focus()
      year.click()

      expect(document.activeElement).toEqual(year)
    })

    it('should move focus to the first empty section when a label of the field is clicked, until it is disposed', () => {
      fixtureEl.innerHTML = '<label for="due" class="form-label">Due</label><span id="dueName" class="form-label">Due date</span><div class="date-input" id="due" aria-labelledby="dueName"></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy' })
      const [day, month] = getSections(dateInput._element)

      fixtureEl.querySelector('label').click()

      expect(document.activeElement).toEqual(day)

      pressKey(day, '1')
      pressKey(day, '5')
      document.activeElement.blur()
      fixtureEl.querySelector('#dueName').click()

      expect(document.activeElement).toEqual(month)

      document.activeElement.blur()
      const element = dateInput._element
      dateInput.dispose()
      fixtureEl.querySelector('label').click()

      expect(document.activeElement).toEqual(document.body)
      expect(getFieldHandler(element)).toBeUndefined()
    })

    it('should describe the sections with the message under the field once the browser or the form plugin finds it empty in a form with data-coreui-validate', () => {
      for (const attributes of ['data-coreui-validate', 'data-coreui-validate novalidate']) {
        fixtureEl.innerHTML = `<form ${attributes}><div class="date-input"></div><div class="invalid-feedback">Pick a date.</div><button type="submit">Send</button></form>`
        const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy', name: 'when', required: true })
        const form = fixtureEl.querySelector('form')
        form.addEventListener('submit', event => event.preventDefault())

        form.requestSubmit()

        expect([...getSections(dateInput._element)].map(section => section.getAttribute('aria-describedby'))).toEqual(Array.from({ length: 3 }, () => fixtureEl.querySelector('.invalid-feedback').id))
      }
    })

    it('should announce the message under the field when the form plugin finds focus already on its first empty section', () => {
      fixtureEl.innerHTML = '<form data-coreui-validate novalidate><div class="date-input"></div><div class="invalid-feedback">Pick a date.</div></form>'
      // eslint-disable-next-line no-new
      new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy', name: 'when', required: true })
      const removeAnnouncers = () => {
        for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
          announcer.remove()
        }
      }

      removeAnnouncers()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      let messages

      try {
        fixtureEl.querySelector('.form-date-time-section').focus()
        Form.getOrCreateInstance(fixtureEl.querySelector('form')).validate()
        vi.advanceTimersByTime(100)
        messages = [...document.querySelectorAll('[data-coreui-live-announcer] [aria-live="polite"] > *')].map(message => message.textContent)
      } finally {
        vi.useRealTimers()
        removeAnnouncers()
      }

      expect(document.activeElement).toEqual(fixtureEl.querySelector('.form-date-time-section'))
      expect(messages).toEqual(['Pick a date.'])
    })

    it('should be the control the browser and the form plugin focus when it is the first invalid one', () => {
      const { form } = mountForm({ required: true }, 'data-coreui-validate novalidate')
      let prevented
      form.addEventListener('submit', event => {
        prevented = event.defaultPrevented
        event.preventDefault()
      })

      form.requestSubmit()

      expect(prevented).toBeTrue()
      expect(document.activeElement).toEqual(fixtureEl.querySelector('.form-date-time-section'))

      Form.getInstance(form).dispose()
      document.activeElement.blur()

      expect(document.activeElement).toEqual(document.body)

      expect(form.reportValidity()).toBeFalse()
      expect(document.activeElement).toEqual(fixtureEl.querySelector('.form-date-time-section'))
    })
  })

  describe('a date it rejects', () => {
    const instances = []
    const native = attributes => Object.assign(document.createElement('input'), attributes).validationMessage
    const requiredMessage = native({ required: true })
    const mount = (config = {}, attributes = '', button = '<button type="submit">Send</button>') => {
      fixtureEl.innerHTML = `<form${attributes}><input name="other" value="x"><div class="date-input"></div><div class="invalid-feedback">Pick another day.</div>${button}</form>`
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy', name: 'when', ...config })
      const form = fixtureEl.querySelector('form')
      const submitted = []

      instances.push(dateInput)
      form.addEventListener('submit', event => {
        submitted.push([...new FormData(form).keys()])
        event.preventDefault()
      })

      return {
        dateInput, errorField: getValueField(fixtureEl).previousElementSibling, form, host: fixtureEl.querySelector('.form-date-time'), submitted
      }
    }

    const drawing = host => ({
      ariaInvalid: [...getSections(host)].every(section => section.getAttribute('aria-invalid') === 'true'),
      described: [...getSections(host)].some(section => (section.getAttribute('aria-describedby') ?? '').includes(fixtureEl.querySelector('.invalid-feedback').id || '-')),
      isInvalid: host.classList.contains('is-invalid')
    })

    afterEach(() => {
      for (const instance of instances.splice(0)) {
        instance.dispose()
      }
    })

    it('should block the submit for each reason, required or not, with the message the browser gives or the one for a disabled date, on an unnamed control before the value field', () => {
      const reasons = [
        ['a latest date', { date: new Date(2027, 4, 5), maxDate: new Date(2026, 11, 31) }, native({ max: '2026-12-31', type: 'date', value: '2027-05-05' })],
        ['an earliest date', { date: new Date(2025, 4, 5), minDate: new Date(2026, 0, 1) }, native({ min: '2026-01-01', type: 'date', value: '2025-05-05' })],
        ['a disabled date', { date: new Date(2026, 10, 20), disabledDates: [new Date(2026, 10, 20)] }, 'This date is not available.'],
        ['a disabled date with its own message', { date: new Date(2026, 10, 20), disabledDateMessage: 'Closed that day', disabledDates: [new Date(2026, 10, 20)] }, 'Closed that day'],
        ['a year below 1', { date: new Date('0000-06-15T00:00') }, requiredMessage]
      ]

      for (const [reason, config, message] of reasons) {
        for (const required of [false, true]) {
          const { errorField, form, host, submitted } = mount({ required, ...config })
          const invalid = []

          form.addEventListener('invalid', event => invalid.push(event.target), true)
          form.requestSubmit()

          expect(submitted, `${reason}, required: ${required}`).toEqual([])
          expect(invalid[0], reason).toBe(errorField)
          expect(errorField.validationMessage, reason).not.toBe('')
          expect(errorField.validationMessage, reason).toBe(message)
          expect([errorField.name, errorField.required, errorField.nextElementSibling], reason).toEqual(['', false, getValueField(fixtureEl)])
          expect(document.activeElement, reason).toBe(getSections(host)[0])
        }
      }

      expect(native({ max: '2026-12-31', type: 'date', value: '2027-05-05' })).not.toBe(requiredMessage)
    })

    it('should block the submit for an incomplete entry, required or not, and put focus on its first empty section', () => {
      for (const required of [false, true]) {
        const { errorField, form, host, submitted } = mount({ required })
        const [day, month, year] = getSections(host)
        const invalid = []

        form.addEventListener('invalid', event => invalid.push(event.target), true)
        day.focus()
        for (const key of '2512') {
          pressKey(document.activeElement, key)
        }

        expect([day.textContent, month.textContent, document.activeElement]).toEqual(['25', '12', year])

        fixtureEl.querySelector('[name="other"]').focus()
        form.requestSubmit()

        expect(submitted).toEqual([])
        expect(invalid[0]).toBe(errorField)
        expect(errorField.validationMessage).toBe(requiredMessage)
        expect(document.activeElement).toBe(year)
      }
    })

    it('should submit an optional field again once its incomplete entry is completed or erased, and tell the browser to close its message', () => {
      const complete = host => {
        for (const key of '2026') {
          pressKey(getSections(host)[2], key)
        }
      }

      const erase = host => {
        for (const section of getSections(host)) {
          section.focus()
          pressKey(section, 'Delete')
        }
      }

      for (const [edit, sent] of [[complete, '25.12.2026'], [erase, '']]) {
        const { errorField, form, host } = mount()
        let inputs = 0

        getSections(host)[0].focus()
        for (const key of '2512') {
          pressKey(document.activeElement, key)
        }

        expect(form.checkValidity()).toBeFalse()

        errorField.addEventListener('input', () => {
          inputs++
        })
        edit(host)

        expect(form.checkValidity()).toBeTrue()
        expect(new FormData(form).get('when')).toBe(sent)
        expect(inputs).toBe(1)
      }
    })

    it('should draw an incomplete entry only after a validation reports it, in a validating form', () => {
      for (const [attributes, drawn] of [['', false], [' data-coreui-validate', true]]) {
        const { form, host } = mount({}, attributes)

        getSections(host)[0].focus()
        pressKey(getSections(host)[0], '2')
        pressKey(getSections(host)[0], '5')

        expect(host).not.toHaveClass('is-invalid')
        expect(getSections(host)[0].hasAttribute('aria-invalid')).toBeFalse()

        fixtureEl.querySelector('[name="other"]').focus()

        expect(host).not.toHaveClass('is-invalid')
        expect(getSections(host)[0].hasAttribute('aria-invalid')).toBeFalse()

        form.requestSubmit()

        expect(host.classList.contains('is-invalid')).toBe(drawn)
      }
    })

    it('should put focus on the empty section, not on the one the user left last', () => {
      const { form, host, submitted } = mount({ date: new Date(2026, 11, 25) })
      const [, month, year] = getSections(host)

      month.focus()
      pressKey(month, 'Delete')
      year.focus()
      fixtureEl.querySelector('[name="other"]').focus()
      form.requestSubmit()

      expect(submitted).toEqual([])
      expect(document.activeElement).toBe(month)
    })

    it('should put focus on the first section when the day of an unfinished entry is outside the limits', () => {
      const { form, host, submitted } = mount({ format: 'dd.MM.yyyy HH:mm', maxDate: new Date(2026, 11, 31), type: 'datetime' })

      getSections(host)[0].focus()
      for (const key of '05052027') {
        pressKey(document.activeElement, key)
      }

      form.requestSubmit()

      expect(submitted).toEqual([])
      expect(host).toHaveClass('is-invalid')
      expect(document.activeElement).toBe(getSections(host)[0])
    })

    it('should block the submit for an incomplete time', () => {
      fixtureEl.innerHTML = '<form><div class="time-input"></div></form>'
      const timeInput = new TimeInput(fixtureEl.querySelector('.time-input'), { locale: 'en-GB', name: 'at' })
      const form = fixtureEl.querySelector('form')

      instances.push(timeInput)

      expect(form.checkValidity()).toBeTrue()

      getSections(fixtureEl)[0].focus()
      pressKey(getSections(fixtureEl)[0], '1')
      pressKey(getSections(fixtureEl)[0], '0')

      expect(form.checkValidity()).toBeFalse()
    })

    it('should block the submit for a date that does not exist, with invalidDateMessage', () => {
      for (const [config, message] of [[{}, 'This date does not exist.'], [{ invalidDateMessage: 'No such day' }, 'No such day']]) {
        const { errorField, form, host, submitted } = mount({ date: new Date(2026, 0, 31), format: 'MM/dd/yyyy', ...config })
        const [month] = getSections(host)

        month.focus()
        pressKey(month, 'ArrowUp')
        form.requestSubmit()

        expect([errorField.validationMessage, submitted, drawing(host).isInvalid, getValueField(fixtureEl).value]).toEqual([message, [], true, ''])
      }
    })

    it('should send input from the error control each time its message changes, so the browser refreshes or closes its own message', () => {
      const { dateInput, errorField } = mount({ date: new Date(2026, 6, 14), maxDate: new Date(2026, 11, 31), minDate: new Date(2026, 0, 1) })
      const messages = []

      errorField.addEventListener('input', () => messages.push(errorField.validationMessage))
      dateInput.setDate(new Date(2027, 4, 5))
      dateInput.setDate(new Date(2027, 5, 5))
      dateInput.setDate(new Date(2025, 4, 5))
      dateInput.setDate(new Date(2026, 6, 14))

      expect(messages).toEqual([
        native({ max: '2026-12-31', type: 'date', value: '2027-05-05' }),
        native({ min: '2026-01-01', type: 'date', value: '2025-05-05' }),
        ''
      ])
    })

    it('should give a field with a time the message of a date and time input', () => {
      const { errorField } = mount({
        date: new Date(2027, 0, 1, 10), format: 'dd.MM.yyyy HH:mm', maxDate: new Date(2026, 11, 31), type: 'datetime'
      })

      expect(errorField.validationMessage).toBe(native({ max: '2026-12-31T23:59', type: 'datetime-local', value: '2027-01-01T10:00' }))
    })

    it('should submit a required field holding an accepted date, with one key for the field', () => {
      const { form, submitted } = mount({ date: new Date(2026, 6, 14), maxDate: new Date(2026, 11, 31), required: true })

      form.requestSubmit()

      expect(submitted).toEqual([['other', 'when']])
    })

    it('should let a read-only or disabled field holding a rejected date submit without drawing the error', () => {
      for (const config of [{ readonly: true }, { disabled: true }]) {
        const { form, host, submitted } = mount({ date: new Date(2027, 4, 5), maxDate: new Date(2026, 11, 31), ...config })

        form.requestSubmit()

        expect(submitted).toHaveLength(1)
        expect(drawing(host)).toEqual({ ariaInvalid: false, described: false, isInvalid: false })
      }
    })

    it('should draw the error at once in a plain, a validating and a novalidate form, and outside a form', () => {
      const config = { date: new Date(2027, 4, 5), maxDate: new Date(2026, 11, 31) }

      for (const attributes of ['', ' data-coreui-validate', ' novalidate']) {
        const { host } = mount(config, attributes)

        expect(drawing(host), attributes).toEqual({ ariaInvalid: true, described: true, isInvalid: true })
      }

      fixtureEl.innerHTML = '<div class="date-input"></div><div class="invalid-feedback">Pick another day.</div>'
      instances.push(new DateInput(fixtureEl.querySelector('.date-input'), config))

      expect(drawing(fixtureEl.querySelector('.date-input'))).toEqual({ ariaInvalid: true, described: true, isInvalid: true })
    })

    it('should keep the block through the custom validity the page sets on the value field, and come first', () => {
      const { dateInput, errorField, form, submitted } = mount({ date: new Date(2027, 4, 5), maxDate: new Date(2026, 11, 31) })
      const valueField = form.elements.when
      const invalid = []

      form.addEventListener('invalid', event => invalid.push(event.target), true)
      valueField.setCustomValidity('')
      form.requestSubmit()

      expect(submitted).toEqual([])

      valueField.setCustomValidity('X')
      form.requestSubmit()

      expect(invalid.slice(-2)).toEqual([errorField, valueField])

      dateInput.setDate(new Date(2026, 6, 14))
      form.requestSubmit()

      expect(submitted).toEqual([])
      expect(invalid.at(-1)).toBe(valueField)

      valueField.setCustomValidity('')
      form.requestSubmit()

      expect(submitted).toHaveLength(1)
    })

    it('should leave one error control after a dispose and a new instance, and no block after a dispose', () => {
      const { dateInput, form } = mount({ date: new Date(2027, 4, 5), maxDate: new Date(2026, 11, 31) })
      const element = fixtureEl.querySelector('.date-input')

      dateInput.dispose()

      expect(element.querySelectorAll('textarea')).toHaveLength(0)
      expect(form.checkValidity()).toBeTrue()

      instances.push(new DateInput(element, {
        date: new Date(2027, 4, 5), format: 'dd.MM.yyyy', maxDate: new Date(2026, 11, 31), name: 'when'
      }))

      expect([...element.querySelectorAll('textarea')].map(field => field.name)).toEqual(['', 'when'])
      expect(form.checkValidity()).toBeFalse()
    })

    it('should follow the limits of a new instance', () => {
      const { dateInput, form } = mount({ date: new Date(2027, 4, 5), maxDate: new Date(2026, 11, 31) })

      dateInput.dispose()
      instances.push(new DateInput(fixtureEl.querySelector('.date-input'), {
        date: new Date(2027, 4, 5), format: 'dd.MM.yyyy', maxDate: new Date(2027, 11, 31), name: 'when'
      }))

      expect(form.checkValidity()).toBeTrue()
    })

    it('should submit on Enter in a text input of a form without a submit button only while the date is accepted', async () => {
      const { dateInput, errorField, form, host, submitted } = mount({ date: new Date(2026, 6, 14), maxDate: new Date(2026, 11, 31) }, '', '')
      const invalid = []

      form.addEventListener('invalid', event => invalid.push(event.target), true)
      form.elements.other.focus()
      await userEvent.keyboard('{Enter}')

      expect(submitted).toEqual([['other', 'when']])

      dateInput.setDate(new Date(2027, 4, 5))
      form.elements.other.focus()
      await userEvent.keyboard('{Enter}')

      expect(submitted).toHaveLength(1)
      expect(invalid).toEqual([errorField])
      expect(document.activeElement).toBe(getSections(host)[0])
    })

    it('should set and lift the block with setDate(), clear(), reset() and a native reset', async () => {
      const { dateInput, errorField, form } = mount({ date: new Date(2026, 6, 14), maxDate: new Date(2026, 11, 31) })
      const blocked = () => [form.checkValidity(), errorField.validity.customError]

      expect(blocked()).toEqual([true, false])

      dateInput.setDate(new Date(2027, 4, 5))

      expect(blocked()).toEqual([false, true])

      dateInput.clear()

      expect(blocked()).toEqual([true, false])

      dateInput.setDate(new Date(2027, 4, 5))
      dateInput.reset()

      expect(blocked()).toEqual([true, false])

      dateInput.setDate(new Date(2027, 4, 5))
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(blocked()).toEqual([true, false])
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should block again once the restore runs after a native reset to a starting date it rejects, and after a cancelled reset', async () => {
      const { dateInput, form } = mount({ date: new Date(2027, 4, 5), maxDate: new Date(2026, 11, 31) })
      const nextTask = () => new Promise(resolve => {
        setTimeout(resolve)
      })

      dateInput.setDate(new Date(2027, 5, 6))
      form.reset()
      await nextTask()

      expect(form.checkValidity()).toBeFalse()
      expect(dateInput._element.querySelector('.form-date-time-section').textContent).toBe('05')

      form.addEventListener('reset', event => event.preventDefault(), { once: true })
      dateInput.setDate(new Date(2027, 5, 6))
      form.reset()
      await nextTask()

      expect(form.checkValidity()).toBeFalse()
    })

    it('should let a field disabled at runtime or by its fieldset submit without the error drawn, and block and draw it again once enabled', () => {
      const { dateInput, form, host, submitted } = mount({ date: new Date(2027, 4, 5), maxDate: new Date(2026, 11, 31) })

      dateInput.disable()
      form.requestSubmit()

      expect(submitted).toEqual([['other']])
      expect(drawing(host)).toEqual({ ariaInvalid: false, described: false, isInvalid: false })

      dateInput.enable()

      expect(form.checkValidity()).toBeFalse()
      expect(drawing(host)).toEqual({ ariaInvalid: true, described: true, isInvalid: true })

      const fieldset = document.createElement('fieldset')
      host.before(fieldset)
      fieldset.append(host, fixtureEl.querySelector('.invalid-feedback'))
      fieldset.disabled = true

      expect(drawing(host)).toEqual({ ariaInvalid: false, described: false, isInvalid: false })

      fieldset.disabled = false

      expect(drawing(host)).toEqual({ ariaInvalid: true, described: true, isInvalid: true })

      form.requestSubmit()

      expect(submitted).toHaveLength(1)
    })

    it('should keep the input of the error control at the control, so a listener on the form hears no input at the start, on a native reset or as the block comes and goes', async () => {
      const heard = []
      const atControl = []
      const listen = event => heard.push(event.target)

      fixtureEl.addEventListener('input', listen)
      const { dateInput, errorField, form } = mount({ date: new Date(2027, 4, 5), maxDate: new Date(2026, 11, 31) })

      expect(errorField.validity.customError).toBeTrue()

      form.addEventListener('input', listen)
      errorField.addEventListener('input', () => atControl.push(form.checkValidity()))
      dateInput.setDate(new Date(2026, 6, 14))
      dateInput.setDate(new Date(2027, 5, 6))
      dateInput.clear()
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      fixtureEl.removeEventListener('input', listen)

      expect(atControl).toEqual([true, false, true, false])
      expect(heard).not.toContain(errorField)
    })

    it('should fire errorChange as the block comes, over an incomplete entry too, and as it lifts to an empty field', () => {
      const { dateInput, form, host } = mount({ date: new Date(2026, 6, 14), maxDate: new Date(2026, 11, 31) })
      const log = []

      host.addEventListener('errorChange.coreui.date-input', event => log.push([event.error, form.checkValidity()]))
      dateInput.setDate(new Date(2027, 4, 5))
      getSections(host)[0].focus()
      pressKey(getSections(host)[0], 'Delete')
      dateInput.setDate(new Date(2027, 4, 5))
      dateInput.clear()

      expect(log).toEqual([['maxDate', false], ['incomplete', false], ['maxDate', false], [null, true]])

      fixtureEl.innerHTML = '<form><div class="time-input"></div></form>'
      const timeInput = new TimeInput(fixtureEl.querySelector('.time-input'), { date: '10:00:00', minDate: '09:30:00' })
      const timeForm = fixtureEl.querySelector('form')
      const timeLog = []

      instances.push(timeInput)
      timeInput._element.addEventListener('errorChange.coreui.time-input', event => timeLog.push([event.error, timeForm.checkValidity()]))
      timeInput.setDate('08:00:00')
      timeInput.clear()

      expect(timeLog).toEqual([['minDate', false], [null, true]])
    })
  })

  describe('dispose', () => {
    it('should take off the selection of the whole value when disposed while it is on', () => {
      const dateInput = createDateInput({ date: new Date(2026, 0, 15) })
      const element = dateInput._element
      const [day] = getSections(element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })

      expect(element.classList.contains('form-date-time-all-selected')).toBeTrue()

      dateInput.dispose()

      expect(element.classList.contains('form-date-time-all-selected')).toBeFalse()
    })

    it('should leave the disabled state to the option, not a class in the markup', () => {
      fixtureEl.innerHTML = '<div class="disabled"></div>'
      const element = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new DateInput(element, { format: 'dd.MM.yyyy' })

      expect(getValueField(element).disabled).toBeFalse()
      expect(element.classList.contains('disabled')).toBeFalse()
    })

    it('should leave a state class and give back a label the markup carried', () => {
      fixtureEl.innerHTML = '<div class="form-date-time is-invalid my-own" id="start" aria-label="Start date"></div>'
      const dateInputEl = fixtureEl.querySelector('#start')
      const dateInput = new DateInput(dateInputEl, { date: new Date(2026, 0, 15), format: 'dd.MM.yyyy' })

      dateInput.dispose()

      expect(dateInputEl.classList.contains('is-invalid')).toBeTrue()
      expect(dateInputEl.getAttribute('aria-label')).toEqual('Start date')
      expect(dateInputEl.children).toHaveLength(0)
    })

    it('should follow its own options when built again after a dispose with others', () => {
      fixtureEl.innerHTML = '<div id="start"></div>'
      const dateInputEl = fixtureEl.querySelector('#start')

      new DateInput(dateInputEl, { date: new Date(2026, 0, 15), disabled: true, format: 'dd.MM.yyyy' }).dispose()
      // eslint-disable-next-line no-new
      new DateInput(dateInputEl, { format: 'yyyy-MM-dd' })

      expect(dateInputEl.classList.contains('disabled')).toBeFalse()
      expect(dateInputEl.classList.contains('form-date-time-filled')).toBeFalse()
      expect(dateInputEl.getAttribute('role')).toEqual('group')
      expect(getValueField(dateInputEl).disabled).toBeFalse()
      expect(dateInputEl.querySelectorAll('.form-date-time-section[tabindex="0"]')).toHaveLength(1)
    })

    it('should put the author\'s own nodes back, not copies of them', () => {
      fixtureEl.innerHTML = '<div id="start"><span id="hint">Pick a date</span></div>'
      const dateInputEl = fixtureEl.querySelector('#start')
      const hint = fixtureEl.querySelector('#hint')
      const dateInput = new DateInput(dateInputEl, { date: new Date(2026, 0, 15), format: 'dd.MM.yyyy' })

      dateInput.dispose()

      expect(fixtureEl.querySelector('#hint')).toBe(hint)
    })

    it('should build the same field again after a dispose', () => {
      fixtureEl.innerHTML = '<div id="start"></div>'
      const dateInputEl = fixtureEl.querySelector('#start')
      const config = { date: new Date(2026, 0, 15), format: 'dd.MM.yyyy', name: 'from' }
      const first = new DateInput(dateInputEl, config)
      const built = dateInputEl.outerHTML

      first.dispose()
      const second = new DateInput(dateInputEl, config)

      expect(dateInputEl.outerHTML).toEqual(built)
      expect(getValueFields(dateInputEl)).toHaveLength(1)

      second.dispose()
    })

    it('should tolerate a second dispose', () => {
      fixtureEl.innerHTML = '<div id="start"></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('#start'), { date: new Date(2026, 0, 15) })

      dateInput.dispose()

      expect(() => dateInput.dispose()).not.toThrow()
    })

    it('should drop a reset queued before the dispose', async () => {
      fixtureEl.innerHTML = '<form id="form"><div id="start"></div></form>'
      const dateInput = new DateInput(fixtureEl.querySelector('#start'), { date: new Date(2026, 0, 15) })

      const spy = spyOn(dateInput, 'reset')

      fixtureEl.querySelector('#form').dispatchEvent(new Event('reset', { bubbles: true }))
      dateInput.dispose()

      await new Promise(resolve => {
        setTimeout(resolve, 10)
      })

      expect(spy).not.toHaveBeenCalled()
      expect(fixtureEl.querySelector('#start').children).toHaveLength(0)
    })
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(DateInput.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('Default', () => {
    it('should return plugin default config', () => {
      expect(DateInput.Default).toEqual(jasmine.any(Object))
    })
  })

  describe('DefaultType', () => {
    it('should return plugin default type config', () => {
      expect(DateInput.DefaultType).toEqual(jasmine.any(Object))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(DateInput.DATA_KEY).toEqual('coreui.date-input')
    })
  })

  describe('NAME', () => {
    it('should return plugin name', () => {
      expect(DateInput.NAME).toEqual('date-input')
    })
  })

  describe('constructor', () => {
    it('should create sections, separators and a value field from the format', () => {
      const dateInput = createDateInput()
      const element = dateInput._element

      expect(element.classList.contains('form-control')).toBeTrue()
      expect(element.classList.contains('form-date-time')).toBeTrue()
      expect(element.getAttribute('role')).toEqual('group')
      expect(getSections(element)).toHaveSize(3)
      expect(element.querySelectorAll('.form-date-time-separator')).toHaveSize(2)
      expect(getValueField(element)).not.toBeNull()
    })

    it('should show placeholders in empty sections', () => {
      const dateInput = createDateInput()
      const [day, month, year] = getSections(dateInput._element)

      expect(day.textContent).toEqual('DD')
      expect(month.textContent).toEqual('MM')
      expect(year.textContent).toEqual('YYYY')
      expect(day.classList.contains('form-date-time-section-empty')).toBeTrue()
    })

    it('should set spinbutton attributes on sections', () => {
      const dateInput = createDateInput()
      const [day] = getSections(dateInput._element)

      expect(day.getAttribute('role')).toEqual('spinbutton')
      expect(day.getAttribute('inputmode')).toEqual('numeric')
      expect(day.getAttribute('aria-label')).toEqual('Day')
      expect(day.getAttribute('aria-valuemin')).toEqual('1')
      expect(day.getAttribute('aria-valuemax')).toEqual('31')
      expect(day.getAttribute('aria-valuetext')).toEqual('Empty')
      expect(day.getAttribute('autocorrect')).toEqual('off')
      expect(day.getAttribute('spellcheck')).toEqual('false')
      expect(dateInput._element.querySelector('.form-date-time-separator').getAttribute('aria-hidden')).toEqual('true')
    })

    it('should keep the default section names when their options are empty', () => {
      const dateInput = createDateInput({ ariaDayLabel: '', ariaMonthLabel: '', ariaYearLabel: '' })

      expect([...getSections(dateInput._element)].map(section => section.getAttribute('aria-label'))).toEqual(['Day', 'Month', 'Year'])
    })

    it('should fall back to the section name the page set for an empty option', () => {
      const { ariaDayLabel } = DateInput.Default
      DateInput.Default.ariaDayLabel = 'Tag'

      try {
        const dateInput = createDateInput({ ariaDayLabel: '' })

        expect(getSections(dateInput._element)[0].getAttribute('aria-label')).toEqual('Tag')
      } finally {
        DateInput.Default.ariaDayLabel = ariaDayLabel
      }
    })

    it('should show a configured placeholder', () => {
      const dateInput = createDateInput({ dayPlaceholder: 'jj' })

      expect(getSections(dateInput._element)[0].textContent).toEqual('jj')
    })

    it('should fill sections and the value field from the initial date', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14), name: 'my-date' })
      const [day, month, year] = getSections(dateInput._element)

      expect(day.textContent).toEqual('14')
      expect(month.textContent).toEqual('07')
      expect(year.textContent).toEqual('2026')
      expect(getValueField(dateInput._element).value).toEqual('14.07.2026')
      expect(dateInput._element.classList.contains('form-date-time-filled')).toBeTrue()
    })

    it('should parse a date-only ISO string as a local date', () => {
      const dateInput = createDateInput({ date: '2000-01-15' })

      expect(dateInput.getDate()).toEqual(new Date(2000, 0, 15))
      expect(getSections(dateInput._element)[0].textContent).toEqual('15')
    })

    it('should derive sections from the locale when format is not set', () => {
      fixtureEl.innerHTML = '<div></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { locale: 'en-US' })

      expect(getSections(dateInput._element)[0].getAttribute('aria-label')).toEqual('Month')
    })

    it('should focus the first section when autofocus is set', () => {
      const dateInput = createDateInput({ autofocus: true })

      expect(document.activeElement).toEqual(getSections(dateInput._element)[0])
    })

    it('should make the first section tabbable and the rest not', () => {
      const dateInput = createDateInput()
      const sections = getSections(dateInput._element)

      expect(sections[0].tabIndex).toBe(0)
      expect(sections[1].tabIndex).toBe(-1)
      expect(sections[2].tabIndex).toBe(-1)
    })

    it('should keep the aria-label the page wrote over the ariaLabel option', () => {
      fixtureEl.innerHTML = '<div aria-label="Birth date"></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { ariaLabel: 'Appointment', format: 'dd.MM.yyyy' })

      expect(dateInput._element.getAttribute('aria-label')).toEqual('Birth date')
    })

    it('should leave a label the page rewrites after init, also once disposed', () => {
      fixtureEl.innerHTML = '<div aria-label="Birth date"></div>'
      const element = fixtureEl.querySelector('div')
      const dateInput = new DateInput(element, { format: 'dd.MM.yyyy' })

      element.setAttribute('aria-label', 'Geburtsdatum')
      dateInput.setDate(new Date(2026, 6, 14))

      expect(element.getAttribute('aria-label')).toEqual('Geburtsdatum')

      dateInput.dispose()

      expect(element.getAttribute('aria-label')).toEqual('Geburtsdatum')
    })

    it('should name a field with an empty aria-label from the ariaLabel option', () => {
      fixtureEl.innerHTML = '<div aria-label=""></div>'
      const element = fixtureEl.querySelector('div')
      const dateInput = new DateInput(element, { format: 'dd.MM.yyyy' })

      expect(element.getAttribute('aria-label')).toEqual('Date input')

      dateInput.dispose()

      expect(element.getAttribute('aria-label')).toEqual('')
    })

    it('should hand the placeholder to the stylesheet and name the field by it', () => {
      const dateInput = createDateInput({ placeholder: 'Pick a date' })
      const element = dateInput._element

      expect(element.dataset.placeholder).toEqual('Pick a date')
      expect(element.getAttribute('aria-label')).toEqual('Pick a date')
      expect([...getSections(element)].map(section => section.textContent)).toEqual(['DD', 'MM', 'YYYY'])

      dateInput.dispose()

      expect(Object.hasOwn(element.dataset, 'placeholder')).toBeFalse()
      expect(element.hasAttribute('aria-label')).toBeFalse()
    })

    it('should take the placeholder from a data attribute', () => {
      fixtureEl.innerHTML = '<div data-coreui-placeholder="Pick a date"></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'))

      expect(dateInput._element.dataset.placeholder).toEqual('Pick a date')
    })

    it('should keep the ariaLabel option over the placeholder', () => {
      const dateInput = createDateInput({ ariaLabel: 'Appointment', placeholder: 'Pick a date' })

      expect(dateInput._element.getAttribute('aria-label')).toEqual('Appointment')
      expect(dateInput._element.dataset.placeholder).toEqual('Pick a date')
    })

    it('should keep a label equal to the default over the placeholder', () => {
      const dateInput = createDateInput({ ariaLabel: 'Date input', placeholder: 'Pick a date' })

      expect(dateInput._element.getAttribute('aria-label')).toEqual('Date input')
    })

    it('should treat an empty placeholder as none', () => {
      const dateInput = createDateInput({ placeholder: '' })

      expect(Object.hasOwn(dateInput._element.dataset, 'placeholder')).toBeFalse()
      expect(dateInput._element.getAttribute('aria-label')).toEqual('Date input')
    })

    it('should keep the default name when the ariaLabel option is empty', () => {
      fixtureEl.innerHTML = '<div></div><div></div>'
      const [dateElement, dateTimeElement] = fixtureEl.querySelectorAll('div')
      const dateInput = new DateInput(dateElement, { ariaLabel: '', format: 'dd.MM.yyyy' })
      const dateTimeInput = new DateInput(dateTimeElement, { ariaLabel: '', type: 'datetime' })

      expect(dateElement.getAttribute('aria-label')).toEqual('Date input')
      expect(dateTimeElement.getAttribute('aria-label')).toEqual('Date and time input')

      dateInput.dispose()
      dateTimeInput.dispose()
    })

    it('should fall back to the default name the page set for an empty ariaLabel', () => {
      const { ariaLabel } = DateInput.Default
      DateInput.Default.ariaLabel = 'Datum'

      try {
        fixtureEl.innerHTML = '<div></div>'
        const dateInput = new DateInput(fixtureEl.querySelector('div'), { ariaLabel: '', format: 'dd.MM.yyyy' })

        expect(dateInput._element.getAttribute('aria-label')).toEqual('Datum')
      } finally {
        DateInput.Default.ariaLabel = ariaLabel
      }
    })

    it('should keep its default name out of a time field loaded later', async () => {
      const { ariaLabel } = DateInput.Default
      DateInput.Default.ariaLabel = 'Datum'

      try {
        const { default: LateTimeInput } = await import('../../src/time-input.js?late')
        fixtureEl.innerHTML = '<div></div>'
        const timeInput = new LateTimeInput(fixtureEl.querySelector('div'))

        expect(timeInput._element.getAttribute('aria-label')).toEqual('Time input')
      } finally {
        DateInput.Default.ariaLabel = ariaLabel
      }
    })

    it('should take the placeholder over the default name the page set when ariaLabel is null', () => {
      const { ariaLabel } = DateInput.Default
      DateInput.Default.ariaLabel = 'Datum'

      try {
        const dateInput = createDateInput({ ariaLabel: null, placeholder: 'Pick a date' })

        expect(dateInput._element.getAttribute('aria-label')).toEqual('Pick a date')
      } finally {
        DateInput.Default.ariaLabel = ariaLabel
      }
    })

    it('should keep the aria-labelledby the page wrote', () => {
      fixtureEl.innerHTML = '<span id="birth-label">Birth date</span><div aria-labelledby="birth-label"></div>'
      const element = fixtureEl.querySelector('div')
      const dateInput = new DateInput(element, { format: 'dd.MM.yyyy' })

      dateInput.setDate(new Date(2026, 6, 14))

      expect(element.getAttribute('aria-labelledby')).toEqual('birth-label')

      dateInput.dispose()

      expect(element.getAttribute('aria-labelledby')).toEqual('birth-label')
    })
  })

  describe('typing', () => {
    it('should set the section value and complete it when unambiguous', () => {
      const dateInput = createDateInput()
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '4')

      expect(day.textContent).toEqual('04')
      expect(day.getAttribute('aria-valuenow')).toEqual('4')
    })

    it('should accumulate ambiguous digits within a section', () => {
      const dateInput = createDateInput()
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '1')
      expect(day.textContent).toEqual('01')

      pressKey(day, '4')
      expect(day.textContent).toEqual('14')
    })

    it('should move focus to the next section when a section completes', () => {
      const dateInput = createDateInput()
      const [day, month] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '4')

      expect(document.activeElement).toEqual(month)
    })

    it('should emit dateChange when all sections are filled', () => {
      const dateInput = createDateInput()
      const element = dateInput._element
      const spy = jasmine.createSpy('dateChange')
      element.addEventListener('dateChange.coreui.date-input', spy)

      const [day, month, year] = getSections(element)

      day.focus()
      pressKey(day, '4')
      pressKey(month, '7')
      for (const digit of '2026') {
        pressKey(year, digit)
      }

      expect(spy).toHaveBeenCalled()
      expect(spy.calls.mostRecent().args[0].date).toEqual(new Date(2026, 6, 4))
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 4))
      expect(getValueField(element).value).toEqual('04.07.2026')
    })

    it.each(['q yyyy', 'QQQ yyyy'])('should ignore a quarter digit above 4 in %s', format => {
      const dateInput = createDateInput({ date: new Date(2026, 5, 15), format })
      const [quarter] = getSections(dateInput._element)

      quarter.focus()
      pressKey(quarter, '5')

      expect(quarter.getAttribute('aria-valuenow')).toEqual('2')
      expect(dateInput.getDate()).toEqual(new Date(2026, 3, 1))
    })

    it('should take a quarter digit typed after its letter', () => {
      const dateInput = createDateInput({ date: new Date(2026, 0, 15), format: 'QQQ yyyy' })
      const [quarter] = getSections(dateInput._element)

      quarter.focus()
      pressKey(quarter, 'q')
      pressKey(quarter, '3')

      expect(quarter.textContent).toEqual('Q3')
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 1))
    })

    it('should report no date while a section holds a leading 0', () => {
      const dateInput = createDateInput()
      const spy = jasmine.createSpy('dateChange')
      dateInput._element.addEventListener('dateChange.coreui.date-input', spy)
      const [day, month, year] = getSections(dateInput._element)

      month.focus()
      pressKey(month, '0')
      pressKey(month, '6')
      for (const digit of '2026') {
        pressKey(year, digit)
      }

      day.focus()
      pressKey(day, '0')

      expect(dateInput.getDate()).toBeNull()

      pressKey(day, '5')

      expect(spy.calls.allArgs().map(([event]) => event.date)).toEqual([new Date(2026, 5, 5)])
    })

    it('should report no date while a four-digit year reads 0000, and year 1 once it loses focus', () => {
      const dateInput = createDateInput({ date: new Date(2026, 5, 15) })
      const errors = []
      dateInput._element.addEventListener('errorChange.coreui.date-input', event => errors.push(event.error))
      const year = getSections(dateInput._element)[2]

      year.focus()
      for (const digit of '0000') {
        pressKey(year, digit)
      }

      expect(dateInput.getDate()).toBeNull()
      expect(errors).toEqual(['incomplete'])

      year.blur()

      expect(dateInput.getDate().getFullYear()).toBe(1)
    })

    it('should keep a typed year 0000 an entry in progress inside a shadow root', () => {
      fixtureEl.innerHTML = '<div></div>'
      const shadowRoot = fixtureEl.querySelector('div').attachShadow({ mode: 'open' })
      shadowRoot.innerHTML = '<div></div>'
      const element = shadowRoot.querySelector('div')
      const dateInput = new DateInput(element, { date: new Date(2026, 5, 15), format: 'dd.MM.yyyy' })
      const errors = []
      element.addEventListener('errorChange.coreui.date-input', event => errors.push(event.error))
      const year = getSections(element)[2]

      year.focus()
      for (const digit of '0000') {
        pressKey(year, digit)
      }

      expect(errors).toEqual(['incomplete'])
      expect(element.classList.contains('is-invalid')).toBeFalse()
      dateInput.dispose()
    })

    it('should keep the year a two-digit field was given when it loses focus', () => {
      const dateInput = createDateInput({ date: new Date(2026, 5, 15), format: 'dd.MM.yy' })
      const year = getSections(dateInput._element)[2]

      year.focus()
      year.blur()

      expect(dateInput.getDate()).toEqual(new Date(2026, 5, 15))
    })

    it('should keep a two-digit year of 00 as 2000 when the field loses focus', () => {
      const dateInput = createDateInput({ date: new Date(2026, 5, 15), format: 'dd.MM.yy' })
      const year = getSections(dateInput._element)[2]

      year.focus()
      pressKey(year, '0')
      pressKey(year, '0')
      year.blur()

      expect(year.textContent).toEqual('00')
      expect(dateInput.getDate()).toEqual(new Date(2000, 5, 15))
    })

    it('should ignore non-digit keys', () => {
      const dateInput = createDateInput()
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a')

      expect(day.textContent).toEqual('DD')
    })

    it('should type the character a beforeinput event inserts', () => {
      const dateInput = createDateInput()
      const [day, month] = getSections(dateInput._element)
      const event = new InputEvent('beforeinput', {
        inputType: 'insertText', data: '4', bubbles: true, cancelable: true
      })

      day.focus()
      day.dispatchEvent(event)

      expect(event.defaultPrevented).toBeTrue()
      expect(day.textContent).toEqual('04')
      expect(document.activeElement).toEqual(month)
    })

    it('should focus the first section when a filled field is clicked outside the sections', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day, , year] = getSections(dateInput._element)

      year.focus()
      dateInput._element.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      expect(document.activeElement).toEqual(day)
    })

    it('should focus the first empty section when the field is clicked outside the sections', () => {
      const dateInput = createDateInput()
      const [day, month, year] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '4')
      year.focus()
      dateInput._element.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      expect(document.activeElement).toEqual(month)
    })
  })

  describe('partial masks', () => {
    it('should support month and year formats, valued at the first day of the month', () => {
      const dateInput = createDateInput({ format: 'MM.yyyy' })
      const [month, year] = getSections(dateInput._element)

      expect(getSections(dateInput._element)).toHaveSize(2)

      month.focus()
      pressKey(month, '7')
      for (const digit of '2026') {
        pressKey(year, digit)
      }

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 1))
      expect(getValueField(dateInput._element).value).toEqual('07.2026')
    })

    it('should fill month and year sections from an initial date', () => {
      const dateInput = createDateInput({ format: 'MMMM yyyy', locale: 'en-US', date: new Date(2026, 6, 14) })
      const [month] = getSections(dateInput._element)

      expect(month.textContent).toEqual('July')
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 1))
    })
  })

  describe('text month sections', () => {
    const createTextDateInput = () => createDateInput({ format: 'DD MMMM YYYY', locale: 'en-US' })

    it('should show the format token as placeholder', () => {
      const dateInput = createTextDateInput()
      const [, month] = getSections(dateInput._element)

      expect(month.textContent).toEqual('MMMM')
    })

    it('should match month names as the user types letters', () => {
      const dateInput = createTextDateInput()
      const [, month] = getSections(dateInput._element)

      month.focus()
      pressKey(month, 'm')
      expect(month.textContent).toEqual('March')

      pressKey(month, 'a')
      expect(month.textContent).toEqual('March')

      pressKey(month, 'y')
      expect(month.textContent).toEqual('May')
    })

    it('should complete the section and move focus on a unique match', () => {
      const dateInput = createTextDateInput()
      const [, month, year] = getSections(dateInput._element)

      month.focus()
      pressKey(month, 'j')
      pressKey(month, 'u')
      pressKey(month, 'n')

      expect(month.textContent).toEqual('June')
      expect(document.activeElement).toEqual(year)
    })

    it('should still accept digits and arrow keys', () => {
      const dateInput = createTextDateInput()
      const [, month] = getSections(dateInput._element)

      month.focus()
      pressKey(month, '3')
      expect(month.textContent).toEqual('March')

      pressKey(month, 'ArrowUp')
      expect(month.textContent).toEqual('April')
    })

    it('should name the month of a Persian-locale date in the Gregorian calendar', () => {
      const dateInput = createDateInput({ date: new Date(2026, 8, 1), locale: 'fa-IR' })
      const month = dateInput._element.querySelector('[data-coreui-section="month"]')

      expect(month.getAttribute('aria-valuetext')).toEqual('سپتامبر')
    })

    it('should display and match custom month names', () => {
      const monthNames = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień']
      const dateInput = createDateInput({ format: 'DD MMMM YYYY', locale: 'pl-PL', monthNames })
      const [, month] = getSections(dateInput._element)

      month.focus()
      pressKey(month, 'l')
      expect(month.textContent).toEqual('luty')

      pressKey(month, 'i')
      expect(month.textContent).toEqual('lipiec')
      expect(month.getAttribute('aria-valuetext')).toEqual('lipiec')
    })

    it('should fill sections from a pasted date with a month name', () => {
      const dateInput = createTextDateInput()
      const event = new Event('paste', { bubbles: true, cancelable: true })
      event.clipboardData = { getData: () => '14 July 2026' }
      getSections(dateInput._element)[0].dispatchEvent(event)

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
    })
  })

  describe('keyboard navigation', () => {
    it('should clamp a section to its minimum when the focus leaves', () => {
      const dateInput = createDateInput()
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '0')
      day.blur()

      expect(day.textContent).toEqual('01')
      expect(day.getAttribute('aria-valuenow')).toEqual('1')
    })

    it('should move between sections with arrow keys', () => {
      const dateInput = createDateInput()
      const [day, month] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'ArrowRight')
      expect(document.activeElement).toEqual(month)

      pressKey(month, 'ArrowLeft')
      expect(document.activeElement).toEqual(day)
    })

    it('should mirror the arrow keys inside an RTL ancestor', () => {
      // sections flow right-to-left, so the visual direction inverts
      fixtureEl.innerHTML = '<div dir="rtl"><div id="mydateinput"></div></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('#mydateinput'), { format: 'dd.MM.yyyy' })
      const [day, month] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'ArrowLeft')
      expect(document.activeElement).toEqual(month)

      pressKey(month, 'ArrowRight')
      expect(document.activeElement).toEqual(day)
    })

    it('should keep Home and End on the first and last section inside an RTL ancestor', () => {
      fixtureEl.innerHTML = '<div dir="rtl"><div id="mydateinput"></div></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('#mydateinput'), { format: 'dd.MM.yyyy' })
      const [day, , year] = getSections(dateInput._element)

      year.focus()
      pressKey(year, 'Home')
      expect(document.activeElement).toEqual(day)

      pressKey(day, 'End')
      expect(document.activeElement).toEqual(year)
    })

    it('should jump to the first and last section with Home and End', () => {
      const dateInput = createDateInput()
      const [day, , year] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'End')
      expect(document.activeElement).toEqual(year)

      pressKey(year, 'Home')
      expect(document.activeElement).toEqual(day)
    })

    it('should increment and decrement with arrow up and down', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'ArrowUp')
      expect(day.textContent).toEqual('15')

      pressKey(day, 'ArrowDown')
      pressKey(day, 'ArrowDown')
      expect(day.textContent).toEqual('13')
    })

    it('should edit a section from a virtual keyboard', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day, month] = getSections(dateInput._element)
      const virtualInput = (section, inputType, data = null) => {
        const event = new InputEvent('beforeinput', {
          inputType, data, bubbles: true, cancelable: true
        })

        section.dispatchEvent(new KeyboardEvent('keydown', { key: 'Unidentified', bubbles: true, cancelable: true }))
        section.dispatchEvent(event)
        return event
      }

      day.focus()

      expect(virtualInput(day, 'deleteContentBackward').defaultPrevented).toBeTrue()
      expect(day.textContent).toEqual('DD')

      virtualInput(day, 'insertText', '2')
      virtualInput(day, 'insertText', '5')

      expect(day.textContent).toEqual('25')
      expect(virtualInput(month, 'deleteContentForward').defaultPrevented).toBeTrue()
      expect(month.textContent).toEqual('MM')
    })

    it('should send no extra keydown for a virtual edit of a read-only field', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14), readonly: true })
      const [day] = getSections(dateInput._element)
      const onKeydown = vi.fn()
      const event = new InputEvent('beforeinput', {
        inputType: 'deleteContentBackward', bubbles: true, cancelable: true
      })

      document.addEventListener('keydown', onKeydown)
      day.focus()
      day.dispatchEvent(event)
      document.removeEventListener('keydown', onKeydown)

      expect(event.defaultPrevented).toBeTrue()
      expect(onKeydown).not.toHaveBeenCalled()
      expect(day.textContent).toEqual('14')
    })

    it('should leave the value alone when the arrow carries the picker modifier', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'ArrowDown', { altKey: true })

      expect(day.textContent).toEqual('14')
    })

    it.each(['altKey', 'ctrlKey', 'metaKey'])('should leave arrows, Home and End with %s to the browser', modifier => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day, month] = getSections(dateInput._element)

      month.focus()

      for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'ArrowUp', 'ArrowDown']) {
        const event = new KeyboardEvent('keydown', {
          key, bubbles: true, cancelable: true, [modifier]: true
        })

        month.dispatchEvent(event)

        expect(event.defaultPrevented).toBeFalse()
      }

      expect(document.activeElement).toEqual(month)
      expect([day, month].map(section => section.textContent)).toEqual(['14', '07'])
    })

    it('should leave a digit or a letter with Alt, Control or Meta to the browser', () => {
      const dateInput = createDateInput({ format: 'dd MMMM yyyy', locale: 'en-US' })
      const [day, month] = getSections(dateInput._element)

      for (const [section, key] of [[day, '4'], [month, 'j']]) {
        for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
          const event = new KeyboardEvent('keydown', {
            key, bubbles: true, cancelable: true, [modifier]: true
          })

          section.focus()
          section.dispatchEvent(event)

          expect(event.defaultPrevented).toBeFalse()
        }
      }

      expect(dateInput.getDate()).toBeNull()
      expect(day.getAttribute('aria-valuenow')).toBeNull()
    })

    it('should type a character a modifier composed once it arrives as text', () => {
      const dateInput = createDateInput({ format: 'dd MMMM yyyy', locale: 'cs-CZ' })
      const [, month] = getSections(dateInput._element)
      const keydown = new KeyboardEvent('keydown', {
        key: 'ú', bubbles: true, cancelable: true, altKey: true
      })

      month.focus()
      month.dispatchEvent(keydown)

      expect(keydown.defaultPrevented).toBeFalse()
      expect(month.getAttribute('aria-valuenow')).toBeNull()

      month.dispatchEvent(new InputEvent('beforeinput', {
        data: 'ú', inputType: 'insertText', bubbles: true, cancelable: true
      }))

      expect(month.getAttribute('aria-valuenow')).toEqual('2')
    })

    it('should leave Alt, Control or Meta keys alone once the whole value is selected', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })

      for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
        const event = new KeyboardEvent('keydown', {
          key: '4', bubbles: true, cancelable: true, [modifier]: true
        })

        day.dispatchEvent(event)

        expect(event.defaultPrevented).toBeFalse()
      }

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
      expect(dateInput._element.classList.contains('form-date-time-all-selected')).toBeTrue()
    })

    it('should leave Control, Meta and Alt keys of a read-only field to the browser', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14), readonly: true })
      const [day] = getSections(dateInput._element)

      for (const [key, modifier] of [['c', 'ctrlKey'], ['c', 'metaKey'], ['1', 'altKey']]) {
        const event = new KeyboardEvent('keydown', {
          key, bubbles: true, cancelable: true, [modifier]: true
        })

        day.focus()
        day.dispatchEvent(event)

        expect(event.defaultPrevented).toBeFalse()
      }
    })

    it('should start empty sections at the boundary, except year at the current year', () => {
      const dateInput = createDateInput()
      const [day, month, year] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'ArrowUp')
      expect(day.textContent).toEqual('01')

      month.focus()
      pressKey(month, 'ArrowDown')
      expect(month.textContent).toEqual('12')

      year.focus()
      pressKey(year, 'ArrowUp')
      expect(year.textContent).toEqual(String(new Date().getFullYear()))
    })

    it('should wrap month around its bounds', () => {
      const dateInput = createDateInput({ date: new Date(2026, 11, 14) })
      const [, month] = getSections(dateInput._element)

      month.focus()
      pressKey(month, 'ArrowUp')
      expect(month.textContent).toEqual('01')

      pressKey(month, 'ArrowDown')
      expect(month.textContent).toEqual('12')
    })

    it('should clear the section with Backspace and move to the previous one when empty', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day, month] = getSections(dateInput._element)

      month.focus()
      pressKey(month, 'Backspace')
      expect(month.textContent).toEqual('MM')
      expect(dateInput.getDate()).toBeNull()

      pressKey(month, 'Backspace')
      expect(document.activeElement).toEqual(day)
    })

    it('should bound the day section by the selected month', () => {
      const dateInput = createDateInput({ date: new Date(2023, 1, 28) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'ArrowUp')
      expect(day.textContent).toEqual('01')

      pressKey(day, 'ArrowDown')
      expect(day.textContent).toEqual('28')
      expect(day.getAttribute('aria-valuemax')).toEqual('28')
    })

    it('should bound the week section by the ISO weeks of the year', () => {
      const dateInput = createDateInput({ date: new Date(2025, 6, 4), format: 'yyyy-Www' })
      const [year, week] = getSections(dateInput._element)

      expect(week.getAttribute('aria-valuemax')).toEqual('52')

      year.focus()
      pressKey(year, 'ArrowUp')
      expect(week.getAttribute('aria-valuemax')).toEqual('53')

      pressKey(year, 'Backspace')
      expect(week.getAttribute('aria-valuemax')).toEqual('53')
    })

    it('should take week 53 of any year and step within the weeks of the year', () => {
      const dateInput = createDateInput({ date: new Date(2025, 6, 4), format: 'yyyy-Www' })
      const [, week] = getSections(dateInput._element)

      week.focus()
      pressKey(week, '5')
      pressKey(week, '3')
      expect([week.textContent, week.getAttribute('aria-valuemax'), dateInput.getDate()]).toEqual(['53', '53', null])

      pressKey(week, 'ArrowDown')
      expect([week.textContent, week.getAttribute('aria-valuemax')]).toEqual(['52', '52'])

      pressKey(week, 'ArrowUp')
      expect(week.textContent).toEqual('01')
    })

    it('should keep the day when the month changes to a shorter one', () => {
      const dateInput = createDateInput({ date: new Date(2026, 0, 31) })
      const [day, month] = getSections(dateInput._element)

      month.focus()
      pressKey(month, '2')

      expect([day.textContent, dateInput.getDate()]).toEqual(['31', null])
    })

    for (const [format, digits, text] of [
      ['MM/dd/yyyy', '04312026', '04/31/2026'],
      ['MM/dd/yyyy', '02302026', '02/30/2026'],
      ['MM/dd/yyyy', '02292026', '02/29/2026'],
      ['dd/MM/yyyy', '31042026', '31/04/2026'],
      ['yyyy-MM-dd', '20260229', '2026-02-29'],
      ['yyyy-MM-dd', '20260431', '2026-04-31'],
      ['MM/dd/yy', '022926', '02/29/26'],
      ['yyyy ww', '202553', '2025 53']
    ]) {
      it(`should keep every digit of ${text}, which does not exist, in ${format}`, () => {
        const dateInput = createDateInput({ format })
        const [first] = getSections(dateInput._element)

        first.focus()

        for (const digit of digits) {
          pressKey(document.activeElement, digit)
        }

        expect([dateInput._element.textContent, dateInput.getDate()]).toEqual([text, null])
        document.activeElement.blur()
        expect([dateInput._element.textContent, dateInput.getDate()]).toEqual([text, null])
      })
    }

    it('should step a day the month does not have to the nearest end of the month', () => {
      const stepped = key => {
        const dateInput = createDateInput({ date: new Date(2026, 0, 31) })
        const [day, month] = getSections(dateInput._element)

        month.focus()
        pressKey(month, 'ArrowUp')
        expect([day.getAttribute('aria-valuenow'), day.getAttribute('aria-valuemax')]).toEqual(['31', '31'])
        day.focus()
        pressKey(day, key)

        return [day.textContent, day.getAttribute('aria-valuemax')]
      }

      expect([stepped('ArrowDown'), stepped('ArrowUp')]).toEqual([['28', '28'], ['01', '28']])
    })

    it('should keep the 29th of February while the year is typed digit by digit', () => {
      const dateInput = createDateInput({ date: new Date(2024, 1, 29) })
      const [day, , year] = getSections(dateInput._element)

      year.focus()

      for (const digit of '2024') {
        pressKey(year, digit)
      }

      expect(day.textContent).toEqual('29')
      expect(dateInput.getDate()).toEqual(new Date(2024, 1, 29))
    })

    it('should keep week 53 while the year is typed digit by digit', () => {
      const dateInput = createDateInput({ format: "'Week' ww, yyyy" })
      const [week, year] = getSections(dateInput._element)

      week.focus()
      pressKey(week, '5')
      pressKey(week, '3')

      for (const digit of '2026') {
        pressKey(year, digit)
      }

      expect(week.textContent).toEqual('53')
      expect(dateInput.getDate()).toEqual(new Date(2026, 11, 28))
    })

    it('should keep 29 February next to a year left unfinished when focus moves on', () => {
      const dateInput = createDateInput({ date: new Date(2024, 1, 29) })
      const [day, , year] = getSections(dateInput._element)

      year.focus()
      pressKey(year, '2')
      pressKey(year, '0')
      pressKey(year, '2')
      day.focus()

      expect([day.textContent, year.textContent, dateInput.getDate()]).toEqual(['29', '0202', null])
    })

    it('should keep 29 February next to a year left unfinished when focus leaves the field', () => {
      const dateInput = createDateInput({ date: new Date(2024, 1, 29) })
      const [day, , year] = getSections(dateInput._element)

      year.focus()
      pressKey(year, '2')
      pressKey(year, '0')
      pressKey(year, '2')
      year.blur()

      expect([day.textContent, year.textContent, dateInput.getDate()]).toEqual(['29', '0202', null])
    })

    it('should clear the section with Delete', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'Delete')

      expect(day.textContent).toEqual('DD')
    })
  })

  describe('selection', () => {
    const selection = () => {
      const { anchorNode, isCollapsed } = getSelection()

      return { isCollapsed, section: anchorNode?.parentElement?.closest('[data-coreui-section]') ?? anchorNode }
    }

    it('should place a caret in the focused section without selecting its text', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day, month] = getSections(dateInput._element)

      day.focus()
      expect(selection()).toEqual({ isCollapsed: true, section: day })

      pressKey(day, 'ArrowRight')
      expect(selection()).toEqual({ isCollapsed: true, section: month })
    })

    it('should place a caret in the pressed section without selecting its text', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [, month] = getSections(dateInput._element)

      month.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))

      expect(document.activeElement).toEqual(month)
      expect(selection()).toEqual({ isCollapsed: true, section: month })
    })

    it('should not select the section while a number is being typed', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '2')

      expect(day.textContent).toEqual('02')
      expect(selection()).toEqual({ isCollapsed: true, section: day })
    })

    it('should select text with Ctrl+A, so the browser offers to copy it', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })

      expect(getSelection().toString()).toEqual('14')
    })

    it('should take the selection of the whole value off in the section pressed after Ctrl+A', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })
      day.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))

      expect(dateInput._element.classList.contains('form-date-time-all-selected')).toBeFalse()
      expect(getSelection().isCollapsed).toBeTrue()
    })
  })

  describe('select all', () => {
    it('should drop the selection of all sections when an arrow or a paste changes the value', () => {
      const paste = section => {
        const clipboardData = new DataTransfer()
        clipboardData.setData('text', '20.08.2026')
        section.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }))
      }

      for (const [change, text] of [[day => pressKey(day, 'ArrowUp'), '15'], [day => pressKey(day, 'ArrowDown'), '13'], [paste, '20']]) {
        const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
        const [day] = getSections(dateInput._element)

        day.focus()
        pressKey(day, 'a', { ctrlKey: true })
        change(day)

        expect(day.textContent).toEqual(text)
        expect(dateInput._element.classList.contains('form-date-time-all-selected')).toBeFalse()
        dateInput.dispose()
      }
    })

    it('should drop the selection of all sections when a key moves between them or stays at the edge', () => {
      for (const [from, key, to] of [[0, 'ArrowLeft', 0], [0, 'Home', 0], [0, 'ArrowRight', 1], [2, 'ArrowRight', 2], [2, 'End', 2]]) {
        const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
        const sections = getSections(dateInput._element)

        sections[from].focus()
        pressKey(sections[from], 'a', { ctrlKey: true })
        pressKey(sections[from], key)

        expect(document.activeElement).toBe(sections[to])
        expect(dateInput._element.classList.contains('form-date-time-all-selected')).toBeFalse()
        expect(getSelection().isCollapsed).toBeTrue()
        dateInput.dispose()
      }
    })

    it('should keep the selection of all sections under a press that opens the context menu', () => {
      for (const press of [{ button: 2 }, { ctrlKey: true }]) {
        for (const index of [0, 1]) {
          const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
          const sections = getSections(dateInput._element)

          sections[0].focus()
          pressKey(sections[0], 'a', { ctrlKey: true })
          sections[index].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, ...press }))

          expect(document.activeElement).toBe(sections[0])
          expect(dateInput._element.classList.contains('form-date-time-all-selected')).toBeTrue()
          expect(getSelection().toString()).toEqual('14')
          dateInput.dispose()
        }
      }
    })

    it('should select the whole value with Ctrl+A and copy it with Ctrl+C', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })

      expect(dateInput._element.classList.contains('form-date-time-all-selected')).toBeTrue()

      const clipboard = {}
      const event = new Event('copy', { bubbles: true, cancelable: true })
      event.clipboardData = {
        setData(type, value) {
          clipboard[type] = value
        }
      }
      day.dispatchEvent(event)

      expect(event.defaultPrevented).toBeTrue()
      expect(clipboard['text/plain']).toEqual('14.07.2026')
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should copy and clear all sections with Ctrl+X', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })

      const clipboard = {}
      const event = new Event('cut', { bubbles: true, cancelable: true })
      event.clipboardData = {
        setData(type, value) {
          clipboard[type] = value
        }
      }
      day.dispatchEvent(event)

      expect(clipboard['text/plain']).toEqual('14.07.2026')
      expect(dateInput.getDate()).toBeNull()
      expect(day.textContent).toEqual('DD')
    })

    it('should clear all sections with Backspace after select all', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day, month, year] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })
      pressKey(day, 'Backspace')

      expect(day.textContent).toEqual('DD')
      expect(month.textContent).toEqual('MM')
      expect(year.textContent).toEqual('YYYY')
      expect(dateInput.getDate()).toBeNull()
      expect(document.activeElement).toEqual(day)
    })

    it('should drop the selection of all sections when it clears them', () => {
      const cut = section => {
        const event = new Event('cut', { bubbles: true, cancelable: true })
        event.clipboardData = { setData() {} }
        section.dispatchEvent(event)
      }

      for (const clearAll of [day => pressKey(day, 'Backspace'), day => pressKey(day, 'Delete'), cut]) {
        const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
        const [day] = getSections(dateInput._element)

        day.focus()
        pressKey(day, 'a', { ctrlKey: true })
        clearAll(day)

        expect(dateInput.getDate()).toBeNull()
        expect(dateInput._element.classList.contains('form-date-time-all-selected')).toBeFalse()
        dateInput.dispose()
      }
    })

    it('should drop the selection of all sections when the focus leaves the field', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })
      day.blur()

      expect(dateInput._element.classList.contains('form-date-time-all-selected')).toBeFalse()
    })

    it('should copy a readonly value on cut without clearing it', () => {
      const dateInput = createDateInput({ readonly: true, date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)
      const clipboard = {}
      const event = new Event('cut', { bubbles: true, cancelable: true })
      event.clipboardData = {
        setData(type, value) {
          clipboard[type] = value
        }
      }

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })
      day.dispatchEvent(event)

      expect(clipboard['text/plain']).toEqual('14.07.2026')
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should clear all sections with Delete after select all', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day, month, year] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })
      pressKey(day, 'Delete')

      expect([day.textContent, month.textContent, year.textContent]).toEqual(['DD', 'MM', 'YYYY'])
      expect(dateInput.getDate()).toBeNull()
    })

    it('should leave Ctrl+C and Tab alone after select all', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)
      const copy = new KeyboardEvent('keydown', {
        key: 'c', ctrlKey: true, bubbles: true, cancelable: true
      })
      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })
      day.dispatchEvent(copy)
      day.dispatchEvent(tab)

      expect(copy.defaultPrevented).toBeFalse()
      expect(tab.defaultPrevented).toBeFalse()
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should type the second key after select all into the same section', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })
      pressKey(day, '2')
      pressKey(day, '5')

      expect(day.textContent).toEqual('25')
    })

    it('should restart typing from the first section after select all', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day, month, year] = getSections(dateInput._element)

      year.focus()
      pressKey(year, 'a', { ctrlKey: true })
      pressKey(year, '2')

      expect(day.textContent).toEqual('02')
      expect(month.textContent).toEqual('MM')
      expect(year.textContent).toEqual('YYYY')
    })

    it.each([
      ['dd.MM.yyyy', ['c', '.', ' ']],
      ['dd MMM yyyy', ['m']],
      ['MMM dd, yyyy', ['x', '/', ' ']],
      ['QQQ yyyy', ['5']]
    ])('should keep the value and its selection when the first section of %s does not take the character', (format, keys) => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14), format })
      const sections = [...getSections(dateInput._element)]
      const texts = sections.map(section => section.textContent)
      const change = vi.fn()
      dateInput._element.addEventListener('dateChange.coreui.date-input', change)

      sections[1].focus()
      pressKey(sections[1], 'a', { ctrlKey: true })

      for (const key of keys) {
        pressKey(sections[1], key)

        expect(sections.map(section => section.textContent)).toEqual(texts)
        expect(dateInput._element.classList.contains('form-date-time-all-selected')).toBeTrue()
        expect(document.activeElement).toBe(sections[1])
      }

      sections[1].dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, data: 'ç', inputType: 'insertText' }))

      expect(sections.map(section => section.textContent)).toEqual(texts)
      expect(change).not.toHaveBeenCalled()

      pressKey(sections[1], 'Backspace')

      expect(dateInput.getDate()).toBeNull()
      expect(change).toHaveBeenCalled()
    })

    it('should restart typing with a letter the first section takes after select all', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14), format: 'MMM dd, yyyy' })
      const [month, day, year] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })
      pressKey(day, 'm')

      expect([month, day, year].map(section => section.textContent)).toEqual(['Mar', 'DD', 'YYYY'])
    })

    it('should type a two-digit day after select all from another section', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day, , year] = getSections(dateInput._element)

      year.focus()
      pressKey(year, 'a', { ctrlKey: true })
      pressKey(year, '2')
      pressKey(day, '5')

      expect(day.textContent).toEqual('25')
    })
  })

  describe('paste', () => {
    it('should publish a pending digit when a paste it cannot read ends the entry', () => {
      const field = createDateInput({ date: new Date(2026, 4, 5), minDate: new Date(2026, 1, 1) })
      const [, month] = getSections(field._element)
      const paste = new Event('paste', { bubbles: true, cancelable: true })
      const log = []

      field._element.addEventListener('dateChange.coreui.date-input', event => log.push([event.date.getMonth(), event.error]))
      field._element.addEventListener('errorChange.coreui.date-input', event => log.push(event.error))
      paste.clipboardData = { getData: () => 'not a date' }
      month.focus()
      pressKey(month, '1')
      month.dispatchEvent(paste)

      expect(log).toEqual([[0, 'minDate'], 'minDate'])
      expect(field._element).toHaveClass('is-invalid')
    })

    const paste = (element, text) => {
      const event = new Event('paste', { bubbles: true, cancelable: true })
      event.clipboardData = { getData: () => text }
      element.dispatchEvent(event)
    }

    it('should fill all sections from a pasted date', () => {
      const dateInput = createDateInput()
      const [day] = getSections(dateInput._element)

      paste(day, '14.07.2026')

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should read a two-digit year pasted into a four-digit year as that year', () => {
      const dateInput = createDateInput()
      const [day, , year] = getSections(dateInput._element)

      paste(day, '15.06.26')

      expect(year.textContent).toEqual('0026')
      expect(dateInput.getDate()).toEqual(new Date('0026-06-15T00:00'))
    })

    it('should read a pasted ISO date whose year fits the day section in ISO order', () => {
      const dateInput = createDateInput()
      const [day, month, year] = getSections(dateInput._element)

      paste(day, '0026-06-15')

      expect([day.textContent, month.textContent, year.textContent]).toEqual(['15', '06', '0026'])
      expect(dateInput.getDate()).toEqual(new Date('0026-06-15T00:00'))
    })

    it('should read a pasted ISO date in a locale whose date has an extra part', () => {
      const dateInput = createDateInput({ locale: 'bg-BG' })
      const [day] = getSections(dateInput._element)

      paste(day, '2026-06-15')

      expect(dateInput.getDate()).toEqual(new Date(2026, 5, 15))
    })

    it('should keep a pasted date that does not exist', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day, month, year] = getSections(dateInput._element)

      year.focus()
      pressKey(year, '2')
      paste(year, '31.02.2026')

      expect([day.textContent, month.textContent, year.textContent, dateInput.getDate()]).toEqual(['31', '02', '2026', null])
    })

    it('should use inputDateParse when provided', () => {
      const dateInput = createDateInput({ inputDateParse: () => new Date(2026, 0, 2) })
      const [day] = getSections(dateInput._element)

      paste(day, 'anything')

      expect(dateInput.getDate()).toEqual(new Date(2026, 0, 2))
    })

    it('should call inputDateParse on the config', () => {
      const inputDateParse = vi.fn(() => new Date(2026, 0, 2))
      const dateInput = createDateInput({ inputDateParse })

      paste(getSections(dateInput._element)[0], 'anything')

      expect(inputDateParse.mock.contexts[0]).toBe(dateInput._config)
      expect(dateInput.getDate()).toEqual(new Date(2026, 0, 2))
    })

    it('should prefer inputDateParse over text the mask reads', () => {
      const dateInput = createDateInput({ inputDateParse: () => new Date(2026, 0, 2) })

      paste(getSections(dateInput._element)[0], '14.07.2026')

      expect(dateInput.getDate()).toEqual(new Date(2026, 0, 2))
    })

    it('should not fall back when inputDateParse finds nothing', () => {
      const dateInput = createDateInput({ inputDateParse: () => null })

      paste(getSections(dateInput._element)[0], '14.07.2026')

      expect(dateInput.getDate()).toBeNull()
    })

    it('should ignore unparsable text', () => {
      const dateInput = createDateInput()
      const [day] = getSections(dateInput._element)

      paste(day, 'not a date')

      expect(dateInput.getDate()).toBeNull()
    })
  })

  describe('an entry in a section', () => {
    it('should publish a pending digit when an arrow key or Delete changes the section', () => {
      for (const key of ['ArrowUp', 'Delete']) {
        const field = createDateInput({ date: new Date(2026, 4, 5) })
        const [, month] = getSections(field._element)
        const dates = []

        field._element.addEventListener('dateChange.coreui.date-input', event => dates.push(event.date))
        month.focus()
        pressKey(month, '1')

        expect(dates).toEqual([])

        pressKey(month, key)

        expect(dates).toEqual([key === 'Delete' ? null : new Date(2026, 1, 5)])
      }
    })

    it('should hold the drawn error of a pending digit also after a submit the field blocked', () => {
      fixtureEl.innerHTML = '<form data-coreui-validate><div></div><button>Send</button></form>'
      const field = new DateInput(fixtureEl.querySelector('div'), { date: new Date(2026, 0, 5), format: 'dd.MM.yyyy', minDate: new Date(2026, 1, 1) })
      const [, month] = getSections(field._element)

      fixtureEl.querySelector('button').click()
      month.focus()
      pressKey(month, 'ArrowUp')
      pressKey(month, '1')

      expect([field._element.classList.contains('is-invalid'), month.getAttribute('aria-invalid')]).toEqual([false, null])
    })

    const start = (config = {}) => {
      fixtureEl.innerHTML = '<form><div class="date-input"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(form.querySelector('.date-input'), { date: new Date(2026, 4, 5), format: 'dd.MM.yyyy', name: 'when', ...config })
      const log = []

      dateInput._element.addEventListener('dateChange.coreui.date-input', event => log.push(`date:${event.date.getMonth() + 1}`))
      dateInput._element.addEventListener('errorChange.coreui.date-input', event => log.push(`error:${event.error}`))
      getValueField(dateInput._element).addEventListener('input', () => log.push('input'))

      return { dateInput, form, log, month: getSections(dateInput._element)[1] }
    }

    it('should hold the events and the drawn error until the section is complete, while the value, the value field and the block follow every digit', () => {
      const { dateInput, form, log, month } = start({ maxDate: new Date(2026, 9, 31) })

      month.focus()
      pressKey(month, '1')

      expect(log).toEqual([])
      expect(dateInput.getDate()).toEqual(new Date(2026, 0, 5))
      expect(getValueField(dateInput._element).value).toEqual('05.01.2026')
      expect(form.checkValidity()).toBeTrue()

      pressKey(month, '1')

      expect(log).toEqual(['input', 'date:11', 'error:maxDate'])
      expect(dateInput._element).toHaveClass('is-invalid')
      expect(form.checkValidity()).toBeFalse()
    })

    it('should keep the entry through a validity check of the page', () => {
      const { dateInput, form, log, month } = start({ minDate: new Date(2026, 1, 1) })

      month.focus()
      pressKey(month, '1')

      expect(form.checkValidity()).toBeFalse()
      expect(log).toEqual([])

      pressKey(month, '1')

      expect(dateInput.getDate()).toEqual(new Date(2026, 10, 5))
      expect(log).toEqual(['input', 'date:11'])
      expect(form.checkValidity()).toBeTrue()
    })

    it('should end the entry when focus leaves the section', () => {
      const { log, month } = start()
      const [day] = getSections(month.parentElement)

      month.focus()
      pressKey(month, '1')
      day.focus()

      expect(log).toEqual(['input', 'date:1'])
    })
  })

  describe('validation', () => {
    const createInForm = (config = {}, formAttributes = 'data-coreui-validate') => {
      fixtureEl.innerHTML = `<form ${formAttributes}><div id="mydateinput"></div></form>`
      fixtureEl.querySelector('form').addEventListener('submit', event => event.preventDefault())
      return new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', ...config })
    }

    it('should take no state from invalid or valid', () => {
      const dateInput = createDateInput({ invalid: true, valid: true })

      expect([...dateInput._element.classList].filter(name => name.startsWith('is-'))).toEqual([])
    })

    it('should take no state from an aria-invalid the page writes on the element', () => {
      fixtureEl.innerHTML = '<div aria-invalid="true"></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', validationState: 'valid' })

      expect(dateInput._element.classList.contains('is-valid')).toBeTrue()
      expect([...getSections(dateInput._element)].map(section => section.hasAttribute('aria-invalid'))).toEqual([false, false, false])
      expect(dateInput._element.getAttribute('aria-invalid')).toEqual('true')
    })

    it('should not draw a field invalid on its own as valid', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 20), maxDate: new Date(2026, 6, 14), validationState: 'valid' })

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(dateInput._element.classList.contains('is-valid')).toBeFalse()
    })

    it('should take the state from validationState', () => {
      const states = [
        [{ validationState: 'invalid' }, 'is-invalid'],
        [{ validationState: 'valid' }, 'is-valid'],
        [{ validationState: 'warning' }, 'is-warning'],
        [{ validationState: '' }, null],
        [{ validationState: undefined }, null]
      ]

      for (const [config, className] of states) {
        const dateInput = createDateInput(config)
        const stateClasses = [...dateInput._element.classList].filter(name => name.startsWith('is-'))

        expect(stateClasses).toEqual(className ? [className] : [])
        expect([...getSections(dateInput._element)].map(section => section.getAttribute('aria-invalid'))).toEqual(Array.from({ length: 3 }, () => (className === 'is-invalid' ? 'true' : null)))
        dateInput.dispose()
      }
    })

    it('should describe the field with the message shown for it while the given state is invalid, and let a valid date submit', () => {
      fixtureEl.innerHTML = '<form><div class="date-input"></div><div class="invalid-feedback">Already booked.</div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { date: new Date(2026, 6, 14), format: 'dd.MM.yyyy', validationState: 'invalid' })
      const field = getValueField(fixtureEl)
      const { id } = fixtureEl.querySelector('.invalid-feedback')

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect([...getSections(dateInput._element)].every(section => section.getAttribute('aria-describedby') === id)).toBeTrue()
      expect(field.validity.customError).toBeFalse()
      expect(form.checkValidity()).toBeTrue()
    })

    it('should show a given invalid state on a disabled field without blocking the submit', () => {
      fixtureEl.innerHTML = '<form><div class="date-input"></div></form>'
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { disabled: true, format: 'dd.MM.yyyy', validationState: 'invalid' })

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(getValueField(fixtureEl).validity.valid).toBeTrue()
    })

    it('should leave a custom validity the page set on the value field alone', () => {
      fixtureEl.innerHTML = '<form><div class="date-input"></div></form>'
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy' })
      const field = getValueField(fixtureEl)

      field.setCustomValidity('Taken.')
      dateInput.setValidationState('invalid')
      dateInput.setValidationState(undefined)

      expect(field.validationMessage).toEqual('Taken.')
    })

    it('should draw a given valid state over a reported error, while the browser still blocks the submit', () => {
      const dateInput = createInForm({ required: true })
      const form = fixtureEl.querySelector('form')

      form.requestSubmit()

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()

      dateInput.setValidationState('valid')

      expect(dateInput._element.classList.contains('is-valid')).toBeTrue()
      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
      expect([...getSections(dateInput._element)].map(section => section.hasAttribute('aria-invalid'))).toEqual([false, false, false])
      expect(form.checkValidity()).toBeFalse()
    })

    it('should take a state the markup gives with a data attribute, and let a valid date submit', () => {
      fixtureEl.innerHTML = '<form><div data-coreui-validation-state="invalid"></div><div class="invalid-feedback">Already booked.</div></form>'
      const dateInput = new DateInput(fixtureEl.querySelector('form > div'), { date: new Date(2026, 6, 14), format: 'dd.MM.yyyy' })

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(getSections(dateInput._element)[0].getAttribute('aria-invalid')).toEqual('true')
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should keep a given state through changes made by code', () => {
      fixtureEl.innerHTML = '<div data-coreui-validation-state="invalid"></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { date: new Date(2026, 6, 14), format: 'dd.MM.yyyy' })

      dateInput.setDate(new Date(2026, 6, 15))
      dateInput.clear()
      dateInput.reset()
      dateInput.disable()
      dateInput.enable()

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
    })

    it.each([
      ['a typed digit', section => {
        section.focus()
        pressKey(section, '2')
      }],
      ['an arrow', section => {
        section.focus()
        pressKey(section, 'ArrowUp')
      }],
      ['Delete', section => {
        section.focus()
        pressKey(section, 'Delete')
      }],
      ['a paste', section => {
        const event = new Event('paste', { bubbles: true, cancelable: true })
        event.clipboardData = { getData: () => '20.07.2026' }
        section.dispatchEvent(event)
      }],
      ['Backspace over the whole selected field', section => {
        section.focus()
        pressKey(section, 'a', { ctrlKey: true })
        pressKey(section, 'Backspace')
      }]
    ])('should keep a state given in the markup or by the option on %s', (_, edit) => {
      for (const markup of ['<div data-coreui-validation-state="invalid"></div>', '<div></div>']) {
        fixtureEl.innerHTML = `<form>${markup}</form>`
        const dateInput = new DateInput(fixtureEl.querySelector('form > div'), { date: new Date(2026, 6, 14), format: 'dd.MM.yyyy', ...(markup.includes('validation-state') ? {} : { validationState: 'invalid' }) })

        edit(getSections(dateInput._element)[0])

        expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
        expect(fixtureEl.querySelector('form').checkValidity()).toBe(dateInput.getDate() !== null || [...getSections(dateInput._element)].every(section => section.classList.contains('form-date-time-section-empty')))
        dateInput.dispose()
      }
    })

    it('should keep a given state on a paste that inputDateParse reads', () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const dateInput = new DateInput(fixtureEl.querySelector('form > div'), {
        date: new Date(2026, 6, 14), format: 'dd.MM.yyyy', inputDateParse: () => new Date(2026, 6, 20), validationState: 'invalid'
      })
      const paste = new Event('paste', { bubbles: true, cancelable: true })
      paste.clipboardData = { getData: () => 'next Monday' }

      getSections(dateInput._element)[0].dispatchEvent(paste)

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 20))
      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should keep the given state through user actions that leave the date as it is', () => {
      fixtureEl.innerHTML = '<form><div data-coreui-validation-state="invalid"></div><div class="date-input"></div></form>'
      const dated = new DateInput(fixtureEl.querySelector('[data-coreui-validation-state]'), { date: new Date(2026, 6, 14), format: 'dd.MM.yyyy' })
      const empty = new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy', validationState: 'invalid' })
      const paste = new Event('paste', { bubbles: true, cancelable: true })
      paste.clipboardData = { getData: () => '14.07.2026' }

      getSections(dated._element)[0].dispatchEvent(paste)

      const [day] = getSections(empty._element)
      day.focus()
      pressKey(day, 'Delete')
      pressKey(day, 'a', { ctrlKey: true })
      pressKey(day, 'Backspace')

      expect(dated._element.classList.contains('is-invalid')).toBeTrue()
      expect(empty._element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should leave a state class of its own that the markup carried', () => {
      fixtureEl.innerHTML = '<div class="is-warning"></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', validationState: 'warning' })

      dateInput.setValidationState(null)

      expect(dateInput._element.classList.contains('is-warning')).toBeTrue()
    })

    it('should show what a native control shows after a submit with formnovalidate', () => {
      fixtureEl.innerHTML = '<form data-coreui-validate><input class="form-control" required><div class="date-input"></div><button type="submit" formnovalidate>Send</button></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy', required: true })

      form.addEventListener('submit', event => event.preventDefault())
      form.querySelector('button').click()

      expect(fixtureEl.querySelector('input').matches(':user-invalid')).toBeTrue()
      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should leave the value field valid at the change events under a given state, and keep a state the page sets in them', () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const element = fixtureEl.querySelector('form > div')
      const dateInput = new DateInput(element, { date: new Date(2026, 6, 14), format: 'dd.MM.yyyy', validationState: 'invalid' })
      const seen = []

      for (const type of ['input', 'change']) {
        document.addEventListener(type, event => seen.push(event.target.validity.valid), { capture: true, once: true })
      }

      element.addEventListener('dateChange.coreui.date-input', () => dateInput.setValidationState('warning'))
      getSections(element)[0].focus()
      pressKey(getSections(element)[0], 'ArrowUp')

      expect(seen).toEqual([true, true])
      expect(element.classList.contains('is-warning')).toBeTrue()
    })

    it('should leave a state class the markup carried through a change of the user and dispose', () => {
      fixtureEl.innerHTML = '<div class="is-invalid my-own"></div>'
      const element = fixtureEl.querySelector('div')
      const dateInput = new DateInput(element, { date: new Date(2026, 6, 14), format: 'dd.MM.yyyy' })

      getSections(element)[0].focus()
      pressKey(getSections(element)[0], 'ArrowUp')
      dateInput.dispose()

      expect(element.classList.contains('is-invalid')).toBeTrue()
      expect(element.classList.contains('my-own')).toBeTrue()
    })

    it('should change the state through setValidationState without rebuilding the field, and drop the state the markup gave', () => {
      fixtureEl.innerHTML = '<div data-coreui-validation-state="invalid"></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { date: new Date(2026, 6, 14), format: 'dd.MM.yyyy' })
      const [day] = getSections(dateInput._element)

      dateInput.setValidationState('valid')

      expect(getSections(dateInput._element)[0]).toBe(day)
      expect(dateInput._element.classList.contains('is-valid')).toBeTrue()
      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()

      dateInput.setValidationState(undefined)

      expect([...dateInput._element.classList].filter(name => name.startsWith('is-'))).toEqual([])
    })

    it('should keep one value field for its whole life, with what the page and the browser recorded on it', () => {
      const dateInput = createInForm({ required: true }, 'data-coreui-validate novalidate')
      const field = getValueField(dateInput._element)

      fixtureEl.querySelector('form').requestSubmit()

      expect(field.matches(':user-invalid')).toBeTrue()

      field.setCustomValidity('Pick a weekday.')
      dateInput.disable()
      dateInput.enable()

      expect(getValueField(dateInput._element)).toBe(field)
      expect(field.matches(':user-invalid')).toBeTrue()
      expect(field.validationMessage).toEqual('Pick a weekday.')
      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should keep a given state through a native form reset', async () => {
      fixtureEl.innerHTML = '<form><div data-coreui-validation-state="invalid"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('form > div'), { date: new Date(2026, 6, 14), format: 'dd.MM.yyyy' })

      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(form.checkValidity()).toBeTrue()
    })

    it.each([['in a reset listener', true], ['in the same task', false]])('should keep a state the page gives after a native reset started, %s', async (_, inListener) => {
      fixtureEl.innerHTML = '<form><div data-coreui-validation-state="valid"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('form > div'), { date: new Date(2026, 6, 14), format: 'dd.MM.yyyy' })

      if (inListener) {
        form.addEventListener('reset', () => dateInput.setValidationState('invalid'))
        form.reset()
      } else {
        form.reset()
        dateInput.setValidationState('invalid')
      }

      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(getSections(dateInput._element)[0].getAttribute('aria-invalid')).toEqual('true')
    })

    it('should keep the form plugin off its value field and show what it reports on the field', () => {
      fixtureEl.innerHTML = '<form data-coreui-validate novalidate><div class="date-input"></div></form>'
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy', required: true })
      const field = getValueField(dateInput._element)

      Form.getOrCreateInstance(fixtureEl.querySelector('form')).validate()

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(field.classList.contains('is-invalid')).toBeFalse()
      expect(field.hasAttribute('aria-invalid')).toBeFalse()
    })

    it('should show what a native control shows when the page takes the result over in validate.coreui.form', () => {
      fixtureEl.innerHTML = '<form data-coreui-validate novalidate><input class="form-control" required><div class="date-input"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy', required: true })
      const reported = vi.fn()

      form.addEventListener('validate.coreui.form', event => event.preventDefault())
      form.addEventListener('submit', event => event.preventDefault())
      form.addEventListener('invalid', reported, true)
      Form.getOrCreateInstance(form)
      form.requestSubmit()

      expect(reported).not.toHaveBeenCalled()
      expect(fixtureEl.querySelector('input').matches(':user-invalid')).toBeTrue()
      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should mark a required empty field as invalid when a submit reports it', () => {
      const dateInput = createInForm({ required: true })

      fixtureEl.querySelector('form').requestSubmit()

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should not mark a field on a submit event no validation ran for', async () => {
      const dateInput = createInForm({ required: true })

      fixtureEl.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      await Promise.resolve()

      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
    })

    it('should expose the invalid state on every section, never on the group, and drop it once the date is valid', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 20), maxDate: new Date(2026, 6, 14) })
      const invalid = () => [...getSections(dateInput._element)].map(element => element.getAttribute('aria-invalid'))

      expect(invalid()).toEqual(['true', 'true', 'true'])
      expect(dateInput._element.hasAttribute('aria-invalid')).toBeFalse()

      dateInput.setDate(new Date(2026, 6, 10))

      expect(invalid()).toEqual([null, null, null])
    })

    it('should expose the invalid state of a required empty field when a submit reports it', () => {
      const dateInput = createInForm({ required: true })

      fixtureEl.querySelector('form').requestSubmit()

      expect([...getSections(dateInput._element)].map(section => section.getAttribute('aria-invalid'))).toEqual(['true', 'true', 'true'])
    })

    it('should leave an aria-invalid the page set on the element alone, through an invalid date and dispose', () => {
      fixtureEl.innerHTML = '<div aria-invalid="grammar"></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { date: new Date(2026, 6, 10), format: 'dd.MM.yyyy', maxDate: new Date(2026, 6, 14) })
      const element = dateInput._element
      const invalid = () => [element, ...getSections(element)].map(item => item.getAttribute('aria-invalid'))

      expect(invalid()).toEqual(['grammar', null, null, null])

      dateInput.setDate(new Date(2026, 6, 20))

      expect(invalid()).toEqual(['grammar', 'true', 'true', 'true'])

      dateInput.dispose()

      expect(element.getAttribute('aria-invalid')).toEqual('grammar')
    })

    it('should leave no aria-invalid of its own on the element after dispose', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 20), maxDate: new Date(2026, 6, 14) })
      const element = dateInput._element

      dateInput.dispose()

      expect(element.hasAttribute('aria-invalid')).toBeFalse()
    })

    it.each([{ disabled: true }, { readonly: true }])('should not flag an empty required field as missing on submit when %o', config => {
      const dateInput = createInForm({ required: true, ...config })

      fixtureEl.querySelector('form').requestSubmit()

      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
      expect([...getSections(dateInput._element)].map(section => section.getAttribute('aria-invalid'))).toEqual([null, null, null])
    })

    it('should keep a required empty field invalid after submit until it holds a date', () => {
      const dateInput = createInForm({ required: true })
      const [day, month, year] = getSections(dateInput._element)
      const invalid = () => [...getSections(dateInput._element)].map(item => item.getAttribute('aria-invalid'))

      fixtureEl.querySelector('form').requestSubmit()
      day.focus()
      day.blur()

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(invalid()).toEqual(['true', 'true', 'true'])

      day.focus()
      pressKey(day, '1')
      pressKey(day, '4')
      pressKey(month, '0')
      pressKey(month, '7')
      for (const digit of '2026') {
        pressKey(year, digit)
      }

      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
      expect(invalid()).toEqual([null, null, null])
    })

    it('should describe the first section with the field description, and every section while the field is invalid', () => {
      fixtureEl.innerHTML = '<div aria-describedby="help"></div><div id="help">Pick a date before 15.07.2026</div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { date: new Date(2026, 6, 10), format: 'dd.MM.yyyy', maxDate: new Date(2026, 6, 14) })
      const describedBy = () => [...getSections(dateInput._element)].map(section => section.getAttribute('aria-describedby'))

      expect(describedBy()).toEqual(['help', null, null])

      dateInput.setDate(new Date(2026, 6, 20))

      expect(describedBy()).toEqual(['help', 'help', 'help'])

      dateInput.setDate(new Date(2026, 6, 10))

      expect(describedBy()).toEqual(['help', null, null])
    })

    it('should keep the description on the field and lend it to the first section while the field is valid', () => {
      fixtureEl.innerHTML = '<div aria-describedby="help"></div><div id="help">Pick a date</div>'
      const element = fixtureEl.querySelector('div')
      const dateInput = new DateInput(element, { date: new Date(2026, 6, 10), format: 'dd.MM.yyyy' })

      expect(element.getAttribute('aria-describedby')).toEqual('help')
      expect([...getSections(element)].map(section => section.getAttribute('aria-describedby'))).toEqual(['help', null, null])

      dateInput.dispose()

      expect(element.getAttribute('aria-describedby')).toEqual('help')
    })

    it('should describe only the first section of a field the page marks with aria-invalid alone', () => {
      fixtureEl.innerHTML = '<div aria-describedby="help" aria-invalid="true"></div><div id="help">Pick a date</div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy' })

      expect([...getSections(dateInput._element)].map(section => section.getAttribute('aria-describedby'))).toEqual(['help', null, null])
    })

    it('should describe every section with the message shown under the field while it is invalid', () => {
      fixtureEl.innerHTML = '<div class="form-field"><div aria-describedby="help"></div><div id="help">Pick a date before 15.07.2026</div><div class="invalid-feedback">Too late</div></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('[aria-describedby]'), { date: new Date(2026, 6, 10), format: 'dd.MM.yyyy', maxDate: new Date(2026, 6, 14) })
      const feedback = fixtureEl.querySelector('.invalid-feedback')
      const describedBy = () => [...getSections(dateInput._element)].map(section => section.getAttribute('aria-describedby'))

      expect(describedBy()).toEqual(['help', null, null])

      dateInput.setDate(new Date(2026, 6, 20))

      expect(describedBy()).toEqual(Array.from({ length: 3 }, () => `help ${feedback.id}`))

      dateInput.setDate(new Date(2026, 6, 10))

      expect(describedBy()).toEqual(['help', null, null])
    })

    it('should describe the sections with a message the page adds on errorChange', () => {
      fixtureEl.innerHTML = '<div class="form-field"><div class="date-input"></div></div>'
      const element = fixtureEl.querySelector('.date-input')
      const dateInput = new DateInput(element, { date: new Date(2026, 6, 10), format: 'dd.MM.yyyy', maxDate: new Date(2026, 6, 14) })

      element.addEventListener('errorChange.coreui.date-input', event => {
        fixtureEl.querySelector('.invalid-feedback')?.remove()

        if (event.error) {
          element.insertAdjacentHTML('afterend', '<div id="late" class="invalid-feedback">Too late</div>')
        }
      })
      dateInput.setDate(new Date(2026, 6, 20))

      expect([...getSections(element)].map(section => section.getAttribute('aria-describedby'))).toEqual(['late', 'late', 'late'])
    })

    it('should describe the sections only with the message the page shows for the error', () => {
      fixtureEl.innerHTML = '<div class="form-field"><div class="date-input"></div><div id="early" class="invalid-feedback" hidden>Too early</div><div id="late" class="invalid-feedback" hidden>Too late</div></div>'
      const element = fixtureEl.querySelector('.date-input')
      const dateInput = new DateInput(element, {
        date: new Date(2026, 6, 10), format: 'dd.MM.yyyy', maxDate: new Date(2026, 6, 14), minDate: new Date(2026, 6, 1)
      })

      element.addEventListener('errorChange.coreui.date-input', event => {
        fixtureEl.querySelector('#early').hidden = event.error !== 'minDate'
        fixtureEl.querySelector('#late').hidden = event.error !== 'maxDate'
      })
      dateInput.setDate(new Date(2026, 6, 20))

      expect([...getSections(element)].map(section => section.getAttribute('aria-describedby'))).toEqual(['late', 'late', 'late'])
    })

    it('should not repeat a message the page already describes the field with', () => {
      fixtureEl.innerHTML = '<div aria-describedby="late"></div><div id="late" class="invalid-feedback">Too late</div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', validationState: 'invalid' })

      expect([...getSections(dateInput._element)].map(section => section.getAttribute('aria-describedby'))).toEqual(['late', 'late', 'late'])
    })

    it('should describe the sections with the message named in data-coreui-invalid-feedback', () => {
      fixtureEl.innerHTML = '<div data-coreui-invalid-feedback="late"></div><div class="invalid-feedback">Sibling</div><p id="late">Too late</p>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', validationState: 'invalid' })

      expect([...getSections(dateInput._element)].map(section => section.getAttribute('aria-describedby'))).toEqual(['late', 'late', 'late'])
    })

    it('should not describe the sections of a field without a description', () => {
      const dateInput = createDateInput({ validationState: 'invalid' })

      expect([...getSections(dateInput._element)].map(section => section.hasAttribute('aria-describedby'))).toEqual([false, false, false])
    })

    it('should mark each section as required, not the group', () => {
      const dateInput = createDateInput({ required: true })

      expect([...getSections(dateInput._element)].map(section => section.getAttribute('aria-required'))).toEqual(['true', 'true', 'true'])
      expect(dateInput._element.hasAttribute('aria-required')).toBeFalse()
    })

    it('should mark a filled field as valid on submit of a form opted into valid styling', () => {
      const dateInput = createInForm({ required: true, date: new Date(2026, 6, 14) }, 'data-coreui-validate="valid"')

      fixtureEl.querySelector('form').requestSubmit()

      expect(dateInput._element.classList.contains('is-valid')).toBeTrue()
      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
    })

    it('should keep the valid state while the value it judged holds', () => {
      const dateInput = createInForm({ required: true, date: new Date(2026, 6, 14) }, 'data-coreui-validate="valid"')

      fixtureEl.querySelector('form').requestSubmit()
      dateInput.setDate(new Date(2026, 6, 15))

      expect(dateInput._element.classList.contains('is-valid')).toBeTrue()
    })

    it('should drop the valid state once the field is emptied', () => {
      const dateInput = createInForm({ required: true, date: new Date(2026, 6, 14) }, 'data-coreui-validate="valid"')

      fixtureEl.querySelector('form').requestSubmit()
      dateInput.clear()

      expect(dateInput._element.classList.contains('is-valid')).toBeFalse()
    })

    it('should not mark a filled field as valid when the form does not opt into valid styling', () => {
      const dateInput = createInForm({ required: true, date: new Date(2026, 6, 14) })

      fixtureEl.querySelector('form').requestSubmit()

      expect(dateInput._element.classList.contains('is-valid')).toBeFalse()
      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
    })

    it('should apply the state even when data-coreui-validate is added during the same submit', () => {
      fixtureEl.innerHTML = '<form novalidate><div id="mydateinput"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', required: true })
      form.addEventListener('submit', event => {
        event.preventDefault()
        form.setAttribute('data-coreui-validate', '')
      })

      form.requestSubmit()

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should not touch validation classes when the form is not validated yet', () => {
      fixtureEl.innerHTML = '<form novalidate><div id="mydateinput"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', required: true })
      form.addEventListener('submit', event => event.preventDefault())

      form.requestSubmit()

      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
      expect(dateInput._element.classList.contains('is-valid')).toBeFalse()
    })

    it('should stop listening to the form on dispose', () => {
      const dateInput = createInForm({ required: true })
      const element = dateInput._element

      dateInput.dispose()
      fixtureEl.querySelector('form').requestSubmit()

      expect(element.classList.contains('is-invalid')).toBeFalse()
    })

    it('should mark the field once after re-initialization', () => {
      const element = createInForm({ required: true })._element
      new DateInput(element, { format: 'dd.MM.yyyy', required: true }) // eslint-disable-line no-new
      const add = spyOn(element.classList, 'add').and.callThrough()

      fixtureEl.querySelector('form').requestSubmit()

      expect(add.calls.allArgs()).toEqual([['is-invalid']])
      expect(element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should keep following another field in the same form', () => {
      fixtureEl.innerHTML = '<form data-coreui-validate><div id="first"></div><div id="second"></div></form>'
      const first = new DateInput(fixtureEl.querySelector('#first'), { format: 'dd.MM.yyyy', required: true })
      const second = new DateInput(fixtureEl.querySelector('#second'), { format: 'dd.MM.yyyy', required: true })

      first.dispose()
      fixtureEl.querySelector('form').requestSubmit()

      expect(second._element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should emit errorChange with a reason when validation state changes', () => {
      const dateInput = createDateInput({
        date: new Date(2026, 6, 14),
        minDate: new Date(2026, 6, 10),
        maxDate: new Date(2026, 6, 14)
      })
      const spy = jasmine.createSpy('errorChange')
      dateInput._element.addEventListener('errorChange.coreui.date-input', spy)
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'ArrowUp')
      expect(spy.calls.mostRecent().args[0].error).toEqual('maxDate')

      pressKey(day, 'ArrowDown')
      expect(spy.calls.mostRecent().args[0].error).toBeNull()

      pressKey(day, 'Delete')
      expect(spy.calls.mostRecent().args[0].error).toEqual('incomplete')

      expect(spy).toHaveBeenCalledTimes(3)
    })

    it('should report the date with its error before the error it changes from the keyboard, and only the error from setDate', () => {
      const max = new Date(2026, 6, 14)
      const dateInput = createDateInput({ date: max, maxDate: max })
      const [day] = getSections(dateInput._element)
      const log = []

      dateInput._element.addEventListener('dateChange.coreui.date-input', event => log.push(`date:${event.date?.getDate() ?? null}:${event.error}`))
      dateInput._element.addEventListener('errorChange.coreui.date-input', event => log.push(`error:${event.error}`))
      day.focus()
      pressKey(day, 'ArrowUp')
      pressKey(day, 'ArrowDown')
      dateInput.setDate(new Date(2026, 6, 20))

      expect(log).toEqual(['date:15:maxDate', 'error:maxDate', 'date:14:null', 'error:null', 'error:maxDate'])
    })

    it('should keep a date an errorChange listener sets', () => {
      const max = new Date(2026, 6, 14)
      const dateInput = createDateInput({ date: max, maxDate: max })
      const [day] = getSections(dateInput._element)

      dateInput._element.addEventListener('errorChange.coreui.date-input', event => {
        if (event.error === 'maxDate') {
          dateInput.setDate(max)
        }
      })
      day.focus()
      pressKey(day, 'ArrowUp')

      expect(dateInput.getDate()).toEqual(max)
      expect(getSections(dateInput._element)[0].textContent).toEqual('14')
      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
    })

    it('should announce an error once, after the date, when a dateChange listener sets another refused date', () => {
      const max = new Date(2026, 6, 14)
      const dateInput = createDateInput({ date: max, maxDate: max })
      const [day] = getSections(dateInput._element)
      const log = []

      dateInput._element.addEventListener('errorChange.coreui.date-input', event => log.push(`error:${event.error}`))
      dateInput._element.addEventListener('dateChange.coreui.date-input', event => {
        log.push(`date:${event.date.getDate()}`)

        if (event.error === 'maxDate') {
          dateInput.setDate(new Date(2026, 6, 20))
        }
      })
      day.focus()
      pressKey(day, 'ArrowUp')

      expect(log).toEqual(['date:15', 'error:maxDate'])
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 20))
      expect(getSections(dateInput._element)[0].textContent).toEqual('20')
    })

    it('should report only the date a native input listener sets while a change is committed', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)
      const dates = []

      dateInput._element.addEventListener('dateChange.coreui.date-input', event => dates.push(event.date.getDate()))
      getValueField(dateInput._element).addEventListener('input', () => {
        dateInput.setDate(new Date(2026, 6, 3))
      }, { once: true })
      day.focus()
      pressKey(day, 'ArrowUp')

      expect(dates).toEqual([3])
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 3))
      expect(getSections(dateInput._element)[0].textContent).toEqual('03')
    })

    it('should report minDate and mark the field invalid for a date before year 1', () => {
      fixtureEl.innerHTML = '<div id="mydateinput"></div>'
      const element = fixtureEl.querySelector('div')
      const errors = []
      element.addEventListener('errorChange.coreui.date-input', event => errors.push(event.error))
      const dateInput = new DateInput(element, { date: new Date('0000-06-15T00:00'), format: 'dd.MM.yyyy' })

      expect(errors).toEqual(['minDate'])
      expect(element.classList.contains('is-invalid')).toBeTrue()
      expect(getSections(element)[0].getAttribute('aria-invalid')).toEqual('true')
      expect(dateInput.getDate()).toBeNull()

      const [day] = getSections(element)
      day.focus()
      day.blur()

      expect(dateInput.getDate().getFullYear()).toBe(1)
      expect(errors.at(-1)).toBeNull()
      expect(element.classList.contains('is-invalid')).toBeFalse()
    })

    it('should answer whether a date would pass validation', () => {
      const dateInput = createDateInput({
        disabledDates: [new Date(2026, 6, 15)],
        maxDate: new Date(2026, 6, 20),
        minDate: new Date(2026, 6, 10)
      })

      expect(dateInput.isDateSelectable(new Date(2026, 6, 14))).toBeTrue()
      expect(dateInput.isDateSelectable(new Date(2026, 6, 15))).toBeFalse()
      expect(dateInput.isDateSelectable(new Date(2026, 6, 21))).toBeFalse()
      expect(dateInput.isDateSelectable(new Date(2026, 6, 9))).toBeFalse()
      expect(dateInput.isDateSelectable(null)).toBeFalse()
      expect(dateInput.isDateSelectable(new Date('invalid'))).toBeFalse()
    })

    it('should check a month field against the bounds and the disabled dates as a whole month', () => {
      const limited = createDateInput({ format: 'MM/yyyy', minDate: new Date(2026, 9, 15) })

      expect(limited.isDateSelectable(new Date(2026, 9, 1))).toBeTrue()
      expect(limited.isDateSelectable(new Date(2026, 8, 30))).toBeFalse()

      const weekends = createDateInput({ disabledDates: date => date.getDay() === 0 || date.getDay() === 6, format: 'MM/yyyy' })

      expect(weekends.isDateSelectable(new Date(2026, 10, 1))).toBeTrue()

      const leftDisabled = createDateInput({ disabledDates: [[new Date(2026, 9, 15), new Date(2026, 9, 31)]], format: 'MM/yyyy', minDate: new Date(2026, 9, 15) })

      expect(leftDisabled.isDateSelectable(new Date(2026, 9, 1))).toBeFalse()
      expect(createDateInput({ disabledDates: () => true, format: 'MM/yyyy' }).isDateSelectable(new Date(2026, 9, 1))).toBeFalse()
    })

    it('should normalize the checked date through the mask', () => {
      const dateInput = createDateInput({ maxDate: new Date(2026, 6, 14) })

      expect(dateInput.isDateSelectable(new Date(2026, 6, 14, 15, 30))).toBeTrue()
    })

    it('should validate a date set through the constructor', () => {
      const dateInput = createDateInput({
        date: new Date(2026, 6, 20),
        maxDate: new Date(2026, 6, 14)
      })

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 20))
    })

    it('should validate a date set through update() like a typed one', () => {
      const dateInput = createDateInput({ maxDate: new Date(2026, 6, 14) })
      const changeSpy = jasmine.createSpy('dateChange')
      const errorSpy = jasmine.createSpy('errorChange')
      dateInput._element.addEventListener('dateChange.coreui.date-input', changeSpy)
      dateInput._element.addEventListener('errorChange.coreui.date-input', errorSpy)

      dateInput.setDate(new Date(2026, 6, 20))

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 20))
      expect(errorSpy.calls.mostRecent().args[0].error).toEqual('maxDate')
      expect(changeSpy).not.toHaveBeenCalled()
    })

    it('should clear the invalid state when setDate sets a date back in range, without dateChange', () => {
      const dateInput = createDateInput({
        date: new Date(2026, 6, 20),
        maxDate: new Date(2026, 6, 14)
      })
      const changeSpy = jasmine.createSpy('dateChange')
      dateInput._element.addEventListener('dateChange.coreui.date-input', changeSpy)

      dateInput.setDate(new Date(2026, 6, 10))

      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 10))
      expect(changeSpy).not.toHaveBeenCalled()
    })

    it('should report disabled dates through errorChange', () => {
      const dateInput = createDateInput({
        date: new Date(2026, 6, 14),
        disabledDates: [new Date(2026, 6, 15)]
      })
      const spy = jasmine.createSpy('errorChange')
      dateInput._element.addEventListener('errorChange.coreui.date-input', spy)
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'ArrowUp')

      expect(spy.calls.mostRecent().args[0].error).toEqual('disabledDate')
    })

    it('should step a two-digit year over the turn of the century', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14), format: 'MM/dd/yy' })
      const year = getSections(dateInput._element)[2]
      const read = () => [year.textContent, year.getAttribute('aria-valuenow'), dateInput.getDate().getFullYear()]

      year.focus()
      pressKey(year, '9')
      pressKey(year, '9')
      pressKey(year, 'ArrowUp')
      expect(read()).toEqual(['00', '2000', 2000])

      pressKey(year, 'ArrowDown')
      expect(read()).toEqual(['99', '1999', 1999])
    })

    it('should keep a typed hour the clocks skip, report it as invalidDate and take the next one', async () => {
      await cdp().send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Warsaw' })
      onTestFinished(() => cdp().send('Emulation.setTimezoneOverride', { timezoneId: '' }))

      const dateInput = createDateInput({ date: new Date(2026, 2, 29, 1, 30), format: 'MM/dd/yyyy HH:mm', name: 'when' })
      const hour = getSections(dateInput._element)[3]
      const field = dateInput._element.querySelector('[name="when"]')
      const seen = []
      const read = () => [hour.textContent, field.value, dateInput.getDate()]

      dateInput._element.addEventListener('dateChange.coreui.date-input', event => seen.push([event.date, event.error]))
      hour.focus()
      pressKey(hour, 'ArrowUp')
      expect(read()).toEqual(['02', '', null])

      pressKey(hour, 'ArrowUp')
      expect(read()).toEqual(['03', '03/29/2026 03:30', new Date(2026, 2, 29, 3, 30)])
      expect(seen).toEqual([[null, 'invalidDate'], [new Date(2026, 2, 29, 3, 30), null]])

      pressKey(hour, 'ArrowDown')
      pressKey(hour, 'ArrowDown')
      expect(read()).toEqual(['01', '03/29/2026 01:30', new Date(2026, 2, 29, 1, 30)])
    })

    it('should report a date that does not exist as invalidDate, with dateChange only when the date changes', () => {
      const dateInput = createDateInput({ format: 'MM/dd/yyyy' })
      const host = dateInput._element
      const seen = []

      for (const type of ['dateChange', 'errorChange']) {
        host.addEventListener(`${type}.coreui.date-input`, event => seen.push([type, event.date?.getDate(), event.error]))
      }

      const type = keys => {
        for (const key of keys) {
          pressKey(document.activeElement, key)
        }
      }

      getSections(host)[0].focus()
      type('04312026')

      expect([seen, host.classList.contains('is-invalid')]).toEqual([[['errorChange', undefined, 'incomplete'], ['errorChange', undefined, 'invalidDate']], true])

      seen.length = 0
      getSections(host)[1].focus()
      type('30')

      expect([seen, host.classList.contains('is-invalid')]).toEqual([[['dateChange', 30, null], ['errorChange', undefined, null]], false])

      seen.length = 0
      getSections(host)[1].focus()
      type('31')

      expect(seen).toEqual([['dateChange', undefined, 'invalidDate'], ['errorChange', undefined, 'invalidDate']])
      expect(getValueField(host.parentElement).value).toEqual('')
    })

    it('should call an entry with an empty section incomplete, also with a day no month of it has', () => {
      const dateInput = createDateInput({ format: 'MM/dd/yyyy' })
      const spy = jasmine.createSpy('errorChange')

      dateInput._element.addEventListener('errorChange.coreui.date-input', spy)
      getSections(dateInput._element)[0].focus()

      for (const digit of '0431') {
        pressKey(document.activeElement, digit)
      }

      document.activeElement.blur()

      expect(spy.calls.allArgs().map(([event]) => event.error)).toEqual(['incomplete'])
      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
    })

    it('should mark dates outside min and max as invalid', () => {
      const dateInput = createDateInput({
        date: new Date(2026, 6, 14),
        minDate: new Date(2026, 6, 1),
        maxDate: new Date(2026, 6, 14)
      })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'ArrowUp')

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 15))
    })
  })

  describe('disabled', () => {
    it('should not create editable or tabbable sections', () => {
      const dateInput = createDateInput({ disabled: true })
      const [day] = getSections(dateInput._element)

      expect(dateInput._element.classList.contains('disabled')).toBeTrue()
      expect(day.isContentEditable).toBeFalse()
      expect(day.tabIndex).toBe(-1)
      expect(day.getAttribute('aria-disabled')).toEqual('true')
      expect(getValueField(dateInput._element).disabled).toBeTrue()
    })

    it('should leave the focus where it is when a label of a disabled field is clicked', () => {
      fixtureEl.innerHTML = '<label for="due" class="form-label">Due</label><div class="date-input" id="due"></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { disabled: true, format: 'dd.MM.yyyy' })

      fixtureEl.querySelector('label').click()

      expect(document.activeElement).toEqual(document.body)
      expect(getSections(dateInput._element)[0].tabIndex).toEqual(-1)
    })

    it('should leave the focus where it is when a label of a field in a disabled fieldset is clicked', () => {
      fixtureEl.innerHTML = '<fieldset disabled><label for="due">Due</label><div class="date-input" id="due"></div></fieldset>'
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), { format: 'dd.MM.yyyy' })

      fixtureEl.querySelector('label').click()

      expect(document.activeElement).toEqual(document.body)
      dateInput.dispose()
    })

    it('should mark readonly sections read-only and keep them focusable', () => {
      const dateInput = createDateInput({ readonly: true })
      const [day] = getSections(dateInput._element)

      expect(day.isContentEditable).toBeTrue()
      expect(day.tabIndex).toBe(0)
      expect(day.getAttribute('aria-readonly')).toEqual('true')
      expect(day.hasAttribute('aria-disabled')).toBeFalse()
    })

    it('should ignore beforeinput typing when readonly', () => {
      const dateInput = createDateInput({ readonly: true })
      const [day] = getSections(dateInput._element)
      const event = new InputEvent('beforeinput', {
        inputType: 'insertText', data: '4', bubbles: true, cancelable: true
      })

      day.dispatchEvent(event)

      expect(event.defaultPrevented).toBeTrue()
      expect(day.textContent).toEqual('DD')
    })

    it('should ignore keyboard edits when readonly', () => {
      const dateInput = createDateInput({ readonly: true })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '4')
      pressKey(day, 'ArrowUp')

      expect(day.textContent).toEqual('DD')
    })
  })

  describe('fieldset', () => {
    const createInFieldset = (fieldsetAttributes = '', config = {}) => {
      fixtureEl.innerHTML = `<form><fieldset ${fieldsetAttributes}><div id="mydateinput"></div></fieldset></form>`
      return new DateInput(fixtureEl.querySelector('#mydateinput'), {
        date: '2026-03-04', format: 'dd.MM.yyyy', name: 'due', ...config
      })
    }

    const expectDisabled = (dateInput, disabled) => {
      const [day] = getSections(dateInput._element)

      expect(dateInput._element.classList.contains('disabled')).toBe(disabled)
      expect(day.isContentEditable).toBe(!disabled)
      expect(day.tabIndex).toBe(disabled ? -1 : 0)
      expect(day.getAttribute('aria-disabled')).toEqual(disabled ? 'true' : null)
    }

    it('should start disabled inside a disabled fieldset without disabling its value field', () => {
      const dateInput = createInFieldset('disabled')

      expectDisabled(dateInput, true)
      expect(getValueField(dateInput._element).hasAttribute('disabled')).toBeFalse()
      expect(new FormData(fixtureEl.querySelector('form')).has('due')).toBeFalse()
    })

    it('should not autofocus inside a disabled fieldset', () => {
      createInFieldset('disabled', { autofocus: true })

      expect(document.activeElement).toEqual(document.body)
    })

    it('should stay enabled inside the first legend of a disabled fieldset', () => {
      fixtureEl.innerHTML = '<fieldset disabled><legend><div id="mydateinput"></div></legend></fieldset>'
      const dateInput = new DateInput(fixtureEl.querySelector('#mydateinput'), { format: 'dd.MM.yyyy' })

      expectDisabled(dateInput, false)
    })

    it('should follow a toggle of the fieldset and keep submitting after it is enabled again', () => {
      const dateInput = createInFieldset()
      const fieldset = fixtureEl.querySelector('fieldset')

      fieldset.disabled = true
      expectDisabled(dateInput, true)

      fieldset.disabled = false
      expectDisabled(dateInput, false)
      expect(getValueField(dateInput._element).hasAttribute('disabled')).toBeFalse()
      expect(new FormData(fixtureEl.querySelector('form')).get('due')).toEqual('04.03.2026')
    })

    it('should follow a move into a disabled fieldset', () => {
      fixtureEl.innerHTML = '<fieldset disabled></fieldset><div id="mydateinput"></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('#mydateinput'), { format: 'dd.MM.yyyy' })

      fixtureEl.querySelector('fieldset').append(dateInput._element)

      expectDisabled(dateInput, true)
    })

    it('should blur the focused section after the task that disables the fieldset', async () => {
      const dateInput = createInFieldset()
      const [day] = getSections(dateInput._element)

      day.focus()
      fixtureEl.querySelector('fieldset').disabled = true

      expect(day.tabIndex).toBe(-1)
      await Promise.resolve()
      expect(document.activeElement).not.toEqual(day)
    })

    it('should keep the focus and the tab stop when the fieldset is disabled and enabled in one task', async () => {
      const dateInput = createInFieldset()
      const fieldset = fixtureEl.querySelector('fieldset')
      const sections = [...getSections(dateInput._element)]

      sections[1].focus()
      fieldset.disabled = true
      fieldset.disabled = false
      await Promise.resolve()

      expect(document.activeElement).toEqual(sections[1])
      expect(sections.map(section => section.tabIndex)).toEqual([-1, 0, -1])
    })

    it('should list its watcher in form.elements and leave it out of the submitted data', () => {
      createInFieldset()
      const form = fixtureEl.querySelector('form')

      expect([...form.elements].filter(element => element.localName === 'coreui-fieldset-watch').length).toBe(1)
      expect([...fixtureEl.querySelector('fieldset').elements].some(element => element.localName === 'coreui-fieldset-watch')).toBeTrue()
      expect([...new FormData(form).keys()]).toEqual(['due'])
    })

    it('should stay disabled after enable() while the fieldset is disabled', () => {
      const dateInput = createInFieldset('disabled', { disabled: true })

      dateInput.enable()
      expectDisabled(dateInput, true)
      expect(getValueField(dateInput._element).hasAttribute('disabled')).toBeFalse()

      fixtureEl.querySelector('fieldset').disabled = false
      expectDisabled(dateInput, false)
      expect(new FormData(fixtureEl.querySelector('form')).get('due')).toEqual('04.03.2026')
    })

    it('should keep the value field enabled when disable() and enable() run inside a fieldset that toggles', () => {
      const dateInput = createInFieldset()
      const fieldset = fixtureEl.querySelector('fieldset')

      dateInput.disable()
      fieldset.disabled = true
      dateInput.enable()
      fieldset.disabled = false

      expect(getValueField(dateInput._element).hasAttribute('disabled')).toBeFalse()
      expect(new FormData(fixtureEl.querySelector('form')).get('due')).toEqual('04.03.2026')
    })

    it('should stay disabled by its option when the fieldset is enabled', () => {
      const dateInput = createInFieldset('disabled', { disabled: true })

      fixtureEl.querySelector('fieldset').disabled = false

      expectDisabled(dateInput, true)
      expect(getValueField(dateInput._element).disabled).toBeTrue()
    })

    it('should ignore typing while the fieldset is disabled', () => {
      const dateInput = createInFieldset()
      const [day] = getSections(dateInput._element)

      fixtureEl.querySelector('fieldset').disabled = true
      pressKey(day, '9')
      pressKey(day, 'ArrowUp')

      expect(day.textContent).toEqual('04')
    })

    it('should move the focus on a click on a disabled section the way a disabled native field does', async () => {
      const host = document.createElement('div')
      document.body.prepend(host)
      const clickBoth = async (markup, config) => {
        host.innerHTML = `<input id="before">${markup}`
        const dateInput = new DateInput(host.querySelector('#date'), { format: 'dd.MM.yyyy', ...config })
        const click = async target => {
          host.querySelector('#before').focus()
          await userEvent.click(target, { force: true })
          return document.activeElement
        }

        const native = await click(host.querySelector('#native'))
        const section = await click(getSections(dateInput._element)[0])
        dateInput.dispose()

        return [section, native]
      }

      const options = [{ disabled: true }, {}]
      const [inPane, nativeInPane] = await clickBoth('<div tabindex="0"><input id="native" disabled><div id="date"></div></div>', options[0])
      const [inFieldset, nativeInFieldset] = await clickBoth('<fieldset disabled><input id="native"><div id="date"></div></fieldset>', options[1])

      expect.soft(inPane).toBe(nativeInPane)
      expect.soft(inPane.getAttribute('tabindex')).toEqual('0')
      expect.soft(inFieldset).toBe(nativeInFieldset)
      expect.soft(inFieldset).toBe(document.body)
      host.remove()
    })

    it('should ignore paste and beforeinput typing while the fieldset is disabled', () => {
      const dateInput = createInFieldset('disabled')
      const [day] = getSections(dateInput._element)
      const paste = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: new DataTransfer() })
      paste.clipboardData.setData('text', '01.01.2027')

      day.dispatchEvent(paste)
      day.dispatchEvent(new InputEvent('beforeinput', {
        inputType: 'insertText', data: '9', bubbles: true, cancelable: true
      }))

      expect(dateInput.getDate()).toEqual(new Date(2026, 2, 4))
    })

    it('should restore its value on a form reset while the fieldset is disabled', async () => {
      const dateInput = createInFieldset()
      const form = fixtureEl.querySelector('form')

      dateInput.setDate('2026-05-06')
      fixtureEl.querySelector('fieldset').disabled = true
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(dateInput.getDate()).toEqual(new Date(2026, 2, 4))
      expectDisabled(dateInput, true)
    })

    it('should update its validation when the fieldset changes', () => {
      const dateInput = createInFieldset()
      const spy = spyOn(dateInput._validation, 'update')

      fixtureEl.querySelector('fieldset').disabled = true

      expect(spy).toHaveBeenCalled()
    })

    it('should remove its watcher on dispose before its validation goes', async () => {
      const dateInput = createInFieldset('disabled')
      const calls = []
      const validation = dateInput._validation
      for (const name of ['update', 'dispose']) {
        const original = validation[name].bind(validation)
        validation[name] = (...args) => {
          calls.push(name)
          return original(...args)
        }
      }

      dateInput.dispose()
      await Promise.resolve()

      expect(fixtureEl.querySelector('coreui-fieldset-watch')).toBeNull()
      expect(calls.at(-1)).toEqual('dispose')
    })
  })

  describe('clear', () => {
    it('should empty all sections and the value field', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })

      dateInput.clear()

      expect(dateInput.getDate()).toBeNull()
      expect(getSections(dateInput._element)[0].textContent).toEqual('DD')
      expect(getValueField(dateInput._element).value).toEqual('')
      expect(dateInput._element.classList.contains('form-date-time-filled')).toBeFalse()
    })
  })

  describe('reset', () => {
    it('should restore the initial date', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })

      dateInput.clear()
      dateInput.reset()

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
      expect(getSections(dateInput._element)[0].textContent).toEqual('14')
    })

    it('should restore the initial date, not the last one set through update()', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })

      dateInput.setDate(new Date(2026, 6, 20))
      dateInput.reset()

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should emit dateChange when the value moves back', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const spy = jasmine.createSpy('dateChange')
      dateInput._element.addEventListener('dateChange.coreui.date-input', spy)

      dateInput.clear()
      dateInput.reset()

      expect(spy).toHaveBeenCalledTimes(2)
      expect(spy.calls.mostRecent().args[0].date).toEqual(new Date(2026, 6, 14))
    })

    it('should follow a native form reset', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<form><div id="mydateinput"></div></form>'
        const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', date: new Date(2026, 6, 14) })

        dateInput.clear()
        expect(dateInput.getDate()).toBeNull()

        fixtureEl.querySelector('form').reset()

        setTimeout(() => {
          expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
          expect(getValueField(dateInput._element).value).toEqual('14.07.2026')
          resolve()
        }, 10)
      })
    })

    it('should drop the invalid verdict of a submit on a native form reset', async () => {
      fixtureEl.innerHTML = '<form data-coreui-validate><div id="mydateinput"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', required: true })
      const invalid = () => [dateInput._element, ...getSections(dateInput._element)].map(item => item.getAttribute('aria-invalid'))

      form.requestSubmit()

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()

      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
      expect(invalid()).toEqual([null, null, null, null])
    })

    it('should drop the valid verdict of a submit on a native form reset', async () => {
      fixtureEl.innerHTML = '<form data-coreui-validate="valid"><div id="mydateinput"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', date: new Date(2026, 6, 14) })

      form.addEventListener('submit', event => event.preventDefault())
      form.requestSubmit()

      expect(dateInput._element.classList.contains('is-valid')).toBeTrue()

      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(dateInput._element.classList.contains('is-valid')).toBeFalse()
    })

    it('should keep the date and the verdict when a listener cancels the form reset', async () => {
      fixtureEl.innerHTML = '<form data-coreui-validate><div id="mydateinput"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', required: true })
      const [day] = getSections(dateInput._element)

      form.addEventListener('reset', event => event.preventDefault())
      form.requestSubmit()
      day.focus()
      pressKey(day, '1')
      pressKey(day, '4')

      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(day.textContent).toEqual('14')
      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should keep the verdict of a submit that follows the reset in the same task', async () => {
      fixtureEl.innerHTML = '<form data-coreui-validate><div id="mydateinput"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', required: true })

      form.reset()
      form.requestSubmit()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should judge the restored date for a submit that follows the reset in the same task', async () => {
      fixtureEl.innerHTML = '<form data-coreui-validate="valid"><div id="mydateinput"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', date: new Date(2026, 6, 14), maxDate: new Date(2026, 6, 31) })

      dateInput.setDate(new Date(2026, 7, 20))

      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()

      form.addEventListener('submit', event => event.preventDefault())
      form.reset()
      form.requestSubmit()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(dateInput._element.classList.contains('is-valid')).toBeTrue()
    })

    it('should drop the verdict when the page resets the form in its own submit listener', async () => {
      fixtureEl.innerHTML = '<form data-coreui-validate><div id="mydateinput"></div></form>'
      const form = fixtureEl.querySelector('form')

      form.addEventListener('submit', event => {
        event.preventDefault()
        form.reset()
      })

      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', required: true })
      const [day] = getSections(dateInput._element)

      day.focus()

      for (const digit of '14072026') {
        pressKey(document.activeElement, digit)
      }

      form.requestSubmit()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(dateInput._element.classList.contains('is-invalid')).toBeFalse()
    })

    it('should restore a date its limits reject, the way the field was created', async () => {
      fixtureEl.innerHTML = '<form><div id="mydateinput"></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', date: new Date(2026, 6, 20), maxDate: new Date(2026, 6, 14), name: 'due' })

      dateInput.clear()
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect([...getSections(dateInput._element)].map(section => section.textContent)).toEqual(['20', '07', '2026'])
      expect(dateInput._element.classList.contains('is-invalid')).toBeTrue()
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 20))
      expect(form.checkValidity()).toBeFalse()
    })

    it('should drop select all', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, 'a', { ctrlKey: true })

      expect(dateInput._element.classList.contains('form-date-time-all-selected')).toBeTrue()

      dateInput.reset()

      expect(dateInput._element.classList.contains('form-date-time-all-selected')).toBeFalse()
    })

    it('should drop the form listener on dispose', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<form><div id="mydateinput"></div></form>'
        const dateInput = new DateInput(fixtureEl.querySelector('div'), { format: 'dd.MM.yyyy', date: new Date(2026, 6, 14) })
        const spy = spyOn(dateInput, 'reset').and.callThrough()

        dateInput.dispose()
        fixtureEl.querySelector('form').reset()

        setTimeout(() => {
          expect(spy).not.toHaveBeenCalled()
          resolve()
        }, 10)
      })
    })
  })

  describe('setters', () => {
    it('should keep the focused section and the same elements through setDate, and fire no change', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const sections = [...getSections(dateInput._element)]
      const events = []
      for (const type of ['input', 'change', 'dateChange.coreui.date-input']) {
        dateInput._element.addEventListener(type, () => events.push(type))
      }

      sections[1].focus()

      dateInput.setDate(new Date(2026, 8, 3))

      expect([...getSections(dateInput._element)]).toEqual(sections)
      for (const [index, section] of getSections(dateInput._element).entries()) {
        expect(section).toBe(sections[index])
      }

      expect(document.activeElement).toBe(sections[1])
      expect(sections.map(section => section.textContent)).toEqual(['03', '09', '2026'])
      expect(getValueField(dateInput._element).value).toEqual('03.09.2026')
      expect(events).toEqual([])
    })

    it('should report a change the user makes against the date setDate gave', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const dates = []
      dateInput._element.addEventListener('dateChange.coreui.date-input', event => dates.push(event.date.getDate()))

      dateInput.setDate(new Date(2026, 6, 20))
      dateInput.setDate(new Date(2026, 6, 20), true)

      expect(dates).toEqual([])

      dateInput.setDate(new Date(2026, 6, 14), true)

      expect(dates).toEqual([14])
    })

    it('should report a change the user makes against a date a dateChange listener gave', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)
      const dates = []
      dateInput._element.addEventListener('dateChange.coreui.date-input', event => {
        dates.push(event.date.getDate())

        if (event.date.getDate() === 15) {
          dateInput.setDate(new Date(2026, 6, 20))
        }
      })

      day.focus()
      pressKey(day, 'ArrowUp')
      dateInput.setDate(new Date(2026, 6, 15), true)

      expect(dates).toEqual([15, 15])
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 20))
    })

    it('should report the error of a refused setDate and keep the date, without dateChange', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14), maxDate: new Date(2026, 6, 14) })
      const log = []
      dateInput._element.addEventListener('dateChange.coreui.date-input', () => log.push('date'))
      dateInput._element.addEventListener('errorChange.coreui.date-input', event => log.push(event.error))

      dateInput.setDate(new Date(2026, 6, 20))

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 20))
      expect(log).toEqual(['maxDate'])
    })

    it('should write and take back the disabled state on the same sections', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const sections = [...getSections(dateInput._element)]
      const textarea = getValueField(dateInput._element)

      dateInput.disable()

      expect(dateInput._element).toHaveClass('disabled')
      expect(textarea.disabled).toBeTrue()
      for (const [index, section] of getSections(dateInput._element).entries()) {
        expect(section).toBe(sections[index])
        expect(section.getAttribute('aria-disabled')).toEqual('true')
        expect(section.hasAttribute('contenteditable')).toBeFalse()
        expect(section.tabIndex).toEqual(-1)
      }

      dateInput.enable()

      for (const [index, section] of getSections(dateInput._element).entries()) {
        expect(section).toBe(sections[index])
      }

      expect(dateInput._element).not.toHaveClass('disabled')
      expect(textarea.disabled).toBeFalse()
      expect(sections.map(section => section.getAttribute('contenteditable'))).toEqual(['true', 'true', 'true'])
      expect(sections.some(section => section.hasAttribute('aria-disabled'))).toBeFalse()
      expect(sections.map(section => section.tabIndex)).toEqual([0, -1, -1])
    })

    it('should ignore a click and a key on the sections once disable() runs', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      dateInput.disable()
      dateInput._element.click()
      pressKey(day, 'ArrowUp')
      const mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      day.dispatchEvent(mousedown)

      expect(document.activeElement).not.toBe(day)
      expect(mousedown.defaultPrevented).toBeFalse()
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should take the focus off a section on disable(), and start a new entry after enable()', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)
      const events = []
      for (const type of ['input', 'change', 'dateChange.coreui.date-input']) {
        dateInput._element.addEventListener(type, () => events.push(type))
      }

      day.focus()
      pressKey(day, '1')
      dateInput.disable()

      expect(dateInput._element.contains(document.activeElement)).toBeFalse()

      dateInput.enable()
      day.focus()
      pressKey(day, '5')

      expect(day.textContent).toEqual('05')
      expect(events.at(-1)).toEqual('dateChange.coreui.date-input')
    })

    it('should fire no change event from disable() over a draft the field would normalize', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '0')

      const events = []
      for (const type of ['input', 'change', 'dateChange.coreui.date-input']) {
        dateInput._element.addEventListener(type, () => events.push(type))
      }

      dateInput.disable()

      expect(dateInput._element.contains(document.activeElement)).toBeFalse()
      expect(events).toEqual([])
    })

    it('should fire the native input and change of the value field from setDate(date, true)', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const textarea = getValueField(dateInput._element)
      const events = []
      textarea.addEventListener('input', () => events.push(`input:${textarea.value}`))
      textarea.addEventListener('change', () => events.push(`change:${textarea.value}`))

      dateInput.setDate(new Date(2026, 6, 20), true)

      expect(events).toEqual(['input:20.07.2026', 'change:20.07.2026'])
    })

    it('should fire change once when an input listener corrects the date through setDate(date, true)', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)
      const textarea = getValueField(dateInput._element)
      const changes = []

      textarea.addEventListener('input', () => {
        if (dateInput.getDate().getDate() === 15) {
          dateInput.setDate(new Date(2026, 6, 20), true)
        }
      })
      textarea.addEventListener('change', () => changes.push(textarea.value))
      day.focus()
      pressKey(day, 'ArrowUp')

      expect(changes).toEqual(['20.07.2026'])
    })

    it('should keep the user\'s change when an input listener commits the same value again', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)
      const textarea = getValueField(dateInput._element)
      const changes = []

      textarea.addEventListener('input', () => {
        dateInput.setDate(dateInput.getDate(), true)
      }, { once: true })
      textarea.addEventListener('change', () => changes.push(textarea.value))
      day.focus()
      pressKey(day, 'ArrowUp')

      expect(changes).toEqual(['15.07.2026'])
    })

    it('should not let a disabled section take the focus, and put the tab stop back on the first one after enable()', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const sections = [...getSections(dateInput._element)]

      dateInput.disable()
      sections[2].focus()

      expect(document.activeElement).not.toBe(sections[2])

      dateInput.enable()

      expect(sections.map(section => section.tabIndex)).toEqual([0, -1, -1])
    })

    it('should drop a draft when setDate writes the field', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '1')
      dateInput.setDate(new Date(2026, 6, 20))
      pressKey(day, '5')

      expect(day.textContent).toEqual('05')
    })

    it('should fire change once with the date an input listener sets through setDate during the user\'s change', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })
      const [day] = getSections(dateInput._element)
      const textarea = getValueField(dateInput._element)
      const log = []

      textarea.addEventListener('input', () => {
        if (dateInput.getDate().getDate() === 15) {
          dateInput.setDate(new Date(2026, 6, 20))
        }
      })
      textarea.addEventListener('change', () => log.push(`change:${textarea.value}`))
      dateInput._element.addEventListener('dateChange.coreui.date-input', event => log.push(`date:${event.date.getDate()}`))
      day.focus()
      pressKey(day, 'ArrowUp')

      expect(log).toEqual(['change:20.07.2026', 'date:20'])
    })

    it('should report the date before the error an input listener causes through setDate during the user\'s change', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14), maxDate: new Date(2026, 6, 15) })
      const [day] = getSections(dateInput._element)
      const log = []

      getValueField(dateInput._element).addEventListener('input', () => {
        if (dateInput.getDate()?.getDate() === 15) {
          dateInput.setDate(new Date(2026, 6, 20))
        }
      })
      dateInput._element.addEventListener('dateChange.coreui.date-input', event => log.push(`date:${event.date.getDate()}:${event.error}`))
      dateInput._element.addEventListener('errorChange.coreui.date-input', event => log.push(`error:${event.error}`))
      day.focus()
      pressKey(day, 'ArrowUp')

      expect(log).toEqual(['date:20:maxDate', 'error:maxDate'])
    })

    it('should go back to the start date on a form reset after setDate, and report it', async () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(form.querySelector('div'), { date: new Date(2026, 6, 14), format: 'dd.MM.yyyy' })
      const dates = []
      dateInput._element.addEventListener('dateChange.coreui.date-input', event => dates.push(event.date.getDate()))

      dateInput.setDate(new Date(2026, 6, 20))
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
      expect(dates).toEqual([14])
    })

    it('should reject a date of the wrong type with the option error', () => {
      const dateInput = createDateInput()

      expect(() => dateInput.setDate(true)).toThrow('DATE-INPUT: Option "date" provided type "boolean" but expected type "(date|number|string|null)".')
    })

    it('should show a date given to setDate in the format the field was built with', () => {
      const dateInput = createDateInput({ format: 'yyyy-MM-dd' })

      dateInput.setDate(new Date(2026, 6, 14))

      const [year] = getSections(dateInput._element)
      expect(year.getAttribute('aria-label')).toEqual('Year')
      expect(getValueField(dateInput._element).value).toEqual('2026-07-14')
    })

    it('should keep the date the user typed through disable() and enable()', () => {
      const dateInput = createDateInput({ locale: 'pl-PL' })
      const onChange = vi.fn()

      getSections(dateInput._element)[0].focus()
      for (const digit of '14072026') {
        pressKey(document.activeElement, digit)
      }

      dateInput._element.addEventListener('dateChange.coreui.date-input', onChange)
      dateInput.disable()
      dateInput.enable()

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
      expect([...getSections(dateInput._element)].map(section => section.textContent)).toEqual(['14', '07', '2026'])
      expect(onChange).not.toHaveBeenCalled()
    })

    it('should keep the typed date over the one the field started with', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 1) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '1')
      pressKey(day, '4')
      dateInput.disable()
      dateInput.enable()

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should keep a partly typed date through disable() and enable()', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 1) })
      const [day] = getSections(dateInput._element)
      const onChange = vi.fn()

      day.focus()
      pressKey(day, 'Backspace')
      dateInput._element.addEventListener('dateChange.coreui.date-input', onChange)
      dateInput.disable()
      dateInput.enable()

      expect([...getSections(dateInput._element)].map(section => section.textContent)).toEqual(['DD', '07', '2026'])
      expect(onChange).not.toHaveBeenCalled()
    })

    it('should reset to the date the field was created with after keeping a typed one', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 1) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '1')
      pressKey(day, '4')
      dateInput.disable()
      dateInput.enable()
      dateInput.reset()

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 1))
    })

    it('should replace the typed date with the one the new config sets', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 1) })
      const [day] = getSections(dateInput._element)

      day.focus()
      pressKey(day, '1')
      pressKey(day, '4')
      dateInput.setDate(new Date(2026, 7, 20))

      expect(dateInput.getDate()).toEqual(new Date(2026, 7, 20))
    })

    it('should disable and enable the field, keeping its date', () => {
      const dateInput = createDateInput({ date: new Date(2026, 6, 14) })

      dateInput.disable()

      expect(dateInput._element.classList.contains('disabled')).toBeTrue()
      expect(getValueField(dateInput._element).disabled).toBeTrue()

      dateInput.enable()

      expect(dateInput._element.classList.contains('disabled')).toBeFalse()
      expect(getValueField(dateInput._element).disabled).toBeFalse()
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should not expose setConfig', () => {
      const dateInput = createDateInput()

      expect(typeof dateInput.setConfig).toEqual('undefined')
    })
  })

  describe('data-api', () => {
    it('should initialise elements carrying the attribute on load', () => {
      fixtureEl.innerHTML = '<div data-coreui-date-input></div>'
      const element = fixtureEl.querySelector('div')

      window.dispatchEvent(new Event('load'))

      expect(DateInput.getInstance(element)).toBeInstanceOf(DateInput)
      DateInput.getInstance(element).dispose()
    })
  })

  describe('jQueryInterface', () => {
    it('should create a date input', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      jQueryMock.fn.dateInput = DateInput.jQueryInterface
      jQueryMock.elements = [div]

      jQueryMock.fn.dateInput.call(jQueryMock)

      expect(DateInput.getInstance(div)).not.toBeNull()
    })
    it('should pass the arguments to the method', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      jQueryMock.fn.dateInput = DateInput.jQueryInterface
      jQueryMock.elements = [div]

      const instance = DateInput.getOrCreateInstance(div)
      const spy = spyOn(instance, 'setValidationState')

      jQueryMock.fn.dateInput.call(jQueryMock, 'setValidationState', 'invalid')

      expect(spy).toHaveBeenCalledWith('invalid')
      instance.dispose()
    })
  })

  describe("datetime type", () => {
    const createDateTimeInput = (config = {}) => {
      fixtureEl.innerHTML = "<div id=\"mydatetimeinput\"></div>"
      return new DateInput(fixtureEl.querySelector("div"), { format: "dd.MM.yyyy HH:mm", type: "datetime", ...config })
    }

    it("should create date and time sections from the format", () => {
      const sections = getSections(createDateTimeInput()._element)

      expect(sections).toHaveSize(5)
      expect([...sections].map(section => section.dataset.coreuiSection))
        .toEqual(["day", "month", "year", "hour", "minute"])
    })

    it("should derive date and time sections from the locale", () => {
      fixtureEl.innerHTML = "<div></div>"
      const dateInput = new DateInput(fixtureEl.querySelector("div"), { locale: "pl-PL", type: "datetime" })

      expect([...getSections(dateInput._element)].map(section => section.dataset.coreuiSection))
        .toEqual(["day", "month", "year", "hour", "minute"])
    })

    it("should add a seconds section when asked", () => {
      fixtureEl.innerHTML = "<div></div>"
      const dateInput = new DateInput(fixtureEl.querySelector("div"), { locale: "pl-PL", seconds: true, type: "datetime" })

      expect([...getSections(dateInput._element)].map(section => section.dataset.coreuiSection))
        .toEqual(["day", "month", "year", "hour", "minute", "second"])
    })

    it("should keep the date-only sections on the default type", () => {
      fixtureEl.innerHTML = "<div></div>"
      const dateInput = new DateInput(fixtureEl.querySelector("div"), { locale: "pl-PL" })

      expect([...getSections(dateInput._element)].map(section => section.dataset.coreuiSection))
        .toEqual(["day", "month", "year"])
    })

    it("should name itself for screen readers", () => {
      expect(createDateTimeInput()._element.getAttribute("aria-label")).toEqual("Date and time input")
      expect(createDateInput()._element.getAttribute("aria-label")).toEqual("Date input")
    })

    it("should fill sections and the value field from the initial date", () => {
      const dateInput = createDateTimeInput({ date: new Date(2026, 6, 14, 14, 30) })

      expect(getValueField(dateInput._element).value).toEqual("14.07.2026 14:30")
    })

    it("should keep the time part of an initial date string", () => {
      expect(createDateTimeInput({ date: "2026-07-14 14:30" }).getDate()).toEqual(new Date(2026, 6, 14, 14, 30))
    })

    it("should keep midnight on a date-only string", () => {
      expect(createDateTimeInput({ date: "2026-07-14" }).getDate()).toEqual(new Date(2026, 6, 14, 0, 0))
    })

    it("should emit dateChange with the full date and time when complete", () => {
      const dateInput = createDateTimeInput()
      const element = dateInput._element
      const spy = jasmine.createSpy("dateChange")
      element.addEventListener("dateChange.coreui.date-input", spy)

      const [day, month, year, hour, minute] = getSections(element)

      day.focus()
      pressKey(day, "4")
      pressKey(month, "7")
      for (const digit of "2026") {
        pressKey(year, digit)
      }

      pressKey(hour, "1")
      pressKey(hour, "4")
      pressKey(minute, "3")
      pressKey(minute, "0")

      expect(spy).toHaveBeenCalled()
      expect(spy.calls.mostRecent().args[0].date).toEqual(new Date(2026, 6, 4, 14, 30))
      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 4, 14, 30))
    })

    it("should keep the day when the month changes to a shorter one", () => {
      const dateInput = createDateTimeInput({ date: new Date(2026, 0, 31, 12, 0) })
      const [day, month] = getSections(dateInput._element)

      month.focus()
      pressKey(month, "2")

      expect([day.textContent, dateInput.getDate()]).toEqual(["31", null])
    })

    it("should fill all sections from a pasted date and time", () => {
      const dateInput = createDateTimeInput()
      const event = new Event("paste", { bubbles: true, cancelable: true })
      event.clipboardData = { getData: () => "14.07.2026 14:30" }
      getSections(dateInput._element)[0].dispatchEvent(event)

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14, 14, 30))
    })

    it("should parse a value in the locale's own date-time format", () => {
      fixtureEl.innerHTML = "<div></div>"
      const dateInput = new DateInput(fixtureEl.querySelector("div"), {
        date: "14/07/2026, 14:30:00",
        format: "dd.MM.yyyy HH:mm",
        locale: "en-GB",
        type: "datetime"
      })

      expect(dateInput.getDate()).toEqual(new Date(2026, 6, 14, 14, 30))
    })

    it("should give the label back when the type goes back to date", () => {
      const dateInput = createDateTimeInput()

      expect(dateInput._element.getAttribute("aria-label")).toEqual("Date and time input")

      dateInput.dispose()
      // eslint-disable-next-line no-new
      new DateInput(fixtureEl.querySelector("div"), { format: "dd.MM.yyyy", type: "date" })

      expect(fixtureEl.querySelector("div").getAttribute("aria-label")).toEqual("Date input")
    })

    it("should keep a label the page wrote", () => {
      const dateInput = createDateTimeInput({ ariaLabel: "Appointment" })

      expect(dateInput._element.getAttribute("aria-label")).toEqual("Appointment")
    })

    it("should keep the aria-label the page wrote on the element when the type changes", () => {
      fixtureEl.innerHTML = "<div aria-label=\"Appointment\"></div>"
      const dateInput = new DateInput(fixtureEl.querySelector("div"), { format: "dd.MM.yyyy HH:mm", type: "datetime" })

      expect(dateInput._element.getAttribute("aria-label")).toEqual("Appointment")

      dateInput.dispose()
      // eslint-disable-next-line no-new
      new DateInput(fixtureEl.querySelector("div"), { format: "dd.MM.yyyy", type: "date" })

      expect(fixtureEl.querySelector("div").getAttribute("aria-label")).toEqual("Appointment")
    })
  })

  describe('time type', () => {
    it('should derive the time sections from the locale', () => {
      fixtureEl.innerHTML = '<div></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { locale: 'pl-PL', type: 'time' })

      expect([...getSections(dateInput._element)].map(section => section.dataset.coreuiSection))
        .toEqual(['hour', 'minute'])
    })

    it('should name itself a time input', () => {
      fixtureEl.innerHTML = '<div></div>'
      const dateInput = new DateInput(fixtureEl.querySelector('div'), { type: 'time' })

      expect(dateInput._element.getAttribute('aria-label')).toEqual('Time input')
    })

    it('should keep the date name for a type it does not know', () => {
      fixtureEl.innerHTML = '<div></div><div></div><div></div>'

      for (const [index, type] of ['Time', 'constructor', 'toString'].entries()) {
        const element = fixtureEl.querySelectorAll('div')[index]
        // eslint-disable-next-line no-new
        new DateInput(element, { type })

        expect(element.getAttribute('aria-label')).toEqual('Date input')
      }
    })

    it('should read a time string and report the time', () => {
      fixtureEl.innerHTML = '<div></div>'
      const element = fixtureEl.querySelector('div')
      const dateInput = new DateInput(element, { date: '09:30', locale: 'pl-PL', type: 'time' })
      const spy = vi.fn()
      element.addEventListener('dateChange.coreui.date-input', spy)

      expect(dateInput.getDate()).toEqual(new Date(1970, 0, 1, 9, 30))

      const [hour] = getSections(element)
      hour.focus()
      pressKey(hour, 'ArrowUp')

      expect(spy).toHaveBeenCalledOnce()
      expect(spy.mock.calls[0][0].date).toEqual(new Date(1970, 0, 1, 10, 30))
    })
  })
})
