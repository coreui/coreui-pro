// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import DateInput from '../../src/date-input.js'
import DatePicker from '../../src/date-picker.js'
import DateRangeInput from '../../src/date-range-input.js'
import DateRangePicker from '../../src/date-range-picker.js'

const PAIR = ['Data zameldowania', 'Data wymeldowania']

describe('Date placeholder with the stylesheet', () => {
  let container

  const mount = (Component, config, wrapper = '') => {
    container?.remove()
    container = document.createElement('div')
    container.style.cssText = 'padding: 1rem; width: 420px;'
    container.innerHTML = wrapper ? `<div class="${wrapper}"><div id="host"></div><label>Label</label></div>` : '<div id="host"></div>'
    document.body.append(container)
    return new Component(container.querySelector('#host'), { locale: 'en-US', ...config })
  }

  const fields = () => [...container.querySelectorAll('.form-date-time')]
  const text = field => {
    const { content } = getComputedStyle(field, '::before')
    return content === 'none' ? null : content
  }

  const states = () => fields().map(field => ({
    mask: getComputedStyle(field.querySelector('.form-date-time-section')).opacity === '1',
    text: text(field)
  }))
  const shown = value => ({ mask: false, text: `"${value}" / ""` })
  const MASK = { mask: true, text: null }
  const NOTHING = { mask: false, text: null }

  afterEach(() => {
    container.remove()
    container = null
  })

  for (const [name, Component] of [['Date Input', DateInput], ['Date Picker', DatePicker]]) {
    it(`shows the placeholder of a ${name} instead of its mask until the field has focus or a value`, () => {
      const instance = mount(Component, { placeholder: 'Pick a date' })
      expect(states()).toEqual([shown('Pick a date')])

      const section = container.querySelector('.form-date-time-section')
      section.focus()
      expect(states()).toEqual([MASK])

      section.blur()
      expect(states()).toEqual([shown('Pick a date')])

      instance.setDate(new Date(2026, 6, 14))
      expect(states()).toEqual([MASK])

      instance.clear()
      expect(states()).toEqual([shown('Pick a date')])
    })
  }

  it('keeps the mask once one section is typed', () => {
    mount(DateInput, { placeholder: 'Pick a date' })
    const section = container.querySelector('.form-date-time-section')

    section.focus()
    section.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    section.blur()

    expect(states()).toEqual([MASK])
  })

  it('shows the mask of a field without a placeholder', () => {
    mount(DateInput, {})

    expect(states()).toEqual([MASK])
  })

  for (const [name, Component] of [['Date Range Input', DateRangeInput], ['Date Range Picker', DateRangePicker]]) {
    it(`gives the pair of a ${name} fields of one width with more room than the mask`, () => {
      mount(Component, { placeholder: PAIR })
      const [start, end] = fields()

      expect(states()).toEqual(PAIR.map(value => shown(value)))
      expect(Math.abs(start.offsetWidth - end.offsetWidth)).toBeLessThanOrEqual(1)

      const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(start)
      const room = start.clientWidth - Number.parseFloat(paddingInlineStart) - Number.parseFloat(paddingInlineEnd)
      const sections = [...start.querySelectorAll('.form-date-time-section')]
      const mask = sections.at(-1).getBoundingClientRect().right - sections[0].getBoundingClientRect().left

      expect(room).toBeGreaterThan(mask + 10)
    })
  }

  it('keeps the start field of a range as wide as its mask without a placeholder', () => {
    mount(DateRangeInput, {})
    const [start, end] = fields()

    expect(start.offsetWidth).toBeLessThan(end.offsetWidth)
  })

  it('leaves the field to a resting floating label', () => {
    for (const Component of [DateInput, DatePicker]) {
      mount(Component, { placeholder: 'Pick a date' }, 'form-floating')
      expect(states()).toEqual([NOTHING])
    }

    mount(DateRangePicker, { placeholder: PAIR }, 'form-floating')
    expect(states()).toEqual([NOTHING, NOTHING])
  })

  it('shows the placeholder under a label that always floats', () => {
    mount(DateInput, { placeholder: 'Pick a date' }, 'form-floating form-floating-always')
    expect(states()).toEqual([shown('Pick a date')])

    mount(DateRangePicker, { placeholder: PAIR, startFloatingLabel: 'From', endFloatingLabel: 'To' })
    expect(states()).toEqual([NOTHING, NOTHING])

    container.classList.add('form-floating-always')
    expect(states()).toEqual(PAIR.map(value => shown(value)))
  })
})
