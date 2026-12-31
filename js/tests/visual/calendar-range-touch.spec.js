import { cdp } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Calendar from '../../src/calendar.js'
import DateRangePicker from '../../src/date-range-picker.js'

describe('Calendar range on a touch screen with the stylesheet', () => {
  let container

  const mount = () => {
    container = document.createElement('div')
    container.innerHTML = '<div></div>'
    document.body.append(container)
    return container.firstElementChild
  }

  const cell = text => [...document.querySelectorAll('td.calendar-cell:not(.previous, .next)')].find(node => node.textContent.trim() === text)

  const tap = async node => {
    const frame = window.frameElement.getBoundingClientRect()
    const scale = frame.width / window.innerWidth
    const box = node.getBoundingClientRect()
    const point = {
      x: frame.left + ((box.left + (box.width / 2)) * scale),
      y: frame.top + ((box.top + (box.height / 2)) * scale)
    }

    await cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await new Promise(resolve => {
      setTimeout(resolve, 350)
    })
  }

  beforeEach(async () => {
    await cdp().send('Emulation.setTouchEmulationEnabled', { enabled: true })
  })

  afterEach(async () => {
    container.remove()
    await cdp().send('Emulation.setTouchEmulationEnabled', { enabled: false })
  })

  for (const [selectionType, start, end] of [['day', '10', '24'], ['week', '10', '24'], ['month', 'Mar', 'Sep']]) {
    it(`should select the range end with one tap when selectionType is ${selectionType}`, async () => {
      const element = mount()
      const ends = []
      element.addEventListener('endDateChange.coreui.calendar', event => ends.push(event.date))
      const calendar = new Calendar(element, {
        calendarDate: new Date(2026, 5, 1), locale: 'en-US', range: true, selectionType
      })

      await tap(cell(start))
      await tap(cell(end))

      expect(ends).toHaveSize(1)
      calendar.dispose()
    })
  }

  it('should select the range end with one tap in the date range picker', async () => {
    const element = mount()
    const picker = new DateRangePicker(element, {
      calendarDate: new Date(2026, 5, 1), calendars: 1, locale: 'en-US'
    })
    const ends = []
    element.addEventListener('endDateChange.coreui.date-range-picker', event => ends.push(event.date))
    picker.show()

    await tap(cell('10'))
    await tap(cell('24'))

    expect(ends).toHaveSize(1)
    picker.dispose()
  })
})
