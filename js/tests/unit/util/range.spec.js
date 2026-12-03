import { onTestFinished } from 'vitest'
import {
  createTicks,
  createTooltip,
  getGrabOffset,
  getInputBounds,
  getKeyValue,
  getNearestIndex,
  getPile,
  getRatio,
  getRatioAt,
  getStackOrder,
  getStep,
  getStepSize,
  getThumbBounds,
  getThumbSize,
  getTickLabel,
  getTickPoints,
  getTickPositions,
  getTrackRect,
  getValueText,
  isOrdered,
  normalizeValues,
  sanitizeValue,
  setInputValue
} from '../../../src/util/range.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

const rect = (width, height) => ({
  bottom: height, height, left: 0, right: width, top: 0, width, x: 0, y: 0
})

describe('Range utilities', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  const inputs = (...markup) => {
    fixtureEl.innerHTML = markup.map(attributes => `<input type="range" ${attributes}>`).join('')
    return [...fixtureEl.querySelectorAll('input')]
  }

  describe('setInputValue', () => {
    it('writes the value through the prototype setter and lets the browser sanitize it', () => {
      const [input] = inputs('step="5"')
      let instanceWrites = 0
      Object.defineProperty(input, 'value', {
        configurable: true,
        get: () => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').get.call(input),
        set(value) {
          instanceWrites++
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value)
        }
      })

      setInputValue(input, 52)

      expect(input.value).toBe('50')
      expect(instanceWrites).toBe(0)
    })
  })

  describe('getRatio', () => {
    it('reads the value as a ratio of the track', () => {
      expect(getRatio(inputs('min="10" max="30" value="15"')[0])).toBe(0.25)
      expect(getRatio(inputs('value="40"')[0])).toBe(0.4)
    })

    it('returns 0 for an empty span', () => {
      expect(getRatio(inputs('min="5" max="5" value="5"')[0])).toBe(0)
    })
  })

  describe('createTicks', () => {
    it('lays the ticks on a grid of the gaps between them, marks the ends and keeps class, style and label', () => {
      const ticks = createTicks([
        { label: 'Low', ratio: 0, value: 0 },
        {
          class: 'fw-bold  text-danger', label: '', ratio: 0.25, style: { color: 'red' }, value: 25
        },
        { label: 'High', ratio: 1, value: 100 }
      ], false)

      expect(ticks).toHaveClass('form-range-ticks')
      expect(ticks.getAttribute('aria-hidden')).toEqual('true')
      expect(ticks.style.gridTemplateColumns).toEqual('0fr 0.25fr 0.75fr 0fr')
      expect([...ticks.children].map(tick => tick.style.gridColumnStart)).toEqual(['2', '3', '4'])
      expect(ticks.children[0]).toHaveClass('form-range-tick-start')
      expect(ticks.children[2]).toHaveClass('form-range-tick-end')
      expect(ticks.children[1]).toHaveClass('fw-bold')
      expect(ticks.children[1]).toHaveClass('text-danger')
      expect(ticks.children[1].style.color).toEqual('red')
      expect(ticks.children[1].getAttribute('data-coreui-value')).toEqual('25')
      expect([...ticks.querySelectorAll('.form-range-tick-label')].map(label => label.textContent)).toEqual(['Low', 'High'])
    })

    it('lays the ticks out in rows from the bottom when vertical', () => {
      const ticks = createTicks([{ label: '', ratio: 0, value: 0 }, { label: '', ratio: 0.25, value: 25 }], true)

      expect(ticks.style.gridTemplateRows).toEqual('0.75fr 0.25fr 0fr')
      expect([...ticks.children].map(tick => tick.style.gridRowStart)).toEqual(['3', '2'])
    })
  })

  describe('createTooltip', () => {
    it('builds the tooltip markup with its placement, extra classes and the show state', () => {
      const tooltip = createTooltip('bs-tooltip-start', 'theme-danger  fw-bold', true)

      expect(tooltip.tagName).toEqual('DIV')
      expect(tooltip.className).toEqual('form-range-tooltip tooltip bs-tooltip-start show theme-danger fw-bold')
      expect(tooltip.getAttribute('aria-hidden')).toEqual('true')
      expect([...tooltip.children].map(child => [child.tagName, child.className])).toEqual([['DIV', 'tooltip-arrow'], ['DIV', 'tooltip-inner']])
      expect(createTooltip('bs-tooltip-top', '', false)).not.toHaveClass('show')
    })
  })

  describe('getStep', () => {
    it('reads the step, a hundredth of the span for step any, and 1 otherwise', () => {
      expect(getStep(inputs('step="0.5"')[0])).toEqual(0.5)
      expect(getStep(inputs('min="0" max="10" step="any"')[0])).toEqual(0.1)
      expect(getStep(inputs('')[0])).toEqual(1)
      expect(getStep(inputs('step="0"')[0])).toEqual(1)
      expect(getStep(inputs('step="-5"')[0])).toEqual(1)
    })
  })

  describe('getStepSize', () => {
    it('reads a number or a numeric string, a hundredth of the span for any, and 1 otherwise', () => {
      expect(getStepSize(5, 0, 100)).toEqual(5)
      expect(getStepSize('0.5', 0, 100)).toEqual(0.5)
      expect(getStepSize('any', 0, 10)).toEqual(0.1)
      expect(getStepSize(0, 0, 100)).toEqual(1)
      expect(getStepSize('x', 0, 100)).toEqual(1)
    })
  })

  describe('getGrabOffset', () => {
    const thumb = {
      ratio: 0.5, rtl: false, size: 20, vertical: false
    }

    it('measures a press from the centre of the thumb along the track', () => {
      expect(getGrabOffset({ clientX: 116, clientY: 3 }, rect(220, 20), thumb)).toEqual({ x: 6, y: 0 })
      expect(getGrabOffset({ clientX: 14, clientY: 0 }, rect(220, 20), { ...thumb, ratio: 0 })).toEqual({ x: 4, y: 0 })
    })

    it('measures a right-to-left thumb from the right and a vertical one from the bottom', () => {
      expect(getGrabOffset({ clientX: 56, clientY: 0 }, rect(220, 20), { ...thumb, ratio: 0.75, rtl: true })).toEqual({ x: -4, y: 0 })
      expect(getGrabOffset({ clientX: 9, clientY: 52 }, rect(20, 220), { ...thumb, ratio: 0.75, vertical: true })).toEqual({ x: 0, y: -8 })
    })
  })

  describe('getInputBounds', () => {
    it('reads min and max, 0 and 100 when they are missing', () => {
      expect(getInputBounds(inputs('min="-5" max="7.5"')[0])).toEqual({ max: 7.5, min: -5 })
      expect(getInputBounds(inputs('')[0])).toEqual({ max: 100, min: 0 })
    })
  })

  describe('getKeyValue', () => {
    const thumb = {
      bounds: { max: 60, min: 10 }, rtl: false, span: 100, step: 1
    }

    it('steps with the arrows, Right and Up raising the value, and swaps Left and Right right-to-left', () => {
      expect(['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'].map(key => getKeyValue(key, 40, thumb))).toEqual([41, 41, 39, 39])
      expect(['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'].map(key => getKeyValue(key, 40, { ...thumb, rtl: true }))).toEqual([39, 41, 41, 39])
    })

    it('pages by a tenth of the span on the step grid, at least a step', () => {
      expect([getKeyValue('PageUp', 40, thumb), getKeyValue('PageDown', 40, thumb)]).toEqual([50, 30])
      expect(getKeyValue('PageUp', 50, { ...thumb, span: 200, step: 5 })).toEqual(70)
      expect(getKeyValue('PageUp', 50, { ...thumb, span: 100, step: 3 })).toEqual(59)
      expect(getKeyValue('PageUp', 0, { ...thumb, span: 10, step: 5 })).toEqual(5)
    })

    it('goes to the bounds with Home and End and ignores other keys', () => {
      expect([getKeyValue('Home', 40, thumb), getKeyValue('End', 40, thumb)]).toEqual([10, 60])
      expect(getKeyValue('Enter', 40, thumb)).toBeNull()
      expect(getKeyValue('toString', 40, thumb)).toBeNull()
    })
  })

  describe('getThumbBounds', () => {
    const grid = {
      distance: 10, max: 100, min: 0, step: 1
    }

    it('bounds a thumb by its neighbours and the distance, the ends by min and max', () => {
      expect([0, 1].map(index => getThumbBounds([20, 70], index, grid))).toEqual([{ max: 60, min: 0 }, { max: 100, min: 30 }])
      expect(getThumbBounds([50], 0, grid)).toEqual({ max: 100, min: 0 })
    })

    it('rounds the bounds onto the step grid of the slider, inwards', () => {
      const stepped = {
        distance: 3, max: 100, min: 0, step: 5
      }

      expect([0, 1].map(index => getThumbBounds([0, 50], index, stepped))).toEqual([{ max: 45, min: 0 }, { max: 100, min: 5 }])
      expect(getThumbBounds([3], 0, {
        distance: 0, max: 47, min: 3, step: 5
      })).toEqual({ max: 43, min: 3 })
      expect(getThumbBounds([0.1, 0.3], 1, {
        distance: 0.1, max: 1, min: 0, step: 0.1
      })).toEqual({ max: 1, min: 0.2 })
    })

    it('keeps exact bounds for step any', () => {
      const bounds = getThumbBounds([0.33, 0.66], 1, {
        distance: 0.1, max: 1, min: 0, step: 'any'
      })

      expect(bounds.max).toEqual(1)
      expect(bounds.min).toBeCloseTo(0.43, 12)
    })
  })

  describe('isOrdered', () => {
    const grid = {
      distance: 10, max: 100, min: 0, step: 5
    }

    it('accepts ascending values distance apart, also outside the range or off the step grid', () => {
      expect(isOrdered([20, 70], grid)).toBeTrue()
      expect(isOrdered([-20, 72, 150], grid)).toBeTrue()
      expect(isOrdered([30], grid)).toBeTrue()
    })

    it('rejects values out of order or closer than distance', () => {
      expect(isOrdered([60, 40], grid)).toBeFalse()
      expect(isOrdered([20, 25], grid)).toBeFalse()
      expect(isOrdered([95, 100, 100], grid)).toBeFalse()
    })
  })

  describe('normalizeValues', () => {
    const grid = {
      distance: 10, max: 100, min: 0, step: 5
    }

    it('sanitizes, sorts and pushes the values distance apart', () => {
      expect(normalizeValues([72, 20, 150], grid)).toEqual([20, 70, 100])
      expect(normalizeValues([20, 22, 23], grid)).toEqual([20, 30, 40])
    })

    it('pushes values back down from max when the first pass took them past it', () => {
      expect(normalizeValues([95, 100, 100], grid)).toEqual([80, 90, 100])
    })

    it('leaves a valid array as it is and returns a new one', () => {
      const values = [10, 50]

      expect(normalizeValues(values, grid)).toEqual([10, 50])
      expect(normalizeValues(values, grid)).not.toBe(values)
    })
  })

  describe('getTickLabel', () => {
    it('finds the label of the tick within half a step and skips unlabelled ticks', () => {
      const points = [{ label: '', ratio: 0.5, value: 50 }, { label: 'Mid', ratio: 0.5, value: 50 }, { label: 'High', ratio: 1, value: 100 }]

      expect(getTickLabel(points, 50, 1)).toEqual('Mid')
      expect(getTickLabel(points, 52, 5)).toEqual('Mid')
      expect(getTickLabel(points, 53, 5)).toBeNull()
    })
  })

  describe('getTickPoints', () => {
    it('reads the ticks option and a linked datalist, sorted along the track', () => {
      fixtureEl.innerHTML = `
        <input type="range" min="0" max="100" list="ticksList">
        <datalist id="ticksList"><option value="90" label="Hot"></option><option value="x"></option></datalist>
      `
      const points = getTickPoints({ max: 100, min: 0 }, [10, { class: 'low', label: 'Cold', value: 0 }, 'Middle'], 'ticksList')

      expect(points.map(point => [point.value, point.label, point.ratio])).toEqual([[0, 'Cold', 0], [10, '', 0.1], [90, 'Hot', 0.9], [100, 'Middle', 1]])
      expect(points[0].class).toEqual('low')
    })

    it('reads the datalist given by id, and nothing for a boolean option, no id or a missing list', () => {
      fixtureEl.innerHTML = '<datalist id="other"><option value="50" label="Half"></option></datalist>'
      const bounds = { max: 100, min: 0 }

      expect(getTickPoints(bounds, false, 'other').map(point => point.label)).toEqual(['Half'])
      expect(getTickPoints(bounds, true, null)).toEqual([])
      expect(getTickPoints(bounds, true, 'missing')).toEqual([])
    })
  })

  describe('getValueText', () => {
    it('announces the value with a label only, and nothing without one', () => {
      expect(getValueText(50, 'Medium', null)).toEqual('50, Medium')
      expect(getValueText(50, null, null)).toBeNull()
    })

    it('reads the formatter output as text with line breaks as spaces, followed by a label that differs', () => {
      expect(getValueText(50, null, '<b>50</b><br>units')).toEqual('50 units')
      expect(getValueText(50, 'Medium', '$50')).toEqual('$50, Medium')
      expect(getValueText(50, 'Medium', 'Medium')).toEqual('Medium')
    })
  })

  describe('getNearestIndex', () => {
    it('picks the first thumb below it, the last above it, the closest between and the side of the press on a tie', () => {
      expect([0.1, 0.3, 0.5, 0.9].map(ratio => getNearestIndex([0.2, 0.6], ratio))).toEqual([0, 0, 1, 1])
      expect([0.45, 0.55].map(ratio => getNearestIndex([0.2, 0.5, 0.5, 0.8], ratio))).toEqual([1, 2])
      expect(getNearestIndex([], 0.5)).toEqual(-1)
    })
  })

  describe('getPile', () => {
    it('finds the thumbs within a quarter of a thumb of the pressed one and the spot they cover', () => {
      expect(getPile([0.2, 0.5, 0.5, 0.505, 0.52], 1, 0.04)).toEqual({
        first: 1, from: 0.49, last: 3, to: 0.515
      })
      expect(getPile([0.2, 0.5], 1, 0.04)).toEqual({
        first: 1, from: 0.49, last: 1, to: 0.51
      })
    })

    it('finds thumbs at the same place when a thumb has no width', () => {
      expect(getPile([0.5, 0.5, 0.6], 0, 0)).toEqual({
        first: 0, from: 0.5, last: 1, to: 0.5
      })
    })
  })

  describe('getRatioAt', () => {
    it('measures between the thumb centres at either end', () => {
      expect(getRatioAt({ clientX: 10, clientY: 0 }, rect(220, 20), 20, false, false)).toBe(0)
      expect(getRatioAt({ clientX: 110, clientY: 0 }, rect(220, 20), 20, false, false)).toBe(0.5)
      expect(getRatioAt({ clientX: 500, clientY: 0 }, rect(220, 20), 20, false, false)).toBe(1)
    })

    it('measures from the box of the track wherever it sits and clamps both ends', () => {
      const box = { ...rect(220, 20), left: 100, right: 320 }

      expect(getRatioAt({ clientX: 210, clientY: 0 }, box, 20, false, false)).toBe(0.5)
      expect(getRatioAt({ clientX: 0, clientY: 0 }, box, 20, false, false)).toBe(0)
      expect(getRatioAt({ clientX: 260, clientY: 0 }, box, 20, false, true)).toBe(0.25)
      expect(getRatioAt({ clientX: 0, clientY: 10 }, { ...rect(20, 220), top: 100, bottom: 320 }, 20, true, false)).toBe(1)
    })

    it('reads a right-to-left track from the right and a vertical one from the bottom', () => {
      expect(getRatioAt({ clientX: 60, clientY: 0 }, rect(220, 20), 20, false, true)).toBe(0.75)
      expect(getRatioAt({ clientX: 0, clientY: 60 }, rect(20, 220), 20, true, false)).toBe(0.75)
    })

    it('returns 0 when the track is no longer than the thumb', () => {
      expect(getRatioAt({ clientX: 10, clientY: 0 }, rect(20, 20), 20, false, false)).toBe(0)
    })
  })

  describe('getStackOrder', () => {
    it('puts the thumb that can still move on top', () => {
      expect(getStackOrder(0.9, 0, 2)).toBeGreaterThan(getStackOrder(0.9, 1, 2))
      expect(getStackOrder(0.1, 1, 2)).toBeGreaterThan(getStackOrder(0.1, 0, 2))
    })
  })

  describe('getThumbSize', () => {
    it('resolves --cui-range-thumb-width in pixels and leaves no probe behind', () => {
      fixtureEl.innerHTML = '<div style="--cui-range-thumb-width: 1.5rem; font-size: 10px"></div>'
      const element = fixtureEl.firstElementChild
      document.documentElement.style.fontSize = '16px'
      onTestFinished(() => document.documentElement.style.removeProperty('font-size'))

      expect(getThumbSize(element)).toBe(24)
      expect(element.children.length).toBe(0)
    })
  })

  describe('getTrackRect', () => {
    it('measures the box inside the borders and the padding', () => {
      fixtureEl.innerHTML = '<div style="position: absolute; top: 10px; left: 20px; box-sizing: border-box; width: 200px; height: 40px; border: 2px solid; padding: 3px 5px 4px 6px"></div>'
      const box = getTrackRect(fixtureEl.firstElementChild)
      const outer = fixtureEl.firstElementChild.getBoundingClientRect()

      expect([box.left - outer.left, box.top - outer.top, box.width, box.height]).toEqual([8, 5, 185, 29])
    })
  })

  describe('getTickPositions', () => {
    it('places numbers and objects with a value at it, and the rest by position', () => {
      const positions = getTickPositions(0, 100, [{ value: 100 }, 'Mid', 10, { label: 'Low' }])

      expect(positions.map(position => position.index)).toEqual([2, 1, 0, 3])
      expect(positions.map(position => position.value)).toEqual([10, (1 / 3) * 100, 100, 100])
      expect(positions[1].ratio).toBeCloseTo(1 / 3, 10)
      expect(positions[3].ratio).toBe(1)
    })

    it('places a single label at min, clamps the ratio and drops values that are not numbers', () => {
      expect(getTickPositions(10, 20, ['Only'])).toEqual([{ index: 0, ratio: 0, value: 10 }])
      expect(getTickPositions(0, 10, [-5, 15, Number.NaN, Infinity])).toEqual([
        { index: 0, ratio: 0, value: -5 },
        { index: 1, ratio: 1, value: 15 }
      ])
    })

    it('treats an empty span as one unit', () => {
      expect(getTickPositions(5, 5, [6])).toEqual([{ index: 0, ratio: 1, value: 6 }])
      expect(getTickPositions(5, 5, [5])).toEqual([{ index: 0, ratio: 0, value: 5 }])
    })

    it('reads an object value as a number and places a null tick by its position', () => {
      expect(getTickPositions(0, 100, [{ value: '50', label: 'Half' }])).toEqual([{ index: 0, ratio: 0.5, value: 50 }])
      expect(getTickPositions(0, 100, [null, 100]).map(position => position.value)).toEqual([0, 100])
      expect(getTickPositions(0, 100, [{ value: 'half' }, { value: 'Infinity' }])).toEqual([])
    })
  })

  describe('sanitizeValue', () => {
    it('matches the value the browser gives the input', () => {
      const cases = [
        [25, 0, 100, 10],
        [75, 0, 100, 10],
        [50, 0, 100, 3],
        [150, 0, 100, 1],
        [-5, 0, 100, 1],
        [9.7, 0, 10, 4],
        [10, 0, 10, 4],
        [6, 0, 10, 4],
        [7, 1, 10, 2],
        [0.3, 0, 1, 0.1],
        [0.15, 0, 1, 0.1],
        [0.35, 0, 1, 0.1],
        [0.125, 0.05, 1, 0.025],
        [5, 10, 0, 1],
        [33.3, 0, 100, 0],
        [33.3, 0, 100, -2]
      ]

      for (const [value, min, max, step] of cases) {
        const [input] = inputs(`min="${min}" max="${max}" step="${step}" value="${value}"`)
        expect(sanitizeValue(value, min, max, step), `${value} in ${min}..${max} by ${step}`).toBe(Number(input.value))
      }
    })

    it('clamps without rounding for step any and takes the midpoint for a value that is not finite', () => {
      expect(sanitizeValue(33.3, 0, 100, 'any')).toBe(33.3)
      expect(sanitizeValue(0.05 + 0.01, 0, 1, 'any')).toBe(0.06)
      expect(sanitizeValue(Number.NaN, 0, 10, 1)).toBe(5)
      expect(sanitizeValue(Infinity, 0, 100, 1)).toBe(50)
    })
  })
})
