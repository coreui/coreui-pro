import { vi } from 'vitest'
import DateRangeInput from '../../src/date-range-input.js'
import {
  clearFixture, getFixture, getValueField, getValueFields, jQueryMock
} from '../helpers/fixture.js'

describe('DateRangeInput', () => {
  let fixtureEl
  const instances = []

  const build = (config = {}, html = '<div id="range"></div>') => {
    fixtureEl.innerHTML = html
    const instance = new DateRangeInput(fixtureEl.querySelector('#range'), { format: 'dd.MM.yyyy', locale: 'en-US', ...config })
    instances.push(instance)
    return instance
  }

  const root = () => fixtureEl.querySelector('#range')
  const hiddenInputs = () => getValueFields(root())
  const fields = () => [...root().querySelectorAll('.form-date-time')]

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    for (const instance of instances) {
      instance.dispose()
    }

    instances.length = 0
    clearFixture()
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(DateRangeInput.VERSION).toEqual(expect.any(String))
    })
  })

  describe('constructor', () => {
    it('should pass a global default of its own to both fields', () => {
      const { readonly } = DateRangeInput.Default
      DateRangeInput.Default.readonly = true

      try {
        const range = build()

        expect(range._startInput._config.readonly).toBeTrue()
        expect(range._endInput._config.readonly).toBeTrue()
      } finally {
        DateRangeInput.Default.readonly = readonly
      }
    })

    it('should build two date fields and a separator inside the frame', () => {
      build()

      expect(root().classList.contains('form-control-group')).toBeTrue()
      expect(root().classList.contains('form-date-range')).toBeTrue()
      expect(fields()).toHaveLength(2)
      expect(root().querySelector('.form-control-icon svg')).not.toBeNull()
      expect(root().querySelector('.form-control-icon').getAttribute('aria-hidden')).toEqual('true')
      expect([...root().children].map(child => child.className.split(' ')[0])).toEqual(['form-control', 'form-control-icon', 'form-control'])
    })

    it('should name the fields for assistive technology and the form', () => {
      build({ startName: 'from', endName: 'to' })

      expect(fields()[0].getAttribute('aria-label')).toEqual('Start date')
      expect(fields()[1].getAttribute('aria-label')).toEqual('End date')
      expect(hiddenInputs().map(input => input.name)).toEqual(['from', 'to'])
    })

    it('should seed the range and the form values', () => {
      const range = build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) })

      expect(range.getStartDate()).toEqual(new Date(2026, 6, 14))
      expect(range.getEndDate()).toEqual(new Date(2026, 6, 20))
      expect(hiddenInputs().map(input => input.value)).toEqual(['14.07.2026', '20.07.2026'])
    })

    it('should render floating labels per field', () => {
      build({ startFloatingLabel: 'Check-in', endFloatingLabel: 'Check-out' })

      expect([...root().querySelectorAll('.form-floating > label')].map(label => label.textContent)).toEqual(['Check-in', 'Check-out'])
      expect(fields()[0].getAttribute('aria-label')).toEqual('Check-in')
    })

    it('should give each end its own placeholder and name', () => {
      build({ placeholder: ['Check-in', 'Check-out'] })

      expect(fields().map(field => field.dataset.placeholder)).toEqual(['Check-in', 'Check-out'])
      expect(fields().map(field => field.getAttribute('aria-label'))).toEqual(['Check-in', 'Check-out'])
      expect(Object.hasOwn(root().dataset, 'placeholder')).toBeFalse()
    })

    it('should split a comma-separated placeholder attribute between the ends', () => {
      build({}, '<div id="range" data-coreui-placeholder="Od,Do"></div>')

      expect(fields().map(field => field.dataset.placeholder)).toEqual(['Od', 'Do'])
    })

    it('should keep a comma inside a placeholder passed in an array', () => {
      build({ placeholder: ['Check-in, from 3 pm', 'Check-out'] })

      expect(fields().map(field => field.dataset.placeholder)).toEqual(['Check-in, from 3 pm', 'Check-out'])
    })

    it('should leave an end without a placeholder of its own as it was', () => {
      build({ placeholder: ['Check-in'] })

      expect(fields().map(field => field.dataset.placeholder)).toEqual(['Check-in', undefined])
      expect(fields().map(field => field.getAttribute('aria-label'))).toEqual(['Check-in', 'End date'])
    })

    it('should keep the labels over the placeholder', () => {
      build({ ariaEndLabel: 'Departure', placeholder: ['Check-in', 'Check-out'], startFloatingLabel: 'Arrival' })

      expect(fields().map(field => field.getAttribute('aria-label'))).toEqual(['Arrival', 'Departure'])
    })

    it('should keep a label equal to the default over the placeholder', () => {
      build({ ariaEndLabel: 'End date', ariaStartLabel: 'Start date', placeholder: ['Check-in', 'Check-out'] })

      expect(fields().map(field => field.getAttribute('aria-label'))).toEqual(['Start date', 'End date'])
      expect(fields().map(field => field.dataset.placeholder)).toEqual(['Check-in', 'Check-out'])
    })

    it('should name an end by its default label when its floating label is empty', () => {
      build({ startFloatingLabel: '', endFloatingLabel: '' })

      expect(root().querySelector('.form-floating')).toBeNull()
      expect(fields().map(field => field.getAttribute('aria-label'))).toEqual(['Start date', 'End date'])
    })

    it('should name an end by its default label when its label is empty', () => {
      build({ ariaStartLabel: '', ariaEndLabel: '' })

      expect(fields().map(field => field.getAttribute('aria-label'))).toEqual(['Start date', 'End date'])
    })

    it('should fall back to the end labels the page set when the option is empty', () => {
      const { ariaStartLabel, ariaEndLabel } = DateRangeInput.Default
      DateRangeInput.Default.ariaStartLabel = 'Od'
      DateRangeInput.Default.ariaEndLabel = 'Do'

      try {
        build({ ariaStartLabel: '', ariaEndLabel: '' })

        expect(fields().map(field => field.getAttribute('aria-label'))).toEqual(['Od', 'Do'])
      } finally {
        DateRangeInput.Default.ariaStartLabel = ariaStartLabel
        DateRangeInput.Default.ariaEndLabel = ariaEndLabel
      }
    })

    it('should take the placeholder over the end label the page set when the option is null', () => {
      const { ariaStartLabel } = DateRangeInput.Default
      DateRangeInput.Default.ariaStartLabel = 'Od'

      try {
        build({ ariaStartLabel: null, placeholder: ['Check-in', 'Check-out'] })

        expect(fields().map(field => field.getAttribute('aria-label'))).toEqual(['Check-in', 'Check-out'])
      } finally {
        DateRangeInput.Default.ariaStartLabel = ariaStartLabel
      }
    })

    it('should remove the floating-label fields it built on dispose', () => {
      const range = build({ startFloatingLabel: 'Check-in', endFloatingLabel: 'Check-out' })

      range.dispose()
      instances.length = 0

      expect(root().children).toHaveSize(0)
    })

    it('should size the frame and disable both fields', () => {
      build({ disabled: true, size: 'lg' })

      expect(root().classList.contains('form-control-lg')).toBeTrue()
      expect(fields().every(field => field.classList.contains('disabled'))).toBeTrue()
    })
  })

  describe('range state', () => {
    it('should report an end the user changes while a change listener sets the other end silently', () => {
      const range = build({ startDate: new Date(2026, 6, 1), endDate: new Date(2026, 6, 10) })
      const seen = []
      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      hiddenInputs()[1].addEventListener('change', () => {
        range.setStartDate(new Date(2026, 6, 2))
      }, { once: true })
      range._endInput.setDate(new Date(2026, 6, 11), true)

      expect(seen).toEqual([['endDateChange', new Date(2026, 6, 11)]])
    })

    it('should report a start the user changes while a change listener sets the other end silently', () => {
      const range = build({ startDate: new Date(2026, 6, 1), endDate: new Date(2026, 6, 10) })
      const seen = []
      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      hiddenInputs()[0].addEventListener('change', () => {
        range.setEndDate(new Date(2026, 6, 12))
      }, { once: true })
      range._startInput.setDate(new Date(2026, 6, 2), true)

      expect(seen).toEqual([['startDateChange', new Date(2026, 6, 2)]])
    })

    it('should report later changes against a range a range event listener sets silently', () => {
      const range = build({ startDate: new Date(2026, 6, 1), endDate: new Date(2026, 6, 10) })
      const seen = []
      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      root().addEventListener('endDateChange.coreui.date-range-input', () => {
        range.setRange(new Date(2026, 6, 2), new Date(2026, 6, 12))
      }, { once: true })
      range.setRange(new Date(2026, 6, 5), new Date(2026, 6, 20), true)
      seen.length = 0
      range.setEndDate(new Date(2026, 6, 21), true)
      range._startInput.setDate(new Date(2026, 6, 5), true)

      expect(seen).toEqual([['endDateChange', new Date(2026, 6, 21)], ['startDateChange', new Date(2026, 6, 5)]])
    })

    it('should report an end setStartDate and setEndDate write with triggerChange', () => {
      const range = build({ startDate: new Date(2026, 6, 1), endDate: new Date(2026, 6, 10) })
      const seen = []
      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      range.setStartDate(new Date(2026, 6, 2), true)
      range.setEndDate(new Date(2026, 6, 12), true)

      expect(seen).toEqual([['startDateChange', new Date(2026, 6, 2)], ['endDateChange', new Date(2026, 6, 12)]])
    })

    it('should take a range from setRange, setStartDate and setEndDate without an event', () => {
      const range = build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) })
      const events = []
      for (const type of ['input', 'change', 'startDateChange.coreui.date-range-input', 'endDateChange.coreui.date-range-input', 'dateChange.coreui.date-input']) {
        root().addEventListener(type, () => events.push(type))
      }

      range.setRange(new Date(2026, 6, 2), new Date(2026, 6, 9))
      range.setStartDate(new Date(2026, 6, 3))
      range.setEndDate(new Date(2026, 6, 10))

      expect([range.getStartDate(), range.getEndDate()]).toEqual([new Date(2026, 6, 3), new Date(2026, 6, 10)])
      expect(hiddenInputs().map(input => input.value)).not.toContain('')
      expect(events).toEqual([])
    })

    it('should report a change the user makes against the range setRange gave', () => {
      const range = build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) })
      const seen = []
      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      range.setRange(new Date(2026, 6, 2), new Date(2026, 6, 9))
      range._endInput.setDate(new Date(2026, 6, 9), true)
      range._endInput.setDate(new Date(2026, 6, 20), true)

      expect(seen).toEqual([['endDateChange', new Date(2026, 6, 20)]])
    })

    it('should report once the range a silent setRange sets from a field listener while a reported setRange runs', () => {
      const range = build()
      const seen = []
      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      range.getStartElement().addEventListener('dateChange.coreui.date-input', () => {
        range.setRange(new Date(2026, 6, 5), new Date(2026, 6, 12))
      }, { once: true })
      range.setRange(new Date(2026, 6, 5), new Date(2026, 6, 20), true)

      expect(seen).toEqual([['startDateChange', new Date(2026, 6, 5)], ['endDateChange', new Date(2026, 6, 12)]])
    })

    it('should report the range before the field errors, from the keyboard and from setRange', () => {
      const max = new Date(2026, 6, 14)
      build({ endDate: max, maxDate: max, startDate: max })
      const [day] = fields()[0].querySelectorAll('.form-date-time-section')
      const log = []

      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => log.push(`${name}:${event.date?.getDate() ?? null}`))
      }

      root().addEventListener('errorChange.coreui.date-input', event => log.push(`error:${event.error}`))
      day.focus()
      day.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
      DateRangeInput.getInstance(root()).setRange(new Date(2026, 6, 20), new Date(2026, 6, 25), true)

      expect(log).toEqual(['startDateChange:15', 'error:maxDate', 'startDateChange:20', 'endDateChange:25', 'error:maxDate'])
    })

    it('should report a typed start before the order error it gives the end', () => {
      build({ endDate: new Date(2026, 5, 20), startDate: new Date(2026, 5, 15) })
      const [day] = fields()[0].querySelectorAll('.form-date-time-section')
      const log = []

      root().addEventListener('startDateChange.coreui.date-range-input', event => log.push(`start:${event.date.getDate()}`))
      fields()[1].addEventListener('errorChange.coreui.date-input', event => log.push(`end error:${event.error}`))
      day.focus()

      for (let step = 0; step < 6; step++) {
        day.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
      }

      expect(log.slice(-2)).toEqual(['start:21', 'end error:order'])
    })

    it('should change one end through setStartDate and setEndDate, keeping the other', () => {
      const range = build({ endDate: new Date(2026, 6, 20), startDate: new Date(2026, 6, 14) })

      range.setStartDate(new Date(2026, 6, 10))

      expect([range.getStartDate(), range.getEndDate()]).toEqual([new Date(2026, 6, 10), new Date(2026, 6, 20)])

      range.setEndDate(new Date(2026, 6, 25))

      expect([range.getStartDate(), range.getEndDate()]).toEqual([new Date(2026, 6, 10), new Date(2026, 6, 25)])
    })

    it('should leave the other end, its typed draft and its focus alone in setStartDate and setEndDate', () => {
      const range = build()
      const [startDay] = fields()[0].querySelectorAll('.form-date-time-section')

      startDay.focus()
      startDay.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true, cancelable: true }))
      range.setEndDate(new Date(2026, 6, 25))

      expect(fields()[0].querySelector('.form-date-time-section')).toBe(startDay)
      expect(startDay.getAttribute('aria-valuenow')).toBe('1')
      expect(document.activeElement).toBe(startDay)

      const [endDay] = fields()[1].querySelectorAll('.form-date-time-section')

      endDay.focus()
      range.setStartDate(new Date(2026, 6, 10))

      expect(fields()[1].querySelector('.form-date-time-section')).toBe(endDay)
      expect(document.activeElement).toBe(endDay)
    })

    it('should fire each change once when a range event listener sets another range', () => {
      const range = build({ endDate: new Date(2026, 6, 10), startDate: new Date(2026, 6, 1) })
      const seen = []
      let nested = false

      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      root().addEventListener('startDateChange.coreui.date-range-input', () => {
        if (!nested) {
          nested = true
          range.setRange(new Date(2026, 6, 2), new Date(2026, 6, 12), true)
        }
      })
      range.setRange(new Date(2026, 6, 5), new Date(2026, 6, 20), true)

      expect([range.getStartDate(), range.getEndDate()]).toEqual([new Date(2026, 6, 2), new Date(2026, 6, 12)])
      expect(seen).toEqual([
        ['startDateChange', new Date(2026, 6, 5)],
        ['startDateChange', new Date(2026, 6, 2)],
        ['endDateChange', new Date(2026, 6, 12)]
      ])
    })

    it('should report the end when a startDateChange listener sets the same range again', () => {
      const range = build({ endDate: new Date(2026, 6, 10), startDate: new Date(2026, 6, 1) })
      const seen = []

      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      root().addEventListener('startDateChange.coreui.date-range-input', () => {
        range.setRange(new Date(2026, 6, 5), new Date(2026, 6, 20), true)
      }, { once: true })
      range.setRange(new Date(2026, 6, 5), new Date(2026, 6, 20), true)

      expect(range.getEndDate()).toEqual(new Date(2026, 6, 20))
      expect(seen).toEqual([
        ['startDateChange', new Date(2026, 6, 5)],
        ['endDateChange', new Date(2026, 6, 20)]
      ])
    })

    it('should report both ends once when a field change listener sets another range while setRange runs', () => {
      const range = build({ endDate: new Date(2026, 6, 10), startDate: new Date(2026, 6, 1) })
      const seen = []

      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      hiddenInputs()[0].addEventListener('change', () => {
        range.setRange(new Date(2026, 6, 5), new Date(2026, 6, 12), true)
      }, { once: true })
      range.setRange(new Date(2026, 6, 5), new Date(2026, 6, 20), true)

      expect([range.getStartDate(), range.getEndDate()]).toEqual([new Date(2026, 6, 5), new Date(2026, 6, 12)])
      expect(seen).toEqual([
        ['startDateChange', new Date(2026, 6, 5)],
        ['endDateChange', new Date(2026, 6, 12)]
      ])
    })

    it('should not report an end a field change listener sets back while setRange runs', () => {
      const range = build({ endDate: new Date(2026, 6, 10), startDate: new Date(2026, 6, 1) })
      const seen = []

      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      hiddenInputs()[1].addEventListener('change', () => {
        range.setRange(new Date(2026, 6, 5), new Date(2026, 6, 10), true)
      }, { once: true })
      range.setRange(new Date(2026, 6, 5), new Date(2026, 6, 20), true)

      expect([range.getStartDate(), range.getEndDate()]).toEqual([new Date(2026, 6, 5), new Date(2026, 6, 10)])
      expect(seen).toEqual([['startDateChange', new Date(2026, 6, 5)]])
    })

    it('should read empty ends from an errorChange listener while the fields are built', () => {
      const read = []
      const onError = () => {
        const range = DateRangeInput.getInstance(root())
        read.push([range.getStartDate(), range.getEndDate()])
      }

      fixtureEl.addEventListener('errorChange.coreui.date-input', onError)
      build({ maxDate: new Date(2026, 6, 14), startDate: new Date(2026, 6, 20) })
      fixtureEl.removeEventListener('errorChange.coreui.date-input', onError)

      expect(read).toEqual([[null, null]])
    })

    it('should keep a range an errorChange listener sets while setRange runs', () => {
      const range = build({ endDate: new Date(2026, 6, 10), maxDate: new Date(2026, 6, 14), startDate: new Date(2026, 6, 1) })
      const seen = []

      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      root().addEventListener('errorChange.coreui.date-input', event => {
        if (event.error === 'maxDate') {
          range.setRange(new Date(2026, 6, 2), new Date(2026, 6, 12), true)
        }
      })
      range.setRange(new Date(2026, 6, 20), new Date(2026, 6, 25), true)

      expect([range.getStartDate(), range.getEndDate()]).toEqual([new Date(2026, 6, 2), new Date(2026, 6, 12)])
      expect(seen).toEqual([
        ['startDateChange', new Date(2026, 6, 20)],
        ['endDateChange', new Date(2026, 6, 25)],
        ['startDateChange', new Date(2026, 6, 2)],
        ['endDateChange', new Date(2026, 6, 12)]
      ])
    })

    it('should set both dates, update the fields and emit once per change', () => {
      const range = build()
      const seen = []
      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      range.setRange(new Date(2026, 6, 14), new Date(2026, 6, 20), true)

      expect(hiddenInputs().map(input => input.value)).toEqual(['14.07.2026', '20.07.2026'])
      expect(seen).toEqual([
        ['startDateChange', new Date(2026, 6, 14)],
        ['endDateChange', new Date(2026, 6, 20)]
      ])

      range.setRange(new Date(2026, 6, 14), new Date(2026, 6, 20), true)
      expect(seen).toHaveLength(2)

      range.setRange(new Date(2026, 6, 14), new Date(2026, 6, 21), true)
      expect(seen.slice(2).map(([name]) => name)).toEqual(['endDateChange'])
    })

    it('should hold both new dates by the time either change event of setRange fires', () => {
      const range = build()
      const seen = []
      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, () => seen.push([range.getStartDate(), range.getEndDate()]))
      }

      range.setRange(new Date(2026, 6, 14), new Date(2026, 6, 20), true)

      expect(seen).toEqual([
        [new Date(2026, 6, 14), new Date(2026, 6, 20)],
        [new Date(2026, 6, 14), new Date(2026, 6, 20)]
      ])
    })

    it('should follow a date typed into a field', () => {
      const range = build({ startDate: new Date(2026, 6, 14) })
      const seen = []
      root().addEventListener('endDateChange.coreui.date-range-input', event => seen.push(event))

      range._endInput.setDate(new Date(2026, 6, 20), true)

      expect(range.getEndDate()).toEqual(new Date(2026, 6, 20))
      expect(range.getStartDate()).toEqual(new Date(2026, 6, 14))
      expect(seen).toHaveLength(1)
      expect(seen[0].date).toEqual(new Date(2026, 6, 20))
    })

    it('should keep a date the field refuses as the value of that end', () => {
      const range = build({ maxDate: new Date(2026, 6, 15) })

      range.setRange(new Date(2026, 6, 14), new Date(2026, 6, 20))

      expect(range.getStartDate()).toEqual(new Date(2026, 6, 14))
      expect(range.getEndDate()).toEqual(new Date(2026, 6, 20))
    })

    it('should keep working after setRange throws on a bad argument', () => {
      const range = build()
      const seen = []
      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      expect(() => range.setRange(undefined, null)).toThrowError(TypeError)

      range.setRange(new Date(2026, 6, 14), new Date(2026, 6, 20), true)
      range._endInput.setDate(new Date(2026, 6, 21), true)

      expect(seen).toEqual([
        ['startDateChange', new Date(2026, 6, 14)],
        ['endDateChange', new Date(2026, 6, 20)],
        ['endDateChange', new Date(2026, 6, 21)]
      ])
    })

    it('should keep working after a date the field cannot read', () => {
      const range = build()
      const frame = document.createElement('iframe')
      fixtureEl.append(frame)
      const foreignDate = new frame.contentWindow.Date(2026, 6, 14)

      expect(() => range.setRange(foreignDate, null)).toThrowError(TypeError)

      range.setRange(new Date(2026, 6, 20), new Date(2026, 6, 25))

      expect(range.getStartDate()).toEqual(new Date(2026, 6, 20))
      expect(range.getEndDate()).toEqual(new Date(2026, 6, 25))
    })

    it('should reject a setRange with a bad end before writing either field', () => {
      const range = build()
      const seen = []
      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date]))
      }

      expect(() => range.setRange(new Date(2026, 6, 14))).toThrowError(TypeError)
      expect(hiddenInputs().map(input => input.value)).toEqual(['', ''])

      range._endInput.setDate(new Date(2026, 6, 20), true)

      expect(range.getStartDate()).toBeNull()
      expect(seen).toEqual([['endDateChange', new Date(2026, 6, 20)]])
    })

    it('should mark the field of a date before year 1 invalid', () => {
      const range = build({ endDate: new Date(2026, 6, 20), startDate: new Date('0000-06-15T00:00') })

      expect(fields().map(field => field.classList.contains('is-invalid'))).toEqual([true, false])
      expect(range.getStartDate()).toBeNull()
    })

    it('should flag an end before the start on the frame and lift it once fixed', () => {
      const range = build()

      const invalid = () => fields().flatMap(field => [...field.querySelectorAll('.form-date-time-section')]).map(element => element.getAttribute('aria-invalid'))

      range.setRange(new Date(2026, 6, 20), new Date(2026, 6, 14))
      expect(range.isRangeValid()).toBeFalse()
      expect(root().classList.contains('is-invalid')).toBeTrue()
      expect(fields().some(field => field.classList.contains('is-invalid'))).toBeFalse()
      expect(invalid()).toEqual(Array.from({ length: 6 }, () => 'true'))
      expect(fields().map(field => field.hasAttribute('aria-invalid'))).toEqual([false, false])

      range.setRange(new Date(2026, 6, 20), new Date(2026, 6, 21))
      expect(range.isRangeValid()).toBeTrue()
      expect(root().classList.contains('is-invalid')).toBeFalse()
      expect(invalid()).toEqual(Array.from({ length: 6 }, () => null))
    })

    it('should not flag an end before the start while the range is disabled, read-only or in a disabled fieldset, and flag it again once enabled', () => {
      const invalid = () => fields().flatMap(field => [...field.querySelectorAll('.form-date-time-section')]).some(element => element.getAttribute('aria-invalid') === 'true')
      for (const config of [{ disabled: true }, { readonly: true }]) {
        const range = build({ ...config, startDate: new Date(2026, 6, 20), endDate: new Date(2026, 6, 14) })

        expect(range.isRangeValid()).toBeFalse()
        expect([root().classList.contains('is-invalid'), invalid()]).toEqual([false, false])

        range.dispose()
      }

      build({ startDate: new Date(2026, 6, 20), endDate: new Date(2026, 6, 14) })
      const fieldset = document.createElement('fieldset')
      root().before(fieldset)
      fieldset.append(root())

      expect([root().classList.contains('is-invalid'), invalid()]).toEqual([true, true])

      fieldset.disabled = true

      expect([root().classList.contains('is-invalid'), invalid()]).toEqual([false, false])

      fieldset.disabled = false

      expect([root().classList.contains('is-invalid'), invalid()]).toEqual([true, true])
    })

    it('should keep the fields announced as invalid while a typed end stays before the start', () => {
      const range = build({ startDate: new Date(2026, 6, 20), endDate: new Date(2026, 6, 21) })
      const [, end] = fields()
      const [day] = end.querySelectorAll('.form-date-time-section')

      day.focus()
      day.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true, cancelable: true }))
      day.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true, cancelable: true }))

      expect(range.isRangeValid()).toBeFalse()
      expect(document.activeElement.closest('[data-coreui-range-end]')).toBe(end)
      expect(day.getAttribute('aria-invalid')).toEqual('true')

      const focusouts = []
      end.addEventListener('focusout', event => focusouts.push(event))
      document.activeElement.blur()

      expect(focusouts).toHaveSize(1)
      expect([...end.querySelectorAll('.form-date-time-section')].map(element => element.getAttribute('aria-invalid'))).toEqual(['true', 'true', 'true'])
    })

    it('should announce an invalid state the markup gives on both fields', () => {
      build({ endDate: new Date(2026, 6, 20), startDate: new Date(2026, 6, 14) }, '<div id="range" data-coreui-validation-state="invalid"></div>')

      expect(root().classList.contains('is-invalid')).toBeTrue()
      expect(fields().flatMap(field => [...field.querySelectorAll('.form-date-time-section')]).map(element => element.getAttribute('aria-invalid'))).toEqual(Array.from({ length: 6 }, () => 'true'))
    })

    it('should clear and reset', () => {
      const range = build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) })

      range.clear()
      expect(range.getStartDate()).toBeNull()
      expect(range.getEndDate()).toBeNull()
      expect(hiddenInputs().map(input => input.value)).toEqual(['', ''])

      range.reset()
      expect(range.getStartDate()).toEqual(new Date(2026, 6, 14))
      expect(range.getEndDate()).toEqual(new Date(2026, 6, 20))
    })

    it('should follow a native form reset through the fields', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<form><div id="range"></div></form>'
        const range = new DateRangeInput(root(), { format: 'dd.MM.yyyy', locale: 'en-US', startDate: new Date(2026, 6, 14) })
        instances.push(range)

        range.clear()
        fixtureEl.querySelector('form').reset()

        setTimeout(() => {
          expect(range.getStartDate()).toEqual(new Date(2026, 6, 14))
          resolve()
        }, 10)
      })
    })

    it('should restore both ends before the first change event of a native reset', async () => {
      fixtureEl.innerHTML = '<form><div id="range"></div></form>'
      const range = new DateRangeInput(root(), { endDate: new Date(2026, 6, 20), locale: 'en-US', startDate: new Date(2026, 6, 14) })
      const seen = []
      const record = event => seen.push([event.type, range.getStartDate(), range.getEndDate()])

      instances.push(range)
      range.setRange(new Date(2026, 6, 1), new Date(2026, 6, 5))
      root().addEventListener('startDateChange.coreui.date-range-input', record)
      root().addEventListener('endDateChange.coreui.date-range-input', record)
      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(seen).toEqual([
        ['startDateChange.coreui.date-range-input', new Date(2026, 6, 14), new Date(2026, 6, 20)],
        ['endDateChange.coreui.date-range-input', new Date(2026, 6, 14), new Date(2026, 6, 20)]
      ])
    })
  })

  describe('sizing', () => {
    it('should replace a size the markup carried', () => {
      build({ size: 'sm' }, '<div id="range" class="form-control-lg"></div>')
      const element = root()

      expect(element.classList.contains('form-control-lg')).toBeFalse()
      expect(element.classList.contains('form-control-sm')).toBeTrue()
    })

    it('should leave a size class alone when it was given none', () => {
      const range = build({}, '<div id="range"></div>')
      const element = root()

      element.classList.add('form-control-lg')
      range.dispose()
      instances.length = 0

      expect(element.classList.contains('form-control-lg')).toBeTrue()
    })
  })

  describe('validation state', () => {
    const sectionsInvalid = () => [...root().querySelectorAll('.form-date-time-section')].map(section => section.getAttribute('aria-invalid'))
    const typeIn = (field, key = 'ArrowUp') => {
      const [section] = field.querySelectorAll('.form-date-time-section')
      section.focus()
      section.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    }

    it('should take a state the markup gives with a data attribute as the given state of both ends, and let a valid range submit', () => {
      const range = build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) }, '<form><div id="range" data-coreui-validation-state="invalid"></div></form>')
      const form = fixtureEl.querySelector('form')

      expect(root().classList.contains('is-invalid')).toBeTrue()
      expect(fields().every(field => field.classList.contains('is-invalid'))).toBeTrue()
      expect(sectionsInvalid()).toEqual(Array.from({ length: 6 }, () => 'true'))
      expect(form.checkValidity()).toBeTrue()

      range.setRange(new Date(2026, 6, 15), new Date(2026, 6, 21))
      range.clear()
      range.reset()

      expect(root().classList.contains('is-invalid')).toBeTrue()
      expect(sectionsInvalid()).toEqual(Array.from({ length: 6 }, () => 'true'))
    })

    it('should keep the given state on both ends and the frame when the user edits one end', () => {
      for (const config of [{}, { validationState: 'invalid' }]) {
        build({ ...config, startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) }, `<form><div id="range"${Object.keys(config).length > 0 ? '' : ' data-coreui-validation-state="invalid"'}></div></form>`)

        typeIn(fields()[0])

        expect(root().classList.contains('is-invalid')).toBeTrue()
        expect(fields().every(field => field.classList.contains('is-invalid'))).toBeTrue()
        expect(sectionsInvalid()).toEqual(Array.from({ length: 6 }, () => 'true'))
        expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
      }
    })

    it('should keep a valid state the markup gave and drop it when the order breaks', () => {
      const range = build({}, '<div id="range" data-coreui-validation-state="valid"></div>')

      expect(root().classList.contains('is-valid')).toBeTrue()

      range.setRange(new Date(2026, 6, 20), new Date(2026, 6, 14))

      expect(root().classList.contains('is-valid')).toBeFalse()
      expect(root().classList.contains('is-invalid')).toBeTrue()
      expect(fields().some(field => field.classList.contains('is-valid'))).toBeFalse()
    })

    it('should take no state from invalid or valid', () => {
      build({ invalid: true, valid: true })

      expect(root().classList.contains('is-valid')).toBeFalse()
      expect(root().classList.contains('is-invalid')).toBeFalse()
    })

    it('should leave a state class the markup carried through a change of the user and dispose, and remove the one it added', () => {
      const markup = build({}, '<div id="range" class="is-valid"></div>')
      const marked = root()

      markup.setRange(new Date(2026, 0, 1), new Date(2026, 0, 5))
      markup.dispose()
      instances.length = 0

      expect(marked.classList.contains('is-valid')).toBeTrue()

      const edited = build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) }, '<div id="range" class="is-invalid"></div>')
      const element = root()

      typeIn(fields()[1])
      edited.dispose()
      instances.length = 0

      expect(element.classList.contains('is-invalid')).toBeTrue()

      const configured = build({ validationState: 'valid' })
      const configuredElement = root()

      configured.dispose()
      instances.length = 0

      expect(configuredElement.classList.contains('is-valid')).toBeFalse()
    })

    it('should leave a state class the page put on the frame after start when the order breaks and mends', () => {
      const range = build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) })

      root().classList.add('is-invalid')
      range.setRange(new Date(2026, 6, 20), new Date(2026, 6, 14))
      range.setRange(new Date(2026, 6, 14), new Date(2026, 6, 20))

      expect(root().classList.contains('is-invalid')).toBeTrue()
    })

    it('should leave the validation options of inputOptions out, so the range owns the state', () => {
      const range = build({ inputOptions: { validationState: 'invalid' }, startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) }, '<form><div id="range"></div></form>')

      expect(fields().some(field => field.classList.contains('is-invalid'))).toBeFalse()

      range.setValidationState('invalid')
      typeIn(fields()[0])

      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should keep a state class the page put on while it lived', () => {
      const range = build({}, '<div id="range" class="mine"></div>')
      const element = root()

      element.classList.add('is-valid')
      range.dispose()
      instances.length = 0

      expect(element.classList.contains('mine')).toBeTrue()
      expect(element.classList.contains('is-valid')).toBeTrue()
    })

    it('should tolerate a second dispose', () => {
      const range = build()

      range.dispose()
      instances.length = 0

      expect(() => range.dispose()).not.toThrow()
    })

    it('should change the state through setValidationState without rebuilding, leave the other options as they are, and drop the state the markup gave', () => {
      const range = build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) }, '<form><div id="range" data-coreui-validation-state="invalid"></div></form>')
      const [day] = root().querySelectorAll('.form-date-time-section')

      range.setValidationState('valid')

      expect(root().querySelector('.form-date-time-section')).toBe(day)
      expect(range._config.format).toEqual('dd.MM.yyyy')
      expect(root().classList.contains('is-valid')).toBeTrue()
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()

      range.setValidationState(null)

      expect(root().classList.contains('is-valid')).toBeFalse()
      expect(root().classList.contains('is-invalid')).toBeFalse()
    })

    it('should not expose setConfig', () => {
      const range = build()

      expect(typeof range.setConfig).toEqual('undefined')
    })

    it('should keep the given state through a native form reset', async () => {
      fixtureEl.innerHTML = '<form><div id="range" data-coreui-validation-state="invalid"></div></form>'
      const range = new DateRangeInput(root(), {
        format: 'dd.MM.yyyy', locale: 'en-US', startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20)
      })
      instances.push(range)

      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(root().classList.contains('is-invalid')).toBeTrue()
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should keep a state the page gives after a native reset started', async () => {
      fixtureEl.innerHTML = '<form><div id="range" data-coreui-validation-state="valid"></div></form>'
      const range = new DateRangeInput(root(), {
        format: 'dd.MM.yyyy', locale: 'en-US', startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20)
      })
      instances.push(range)

      fixtureEl.querySelector('form').reset()
      range.setValidationState('invalid')
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(root().classList.contains('is-invalid')).toBeTrue()
      expect(fields().every(field => field.classList.contains('is-invalid'))).toBeTrue()
    })

    it('should not invent a state the markup never gave', () => {
      const range = build({ startDate: new Date(2026, 0, 1), endDate: new Date(2026, 0, 5) })
      const element = root()

      range.setRange(new Date(2026, 1, 1), new Date(2026, 1, 5))
      range.reset()

      expect(element.classList.contains('is-invalid')).toBeFalse()
      expect(element.classList.contains('is-valid')).toBeFalse()
    })

    it('should put the valid option on the frame while the range holds', () => {
      const range = build({ validationState: 'valid' })

      expect(root().classList.contains('is-valid')).toBeTrue()

      range.setRange(new Date(2026, 6, 20), new Date(2026, 6, 14))

      expect(root().classList.contains('is-valid')).toBeFalse()
      expect(root().classList.contains('is-invalid')).toBeTrue()
      expect(fields().some(field => field.classList.contains('is-valid'))).toBeFalse()

      range.setRange(new Date(2026, 6, 20), new Date(2026, 6, 21))

      expect(fields().every(field => field.classList.contains('is-valid'))).toBeTrue()
    })

    it('should keep the submit verdict off the fields while the end is before the start', () => {
      const range = build({ startDate: new Date(2026, 6, 20), endDate: new Date(2026, 6, 14) }, '<form data-coreui-validate="valid"><div id="range"></div></form>')
      const form = fixtureEl.querySelector('form')

      form.addEventListener('submit', event => event.preventDefault())
      form.requestSubmit()

      expect(fields().some(field => field.classList.contains('is-valid'))).toBeFalse()

      range.setRange(new Date(2026, 6, 14), new Date(2026, 6, 20))

      expect(fields().every(field => field.classList.contains('is-valid'))).toBeTrue()
    })

    it('should keep the submit verdict off the fields under an invalid state the markup gives, also after the user edits the range, until the page clears it', () => {
      const range = build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) }, '<form data-coreui-validate="valid" novalidate><div id="range" data-coreui-validation-state="invalid"></div></form>')
      const form = fixtureEl.querySelector('form')

      form.addEventListener('submit', event => event.preventDefault())
      form.requestSubmit()

      expect(fields().some(field => field.classList.contains('is-valid'))).toBeFalse()

      typeIn(fields()[0])

      expect(fields().some(field => field.classList.contains('is-valid'))).toBeFalse()

      range.setValidationState(null)

      expect(fields().every(field => field.classList.contains('is-valid'))).toBeTrue()
    })

    it('should describe every section of both fields with the message after the frame while the end is before the start', () => {
      const range = build({ startDate: new Date(2026, 6, 20), endDate: new Date(2026, 6, 14) }, '<div id="range"></div><div class="invalid-feedback">Check-out has to be on or after check-in.</div>')
      const feedback = fixtureEl.querySelector('.invalid-feedback')
      const describedBy = () => [...root().querySelectorAll('.form-date-time-section')].map(section => section.getAttribute('aria-describedby'))

      expect(describedBy()).toEqual(Array.from({ length: 6 }, () => feedback.id))

      range.setRange(new Date(2026, 6, 14), new Date(2026, 6, 20))

      expect(describedBy()).toEqual(Array.from({ length: 6 }, () => null))
    })

    it('should mark only the sections of the end that has a limit error, and show the error on the frame', () => {
      build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 30), maxDate: new Date(2026, 6, 25) })

      expect(sectionsInvalid()).toEqual([null, null, null, 'true', 'true', 'true'])
      expect(root().classList.contains('is-invalid')).toBeTrue()
    })

    it('should show the order error to the change listeners of the field the user moves before the start', () => {
      build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 14) })
      const seen = []

      hiddenInputs()[1].addEventListener('change', () => {
        seen.push(sectionsInvalid())
      })
      typeIn(fields()[1], 'ArrowDown')

      expect(seen).toEqual([Array.from({ length: 6 }, () => 'true')])
    })

    it('should draw the order error a setRange leaves behind when it runs inside a date change listener of another', () => {
      const range = build({ startDate: new Date(2026, 6, 14), endDate: new Date(2026, 6, 20) })

      root().addEventListener('startDateChange.coreui.date-range-input', () => {
        range.setRange(new Date(2026, 6, 20), new Date(2026, 6, 14), true)
      }, { once: true })
      range.setRange(new Date(2026, 6, 15), new Date(2026, 6, 21), true)

      expect(sectionsInvalid()).toEqual(Array.from({ length: 6 }, () => 'true'))
      expect(root().classList.contains('is-invalid')).toBeTrue()
    })
  })

  describe('the order of the ends', () => {
    it('should send native input for a range an errorChange listener sets while the user moves the start past the end', () => {
      const { instance } = mountForm({ endDate: new Date(2026, 5, 20), startDate: new Date(2026, 5, 15) })
      const [startField] = hiddenInputs()
      const day = root().querySelectorAll('.form-date-time-section')[0]
      const inputs = []

      startField.addEventListener('input', () => inputs.push(startField.value))
      root().addEventListener('errorChange.coreui.date-input', event => {
        if (event.error === 'order') {
          instance.setRange(new Date(2026, 5, 10), new Date(2026, 5, 20), true)
        }
      })
      day.focus()

      for (let step = 0; step < 6; step++) {
        day.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowUp' }))
      }

      expect([startField.value, inputs.at(-1)]).toEqual(['10.06.2026', '10.06.2026'])
    })

    it('should block the submit at once for a pending digit that puts the end before the start, and draw it once the entry ends', () => {
      const range = build({ endDate: new Date(2026, 6, 20), endName: 'to', startDate: new Date(2026, 6, 10) }, '<form><div id="range"></div></form>')
      const form = fixtureEl.querySelector('form')
      const day = fields()[1].querySelector('[data-coreui-section="day"]')

      day.focus()
      day.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: '1' }))

      expect([range.getEndDate(), new FormData(form).get('to'), form.checkValidity(), root().classList.contains('is-invalid'), day.getAttribute('aria-invalid')]).toEqual([new Date(2026, 6, 1), '01.07.2026', false, false, null])

      day.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowRight' }))

      expect([root().classList.contains('is-invalid'), day.getAttribute('aria-invalid')]).toEqual([true, 'true'])
    })

    it('should lift the block at once for a pending digit that puts the start back before the end, and keep the drawn order until the entry ends', () => {
      build({ endDate: new Date(2026, 6, 10), startDate: new Date(2026, 6, 20) }, '<form><div id="range"></div></form>')
      const day = fields()[0].querySelector('[data-coreui-section="day"]')

      day.focus()
      day.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: '1' }))

      expect([fixtureEl.querySelector('form').checkValidity(), root().classList.contains('is-invalid')]).toEqual([true, true])
    })

    const orderMessage = Object.assign(document.createElement('input'), { min: '2026-06-15', type: 'date', value: '2026-06-10' }).validationMessage
    const errorFields = () => getValueFields(root()).map(field => field.previousElementSibling)
    const mountForm = (config = {}, attributes = '') => {
      const instance = build({ endName: 'to', startName: 'from', ...config }, `<form${attributes}><div id="range"></div><button type="submit">Send</button></form>`)
      const form = fixtureEl.querySelector('form')
      const submitted = []

      form.addEventListener('submit', event => {
        submitted.push([...new FormData(form).keys()])
        event.preventDefault()
      })

      return { form, instance, submitted }
    }

    const reversed = { endDate: new Date(2026, 5, 10), startDate: new Date(2026, 5, 15) }

    it('should block the submit for an incomplete end, required or not, and put focus on its first empty section', () => {
      for (const required of [false, true]) {
        const { form, submitted } = mountForm({ required, startDate: new Date(2026, 5, 15) })
        const sections = fields()[1].querySelectorAll('.form-date-time-section')

        sections[0].focus()
        for (const key of '2012') {
          document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
        }

        fixtureEl.querySelector('button').focus()
        form.requestSubmit()

        expect(submitted).toEqual([])
        expect(errorFields().map(field => field.validity.customError)).toEqual([false, true])
        expect(root()).not.toHaveClass('is-invalid')
        expect(document.activeElement).toBe(sections[2])
      }
    })

    it('should leave the order out while an end has its own error, and take it again once that error goes', () => {
      const { form, instance } = mountForm({ disabledDates: [new Date(2026, 5, 15)], ...reversed })
      const errors = []

      root().addEventListener('errorChange.coreui.date-input', event => errors.push(event.error))

      expect(instance.isRangeValid()).toBeTrue()
      expect(errorFields().map(field => field.validationMessage)).toEqual(['This date is not available.', ''])

      instance.setStartDate(new Date(2026, 5, 14))

      expect(instance.isRangeValid()).toBeFalse()
      expect(errorFields()[0].validationMessage).toEqual('')
      expect(errorFields()[1].validity.customError).toBeTrue()
      expect(errors).toEqual([null, 'order'])
      expect(form.checkValidity()).toBeFalse()
    })

    it('should give both ends the message for a disabled date it is given', () => {
      mountForm({ disabledDateMessage: 'Closed that day', disabledDates: [new Date(2026, 5, 15)], endDate: new Date(2026, 5, 15), startDate: new Date(2026, 5, 15) })

      expect(errorFields().map(field => field.validationMessage)).toEqual(['Closed that day', 'Closed that day'])
    })

    it('should leave the order out while an end is a date that does not exist', () => {
      const { form, instance } = mountForm({ endDate: new Date(2026, 0, 31), format: 'MM/dd/yyyy', invalidDateMessage: 'No such day', startDate: new Date(2026, 5, 15) })
      const month = fields()[1].querySelector('.form-date-time-section')
      const step = key => month.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
      const state = () => [instance.isRangeValid(), errorFields()[1].validationMessage, instance.getStartDate(), form.checkValidity()]

      expect(instance.isRangeValid()).toBeFalse()

      month.focus()
      step('ArrowUp')
      expect(state()).toEqual([true, 'No such day', new Date(2026, 5, 15), false])

      step('ArrowDown')
      expect([instance.isRangeValid(), instance.getEndDate()]).toEqual([false, new Date(2026, 0, 31)])
    })

    it('should report each end with its own error, and the order only through errorChange of the end', () => {
      const instance = build({ maxDate: new Date(2026, 5, 20) })
      const seen = []

      for (const name of ['startDateChange', 'endDateChange']) {
        root().addEventListener(`${name}.coreui.date-range-input`, event => seen.push([name, event.date.getDate(), event.error]))
      }

      fields()[1].addEventListener('errorChange.coreui.date-input', event => seen.push(['end error', event.error]))
      instance.setRange(new Date(2026, 5, 18), new Date(2026, 5, 25), true)
      instance.setStartDate(new Date(2026, 5, 19), true)
      instance.setEndDate(new Date(2026, 5, 12), true)

      expect(seen).toEqual([
        ['startDateChange', 18, null],
        ['endDateChange', 25, 'maxDate'],
        ['end error', 'maxDate'],
        ['startDateChange', 19, null],
        ['endDateChange', 12, null],
        ['end error', 'order']
      ])
    })

    it('should set both ends and the order block before the first event of a range', () => {
      const { form, instance } = mountForm({ endDate: new Date(2026, 5, 20), startDate: new Date(2026, 5, 15) })
      const seen = []

      for (const field of hiddenInputs()) {
        field.addEventListener('input', () => seen.push(['input', form.checkValidity()]))
      }

      root().addEventListener('startDateChange.coreui.date-range-input', () => seen.push(['start', form.checkValidity(), instance.getEndDate().getDate()]))
      instance.setRange(new Date(2026, 5, 25), new Date(2026, 5, 22), true)

      expect(seen).toEqual([['input', false], ['input', false], ['start', false, 22]])
    })

    it('should block the submit of a reversed range, required or not, with the message of a date before the start on the error control of the end', () => {
      for (const required of [false, true]) {
        const { form, instance, submitted } = mountForm({ ...reversed, required })
        const invalid = []

        form.addEventListener('invalid', event => invalid.push(event.target), true)
        form.requestSubmit()

        expect(submitted).toEqual([])
        expect(invalid[0]).toBe(errorFields()[1])
        expect(errorFields().map(field => field.validationMessage)).toEqual(['', orderMessage])
        expect(orderMessage).not.toBe('')
        expect(document.activeElement).toBe(instance.getEndElement().querySelector('.form-date-time-section'))

        instance.dispose()
        instances.length = 0
      }
    })

    it('should draw a reversed range at once in a plain, a validating and a novalidate form', () => {
      for (const attributes of ['', ' data-coreui-validate', ' novalidate']) {
        const { instance } = mountForm(reversed, attributes)

        expect(root().classList.contains('is-invalid'), attributes).toBeTrue()
        expect([...root().querySelectorAll('.form-date-time-section')].map(section => section.getAttribute('aria-invalid'))).toEqual(Array.from({ length: 6 }, () => 'true'))

        instance.dispose()
        instances.length = 0
      }
    })

    it('should set and lift the order block through setRange(), setStartDate(), clear(), reset() and a native reset', async () => {
      const { form, instance, submitted } = mountForm({ endDate: new Date(2026, 5, 20), startDate: new Date(2026, 5, 15) })
      const blocked = () => errorFields().map(field => field.validity.customError)

      instance.setRange(new Date(2026, 5, 15), new Date(2026, 5, 10))

      expect(blocked()).toEqual([false, true])

      instance.setStartDate(new Date(2026, 5, 5))

      expect(blocked()).toEqual([false, false])

      instance.setStartDate(new Date(2026, 5, 15))

      expect(blocked()).toEqual([false, true])

      instance.clear()

      expect(blocked()).toEqual([false, false])

      instance.setRange(new Date(2026, 5, 15), new Date(2026, 5, 10))
      instance.reset()

      expect(blocked()).toEqual([false, false])

      instance.setRange(new Date(2026, 5, 15), new Date(2026, 5, 10))
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(blocked()).toEqual([false, false])

      form.requestSubmit()

      expect(submitted).toEqual([['from', 'to']])
    })

    it('should block again once the restore runs after a native reset to a reversed starting range', async () => {
      const { form, instance } = mountForm(reversed)

      instance.setRange(new Date(2026, 5, 25), new Date(2026, 5, 22))
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(errorFields().map(field => field.validity.customError)).toEqual([false, true])
      expect(form.checkValidity()).toBeFalse()
    })

    it('should take the order from a change of the user on either end', () => {
      mountForm({ endDate: new Date(2026, 5, 20), startDate: new Date(2026, 5, 15) })
      const endDay = root().querySelectorAll('.form-date-time-section')[3]

      endDay.focus()

      for (let step = 0; step < 10; step++) {
        endDay.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowDown' }))
      }

      expect(errorFields()[1].validity.customError).toBeTrue()

      endDay.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowUp' }))
      endDay.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowUp' }))
      endDay.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowUp' }))
      endDay.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowUp' }))
      endDay.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowUp' }))

      expect(errorFields()[1].validity.customError).toBeFalse()
    })

    it('should keep one error control per end after a dispose and a new instance', () => {
      const { form, instance } = mountForm(reversed)

      instance.dispose()
      instances.length = 0

      expect(root().querySelectorAll('textarea')).toHaveLength(0)
      expect(form.checkValidity()).toBeTrue()

      instances.push(new DateRangeInput(root(), {
        ...reversed, endName: 'to', format: 'dd.MM.yyyy', locale: 'en-US', startName: 'from'
      }))

      expect([...root().querySelectorAll('textarea')].map(field => field.name)).toEqual(['', 'from', '', 'to'])
      expect(form.checkValidity()).toBeFalse()
    })
  })

  describe('keyboard', () => {
    const sections = element => [...element.querySelectorAll('.form-date-time-section')]
    const press = (target, key) => target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

    it('should carry the arrows across the separator', () => {
      build()
      const [start, end] = fields()
      const lastOfStart = sections(start).at(-1)
      const firstOfEnd = sections(end)[0]

      lastOfStart.focus()
      press(lastOfStart, 'ArrowRight')
      expect(document.activeElement).toBe(firstOfEnd)

      press(firstOfEnd, 'ArrowLeft')
      expect(document.activeElement).toBe(lastOfStart)
    })

    it('should leave an arrow with Alt, Control or Meta at the separator to the browser', () => {
      build()
      const [start, end] = fields()
      const lastOfStart = sections(start).at(-1)
      const firstOfEnd = sections(end)[0]

      for (const [target, key] of [[lastOfStart, 'ArrowRight'], [firstOfEnd, 'ArrowLeft']]) {
        for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
          const event = new KeyboardEvent('keydown', {
            key, bubbles: true, cancelable: true, [modifier]: true
          })

          target.focus()
          target.dispatchEvent(event)

          expect(event.defaultPrevented).toBeFalse()
          expect(document.activeElement).toBe(target)
        }
      }
    })

    it('should keep the arrows inside a field away from its edge', () => {
      build()
      const [start] = fields()
      const first = sections(start)[0]

      first.focus()
      press(first, 'ArrowRight')
      expect(start.contains(document.activeElement)).toBeTrue()
      expect(document.activeElement).not.toBe(first)
    })

    it('should mirror the crossing in RTL', () => {
      build({}, '<div id="range" dir="rtl"></div>')
      const [start, end] = fields()
      const lastOfStart = sections(start).at(-1)

      lastOfStart.focus()
      press(lastOfStart, 'ArrowLeft')
      expect(document.activeElement).toBe(sections(end)[0])
    })
  })

  describe('markup roles', () => {
    const OWN_MARKUP = `<div id="range">
        <div data-coreui-range-start></div>
        <span class="mx-2" data-coreui-range-separator><svg viewBox="0 0 16 16"><path d="M0 8h16"/></svg></span>
        <div data-coreui-range-end></div>
      </div>`

    it('should leave a disabled class on an adopted field to the range input, which stays enabled', () => {
      build({}, OWN_MARKUP.replace('<div data-coreui-range-start>', '<div data-coreui-range-start class="disabled">'))

      expect(getValueField(root().querySelector('[data-coreui-range-start]')).disabled).toBeFalse()
    })

    it('should adopt the hosts and the separator the author wrote', () => {
      const range = build({ startDate: new Date(2026, 6, 14) }, OWN_MARKUP)

      expect(root().querySelector('.form-control-icon')).toBeNull()
      expect(root().querySelector('[data-coreui-range-start] .form-date-time-section')).not.toBeNull()
      expect(root().querySelector('[data-coreui-range-end] .form-date-time-section')).not.toBeNull()
      expect(root().querySelector('[data-coreui-range-separator]').getAttribute('aria-hidden')).toEqual('true')
      expect(root().querySelector('[data-coreui-range-separator] svg').hasAttribute('aria-hidden')).toBeFalse()
      expect(range.getStartDate()).toEqual(new Date(2026, 6, 14))
    })

    it('should put a separator it creates between ends written in reverse order', () => {
      build({}, '<div id="range"><div data-coreui-range-end></div><div data-coreui-range-start></div></div>')
      const order = [...root().children].map(element => Object.keys(element.dataset)[0])

      expect(order).toEqual(['coreuiRangeEnd', 'coreuiRangeSeparator', 'coreuiRangeStart'])
    })

    it('should keep the aria-label of an end the author wrote', () => {
      build({ ariaStartLabel: 'Arrival' }, '<div id="range"><div data-coreui-range-start aria-label="Check-in"></div><div data-coreui-range-end></div></div>')

      expect(root().querySelector('[data-coreui-range-start]').getAttribute('aria-label')).toEqual('Check-in')
      expect(root().querySelector('[data-coreui-range-end]').getAttribute('aria-label')).toEqual('End date')
    })

    it('should move focus to the first empty section of the start date when a label of the range is clicked', () => {
      build({ format: 'dd.MM.yyyy' }, '<span id="stay-label" class="form-label">Stay</span><div id="range" aria-labelledby="stay-label"></div>')

      fixtureEl.querySelector('#stay-label').click()

      expect(document.activeElement).toEqual(fixtureEl.querySelector('.form-date-time-section'))
    })

    it('should leave the focus where it is when a label of a disabled range is clicked', () => {
      build({ disabled: true, format: 'dd.MM.yyyy' }, '<span id="stay-label" class="form-label">Stay</span><div id="range" aria-labelledby="stay-label"></div>')

      fixtureEl.querySelector('#stay-label').click()

      expect(document.activeElement).toEqual(document.body)
    })

    it('should make the host a group the page can name', () => {
      build({}, '<span id="stay-label">Stay</span><div id="range" aria-labelledby="stay-label"></div>')

      expect(root().getAttribute('role')).toEqual('group')
      expect(root().getAttribute('aria-labelledby')).toEqual('stay-label')
    })

    it('should write role group over a role in the markup', () => {
      build({}, '<div id="range" role="radiogroup"></div>')

      expect(root().getAttribute('role')).toEqual('group')
    })

    it('should move the aria-describedby of the host to both fields and give it back on dispose', () => {
      const range = build({}, '<div id="range" aria-describedby="stay-help"><div data-coreui-range-start></div><div data-coreui-range-end aria-describedby="end-help"></div></div>')
      const [start, end] = [root().querySelector('[data-coreui-range-start]'), root().querySelector('[data-coreui-range-end]')]

      expect(start.getAttribute('aria-describedby')).toEqual('stay-help')
      expect(end.getAttribute('aria-describedby')).toEqual('end-help stay-help')
      expect(root().hasAttribute('aria-describedby')).toBeFalse()

      range.dispose()

      expect(root().getAttribute('aria-describedby')).toEqual('stay-help')
      expect(start.hasAttribute('aria-describedby')).toBeFalse()
      expect(end.getAttribute('aria-describedby')).toEqual('end-help')
    })

    it('should list a host description a field already carries once', () => {
      const range = build({}, '<div id="range" aria-describedby="stay-help"><div data-coreui-range-start aria-describedby="stay-help"></div><div data-coreui-range-end></div></div>')
      const start = root().querySelector('[data-coreui-range-start]')

      expect(start.getAttribute('aria-describedby')).toEqual('stay-help')

      range.dispose()

      expect(root().getAttribute('aria-describedby')).toEqual('stay-help')
      expect(start.getAttribute('aria-describedby')).toEqual('stay-help')
    })

    it('should leave a description the page changed after init on dispose', () => {
      const range = build({}, '<div id="range" aria-describedby="stay-help"><div data-coreui-range-start></div><div data-coreui-range-end></div></div>')
      const start = root().querySelector('[data-coreui-range-start]')

      start.setAttribute('aria-describedby', 'stay-help stay-error')
      root().setAttribute('aria-describedby', 'new-help')
      range.dispose()

      expect(start.getAttribute('aria-describedby')).toEqual('stay-help stay-error')
      expect(root().getAttribute('aria-describedby')).toEqual('new-help')
    })

    it('should mark the parts it builds with the same roles', () => {
      build({})

      expect(root().querySelector('[data-coreui-range-start]')).toEqual(root().children[0])
      expect(root().querySelector('[data-coreui-range-separator]')).toEqual(root().children[1])
      expect(root().querySelector('[data-coreui-range-end]')).toEqual(root().children[2])
    })

    it('should put the parts it generates around the ones the author wrote', () => {
      const order = (html, config = {}) => {
        build(config, `<div id="range">${html}</div>`)
        return [...root().children].map(child => {
          const part = child.matches('[data-coreui-range-start], [data-coreui-range-separator], [data-coreui-range-end]') ?
            child :
            child.querySelector('[data-coreui-range-start], [data-coreui-range-end]')

          if (part.hasAttribute('data-coreui-range-start')) {
            return 'start'
          }

          return part.hasAttribute('data-coreui-range-end') ? 'end' : 'separator'
        })
      }

      expect(order('<div data-coreui-range-end></div>')).toEqual(['start', 'separator', 'end'])
      expect(order('<span data-coreui-range-separator>to</span>')).toEqual(['start', 'separator', 'end'])
      expect(order('<div data-coreui-range-start></div><div data-coreui-range-end></div>')).toEqual(['start', 'separator', 'end'])
      expect(order('<span data-coreui-range-separator>to</span><div data-coreui-range-end></div>')).toEqual(['start', 'separator', 'end'])
      expect(order('<div data-coreui-range-start></div>')).toEqual(['start', 'separator', 'end'])
      expect(order('<div data-coreui-range-end></div>', { startFloatingLabel: 'From' })).toEqual(['start', 'separator', 'end'])
    })

    it('should keep the generated parts next to the separator when the author wrote more after it', () => {
      build({}, '<div id="range"><span data-coreui-range-separator>to</span><span id="note">nights</span></div>')
      const separator = root().querySelector('[data-coreui-range-separator]')

      expect(separator.previousElementSibling.hasAttribute('data-coreui-range-start')).toBeTrue()
      expect(separator.nextElementSibling.hasAttribute('data-coreui-range-end')).toBeTrue()
      expect(root().lastElementChild.id).toEqual('note')
    })

    it('should put the generated parts beside a wrapper the author wrote around an end', () => {
      build({}, '<div id="range"><div class="form-floating" id="end-wrapper"><div data-coreui-range-end id="end"></div><label for="end">To</label></div></div>')
      const wrapper = root().querySelector('#end-wrapper')

      expect(wrapper.querySelector('[data-coreui-range-separator], [data-coreui-range-start]')).toBeNull()
      expect([...root().children].indexOf(wrapper)).toEqual(2)
      expect(root().children[1].hasAttribute('data-coreui-range-separator')).toBeTrue()
    })

    it('should tab from the start to the end when the author wrote only the end', () => {
      build({}, '<div id="range"><div data-coreui-range-end></div></div>')
      const tabStops = [...root().querySelectorAll('.form-date-time-section[tabindex="0"]')]

      expect(tabStops[0].closest('[data-coreui-range-start]')).not.toBeNull()
      expect(tabStops[1].closest('[data-coreui-range-end]')).not.toBeNull()
    })

    it('should leave the author\'s elements in place on dispose', () => {
      const range = build({}, OWN_MARKUP)

      range.dispose()
      instances.length = 0

      expect(root().querySelector('[data-coreui-range-start]')).not.toBeNull()
      expect(root().querySelector('[data-coreui-range-separator] svg')).not.toBeNull()
      expect(root().querySelector('[data-coreui-range-end]')).not.toBeNull()
    })
  })

  describe('fieldset', () => {
    it('should not autofocus inside a disabled fieldset', () => {
      build({ autofocus: true }, '<fieldset disabled><div id="range"></div></fieldset>')

      expect(document.activeElement).toEqual(document.body)
    })

    it('should disable both ends when the fieldset is disabled later', () => {
      const instance = build({}, '<fieldset><div id="range"></div></fieldset>')

      fixtureEl.querySelector('fieldset').disabled = true

      expect([...instance._element.querySelectorAll('.form-date-time-section')].every(section => section.getAttribute('aria-disabled') === 'true')).toBeTrue()
    })

    it('should disable both ends with a fieldset and enable them with it', () => {
      const instance = build({}, '<fieldset disabled><div id="range"></div></fieldset>')
      const sections = () => [...instance._element.querySelectorAll('.form-date-time-section')]

      expect(sections().every(section => section.tabIndex === -1 && section.getAttribute('aria-disabled') === 'true')).toBeTrue()

      fixtureEl.querySelector('fieldset').disabled = false

      expect(sections().some(section => section.tabIndex === 0)).toBeTrue()
      expect(sections().every(section => section.isContentEditable)).toBeTrue()
    })
  })

  describe('dispose', () => {
    it('should leave the separator the author wrote in place', () => {
      const range = build({}, '<div id="range"><span data-coreui-range-separator="to"><svg viewBox="0 0 1 1"></svg>to</span></div>')
      const separator = fixtureEl.querySelector('[data-coreui-range-separator]')

      range.dispose()
      instances.length = 0

      expect(root().contains(separator)).toBeTrue()
      expect(separator.getAttribute('data-coreui-range-separator')).toEqual('to')
    })

    it('should hide the separator the author wrote from assistive technology over an aria-hidden in the markup', () => {
      build({}, '<div id="range"><span data-coreui-range-separator aria-hidden="false"><svg viewBox="0 0 1 1"></svg>to</span></div>')

      expect(fixtureEl.querySelector('[data-coreui-range-separator]').getAttribute('aria-hidden')).toEqual('true')
    })

    it('should follow its own options when built again after a dispose with others', () => {
      fixtureEl.innerHTML = '<div id="range"></div>'
      const element = root()

      new DateRangeInput(element, { disabled: true, locale: 'en-US', size: 'lg' }).dispose()
      instances.push(new DateRangeInput(element, { locale: 'en-US', size: 'sm' }))

      expect(element.classList.contains('form-control-sm')).toBeTrue()
      expect(element.classList.contains('form-control-lg')).toBeFalse()
      expect(element.getAttribute('role')).toEqual('group')
      expect(element.querySelectorAll('[data-coreui-range-separator]')).toHaveLength(1)
      expect(hiddenInputs().some(field => field.disabled)).toBeFalse()
    })

    it('should remove the parts it built', () => {
      const range = build()

      range.dispose()
      instances.length = 0

      expect(root().children).toHaveLength(0)
    })
  })

  describe('jQueryInterface', () => {
    it('should create date-range-input', () => {
      fixtureEl.innerHTML = '<div id="range"></div>'

      jQueryMock.fn.dateRangeInput = DateRangeInput.jQueryInterface
      jQueryMock.elements = [root()]
      jQueryMock.fn.dateRangeInput.call(jQueryMock)

      expect(DateRangeInput.getInstance(root())).not.toBeNull()
      DateRangeInput.getInstance(root()).dispose()
    })

    it('should pass the arguments to the method', () => {
      fixtureEl.innerHTML = '<div id="range"></div>'

      jQueryMock.fn.dateRangeInput = DateRangeInput.jQueryInterface
      jQueryMock.elements = [root()]

      const instance = DateRangeInput.getOrCreateInstance(root())
      const spy = spyOn(instance, 'setRange')

      jQueryMock.fn.dateRangeInput.call(jQueryMock, 'setRange', new Date(2027, 0, 15), new Date(2027, 0, 20))

      expect(spy).toHaveBeenCalledWith(new Date(2027, 0, 15), new Date(2027, 0, 20))
      instance.dispose()
    })

    it('should throw error on undefined method', () => {
      const range = build()

      jQueryMock.fn.dateRangeInput = DateRangeInput.jQueryInterface
      jQueryMock.elements = [root()]

      expect(() => {
        jQueryMock.fn.dateRangeInput.call(jQueryMock, 'undefinedMethod')
      }).toThrowError(TypeError, 'No method named "undefinedMethod"')

      range.clear()
    })
  })

  describe('data-api', () => {
    it('should initialise elements carrying the attribute on load', () => {
      fixtureEl.innerHTML = '<div id="range" data-coreui-date-range-input data-coreui-start-name="from"></div>'

      window.dispatchEvent(new Event('load'))

      expect(DateRangeInput.getInstance(root())).toBeInstanceOf(DateRangeInput)
      expect(hiddenInputs()[0].name).toEqual('from')
      DateRangeInput.getInstance(root()).dispose()
    })
  })

  describe("datetime type", () => {
    it("should carry the time through to both fields", () => {
      const instance = build({ format: "dd.MM.yyyy HH:mm", type: "datetime" })

      for (const field of fields()) {
        expect([...field.querySelectorAll(".form-date-time-section")].map(section => section.dataset.coreuiSection))
          .toEqual(["day", "month", "year", "hour", "minute"])
      }

      instance.dispose()
    })

    it("should emit startDateChange when only the time moves", () => {
      const instance = build({
        endDate: new Date(2026, 6, 20, 10, 0),
        format: "dd.MM.yyyy HH:mm",
        startDate: new Date(2026, 6, 14, 10, 0),
        type: "datetime"
      })
      const spy = jasmine.createSpy("startDateChange")
      root().addEventListener("startDateChange.coreui.date-range-input", spy)

      const hour = fields()[0].querySelectorAll(".form-date-time-section")[3]
      hour.focus()
      hour.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true, cancelable: true }))
      hour.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true, cancelable: true }))

      expect(instance.getStartDate()).toEqual(new Date(2026, 6, 14, 11, 0))
      expect(spy).toHaveBeenCalled()

      instance.dispose()
    })
  })

  describe('a format without a year', () => {
    const type = (field, keys) => {
      field.querySelector('.form-date-time-section').focus()

      for (const key of keys) {
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
      }
    }

    beforeEach(() => {
      vi.useFakeTimers({ now: new Date(2026, 11, 22, 9), toFake: ['Date'] })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should give both typed ends the same year', () => {
      const range = build({ format: 'MM/dd', referenceYear: 2027 })
      type(fields()[0], '1228')
      type(fields()[1], '0103')

      expect([range.getStartDate(), range.getEndDate(), range.isRangeValid()]).toEqual([new Date(2027, 11, 28), new Date(2027, 0, 3), false])
    })

    it('should give an empty end the year of the other end', () => {
      const range = build({ format: 'MM/dd', startDate: new Date(2027, 0, 3) })
      type(fields()[1], '0105')

      expect([range.getEndDate(), range.isRangeValid()]).toEqual([new Date(2027, 0, 5), true])

      range.setStartDate(null)
      type(fields()[0], '0102')

      expect(range.getStartDate()).toEqual(new Date(2027, 0, 2))

      range.clear()
      type(fields()[1], '1230')

      expect(range.getEndDate()).toEqual(new Date(2026, 11, 30))
    })

    it('should give an empty end the year of the other end before referenceYear', () => {
      const range = build({ format: 'MM/dd', referenceYear: 2000, startDate: new Date(2027, 0, 3) })
      type(fields()[1], '0105')

      expect(range.getEndDate()).toEqual(new Date(2027, 0, 5))

      range.setStartDate(null)
      type(fields()[0], '0102')

      expect(range.getStartDate()).toEqual(new Date(2027, 0, 2))
    })

    it('should give an empty end the year of the other end while a section of that end is missing', () => {
      const range = build({ format: 'MM/dd', startDate: new Date(2027, 0, 3) })
      const day = fields()[0].querySelectorAll('.form-date-time-section')[1]
      day.focus()
      day.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Backspace' }))
      type(fields()[1], '0105')
      day.focus()
      day.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: '4' }))

      expect([range.getStartDate(), range.getEndDate(), range.isRangeValid()]).toEqual([new Date(2027, 0, 4), new Date(2027, 0, 5), true])
    })

    it('should announce the bounds of an empty end in the year of the other end', () => {
      build({ format: 'ww', referenceYear: 2026, startDate: new Date(2027, 2, 1) })

      expect(fields()[1].querySelector('.form-date-time-section').getAttribute('aria-valuemax')).toEqual('52')
    })

    it('should keep the year of an end that is typed over', () => {
      const range = build({ endDate: new Date(2028, 0, 14), format: 'MM/dd', startDate: new Date(2028, 0, 10) })
      fields()[0].querySelector('.form-date-time-section').focus()
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ctrlKey: true, key: 'a' }))
      type(fields()[0], '0108')

      expect([range.getStartDate(), range.isRangeValid()]).toEqual([new Date(2028, 0, 8), true])
    })
  })
})
