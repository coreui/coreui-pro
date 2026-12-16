import { cdp } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Calendar from '../../src/calendar.js'
import DatePicker from '../../src/date-picker.js'

describe('Calendar page animation with the stylesheet', () => {
  let container

  const mount = (config = {}, attributes = '') => {
    container = document.createElement('div')
    container.innerHTML = `<div class="d-inline-flex"${attributes}><div></div></div>`
    document.body.append(container)
    return new Calendar(container.querySelector('div > div'), { calendarDate: new Date(2026, 11, 1), locale: 'en-US', ...config })
  }

  const element = calendar => calendar._element
  const panels = calendar => [...element(calendar).querySelectorAll('.calendar')]
  const ghosts = calendar => [...element(calendar).querySelectorAll('.calendar-ghost')]
  const liveBody = panel => panel.querySelector('[role="grid"] > tbody')
  const left = node => Number.parseFloat(getComputedStyle(node).left)
  const label = panel => panel.querySelector('[role="grid"]').getAttribute('aria-label')
  const click = (calendar, selector) => element(calendar).querySelector(selector).click()
  const finish = calendar => Promise.all(element(calendar).getAnimations({ subtree: true }).map(animation => new Promise(resolve => {
    animation.addEventListener('finish', () => setTimeout(resolve))
    animation.finish()
  })))

  afterEach(async () => {
    container.remove()
    await cdp().send('Emulation.setEmulatedMedia', { features: [] })
  })

  it('should slide the next month in from the right and the shown one out to the left', async () => {
    const calendar = mount()
    const [panel] = panels(calendar)

    click(calendar, '.btn-next')

    const [ghost] = ghosts(calendar)
    const [incoming] = liveBody(panel).getAnimations()
    const leaving = ghost.querySelector('tbody')

    for (const animation of element(calendar).getAnimations({ subtree: true })) {
      animation.pause()
      animation.currentTime = 0
    }

    expect(leaving.getBoundingClientRect().top).toBe(liveBody(panel).getBoundingClientRect().top)
    expect(leaving.getBoundingClientRect().left).toBe(liveBody(panel).getBoundingClientRect().left - Number.parseFloat(getComputedStyle(liveBody(panel)).left))
    const [outgoing] = ghost.querySelector('tbody').getAnimations()
    const distance = panel.querySelector('[role="grid"]').offsetLeft + panel.querySelector('[role="grid"]').offsetWidth

    expect(label(panel)).toBe('January 2027')
    expect(incoming.effect.getKeyframes().map(frame => frame.left)).toEqual([`${distance}px`, '0px'])
    expect(outgoing.effect.getKeyframes().map(frame => [frame.left, frame.opacity])).toEqual([['0px', '1'], [`${-distance}px`, '0']])
    expect(getComputedStyle(panel).overflow).toBe('clip')

    await finish(calendar)

    expect(ghosts(calendar)).toHaveSize(0)
    expect(left(liveBody(panel))).toBe(0)
  })

  it('should slide the previous month in from the left', () => {
    const calendar = mount()
    const [panel] = panels(calendar)

    click(calendar, '.btn-prev')

    expect(label(panel)).toBe('November 2026')
    expect(liveBody(panel).getAnimations()[0].effect.getKeyframes()[0].left).toMatch(/^-\d/)
  })

  it('should slide the next month in from the left in a right-to-left calendar', () => {
    const calendar = mount({}, ' dir="rtl"')
    const [panel] = panels(calendar)

    click(calendar, '.btn-next')

    expect(liveBody(panel).getAnimations()[0].effect.getKeyframes()[0].left).toMatch(/^-\d/)
  })

  it('should move every panel the same way', () => {
    const calendar = mount({ calendars: 3 })

    click(calendar, '.btn-next')

    expect(ghosts(calendar)).toHaveSize(3)
    expect(panels(calendar).map(panel => liveBody(panel).getAnimations()[0].effect.getKeyframes()[0].left)).toEqual(Array.from({ length: 3 }, () => expect.stringMatching(/^\d/)))
  })

  it('should keep the outgoing copy out of the focus order and the cell queries', () => {
    const calendar = mount()

    click(calendar, '.btn-next')

    const [ghost] = ghosts(calendar)

    expect(ghost.inert).toBeTrue()
    expect(ghost.getAttribute('aria-hidden')).toBe('true')
    expect(ghost.querySelectorAll('[tabindex], [id], [data-coreui-date], [data-coreui-selectable], [aria-describedby]')).toHaveSize(0)
  })

  it('should put the focus on the target cell at once after PageDown', () => {
    const calendar = mount()
    const cell = element(calendar).querySelector('[role="grid"] [tabindex="0"]')

    cell.focus()
    cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }))

    expect(ghosts(calendar)).toHaveSize(1)
    expect(document.activeElement.closest('[role="grid"]')).toBe(panels(calendar)[0].querySelector('[role="grid"]'))
    expect(document.activeElement.getAttribute('data-coreui-date')).toBe(new Date(2027, 0, 1).toDateString())
  })

  it('should not slide when the shown page stays, even if the date moves within it', () => {
    const calendar = mount()

    calendar.setCalendarDate(new Date(2026, 11, 20))

    expect(ghosts(calendar)).toHaveSize(0)
    expect(liveBody(panels(calendar)[0]).getAnimations()).toHaveSize(0)
  })

  it('should slide a year in the months view and not slide when the view changes', () => {
    const calendar = mount()

    click(calendar, '.btn-month')

    expect(ghosts(calendar)).toHaveSize(0)

    click(calendar, '.btn-double-next')

    expect(ghosts(calendar)).toHaveSize(1)
  })

  it('should drop the outgoing copy when the view changes during the slide', () => {
    const calendar = mount()

    click(calendar, '.btn-next')
    click(calendar, '.btn-month')

    expect(ghosts(calendar)).toHaveSize(0)
    expect(liveBody(panels(calendar)[0]).getAnimations()).toHaveSize(0)
  })

  it('should keep the incoming page moving when the same page is drawn again', () => {
    const calendar = mount()
    const [panel] = panels(calendar)

    click(calendar, '.btn-next')
    liveBody(panel).getAnimations()[0].currentTime = 60

    const before = left(liveBody(panel))

    calendar.refresh()

    expect(left(liveBody(panel))).toBe(before)
    expect(liveBody(panel).getAnimations()).toHaveSize(1)
  })

  it('should let the page caught by the next click leave from where it is', () => {
    const calendar = mount()
    const [panel] = panels(calendar)

    click(calendar, '.btn-next')
    liveBody(panel).getAnimations()[0].currentTime = 60

    const caught = `${left(liveBody(panel))}px`

    click(calendar, '.btn-next')

    const newest = ghosts(calendar).at(-1).querySelector('tbody').getAnimations().at(-1)

    expect(ghosts(calendar)).toHaveSize(2)
    expect(newest.effect.getKeyframes()[0].left).toBe(caught)
  })

  it('should not slide with animation turned off', () => {
    const calendar = mount({ animation: false })

    click(calendar, '.btn-next')

    expect(ghosts(calendar)).toHaveSize(0)
    expect(liveBody(panels(calendar)[0]).getAnimations()).toHaveSize(0)
  })

  it('should not slide when the user prefers reduced motion', async () => {
    await cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    const calendar = mount()

    click(calendar, '.btn-next')

    expect(ghosts(calendar)).toHaveSize(0)
    expect(liveBody(panels(calendar)[0]).getAnimations()).toHaveSize(0)
  })

  it('should take the duration and the easing from the stylesheet', () => {
    const calendar = mount()
    const [panel] = panels(calendar)
    panel.style.setProperty('--cui-calendar-transition-duration', '1s')

    click(calendar, '.btn-next')

    const timing = liveBody(panel).getAnimations()[0].effect.getTiming()

    expect(timing.duration).toBe(1000)
    expect(timing.easing).toBe(getComputedStyle(liveBody(panel)).transitionTimingFunction)
  })

  it('should slide for Page Up, an arrow past the last day and a date set in another month', () => {
    const calendar = mount()
    const turn = (act, date) => {
      act()
      const keyframes = liveBody(panels(calendar)[0]).getAnimations().at(-1).effect.getKeyframes()
      return [label(panels(calendar)[0]), keyframes[0].left.startsWith('-') ? 'from the left' : 'from the right', date]
    }

    const keydown = key => {
      const cell = element(calendar).querySelector('[role="grid"] [tabindex="0"]')
      cell.focus()
      cell.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    }

    expect(turn(() => keydown('PageUp'))).toEqual(['November 2026', 'from the left', undefined])

    calendar.setCalendarDate(new Date(2026, 10, 30))
    element(calendar).querySelector('[data-coreui-date="Mon Nov 30 2026"]').focus()
    const arrow = () => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))

    expect(turn(arrow)).toEqual(['December 2026', 'from the right', undefined])
    expect(turn(() => calendar.setCalendarDate(new Date(2027, 4, 1)))).toEqual(['May 2027', 'from the right', undefined])
  })

  it('should slide a page of years in the years view', () => {
    const calendar = mount({ selectionType: 'year' })

    click(calendar, '.btn-double-next')

    expect(ghosts(calendar)).toHaveSize(1)
    expect(liveBody(panels(calendar)[0]).getAnimations()).toHaveSize(1)
  })

  it('should leave the rows of the outgoing week page alone', () => {
    const calendar = mount({ selectionType: 'week' })

    click(calendar, '.btn-next')

    const [ghost] = ghosts(calendar)
    const before = ghost.innerHTML
    liveBody(panels(calendar)[0]).querySelector('.calendar-row:nth-child(2) .calendar-cell').click()

    expect(ghost.querySelectorAll('[tabindex], [data-coreui-selectable], [data-coreui-date]')).toHaveSize(0)
    expect(ghost.innerHTML).toBe(before)
  })

  for (const [animation, copies] of [[undefined, 1], [false, 0]]) {
    it(`should pass animation ${animation} from the date picker to its calendar`, () => {
      container = document.createElement('div')
      container.innerHTML = '<div></div>'
      document.body.append(container)
      const picker = new DatePicker(container.firstElementChild, { animation, date: new Date(2026, 11, 1), locale: 'en-US' })
      picker.show()

      document.querySelector('.calendars .btn-next').click()

      expect(document.querySelectorAll('.calendar-ghost')).toHaveSize(copies)
      picker.dispose()
    })
  }

  it('should not slide with a zero duration token', () => {
    const calendar = mount()

    for (const panel of panels(calendar)) {
      panel.style.setProperty('--cui-calendar-transition-duration', '0s')
    }

    click(calendar, '.btn-next')

    expect(ghosts(calendar)).toHaveSize(0)
  })
})
