/*!
 * A column of the time roll scrolls to its selected cell, else to its first enabled cell, so the
 * scroll position only shows with the stylesheet that makes the column scroll.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import TimePicker from '../../src/time-picker.js'

let container
let picker

const open = async config => {
  container = document.createElement('div')
  container.innerHTML = '<div id="picker"></div>'
  document.body.append(container)
  picker = new TimePicker(container.querySelector('#picker'), { locale: 'en-GB', seconds: false, ...config })
  picker.show()
  await new Promise(resolve => {
    setTimeout(resolve, 600)
  })

  const [hours, minutes] = container.ownerDocument.querySelectorAll('.time-picker-body .time-picker-col')
  const top = (column, label) => [...column.querySelectorAll('.time-picker-cell')].find(cell => cell.textContent === label).offsetTop

  return { hours, minutes, top }
}

describe('TimePicker roll scrolling', () => {
  afterEach(() => {
    picker?.dispose()
    picker = null
    container?.remove()
    container = null
  })

  it('should scroll an empty column with limits to its first enabled cell', async () => {
    const { hours, minutes, top } = await open({ maxDate: '17:00', minDate: '09:00' })

    expect(hours.scrollTop).toBe(top(hours, '09'))
    expect(minutes.scrollTop).toBe(0)
  })

  it('should scroll a column to its selected cell', async () => {
    const { hours, minutes, top } = await open({ time: '14:30' })

    expect(hours.scrollTop).toBe(top(hours, '14'))
    expect(minutes.scrollTop).toBe(top(minutes, '30'))
  })
})
