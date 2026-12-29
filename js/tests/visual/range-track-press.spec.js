/*!
 * A press on the track of a range slider moves the nearest thumb so its centre
 * lands under the pointer, which only holds while the plugin and the stylesheet
 * agree on the thumb's travel. Only a real browser with the stylesheet can tell,
 * which is why this lives in the visual suite.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

import { cdp, userEvent } from 'vitest/browser'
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

  it.each([['horizontal', false], ['vertical', true]])('lays each hidden input of a %s range over its thumb', (_, vertical) => {
    const { inputs, thumbs } = mount({ vertical })
    const boxes = nodes => nodes.map(node => {
      const { height, left, top, width } = node.getBoundingClientRect()
      return [left, top, width, height]
    })

    expect(boxes(inputs)).toEqual(boxes(thumbs))
    expect(inputs.map(input => getComputedStyle(input).opacity)).toEqual(['0', '0'])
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

  const firePointer = (target, type, { x, y }) => target.dispatchEvent(new PointerEvent(type, {
    bubbles: true, button: 0, cancelable: true, clientX: x, clientY: y, pointerId: 3
  }))

  const dragHandle = ({ steps, value, index = null, ...options }) => {
    const { width = '420px', ...mounted } = options
    rangeSlider?.dispose()
    container?.remove()
    mount(mounted)
    container.style.width = width
    rangeSlider.setValue(value)
    const element = container.querySelector('.form-range')
    const inputs = [...element.querySelectorAll('.form-range-input')]
    const thumbs = [...element.querySelectorAll('.form-range-thumb')]
    const pressed = index === null ? thumbs.toSorted((one, other) => other.style.zIndex - one.style.zIndex)[0] : thumbs[index]
    const start = centreOf(pressed)
    const changes = []
    const at = step => (options.vertical ? { x: start.x, y: start.y - step } : { x: start.x + step, y: start.y })
    element.addEventListener('change', event => changes.push(inputs.indexOf(event.target)))

    firePointer(pressed, 'pointerdown', start)
    const seen = steps.map(step => {
      firePointer(document, 'pointermove', at(step))
      return inputs.map(input => Number(input.value))
    })
    firePointer(document, 'pointerup', at(steps.at(-1)))

    return { changes, focused: inputs.indexOf(document.activeElement), seen }
  }

  for (const options of [{}, { dir: 'rtl' }, { vertical: true }]) {
    for (const value of [63, 30]) {
      for (const up of [true, false]) {
        it(`moves the ${up ? 'upper' : 'lower'} of two handles at ${value} on a drag ${up ? 'up' : 'down'} the track (${JSON.stringify(options)})`, () => {
          const way = (options.dir === 'rtl') === up ? -1 : 1
          const { changes, focused, seen } = dragHandle({ ...options, steps: [way, way * 40], value: [value, value] })
          const [low, high] = seen.at(-1)

          expect([Math.sign(low - value), Math.sign(high - value)]).toEqual(up ? [0, 1] : [-1, 0])
          expect([changes, focused]).toEqual(up ? [[1], 1] : [[0], 0])
        })
      }
    }
  }

  it('moves the pressed handle first and passes a drag on only to a handle it lay on', () => {
    expect(dragHandle({ index: 0, steps: [3], value: [61, 63] }).seen).toEqual([[62, 63]])
    expect(dragHandle({ index: 0, steps: [40], value: [98, 100] }).seen).toEqual([[100, 100]])
    expect(dragHandle({ index: 1, steps: [-40], value: [0, 2] }).seen).toEqual([[0, 0]])
    expect(dragHandle({ index: 0, steps: [300, 310], value: [20, 63] }).seen).toEqual([[63, 63], [63, 63]])

    const near = dragHandle({ index: 0, steps: [40, 41], value: [62, 63] })
    expect(near.seen[0]).toEqual([63, 63])
    expect(near.seen[1][1]).toBeGreaterThan(63)
    expect(near.changes).toEqual([0, 1])
  })

  it('moves one handle alone through a slow drag there and back', () => {
    const way = Array.from({ length: 60 }, (_, index) => index + 1)

    for (const steps of [way, way.map(step => -step)]) {
      const { seen } = dragHandle({ steps: [...steps, ...steps.toReversed(), 0], value: [63, 63] })
      const still = steps[0] > 0 ? 0 : 1

      expect(new Set(seen.map(values => values[still]))).toEqual(new Set([63]))
      expect(new Set(seen.map(values => values[1 - still])).size).toBeGreaterThan(10)
      expect(seen.at(-1)).toEqual([63, 63])
    }
  })

  it('stops a handle that left the other one when the drag comes back to it', () => {
    for (const way of [1, -1]) {
      const { changes, seen } = dragHandle({ steps: [40 * way, 80 * way, -80 * way, -81 * way], value: [63, 63] })

      expect(seen.slice(2)).toEqual([[63, 63], [63, 63]])
      expect(changes).toEqual([])
    }
  })

  it('moves the handle at the end of three overlapping ones and stops at one that lay clear', () => {
    const up = dragHandle({ index: 1, steps: [40, 41], value: [50, 50, 50] }).seen.at(-1)
    const down = dragHandle({ index: 1, steps: [-40, -41], value: [50, 50, 50] }).seen.at(-1)

    expect([up[0], up[1], up[2] > 60]).toEqual([50, 50, true])
    expect([down[0] < 40, down[1], down[2]]).toEqual([true, 50, 50])
    expect(dragHandle({ index: 1, steps: [28, 60, 61], value: [50, 50, 60] }).seen.at(-1)).toEqual([50, 60, 60])
    expect(dragHandle({
      index: 0, steps: [400, 401], value: [20, 63], vertical: true
    }).seen.at(-1)).toEqual([63, 63])
  })

  it('lets a drag start with a slip of a whole step on a wide track', () => {
    const { seen } = dragHandle({ steps: [4, 2, -60], value: [63, 63], width: '760px' })

    expect(seen[0]).toEqual([63, 64])
    expect(seen.at(-1)[0]).toBeLessThan(56)
    expect(seen.at(-1)[1]).toEqual(63)
  })

  it('lets a drag start with a slip that is shorter than a step on a very wide track', () => {
    for (const way of [1, -1]) {
      for (const value of [30, 63]) {
        const { seen } = dragHandle({ steps: [5 * way, -150 * way], value: [value, value], width: '1300px' })

        expect(seen[0]).toEqual([value, value])
        expect(seen[1][way > 0 ? 0 : 1]).not.toEqual(value)
        expect(seen[1][way > 0 ? 1 : 0]).toEqual(value)
      }
    }
  })

  it('puts the tooltip of the focused handle above the one under the pointer', async () => {
    const { element, inputs, thumbs } = mount({ config: { tooltips: 'always' } })
    rangeSlider.setValue([29, 30])
    const layer = index => Number(getComputedStyle(element.querySelectorAll('.form-range-tooltip')[index]).zIndex)

    await userEvent.hover(thumbs[1])
    inputs[0].focus()

    expect(thumbs[1].matches(':hover')).toBeTrue()
    expect(layer(0)).toEqual(layer(1) + 1)
  })

  it('lets a drag start with a slip to the other side', () => {
    const { seen } = dragHandle({ steps: [-2, -3, 40, 41], value: [63, 63] })

    expect(seen.at(-1)[0]).toEqual(63)
    expect(seen.at(-1)[1]).toBeGreaterThan(70)
  })

  it('leaves nearly overlapping handles where they are for a press that slides less than a step', () => {
    for (const [index, step] of [[0, 1], [1, -1]]) {
      expect(dragHandle({ index, steps: [step], value: [62, 63] })).toEqual({ changes: [], focused: index, seen: [[62, 63]] })
    }
  })

  it('fires no change for a drag that puts the handles back', () => {
    expect(dragHandle({ steps: [40, 0], value: [63, 63] })).toEqual({
      changes: [], focused: 1, seen: [[63, expect.any(Number)], [63, 63]]
    })
  })

  it('keeps following the handle a press beside two handles moved', () => {
    const { element, inputs, thumbs } = mount()
    rangeSlider.setValue([63, 63])
    const { x, y } = centreOf(thumbs[0])
    const changes = []
    element.addEventListener('change', event => changes.push(event.target))

    firePointer(element, 'pointerdown', { x: x + 5, y })
    expect([Number(inputs[0].value), Number(inputs[1].value) > 63]).toEqual([63, true])
    firePointer(document, 'pointermove', { x: x - 1, y })
    firePointer(document, 'pointerup', { x: x - 1, y })

    expect(inputs.map(input => input.value)).toEqual(['63', '63'])
    expect(changes).toEqual([])
  })

  it('shows the tooltip and the pressed color on the handle that moves, not on the one under the press', async () => {
    const { element, thumbs } = mount({ config: { tooltips: true } })
    rangeSlider.setValue([63, 63])
    const tooltips = [...element.querySelectorAll('.form-range-tooltip')]
    for (const node of [...tooltips, ...thumbs]) {
      node.style.transition = 'none'
    }

    const idle = getComputedStyle(thumbs[0]).backgroundColor
    const { x, y } = centreOf(thumbs[0])
    const frame = window.frameElement?.getBoundingClientRect() ?? { left: 0, top: 0 }
    await cdp().send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: frame.left + x, y: frame.top + y })
    await cdp().send('Input.dispatchMouseEvent', {
      button: 'left', clickCount: 1, type: 'mousePressed', x: frame.left + x, y: frame.top + y
    })
    await cdp().send('Input.dispatchMouseEvent', {
      button: 'left', buttons: 1, type: 'mouseMoved', x: frame.left + x + 60, y: frame.top + y
    })

    expect(thumbs[0].matches(':active')).toBeTrue()
    expect(tooltips.map(tooltip => getComputedStyle(tooltip).opacity)).toEqual(['0', '1'])
    expect(getComputedStyle(tooltips[1]).zIndex - getComputedStyle(tooltips[0]).zIndex).toEqual(1)
    expect(thumbs.map(thumb => getComputedStyle(thumb).backgroundColor === idle)).toEqual([true, false])
    await cdp().send('Input.dispatchMouseEvent', {
      button: 'left', clickCount: 1, type: 'mouseReleased', x: frame.left + x + 60, y: frame.top + y
    })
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

    const label = element.querySelectorAll('.form-range-tick-label')[1]
    const { x, y } = centreOf(label)

    expect(document.elementFromPoint(x, y).closest('.form-range-tick')).toEqual(label.parentElement)
    await userEvent.click(label, { force: true })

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

  for (const dir of ['ltr', 'rtl']) {
    it(`centres short end tick labels on their lines and lets long ones stick out by 12px at most (${dir})`, () => {
      const measure = labels => {
        const { element } = mount({ config: { ticks: labels }, dir })
        const box = element.getBoundingClientRect()

        return [...element.querySelectorAll('.form-range-tick')].map(tick => {
          const label = tick.querySelector('.form-range-tick-label').getBoundingClientRect()
          return {
            off: Math.abs(label.left + (label.width / 2) - tick.getBoundingClientRect().left),
            out: Math.max(box.left - label.left, label.right - box.right)
          }
        })
      }

      for (const { off } of measure(['Low', 'High'])) {
        expect(off).toBeLessThan(0.6)
      }

      rangeSlider.dispose()
      container.remove()

      for (const { off, out } of measure(['Minimum progress', 'Maximum progress'])) {
        expect(off).toBeGreaterThan(20)
        expect(out).toBeCloseTo(12, 0)
      }
    })
  }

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

  it.each([['vertical', true], ['horizontal', false]])('exposes the handles of a %s range with that orientation', async (orientation, vertical) => {
    mount({ vertical })

    const { frameTree } = await cdp().send('Page.getFrameTree')
    const { id: frameId } = [frameTree, ...(frameTree.childFrames ?? [])].map(tree => tree.frame).find(frame => frame.url === location.href)
    const { nodes } = await cdp().send('Accessibility.getFullAXTree', { frameId })
    const orientations = nodes.filter(node => node.role?.value === 'slider').map(node => node.properties.find(property => property.name === 'orientation').value.value)

    expect(orientations).toEqual([orientation, orientation])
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
