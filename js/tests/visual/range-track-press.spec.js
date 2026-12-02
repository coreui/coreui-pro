/*!
 * A press on the track of a range slider moves the nearest thumb so its centre
 * lands under the pointer, which only holds while the plugin and the stylesheet
 * agree on the thumb's travel. Only a real browser with the stylesheet can tell,
 * which is why this lives in the visual suite.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

import { userEvent } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import RangeSlider from '../../src/range-slider.js'

let container
let rangeSlider

const OBLONG = '--cui-range-thumb-width: 2rem; --cui-range-thumb-height: 1rem;'

const mount = ({ className = '', config = {}, dir = 'ltr', style = '', vertical = false } = {}) => {
  container = document.createElement('div')
  container.dir = dir
  container.style.cssText = 'padding: 4rem; width: 420px;'
  container.innerHTML = '<div></div>'
  document.body.append(container)

  rangeSlider = new RangeSlider(container.firstElementChild, {
    tooltips: false, ...config, ariaLabel: ['Minimum', 'Maximum'], value: [25, 75], vertical
  })

  const element = container.querySelector('.form-range')
  element.classList.add(...className.split(' ').filter(Boolean))
  element.style.cssText += style

  return { element, inputs: [...element.querySelectorAll('.form-range-input')], thumbs: [...element.querySelectorAll('.form-range-thumb')] }
}

const contentBox = element => {
  const box = element.getBoundingClientRect()
  const style = getComputedStyle(element)
  const left = box.left + element.clientLeft + Number.parseFloat(style.paddingLeft)
  const top = box.top + element.clientTop + Number.parseFloat(style.paddingTop)

  return new DOMRect(
    left,
    top,
    element.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight),
    element.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom)
  )
}

const centreOf = node => {
  const box = node.getBoundingClientRect()
  return { x: box.left + (box.width / 2), y: box.top + (box.height / 2) }
}

const thumbWidth = element => {
  const probe = document.createElement('div')
  probe.style.cssText = 'position: absolute; width: var(--cui-range-thumb-width);'
  element.append(probe)
  const { width } = probe.getBoundingClientRect()
  probe.remove()

  return width
}

const geometry = (element, thumbs, { rtl = false, vertical = false } = {}) => {
  const rect = contentBox(element)
  const thumb = thumbWidth(element)
  const line = vertical ? centreOf(thumbs[0]).x : centreOf(thumbs[0]).y
  const along = value => {
    const offset = (thumb / 2) + ((value / 100) * ((vertical ? rect.height : rect.width) - thumb))

    if (vertical) {
      return rect.bottom - offset
    }

    return rtl ? rect.right - offset : rect.left + offset
  }

  const press = value => {
    const { left, top } = element.getBoundingClientRect()
    const position = vertical ?
      { x: line - left, y: along(value) - top } :
      { x: along(value) - left, y: line - top }

    return userEvent.click(element, { force: true, position })
  }

  return {
    along, line, press, rect
  }
}

afterEach(() => {
  rangeSlider?.dispose()
  container?.remove()
})

describe('range track press', () => {
  it('lands the nearest thumb centre under the pointer and focuses it without a ring', async () => {
    const { element, inputs, thumbs } = mount()
    const { press } = geometry(element, thumbs)

    await press(60)
    expect(inputs.map(input => input.value)).toEqual(['25', '60'])
    expect(document.activeElement).toEqual(inputs[1])
    expect(thumbs[1].matches(':has(> :focus-visible)')).toBeFalse()

    await press(90)
    expect(inputs.map(input => input.value)).toEqual(['25', '90'])

    await press(10)
    expect(inputs.map(input => input.value)).toEqual(['10', '90'])
    expect(document.activeElement).toEqual(inputs[0])
  })

  it('keeps a pressed thumb where it is and lets the hidden input take no press', async () => {
    const { element, inputs, thumbs } = mount()
    const { along, line, press } = geometry(element, thumbs)

    expect(document.elementFromPoint(along(25), line)).toEqual(thumbs[0])
    expect(document.elementFromPoint(along(75), line)).toEqual(thumbs[1])

    await press(25)
    await press(75)

    expect(inputs.map(input => input.value)).toEqual(['25', '75'])
  })

  for (const [name, options] of [['horizontal', {}], ['right-to-left', { dir: 'rtl' }], ['vertical', { vertical: true }]]) {
    it(`centres each thumb on its value along a ${name} track`, () => {
      const { element, thumbs } = mount(options)
      const { along, line } = geometry(element, thumbs, { rtl: options.dir === 'rtl', vertical: options.vertical })

      for (const [index, value] of [25, 75].entries()) {
        const centre = centreOf(thumbs[index])
        expect(options.vertical ? centre.y : centre.x).toBeCloseTo(along(value), 0)
        expect(options.vertical ? centre.x : centre.y).toBeCloseTo(line, 0)
      }
    })
  }

  it('lays the hidden input over its thumb', () => {
    const { inputs, thumbs } = mount()
    const input = inputs[0].getBoundingClientRect()
    const thumb = thumbs[0].getBoundingClientRect()

    expect([input.left, input.top, input.width, input.height]).toEqual([thumb.left, thumb.top, thumb.width, thumb.height])
    expect(getComputedStyle(inputs[0]).opacity).toEqual('0')
  })

  it('rings the thumb, not the track, and shows its tooltip when the keyboard focuses it', async () => {
    const { element, thumbs } = mount({ config: { tooltips: true } })
    for (const tooltip of element.querySelectorAll('.form-range-tooltip')) {
      tooltip.style.transition = 'none'
    }

    await userEvent.unhover(element)
    await userEvent.tab()

    expect(getComputedStyle(thumbs[0]).outlineStyle).toEqual('solid')
    expect(getComputedStyle(element).outlineStyle).toEqual('none')
    expect(getComputedStyle(thumbs[0].nextElementSibling).opacity).toEqual('1')
    expect(getComputedStyle(element.querySelectorAll('.form-range-tooltip')[1]).opacity).toEqual('0')
  })

  it('draws the track behind the thumbs, rings a hovered thumb and greys out a disabled one', async () => {
    const { element, thumbs } = mount()
    const track = getComputedStyle(element, '::before')

    expect(track.content).toEqual('""')
    expect(Number.parseFloat(track.height)).toBeGreaterThan(0)
    expect(track.backgroundColor).not.toEqual('rgba(0, 0, 0, 0)')

    await userEvent.unhover(element)
    expect(getComputedStyle(thumbs[0]).outlineStyle).toEqual('none')
    await userEvent.hover(thumbs[0])
    expect(getComputedStyle(thumbs[0]).outlineStyle).toEqual('solid')

    const enabledBackground = getComputedStyle(thumbs[1]).backgroundColor
    rangeSlider.disable()
    const disabled = getComputedStyle(thumbs[1])

    expect(disabled.pointerEvents).toEqual('none')
    expect(disabled.backgroundColor).not.toEqual(enabledBackground)
  })

  it('shows the tooltip of the thumb a touch on the track moved, without hover', async () => {
    const { element, thumbs } = mount({ config: { tooltips: true } })
    const { along, line } = geometry(element, thumbs)
    const tooltips = [...element.querySelectorAll('.form-range-tooltip')]
    for (const tooltip of tooltips) {
      tooltip.style.transition = 'none'
    }

    await userEvent.unhover(element)
    element.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, button: 0, cancelable: true, clientX: along(90), clientY: line, isPrimary: true, pointerId: 7, pointerType: 'touch'
    }))

    expect(thumbs[1].matches(':hover, :active')).toBeFalse()
    expect(getComputedStyle(tooltips[1]).opacity).toEqual('1')
    expect(getComputedStyle(tooltips[0]).opacity).toEqual('0')
  })

  it('measures the press along the vertical track from the bottom', async () => {
    const { element, inputs, thumbs } = mount({ vertical: true })
    const { press } = geometry(element, thumbs, { vertical: true })

    await press(90)

    expect(inputs.map(input => input.value)).toEqual(['25', '90'])
  })

  it('measures the press along an oblong thumb in a vertical range', async () => {
    const { element, inputs, thumbs } = mount({ style: OBLONG, vertical: true })
    const { press } = geometry(element, thumbs, { vertical: true })

    await press(60)

    expect(inputs.map(input => input.value)).toEqual(['25', '60'])
  })

  it('keeps the focus on the thumb a clickable tick moves', async () => {
    const { element, inputs } = mount({ config: { clickableTicks: true, ticks: ['Low', 'High'] } })

    await userEvent.click(element.querySelectorAll('.form-range-tick-label')[1])

    expect(inputs.map(input => input.value)).toEqual(['25', '100'])
    expect(document.activeElement).toEqual(inputs[1])
  })

  it('gives a clickable tick a target as wide as the thumb', () => {
    const { element, thumbs } = mount({ config: { clickableTicks: true, ticks: [0, 50, 100] } })
    const { along } = geometry(element, thumbs)
    const tick = element.querySelectorAll('.form-range-tick')[1]
    const y = tick.getBoundingClientRect().top + 2

    for (const offset of [-6, 0, 6]) {
      expect(document.elementFromPoint(along(50) + offset, y)).toEqual(tick)
    }
  })

  for (const vertical of [false, true]) {
    it(`centres the tooltips and the end ticks on the thumbs of a ${vertical ? 'vertical' : 'horizontal'} range with an oblong thumb`, () => {
      const { element, thumbs } = mount({ config: { ticks: ['Low', 'High'], tooltips: 'always' }, style: OBLONG, vertical })
      const { along } = geometry(element, thumbs, { vertical })
      const centre = node => {
        const box = node.getBoundingClientRect()
        return vertical ? box.top + (box.height / 2) : box.left + (box.width / 2)
      }

      const arrows = [...element.querySelectorAll('.form-range-tooltip .tooltip-arrow')]
      expect(centre(arrows[0])).toBeCloseTo(along(25), 0)
      expect(centre(arrows[1])).toBeCloseTo(along(75), 0)

      const ticks = [...element.querySelectorAll('.form-range-tick')]
      const line = tick => (vertical ? tick.getBoundingClientRect().top : tick.getBoundingClientRect().left)
      expect(line(ticks[0])).toBeCloseTo(along(0), 0)
      expect(line(ticks[1])).toBeCloseTo(along(100), 0)
    })
  }

  it('keeps the end tick labels inside a horizontal range', () => {
    const { element } = mount({ config: { ticks: ['Minimum', 'Maximum'] } })
    const box = element.getBoundingClientRect()

    for (const label of element.querySelectorAll('.form-range-tick-label')) {
      const rect = label.getBoundingClientRect()
      expect(rect.left).toBeGreaterThanOrEqual(box.left - 0.5)
      expect(rect.right).toBeLessThanOrEqual(box.right + 0.5)
    }
  })

  it('centres the end tick labels on their lines in a vertical range', () => {
    const { element } = mount({ config: { ticks: ['Low', 'High'] }, vertical: true })

    for (const tick of element.querySelectorAll('.form-range-tick')) {
      const label = tick.querySelector('.form-range-tick-label').getBoundingClientRect()
      expect(label.top + (label.height / 2)).toBeCloseTo(tick.getBoundingClientRect().top, 0)
    }
  })

  it('keeps the thumbs on the track inside the padding of the wrapper', () => {
    const { element, thumbs } = mount({ className: 'px-5 pt-5' })
    const { along, line } = geometry(element, thumbs)

    expect(centreOf(thumbs[0]).y).toBeCloseTo(centreOf(thumbs[1]).y, 3)
    expect(centreOf(thumbs[0]).y).toBeCloseTo(line, 3)
    expect(centreOf(thumbs[0]).x).toBeCloseTo(along(25), 0)
    expect(centreOf(thumbs[1]).x).toBeCloseTo(along(75), 0)
  })

  it('stacks the thumbs on one track and puts the tooltips beside it in a right-to-left vertical range', () => {
    const { element, thumbs } = mount({ config: { tooltips: 'always' }, dir: 'rtl', vertical: true })
    const [first, second] = thumbs.map(thumb => thumb.getBoundingClientRect())

    expect([second.left, second.width]).toEqual([first.left, first.width])

    for (const tooltip of element.querySelectorAll('.form-range-tooltip')) {
      const box = tooltip.getBoundingClientRect()
      expect(box.left).toBeGreaterThanOrEqual(first.right)
      expect(tooltip.querySelector('.tooltip-arrow').getBoundingClientRect().left).toBeLessThan(box.left)
    }
  })

  it('points the arrow of a vertical tooltip at the range after the direction changes', () => {
    const { element, thumbs } = mount({ config: { tooltips: 'always' }, vertical: true })
    const tooltip = element.querySelector('.form-range-tooltip')
    const arrowSide = () => {
      const input = thumbs[0].getBoundingClientRect()
      const box = tooltip.getBoundingClientRect()
      const arrow = tooltip.querySelector('.tooltip-arrow').getBoundingClientRect()
      return [box.left < input.left ? 'left' : 'right', arrow.left < box.left ? 'left' : 'right']
    }

    expect(arrowSide()).toEqual(['left', 'right'])

    container.dir = 'rtl'
    expect(arrowSide()).toEqual(['right', 'left'])
    expect([getComputedStyle(tooltip).scale, getComputedStyle(tooltip.querySelector('.tooltip-inner')).scale]).toEqual(['-1 1', '-1 1'])

    container.dir = 'ltr'
    expect(arrowSide()).toEqual(['left', 'right'])
  })

  it('sizes a vertical range to the control, not to its container', () => {
    const { element } = mount({ config: { ticks: ['Low', 'High'] }, vertical: true })
    const ticks = element.querySelector('.form-range-ticks')
    const probe = document.createElement('div')
    probe.style.cssText = 'position: absolute; width: calc(var(--cui-range-thumb-height) + var(--cui-range-thumb-focus-ring-width) * 2);'
    element.append(probe)
    const column = probe.getBoundingClientRect().width
    probe.remove()

    expect(element.getBoundingClientRect().width).toBeCloseTo(column + ticks.getBoundingClientRect().width, 0)
  })
})
