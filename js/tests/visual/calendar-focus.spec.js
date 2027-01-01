import { userEvent } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Calendar from '../../src/calendar.js'

describe('Calendar focus with the stylesheet', () => {
  it('should keep the focus on the year when the click lands on the heading of a calendar of years', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const calendar = new Calendar(container, { locale: 'en-US', selectionType: 'year', startDate: new Date(2026, 0, 1) })
    const year = container.querySelector('td[tabindex="0"]')

    year.focus()
    await userEvent.click(container.querySelector('.btn-year'), { force: true })

    expect(document.activeElement).toBe(year)

    calendar.dispose()
    container.remove()
  })
})
