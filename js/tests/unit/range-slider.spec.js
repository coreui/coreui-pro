import { userEvent } from 'vitest/browser'
import EventHandler from '../../src/dom/event-handler.js'
import Form from '../../src/form.js'
import Range from '../../src/range.js'
import RangeSlider from '../../src/range-slider.js'
import { getFeedbackIds } from '../../src/util/form-validation.js'
import {
  clearFixture, createEvent, getFixture, jQueryMock
} from '../helpers/fixture.js'

describe('RangeSlider', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  const mount = (config = {}, attributes = '') => {
    fixtureEl.innerHTML = `<div id="slider" ${attributes}></div>`
    const element = fixtureEl.querySelector('#slider')

    return { element, rangeSlider: new RangeSlider(element, config) }
  }

  const inputsOf = element => [...element.querySelectorAll('.form-range-input')]

  const move = (input, value) => {
    input.value = String(value)
    input.dispatchEvent(createEvent('input', { bubbles: true }))
  }

  const wrapperOf = element => element.querySelector(':scope > .form-range')

  const thumbsOf = element => [...element.querySelectorAll('.form-range-thumb')]

  const pressAt = (wrapper, value, type = 'pointerdown') => {
    const rect = wrapper.getBoundingClientRect()
    const event = new PointerEvent(type, {
      bubbles: true, button: 0, clientX: rect.left + (rect.width * value / 100), clientY: rect.top + (rect.height / 2), pointerId: 1
    })

    return type === 'pointerdown' ? wrapper.dispatchEvent(event) : document.dispatchEvent(event)
  }

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(RangeSlider.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('Default', () => {
    it('should return default config', () => {
      expect(RangeSlider.Default).toEqual(jasmine.any(Object))
      expect(RangeSlider.Default.tooltips).toBeTrue()
      expect(RangeSlider.Default.clickableTicks).toBeTrue()
    })
  })

  describe('DefaultType', () => {
    it('should return default type config', () => {
      expect(RangeSlider.DefaultType).toEqual(jasmine.any(Object))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(RangeSlider.DATA_KEY).toEqual('coreui.range-slider')
    })
  })

  describe('NAME', () => {
    it('should return plugin name', () => {
      expect(RangeSlider.NAME).toEqual('range-slider')
    })
  })

  describe('constructor', () => {
    it('should take care of element either passed as a CSS selector or DOM element', () => {
      fixtureEl.innerHTML = '<div id="slider"></div>'

      const element = fixtureEl.querySelector('#slider')
      const bySelector = new RangeSlider('#slider')
      expect(bySelector._element).toEqual(element)

      bySelector.dispose()

      const byElement = new RangeSlider(element)
      expect(byElement._element).toEqual(element)
    })

    it('should build a range with one input per value and run it without the Range plugin', () => {
      const { element } = mount({
        max: 200, min: 10, step: 5, value: [20, 150]
      })
      const inputs = inputsOf(element)

      const wrapper = wrapperOf(element)
      expect(wrapper).toHaveClass('form-range')
      expect(Range.getInstance(wrapper)).toBeNull()
      expect(element.className).toEqual('')
      expect(inputs.map(input => [input.type, input.min, input.max, input.step, input.value])).toEqual([
        ['range', '10', '150', '5', '20'],
        ['range', '20', '200', '5', '150']
      ])
      expect(thumbsOf(element).map(thumb => [thumb.parentElement, thumb.firstElementChild])).toEqual([[wrapper, inputs[0]], [wrapper, inputs[1]]])
    })

    it('should bound each handle by its neighbours, the distance and the step grid of the slider', () => {
      const { element } = mount({ distance: 10, value: [20, 70] })
      expect(inputsOf(element).map(input => [input.min, input.max])).toEqual([['0', '60'], ['30', '100']])

      const { element: offGrid } = mount({ distance: 3, step: 5, value: [0, 50] })
      expect(inputsOf(offGrid).map(input => [input.min, input.max])).toEqual([['0', '45'], ['5', '100']])
    })

    it('should end the last handle on the last step below an off-grid max', () => {
      const { element } = mount({
        max: 47, min: 3, step: 5, value: [3, 47]
      })

      expect(inputsOf(element).map(input => [input.min, input.max, input.value])).toEqual([['3', '43', '3'], ['3', '43', '43']])
    })

    it('should reject values out of order or closer than distance from the option and the data attribute', () => {
      expect(() => mount({ value: [80, 20] })).toThrow('RANGE-SLIDER: Option "value" provided value "80,20" but expected values in ascending order, at least "distance" apart.')
      expect(() => mount({}, 'data-coreui-distance="10" data-coreui-value="20, 25"')).toThrow('RANGE-SLIDER: Option "value" provided value "20,25" but expected values in ascending order, at least "distance" apart.')
    })

    it('should take values outside the range or off the step grid as the inputs sanitize them', () => {
      const { element } = mount({ step: 5, value: [-10, 72, 150] })

      expect(inputsOf(element).map(input => input.value)).toEqual(['0', '70', '100'])
    })

    it('should place each handle on the track by the limits of the slider, not of its input', () => {
      const { element } = mount({ distance: 0, value: [20, 40] })

      expect(inputsOf(element)[1].min).toEqual('20')
      expect(thumbsOf(element).map(thumb => thumb.style.getPropertyValue('--cui-range-thumb-position'))).toEqual(['0.2', '0.4'])
    })

    it('should keep the Range data API off the range it builds before DOMContentLoaded', () => {
      const { element } = mount({ value: [20, 80] })
      const [low] = inputsOf(element)

      document.dispatchEvent(new Event('DOMContentLoaded'))
      move(low, 30)

      expect(Range.getInstance(wrapperOf(element))).toBeNull()
      expect(wrapperOf(element).style.getPropertyValue('--cui-range-fill-start')).toEqual('0.3')
      expect(wrapperOf(element).style.getPropertyValue('--cui-range-fill')).toEqual('0.8')
    })

    it('should write each value as the default value, so a form reset restores it', () => {
      const { element } = mount({ value: [25, 75] })

      expect(inputsOf(element).map(input => input.getAttribute('value'))).toEqual(['25', '75'])
    })

    it('should read a single number and a comma-separated string as values', () => {
      const { element } = mount({ value: 40 })
      expect(inputsOf(element).map(input => input.value)).toEqual(['40'])

      fixtureEl.innerHTML = '<div id="slider2" data-coreui-value="10, 30, 60"></div>'
      const other = fixtureEl.querySelector('#slider2')
      new RangeSlider(other) // eslint-disable-line no-new
      expect(inputsOf(other).map(input => input.value)).toEqual(['10', '30', '60'])
    })

    it('should stand up a vertical slider', () => {
      const { element } = mount({ value: [20, 80], vertical: true })

      expect(element.querySelector('.form-range')).toHaveClass('form-range-vertical')
      expect(inputsOf(element).map(input => input.getAttribute('aria-orientation'))).toEqual(['vertical', 'vertical'])
    })

    it('should disable every input', () => {
      const { element } = mount({ disabled: true, value: [20, 80] })

      expect(inputsOf(element).every(input => input.disabled)).toBeTrue()
    })

    it('should draw the ticks of the list datalist without linking it to the inputs, which would snap a drag', () => {
      fixtureEl.innerHTML = `
        <div id="slider"></div>
        <datalist id="stops"><option value="0" label="Low"></option><option value="100" label="High"></option></datalist>
      `
      const element = fixtureEl.querySelector('#slider')
      new RangeSlider(element, { list: 'stops', value: [20, 80] }) // eslint-disable-line no-new

      expect(inputsOf(element).some(input => input.hasAttribute('list'))).toBeFalse()
      expect([...element.querySelectorAll('.form-range-tick-label')].map(label => label.textContent)).toEqual(['Low', 'High'])
    })

    it('should not mark the inputs with what the native slider already exposes', () => {
      const { element } = mount({ value: [20, 80] })

      for (const input of inputsOf(element)) {
        expect(input.hasAttribute('role')).toBeFalse()
        expect(input.hasAttribute('aria-valuenow')).toBeFalse()
        expect(input.hasAttribute('aria-orientation')).toBeFalse()
      }
    })
  })

  describe('options', () => {
    it('should show a tooltip per thumb by default', () => {
      const { element } = mount({ value: [20, 80] })

      expect(element.querySelectorAll('.form-range-tooltip')).toHaveSize(2)
    })

    it('should leave the tooltips out with tooltips false and keep them on with always', () => {
      const { element } = mount({ tooltips: false, value: [20, 80] })
      expect(element.querySelector('.form-range-tooltip')).toBeNull()

      const { element: always } = mount({ tooltips: 'always', value: [20, 80] })
      expect([...always.querySelectorAll('.form-range-tooltip')].every(tooltip => tooltip.classList.contains('show'))).toBeTrue()
    })

    it('should format the tooltips, add tooltipClass and announce the text', () => {
      const { element } = mount({ tooltipClass: 'theme-danger', tooltipsFormat: value => `${value} km`, value: [20] })

      expect(element.querySelector('.tooltip-inner').textContent).toEqual('20 km')
      expect(element.querySelector('.form-range-tooltip')).toHaveClass('theme-danger')
      expect(element.querySelector('.form-range-input').getAttribute('aria-valuetext')).toEqual('20 km')
    })

    it('should draw ticks from the ticks option, clickable by default', () => {
      const { element } = mount({ ticks: 'Low, Mid, High', value: [20, 80] })

      expect([...element.querySelectorAll('.form-range-tick-label')].map(label => label.textContent)).toEqual(['Low', 'Mid', 'High'])
      expect(element.querySelector('.form-range-ticks')).toHaveClass('form-range-ticks-clickable')
    })

    it('should keep the ticks still with clickableTicks false', () => {
      const { element } = mount({ clickableTicks: false, ticks: ['Low', 'High'], value: [20, 80] })

      expect(element.querySelector('.form-range-ticks')).not.toHaveClass('form-range-ticks-clickable')
    })

    it('should keep the thumbs distance apart', () => {
      const { element } = mount({ distance: 10, value: [20, 80] })
      const [low, high] = inputsOf(element)

      move(low, 75)

      expect([low.value, high.value]).toEqual(['70', '80'])
    })

    it('should forward the sanitizer options', () => {
      const tooltipsFormat = value => `<b onclick="alert(1)">${value}</b>`
      const { element } = mount({ sanitize: false, tooltipsFormat, value: [20] })
      expect(element.querySelector('.tooltip-inner b').hasAttribute('onclick')).toBeTrue()

      const { element: sanitized } = mount({ tooltipsFormat, value: [20] })
      expect(sanitized.querySelector('.tooltip-inner b').hasAttribute('onclick')).toBeFalse()
    })

    it('should leave the track empty with track false', () => {
      const { element } = mount({ track: false, value: [20, 80] })

      expect(element.querySelector('.form-range').style.getPropertyValue('--cui-range-fill')).toEqual('')
    })
  })

  describe('multiple thumbs', () => {
    it('should span the band from the lowest to the highest thumb and leave it with track false', () => {
      const { element } = mount({ value: [20, 50, 80] })
      expect(wrapperOf(element).style.getPropertyValue('--cui-range-fill-start')).toEqual('0.2')
      expect(wrapperOf(element).style.getPropertyValue('--cui-range-fill')).toEqual('0.8')

      const { element: single } = mount({ value: 40 })
      expect(wrapperOf(single).style.getPropertyValue('--cui-range-fill-start')).toEqual('')
      expect(thumbsOf(single)[0].style.zIndex).toEqual('')

      const { element: unfilled } = mount({ track: false, value: [20, 80] })
      expect(wrapperOf(unfilled).style.getPropertyValue('--cui-range-fill-start')).toEqual('')
      expect(wrapperOf(unfilled).style.getPropertyValue('--cui-range-fill')).toEqual('')
    })

    it('should stack the thumbs so the one that can still move is on top', () => {
      const { element } = mount({ value: [100, 100] })
      const [low, high] = inputsOf(element)
      const [lowThumb, highThumb] = thumbsOf(element)

      expect(Number(lowThumb.style.zIndex)).toBeGreaterThan(Number(highThumb.style.zIndex))

      move(low, 0)
      move(high, 0)

      expect(Number(highThumb.style.zIndex)).toBeGreaterThan(Number(lowThumb.style.zIndex))
    })

    it('should keep the thumbs in order', () => {
      const { element } = mount({ value: [25, 75] })
      const [low, high] = inputsOf(element)

      move(low, 90)
      move(high, 10)

      expect([low.value, high.value]).toEqual(['75', '75'])
    })

    it('should keep the order before listeners on the inputs run', () => {
      const { element } = mount({ value: [25, 75] })
      const [low, high] = inputsOf(element)
      const seen = []
      low.addEventListener('input', () => seen.push(low.value))

      move(low, 90)

      expect(seen).toEqual(['75'])
      expect(high.value).toEqual('75')
    })

    it('should keep a decimal distance without overshooting it', () => {
      const { element } = mount({
        distance: 0.1, max: 1, min: 0, step: 0.1, value: [0.1, 0.3]
      })
      const [low, high] = inputsOf(element)

      move(low, 0.2)
      expect(low.value).toEqual('0.2')

      move(high, 0.2)
      expect(high.value).toEqual('0.3')
    })

    it('should step past a bound that falls between steps', () => {
      const { element } = mount({ distance: 2, step: 5, value: [0, 50] })
      const high = inputsOf(element)[1]

      move(high, 0)

      expect(high.value).toEqual('5')
    })

    it('should move the nearest thumb to a pressed point of the track and commit on release', () => {
      const { element } = mount({ value: [25, 75] })
      const wrapper = wrapperOf(element)
      const [low, high] = inputsOf(element)
      const events = []
      wrapper.addEventListener('input', event => events.push(`input:${event.target.value}`))
      wrapper.addEventListener('change', event => events.push(`change:${event.target.value}`))

      pressAt(wrapper, 60)
      expect([low.value, high.value]).toEqual(['25', '60'])
      expect(document.activeElement).toEqual(high)

      pressAt(wrapper, 90, 'pointermove')
      expect(high.value).toEqual('90')

      pressAt(wrapper, 90, 'pointerup')
      expect(events).toEqual(['input:60', 'input:90', 'change:90'])
    })

    it('should not let a dragged thumb pass its neighbour', () => {
      const { element } = mount({ value: [25, 75] })
      const wrapper = wrapperOf(element)

      pressAt(wrapper, 10)
      pressAt(wrapper, 95, 'pointermove')
      pressAt(wrapper, 95, 'pointerup')

      expect(inputsOf(element).map(input => input.value)).toEqual(['75', '75'])
    })

    it('should drag a pressed handle from where it was grabbed, without a jump', () => {
      const { element } = mount({ value: [25, 75] })
      const wrapper = wrapperOf(element)
      const [low] = inputsOf(element)
      const rect = wrapper.getBoundingClientRect()
      const events = []
      wrapper.addEventListener('input', event => events.push(`input:${event.target.value}`))
      wrapper.addEventListener('change', event => events.push(`change:${event.target.value}`))

      thumbsOf(element)[0].dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, button: 0, clientX: rect.left + (rect.width * 0.3), clientY: rect.top, pointerId: 1
      }))
      expect(low.value).toEqual('25')
      expect(document.activeElement).toEqual(low)

      pressAt(wrapper, 50, 'pointermove')
      expect(low.value).toEqual('45')

      pressAt(wrapper, 50, 'pointerup')
      expect(events).toEqual(['input:45', 'change:45'])
    })

    it('should stop a dragged handle at the bound its neighbour sets', () => {
      const { element } = mount({ distance: 10, value: [25, 75] })
      const wrapper = wrapperOf(element)
      const rect = wrapper.getBoundingClientRect()

      thumbsOf(element)[0].dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, button: 0, clientX: rect.left + (rect.width * 0.25), clientY: rect.top, pointerId: 1
      }))
      pressAt(wrapper, 95, 'pointermove')
      pressAt(wrapper, 95, 'pointerup')

      expect(inputsOf(element).map(input => input.value)).toEqual(['65', '75'])
    })

    it('should move a single handle to a pressed point of the track', () => {
      const { element } = mount({ value: 50 })

      pressAt(wrapperOf(element), 80)

      expect(inputsOf(element)[0].value).toEqual('80')
    })

    it('should not move a disabled slider and ignore other buttons than the primary one', () => {
      const { element } = mount({ disabled: true, value: [25, 75] })
      pressAt(wrapperOf(element), 90)
      expect(inputsOf(element)[1].value).toEqual('75')

      const { element: enabled } = mount({ value: [25, 75] })
      const wrapper = wrapperOf(enabled)
      const rect = wrapper.querySelector('.form-range-input').getBoundingClientRect()
      wrapper.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, button: 2, clientX: rect.left + (rect.width * 0.9), clientY: rect.top, pointerId: 1
      }))
      expect(inputsOf(enabled)[1].value).toEqual('75')
    })

    it('should pick the farther of two equal thumbs on the side of the press', () => {
      const { element } = mount({ value: [20, 50, 50, 80] })

      pressAt(wrapperOf(element), 56)

      expect(inputsOf(element).map(input => input.value)).toEqual(['20', '50', '56', '80'])
    })

    it('should leave thumbs disabled by a fieldset alone', () => {
      fixtureEl.innerHTML = '<fieldset disabled><div id="slider" data-coreui-ticks="Low, High"></div></fieldset>'
      const element = fixtureEl.querySelector('#slider')
      new RangeSlider(element, { value: [25, 75] }) // eslint-disable-line no-new

      pressAt(wrapperOf(element), 40)
      element.querySelectorAll('.form-range-tick-label')[1].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1 }))

      expect(inputsOf(element).map(input => input.value)).toEqual(['25', '75'])
      expect(element.querySelector('.form-range-ticks')).not.toHaveClass('form-range-ticks-clickable')
    })

    it('should make the ticks clickable once a disabled fieldset is enabled, and take that back when it is disabled again', () => {
      fixtureEl.innerHTML = '<fieldset disabled><div id="slider"></div></fieldset>'
      const fieldset = fixtureEl.querySelector('fieldset')
      const element = fixtureEl.querySelector('#slider')
      new RangeSlider(element, { ticks: 'Low, Mid, High', value: [20] }) // eslint-disable-line no-new
      const ticks = element.querySelector('.form-range-ticks')

      fieldset.disabled = false

      expect(ticks).toHaveClass('form-range-ticks-clickable')

      element.querySelectorAll('.form-range-tick-label')[1].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1 }))

      expect(inputsOf(element)[0].value).toBe('50')

      fieldset.disabled = true

      expect(ticks).not.toHaveClass('form-range-ticks-clickable')
    })

    it('should ignore a press on the wrapper outside the track', () => {
      const { element } = mount({ value: [25, 75] })
      const wrapper = wrapperOf(element)
      wrapper.style.paddingBottom = '40px'
      const rect = wrapper.querySelector('.form-range-input').getBoundingClientRect()

      wrapper.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, button: 0, clientX: rect.left + (rect.width * 0.6), clientY: rect.bottom + 20, pointerId: 1
      }))

      expect(inputsOf(element)[1].value).toEqual('75')
    })

    it('should measure a press from the right in a right-to-left page', () => {
      fixtureEl.innerHTML = '<div dir="rtl"><div id="slider"></div></div>'
      const element = fixtureEl.querySelector('#slider')
      new RangeSlider(element, { value: [25, 75] }) // eslint-disable-line no-new

      pressAt(wrapperOf(element), 40)

      expect(inputsOf(element).map(input => input.value)).toEqual(['25', '60'])
    })

    it('should ignore a second pointer while one press is in progress', () => {
      const { element } = mount({ value: [25, 75] })
      const wrapper = wrapperOf(element)
      const rect = wrapper.querySelector('.form-range-input').getBoundingClientRect()
      const changes = []
      wrapper.addEventListener('change', event => changes.push(event.target.value))

      pressAt(wrapper, 10)
      wrapper.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, button: 0, clientX: rect.left + (rect.width * 0.9), clientY: rect.top + (rect.height / 2), pointerId: 2
      }))
      pressAt(wrapper, 10, 'pointerup')

      expect(inputsOf(element).map(input => input.value)).toEqual(['10', '75'])
      expect(changes).toEqual(['10'])
    })

    it('should commit a press that the browser cancels', () => {
      const { element } = mount({ value: [25, 75] })
      const wrapper = wrapperOf(element)
      const changes = []
      wrapper.addEventListener('change', event => changes.push(event.target.value))

      pressAt(wrapper, 60)
      pressAt(wrapper, 60, 'pointercancel')
      pressAt(wrapper, 95, 'pointermove')

      expect(changes).toEqual(['60'])
      expect(inputsOf(element)[1].value).toEqual('60')
    })

    it('should end a track press in progress on dispose', () => {
      const { element, rangeSlider } = mount({ value: [25, 75] })
      const wrapper = wrapperOf(element)
      const high = inputsOf(element)[1]

      pressAt(wrapper, 80)
      rangeSlider.dispose()
      pressAt(wrapper, 95, 'pointermove')

      expect(high.value).toEqual('80')
    })
  })

  describe('keyboard', () => {
    const press = (input, key) => {
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key })
      input.dispatchEvent(event)
      return event.defaultPrevented
    }

    it('should step a handle with the arrow keys, Right and Up raising the value', () => {
      const { element } = mount({ value: [25, 75] })
      const [low] = inputsOf(element)

      expect(press(low, 'ArrowRight')).toBeTrue()
      expect(low.value).toEqual('26')
      press(low, 'ArrowUp')
      expect(low.value).toEqual('27')
      press(low, 'ArrowLeft')
      press(low, 'ArrowDown')
      expect(low.value).toEqual('25')
    })

    it('should raise the value with Left in a right-to-left page', () => {
      fixtureEl.innerHTML = '<div dir="rtl"><div id="slider"></div></div>'
      const element = fixtureEl.querySelector('#slider')
      new RangeSlider(element, { value: [25, 75] }) // eslint-disable-line no-new
      const [low] = inputsOf(element)

      press(low, 'ArrowLeft')
      expect(low.value).toEqual('26')
      press(low, 'ArrowRight')
      press(low, 'ArrowRight')
      expect(low.value).toEqual('24')
    })

    it('should move a handle by a tenth of the range on the step grid with Page Up and Page Down', () => {
      const { element } = mount({ max: 200, step: 5, value: [50, 150] })
      const [low] = inputsOf(element)

      press(low, 'PageUp')
      expect(low.value).toEqual('70')
      press(low, 'PageDown')
      press(low, 'PageDown')
      expect(low.value).toEqual('30')

      const { element: fine } = mount({ max: 10, step: 5, value: 0 })
      press(inputsOf(fine)[0], 'PageUp')
      expect(inputsOf(fine)[0].value).toEqual('5')
    })

    it('should move a handle to the bounds its neighbours set with Home and End, and fire nothing at the bound', () => {
      const { element } = mount({ distance: 10, value: [20, 70] })
      const [low, high] = inputsOf(element)
      const fired = []
      element.addEventListener('input.coreui.range-slider', event => fired.push(['input', event.value]))
      element.addEventListener('change.coreui.range-slider', event => fired.push(['change', event.value]))
      const native = []
      low.addEventListener('input', event => native.push(event.type))
      low.addEventListener('change', event => native.push(event.type))

      press(low, 'End')
      expect(fired).toEqual([['input', [60, 70]], ['change', [60, 70]]])
      expect(native).toEqual(['input', 'change'])

      expect(press(low, 'End')).toBeTrue()
      expect(fired.length).toEqual(2)
      expect(native.length).toEqual(2)

      press(high, 'Home')
      expect(high.value).toEqual('70')
      press(low, 'Home')
      press(high, 'Home')
      expect([low.value, high.value]).toEqual(['0', '10'])
    })

    it('should open the bounds of the neighbours when a handle moves', () => {
      const { element } = mount({ distance: 10, value: [20, 70] })
      const [low, high] = inputsOf(element)

      move(low, 40)

      expect([low.min, low.max, high.min, high.max]).toEqual(['0', '60', '50', '100'])
    })

    it('should leave other keys to the browser', () => {
      const { element } = mount({ value: [25, 75] })

      expect(press(inputsOf(element)[0], 'Tab')).toBeFalse()
      expect(press(inputsOf(element)[0], 'a')).toBeFalse()
    })
  })

  describe('vertical', () => {
    it('should step a thumb up with the right arrow in every browser', () => {
      const { element } = mount({ value: [25, 75], vertical: true })
      const wrapper = wrapperOf(element)
      const [low] = inputsOf(element)
      const events = []
      wrapper.addEventListener('input', () => events.push('input'))
      wrapper.addEventListener('change', () => events.push('change'))

      const arrow = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowRight' })
      low.dispatchEvent(arrow)
      expect(arrow.defaultPrevented).toBeTrue()
      expect(low.value).toEqual('26')

      low.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowLeft' }))
      expect(low.value).toEqual('25')
      expect(events).toEqual(['input', 'change', 'input', 'change'])
    })

    it('should step a thumb up with the right arrow in a right-to-left page', () => {
      fixtureEl.innerHTML = '<div dir="rtl"><div id="slider"></div></div>'
      const element = fixtureEl.querySelector('#slider')
      new RangeSlider(element, { value: [25, 75], vertical: true }) // eslint-disable-line no-new
      const [low] = inputsOf(element)

      low.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowRight' }))
      expect(low.value).toEqual('26')
      low.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowLeft' }))
      low.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowLeft' }))
      expect(low.value).toEqual('24')
    })

    it('should place the tooltips at the start in both directions', () => {
      const { element } = mount({ value: [25, 75], vertical: true })
      for (const tooltip of element.querySelectorAll('.form-range-tooltip')) {
        expect(tooltip).toHaveClass('bs-tooltip-start')
        expect(tooltip).not.toHaveClass('bs-tooltip-top')
      }

      fixtureEl.innerHTML = '<div dir="rtl"><div id="slider"></div></div>'
      const rtl = fixtureEl.querySelector('#slider')
      new RangeSlider(rtl, { value: [25, 75], vertical: true }) // eslint-disable-line no-new
      for (const tooltip of rtl.querySelectorAll('.form-range-tooltip')) {
        expect(tooltip).toHaveClass('bs-tooltip-start')
      }
    })

    it('should lay the ticks out in rows from the bottom', () => {
      const { element } = mount({ ticks: 'Low, Mid, High', value: 50, vertical: true })
      const ticksEl = element.querySelector('.form-range-ticks')

      expect(ticksEl.style.gridTemplateRows).toEqual('0fr 0.5fr 0.5fr 0fr')
      expect([...ticksEl.children].map(tick => tick.style.gridRowStart)).toEqual(['4', '3', '2'])
      expect(ticksEl.children[0]).toHaveClass('form-range-tick-start')
      expect(ticksEl.children[2]).toHaveClass('form-range-tick-end')
    })
  })

  describe('tooltips and ticks', () => {
    it('should render one tooltip per thumb, each at its own value', () => {
      const { element } = mount({ value: [25, 75] })
      const tooltips = element.querySelectorAll('.form-range-tooltip')

      expect([...tooltips].map(tooltip => tooltip.textContent)).toEqual(['25', '75'])
      expect([...tooltips].map(tooltip => tooltip.style.getPropertyValue('--cui-range-fill'))).toEqual(['0.25', '0.75'])
      expect(tooltips[0].previousElementSibling).toEqual(thumbsOf(element)[0])
    })

    it('should announce the label of the tick a handle sits on', () => {
      const { element } = mount({ ticks: 'Low, Medium, High', value: [50] })

      expect(inputsOf(element)[0].getAttribute('aria-valuetext')).toEqual('50, Medium')
    })

    it('should not move a handle to a tick with clickableTicks false', () => {
      const { element } = mount({ clickableTicks: false, ticks: 'Low, Mid, High', value: [25, 75] })

      element.querySelectorAll('.form-range-tick-label')[2].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1 }))

      expect(inputsOf(element)[1].value).toEqual('75')
    })

    it('should move the nearest thumb to a clicked tick and commit on release', () => {
      const { element } = mount({ ticks: 'Low, Mid, High', value: [25, 75] })
      const wrapper = wrapperOf(element)
      const [low, high] = inputsOf(element)
      const events = []
      wrapper.addEventListener('input', event => events.push(`input:${event.target.value}`))
      wrapper.addEventListener('change', event => events.push(`change:${event.target.value}`))

      element.querySelectorAll('.form-range-tick-label')[2].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1 }))

      expect([low.value, high.value]).toEqual(['25', '100'])
      expect(events).toEqual(['input:100'])

      pressAt(wrapper, 100, 'pointerup')
      expect(events).toEqual(['input:100', 'change:100'])
    })

    it('should follow the values a form reset restores', async () => {
      fixtureEl.innerHTML = '<form><div id="slider"></div></form>'
      const element = fixtureEl.querySelector('#slider')
      new RangeSlider(element, { value: [25, 75] }) // eslint-disable-line no-new
      const [low, high] = inputsOf(element)

      move(low, 5)
      move(high, 95)
      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(wrapperOf(element).style.getPropertyValue('--cui-range-fill-start')).toEqual('0.25')
      expect(wrapperOf(element).style.getPropertyValue('--cui-range-fill')).toEqual('0.75')
      expect([...element.querySelectorAll('.tooltip-inner')].map(inner => inner.textContent)).toEqual(['25', '75'])
    })

    it('should report a form reset that moves a handle once, and one that does not never', async () => {
      fixtureEl.innerHTML = '<form><div id="slider"></div></form>'
      const element = fixtureEl.querySelector('#slider')
      const form = fixtureEl.querySelector('form')
      new RangeSlider(element, { value: [25, 75] }) // eslint-disable-line no-new
      const [low] = inputsOf(element)
      const values = []

      move(low, 5)
      element.addEventListener('change.coreui.range-slider', event => values.push(event.value))
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(values).toEqual([[25, 75]])
    })

    it('should restore the values it was built with, not the ones setValue gave later', async () => {
      fixtureEl.innerHTML = '<form><div id="slider"></div></form>'
      const element = fixtureEl.querySelector('#slider')
      const rangeSlider = new RangeSlider(element, { value: [25, 75] })

      rangeSlider.setValue([10, 90])

      expect(inputsOf(element).map(input => input.value)).toEqual(['10', '90'])

      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(inputsOf(element).map(input => input.value)).toEqual(['25', '75'])
    })

    it('should report a change back to the value a form reset replaced', async () => {
      fixtureEl.innerHTML = '<form><div id="slider"></div></form>'
      const element = fixtureEl.querySelector('#slider')
      new RangeSlider(element, { value: [25, 75] }) // eslint-disable-line no-new
      const [low] = inputsOf(element)

      move(low, 5)
      low.dispatchEvent(createEvent('change', { bubbles: true }))
      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      const values = []
      element.addEventListener('change.coreui.range-slider', event => values.push(event.value))
      move(low, 5)
      low.dispatchEvent(createEvent('change', { bubbles: true }))

      expect(values).toEqual([[5, 75]])
    })
  })

  describe('value ownership', () => {
    it('should leave the array the page passed alone', () => {
      const value = [10, 40]
      const { element } = mount({ value })

      move(inputsOf(element)[0], 30)

      expect(value).toEqual([10, 40])
    })
  })

  describe('names', () => {
    it('should name each input from an array, in order', () => {
      const { element } = mount({ name: ['min', 'max'], value: [20, 80] })

      expect(inputsOf(element).map(input => input.name)).toEqual(['min', 'max'])
    })

    it('should read a comma-separated name attribute as an array', () => {
      const { element } = mount({}, 'data-coreui-name="min, max" data-coreui-value="20, 80"')

      expect(inputsOf(element).map(input => input.name)).toEqual(['min', 'max'])
    })

    it('should number a single name across the inputs', () => {
      const { element } = mount({ name: 'price', value: [20, 80] })

      expect(inputsOf(element).map(input => input.name)).toEqual(['price-0', 'price-1'])
    })

    it('should leave the inputs an array does not cover without a name', () => {
      const { element } = mount({ name: ['min'], value: [20, 50, 80] })

      expect(inputsOf(element).map(input => input.hasAttribute('name'))).toEqual([true, false, false])
    })

    it('should keep a zero in the array as a name', () => {
      const { element } = mount({ name: [0, 'max'], value: [20, 80] })

      expect(inputsOf(element).map(input => input.name)).toEqual(['0', 'max'])
    })

    it('should not name the inputs by default', () => {
      const { element } = mount({ value: [20, 80] })

      expect(inputsOf(element).some(input => input.hasAttribute('name'))).toBeFalse()
    })
  })

  describe('accessible names', () => {
    it('should take an ariaThumbLabel array in order', () => {
      const { element } = mount({ ariaThumbLabel: ['Lowest price', 'Highest price'], value: [20, 80] })

      expect(inputsOf(element).map(input => input.getAttribute('aria-label'))).toEqual(['Lowest price', 'Highest price'])
    })

    it('should take an ariaThumbLabel function of the index and the total', () => {
      const { element } = mount({ ariaThumbLabel: (index, total) => `Handle ${index + 1} of ${total}`, value: [8, 12, 18] })

      expect(inputsOf(element).map(input => input.getAttribute('aria-label'))).toEqual(['Handle 1 of 3', 'Handle 2 of 3', 'Handle 3 of 3'])
    })

    it('should read an ariaThumbLabel array from a data attribute', () => {
      const { element } = mount({}, 'data-coreui-value="25, 75" data-coreui-aria-thumb-label=\'["Min", "Max"]\'')

      expect(inputsOf(element).map(input => input.getAttribute('aria-label'))).toEqual(['Min', 'Max'])
    })

    it('should fall back to Minimum and Maximum for two thumbs, and to Value n beyond', () => {
      const { element } = mount({ value: [20, 80] })
      expect(inputsOf(element).map(input => input.getAttribute('aria-label'))).toEqual(['Minimum value', 'Maximum value'])

      const { element: three } = mount({ value: [20, 50, 80] })
      expect(inputsOf(three).map(input => input.getAttribute('aria-label'))).toEqual(['Value 1', 'Value 2', 'Value 3'])
    })

    it('should read a string ariaThumbLabel, comma separated for several handles', () => {
      const { element } = mount({}, 'data-coreui-value="50" data-coreui-aria-thumb-label="Volume"')
      expect(inputsOf(element)[0].getAttribute('aria-label')).toEqual('Volume')

      const { element: two } = mount({ ariaThumbLabel: 'Min, Max', value: [20, 80] })
      expect(inputsOf(two).map(input => input.getAttribute('aria-label'))).toEqual(['Min', 'Max'])
    })

    it('should keep the generated name of a handle the array does not cover', () => {
      const { element } = mount({ ariaThumbLabel: ['Low'], value: [20, 80] })

      expect(inputsOf(element).map(input => input.getAttribute('aria-label'))).toEqual(['Low', 'Maximum value'])
    })

    it('should name a single handle with ariaThumbLabel', () => {
      const { element } = mount({ ariaThumbLabel: ['Volume'], value: 40 })

      expect(inputsOf(element)[0].getAttribute('aria-label')).toEqual('Volume')
    })

    it('should leave a single handle unnamed without ariaThumbLabel', () => {
      const { element } = mount({ value: 40 })

      expect(inputsOf(element)[0].hasAttribute('aria-label')).toBeFalse()
    })

    it('should name the group after the label the element points at and every handle by its own name', () => {
      const { element } = mount({ value: [20, 80] }, 'aria-labelledby="budgetLabel"')
      const inputs = inputsOf(element)

      expect(element.getAttribute('role')).toEqual('group')
      expect(element.getAttribute('aria-labelledby')).toEqual('budgetLabel')
      expect(inputs.some(input => input.hasAttribute('aria-labelledby'))).toBeFalse()
      expect(inputs.map(input => input.getAttribute('aria-label'))).toEqual(['Minimum value', 'Maximum value'])
    })

    it('should leave the aria-label of the element to the group and name every handle by its own name', () => {
      const { element } = mount({ ariaThumbLabel: ['Minimum', 'Maximum'], value: [20, 80] }, 'aria-label="Budget"')

      expect(element.getAttribute('aria-label')).toEqual('Budget')
      expect(inputsOf(element).map(input => input.getAttribute('aria-label'))).toEqual(['Minimum', 'Maximum'])
      expect(inputsOf(element).some(input => input.hasAttribute('aria-labelledby'))).toBeFalse()
    })

    it('should name a single handle with the label of the element', () => {
      const { element } = mount({ value: 40 }, 'aria-labelledby="volumeLabel"')
      expect(inputsOf(element)[0].getAttribute('aria-labelledby')).toEqual('volumeLabel')

      const { element: named } = mount({ value: 40 }, 'aria-label="Volume"')
      expect(inputsOf(named)[0].getAttribute('aria-label')).toEqual('Volume')
    })

    it('should put the label of the element in front of the name of a single handle', () => {
      const { element } = mount({ ariaThumbLabel: ['Master'], value: 40 }, 'aria-labelledby="volumeLabel"')
      const [input] = inputsOf(element)

      expect(input.getAttribute('aria-labelledby')).toEqual(`volumeLabel ${input.id}`)
      expect(input.getAttribute('aria-label')).toEqual('Master')

      const { element: named } = mount({ ariaThumbLabel: ['Master'], value: 40 }, 'aria-label="Volume"')
      expect(inputsOf(named)[0].getAttribute('aria-label')).toEqual('Volume Master')
    })

    it('should make an element with a role of its own a group and move its description to the handles', () => {
      const { element } = mount({ value: [20, 80] }, 'role="region" aria-labelledby="budgetLabel" aria-describedby="budgetHelp"')

      expect(element.getAttribute('role')).toEqual('group')
      expect(element.getAttribute('aria-labelledby')).toEqual('budgetLabel')
      expect(element.hasAttribute('aria-describedby')).toBeFalse()
      expect(inputsOf(element).map(input => input.getAttribute('aria-label'))).toEqual(['Minimum value', 'Maximum value'])
      expect(inputsOf(element).map(input => input.getAttribute('aria-describedby'))).toEqual(['budgetHelp', 'budgetHelp'])
      expect(inputsOf(element).some(input => input.hasAttribute('aria-labelledby'))).toBeFalse()

      const { element: single } = mount({ value: 40 }, 'role="presentation" aria-label="Volume"')

      expect(single.getAttribute('role')).toEqual('group')
      expect(inputsOf(single)[0].getAttribute('aria-label')).toEqual('Volume')
    })

    it('should describe every handle with the description of the element', () => {
      const { element } = mount({ value: [20, 80] }, 'aria-describedby="budgetHelp"')

      expect(inputsOf(element).map(input => input.getAttribute('aria-describedby'))).toEqual(['budgetHelp', 'budgetHelp'])
      expect(element.hasAttribute('aria-describedby')).toBeFalse()
    })

    it('should keep naming the handles after setValue', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] }, 'aria-label="Budget" aria-describedby="budgetHelp"')

      rangeSlider.setValue([10, 50, 90])

      expect(element.getAttribute('aria-label')).toEqual('Budget')
      expect(inputsOf(element).map(input => input.getAttribute('aria-label'))).toEqual(['Value 1', 'Value 2', 'Value 3'])
      expect(inputsOf(element).every(input => input.getAttribute('aria-describedby') === 'budgetHelp')).toBeTrue()
    })

    it('should make the element a group on every init and leave a role the page set later on dispose', () => {
      const { element, rangeSlider } = mount({ value: 40 })

      expect(element.getAttribute('role')).toEqual('group')

      rangeSlider.dispose()
      element.setAttribute('role', 'region')
      RangeSlider.getOrCreateInstance(element, { value: 40 })

      expect(element.getAttribute('role')).toEqual('group')

      const { element: region, rangeSlider: regionSlider } = mount({ value: 40 })

      region.setAttribute('role', 'region')
      regionSlider.dispose()

      expect(region.getAttribute('role')).toEqual('region')
    })
  })

  describe('events', () => {
    it('should fire input and change on the element with the numeric values', () => {
      const { element } = mount({ value: [20, 80] })
      const fired = []
      element.addEventListener('input.coreui.range-slider', event => fired.push(['input', event.value]))
      element.addEventListener('change.coreui.range-slider', event => fired.push(['change', event.value]))

      const [low] = inputsOf(element)
      move(low, 30)
      low.dispatchEvent(createEvent('change', { bubbles: true }))

      expect(fired).toEqual([['input', [30, 80]], ['change', [30, 80]]])
    })

    it('should report the values after the thumbs are kept in order', () => {
      const { element } = mount({ value: [20, 80] })
      const fired = []
      const native = []
      element.addEventListener('input.coreui.range-slider', event => fired.push(event.value))
      element.addEventListener('input', event => native.push(event.target.value))

      move(inputsOf(element)[0], 95)

      expect(fired).toEqual([[80, 80]])
      expect(native).toEqual(['80'])
    })

    it('should not report the input and change of a control the page put in the element', () => {
      fixtureEl.innerHTML = '<div id="slider"><input type="number" class="note"></div>'
      const element = fixtureEl.querySelector('#slider')
      new RangeSlider(element, { value: [20, 80] }) // eslint-disable-line no-new

      const fired = []
      element.addEventListener('input.coreui.range-slider', () => fired.push('input'))
      element.addEventListener('change.coreui.range-slider', () => fired.push('change'))

      const note = element.querySelector('.note')
      note.dispatchEvent(createEvent('input', { bubbles: true }))
      note.dispatchEvent(createEvent('change', { bubbles: true }))

      expect(fired).toEqual([])
    })

    it('should fire once per change after setValue', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] })
      rangeSlider.setValue([10, 90])

      const fired = []
      element.addEventListener('input.coreui.range-slider', event => fired.push(event.value))
      move(inputsOf(element)[0], 30)

      expect(fired).toEqual([[30, 90]])
    })

    it('should not fire input or change when the neighbour holds the handle in place', () => {
      const { element } = mount({ distance: 10, value: [65, 75] })
      const fired = []
      element.addEventListener('input.coreui.range-slider', event => fired.push(['input', event.value]))
      element.addEventListener('change.coreui.range-slider', event => fired.push(['change', event.value]))

      const [low] = inputsOf(element)
      move(low, 66)
      low.dispatchEvent(createEvent('change', { bubbles: true }))

      expect(low.value).toEqual('65')
      expect(fired).toEqual([])
    })

    it('should fire nothing for keys that leave a held handle in place, and both events for one that moves it', async () => {
      const { element } = mount({ distance: 10, value: [65, 75] })
      const fired = []
      element.addEventListener('input.coreui.range-slider', event => fired.push(['input', event.value]))
      element.addEventListener('change.coreui.range-slider', event => fired.push(['change', event.value]))

      inputsOf(element)[0].focus()
      await userEvent.keyboard('{ArrowRight}')
      await userEvent.keyboard('{End}')

      expect(fired).toEqual([])

      await userEvent.keyboard('{ArrowLeft}')

      expect(fired).toEqual([['input', [64, 75]], ['change', [64, 75]]])
    })

    it('should fire change once for a drag that moved the handle, and not for one that came back', () => {
      const { element } = mount({ value: [20, 80] })
      const fired = []
      element.addEventListener('change.coreui.range-slider', event => fired.push(event.value))

      const [low] = inputsOf(element)
      move(low, 30)
      move(low, 40)
      low.dispatchEvent(createEvent('change', { bubbles: true }))
      move(low, 50)
      move(low, 40)
      low.dispatchEvent(createEvent('change', { bubbles: true }))

      expect(fired).toEqual([[40, 80]])
    })

    it('should report a change back to the value setValue replaced', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] })
      rangeSlider.setValue([30, 80])

      const fired = []
      element.addEventListener('change.coreui.range-slider', event => fired.push(event.value))

      const [low] = inputsOf(element)
      move(low, 20)
      low.dispatchEvent(createEvent('change', { bubbles: true }))

      expect(fired).toEqual([[20, 80]])
    })
  })

  describe('forms', () => {
    it('should reset to the start values whatever bounds the moved handles set', async () => {
      fixtureEl.innerHTML = '<form><div id="slider"></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = fixtureEl.querySelector('#slider')
      const rangeSlider = new RangeSlider(element, { value: [10, 20] })
      const values = []
      element.addEventListener('change.coreui.range-slider', event => values.push(event.value))

      rangeSlider.setValue([60, 70])
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(inputsOf(element).map(input => input.value)).toEqual(['10', '20'])
      expect(values).toEqual([[10, 20]])
    })

    it('should submit and reset the named values', async () => {
      fixtureEl.innerHTML = '<form><div id="slider" data-coreui-name="lo, hi" data-coreui-value="25, 75"></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = fixtureEl.querySelector('#slider')
      new RangeSlider(element) // eslint-disable-line no-new

      move(inputsOf(element)[1], 90)
      expect([...new FormData(form)]).toEqual([['lo', '25'], ['hi', '90']])

      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect([...new FormData(form)]).toEqual([['lo', '25'], ['hi', '75']])
      expect(element.querySelector('.form-range').style.getPropertyValue('--cui-range-fill')).toEqual('0.75')
    })

    it('should reset to the configured values after disable() and enable()', async () => {
      fixtureEl.innerHTML = '<form><div id="slider" data-coreui-name="lo, hi" data-coreui-value="25, 75"></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = fixtureEl.querySelector('#slider')
      const rangeSlider = new RangeSlider(element)

      move(inputsOf(element)[0], 40)
      rangeSlider.disable()
      rangeSlider.enable()
      expect(inputsOf(element).map(input => input.value)).toEqual(['40', '75'])

      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect([...new FormData(form)]).toEqual([['lo', '25'], ['hi', '75']])
    })
  })

  describe('validation', () => {
    const mountInForm = (config = {}, attributes = '', after = '<div class="invalid-feedback">Pick a budget.</div>') => {
      fixtureEl.innerHTML = `<form><div id="slider" ${attributes}></div>${after}</form>`
      const element = fixtureEl.querySelector('#slider')

      return { element, form: fixtureEl.querySelector('form'), rangeSlider: new RangeSlider(element, config) }
    }

    it('should show a given state on the element and every handle, describe them with the message, and let the form submit', () => {
      const { element, form } = mountInForm({ validationState: 'invalid', value: [20, 80] })
      const feedback = form.querySelector('.invalid-feedback')

      expect(element).toHaveClass('is-invalid')
      expect(inputsOf(element).every(input => input.classList.contains('is-invalid'))).toBeTrue()
      expect(inputsOf(element).map(input => input.getAttribute('aria-invalid'))).toEqual(['true', 'true'])
      expect(inputsOf(element).map(input => input.getAttribute('aria-describedby'))).toEqual([feedback.id, feedback.id])
      expect(form.checkValidity()).toBeTrue()
    })

    it('should write aria-invalid="true" over another value on a handle once the state is invalid', () => {
      const { element, rangeSlider } = mountInForm({ value: 40 })
      const [input] = inputsOf(element)

      input.setAttribute('aria-invalid', 'false')
      rangeSlider.setValidationState('invalid')

      expect(inputsOf(element)[0]).toBe(input)
      expect(input.getAttribute('aria-invalid')).toEqual('true')
    })

    it('should show a valid or a custom state without aria-invalid', () => {
      const { element, form, rangeSlider } = mountInForm({ validationState: 'valid', value: 40 })

      expect(element).toHaveClass('is-valid')
      expect(inputsOf(element)[0].hasAttribute('aria-invalid')).toBeFalse()
      expect(form.checkValidity()).toBeTrue()

      rangeSlider.setValidationState('warning')

      expect(element).toHaveClass('is-warning')
      expect(element).not.toHaveClass('is-valid')
      expect(form.checkValidity()).toBeTrue()
    })

    it('should not block the submit while disabled', () => {
      const { element, form } = mountInForm({ disabled: true, validationState: 'invalid', value: 40 })

      expect(element).toHaveClass('is-invalid')
      expect(form.checkValidity()).toBeTrue()
    })

    it('should not read a state class written on the element, at start or later', () => {
      const { element } = mountInForm({ value: 40 }, 'class="is-invalid"')

      expect(element).toHaveClass('is-invalid')
      expect(inputsOf(element)[0].hasAttribute('aria-invalid')).toBeFalse()

      element.classList.add('is-valid')
      inputsOf(element)[0].dispatchEvent(createEvent('focusout'))

      expect(inputsOf(element)[0].hasAttribute('aria-invalid')).toBeFalse()
      expect(inputsOf(element)[0]).not.toHaveClass('is-valid')
    })

    it('should keep a given state when the user moves a handle, at the input event and after', () => {
      const { element, form } = mountInForm({ validationState: 'invalid', value: [20, 80] })
      const seen = []

      element.addEventListener('input.coreui.range-slider', () => seen.push(element.classList.contains('is-invalid'), form.checkValidity()))
      move(inputsOf(element)[1], 70)

      expect(seen).toEqual([true, true])
      expect(inputsOf(element).every(input => input.getAttribute('aria-invalid') === 'true')).toBeTrue()
    })

    it('should keep a given state when the distance keeps a moved handle in place', () => {
      const { element } = mountInForm({ distance: 5, validationState: 'invalid', value: [50, 55] })
      const [first] = inputsOf(element)

      move(first, 53)

      expect(first.value).toEqual('50')
      expect(element).toHaveClass('is-invalid')
      expect(inputsOf(element).map(input => input.getAttribute('aria-invalid'))).toEqual(['true', 'true'])
    })

    it('should keep a state the markup gives when the user moves a handle', () => {
      const { element, form } = mountInForm({ value: 40 }, 'data-coreui-validation-state="invalid"')

      move(inputsOf(element)[0], 50)

      expect(element).toHaveClass('is-invalid')
      expect(inputsOf(element)[0].getAttribute('aria-invalid')).toBe('true')
      expect(form.checkValidity()).toBeTrue()
    })

    it('should keep a given state when the value changes from code', () => {
      const { element, rangeSlider } = mountInForm({ validationState: 'invalid', value: [20, 80] })

      rangeSlider.setValue([30, 70])

      expect(element).toHaveClass('is-invalid')
      expect(inputsOf(element).map(input => input.getAttribute('aria-invalid'))).toEqual(['true', 'true'])
    })

    it('should change the state on setValidationState without building the handles again', () => {
      const { element, form, rangeSlider } = mountInForm({ value: [20, 80] })
      const before = inputsOf(element)

      rangeSlider.setValidationState('invalid')

      expect(inputsOf(element)).toEqual(before)
      expect(element).toHaveClass('is-invalid')
      expect(inputsOf(element).map(input => input.getAttribute('aria-invalid'))).toEqual(['true', 'true'])

      rangeSlider.setValidationState(null)

      expect(element).not.toHaveClass('is-invalid')
      expect(inputsOf(element).some(input => input.classList.contains('is-invalid'))).toBeFalse()
      expect(form.checkValidity()).toBeTrue()
    })

    it('should keep a state given before a native reset', async () => {
      const { element, form } = mountInForm({ validationState: 'invalid', value: 40 })

      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(element).toHaveClass('is-invalid')
      expect(form.checkValidity()).toBeTrue()
    })

    it('should keep a state given before a native reset when the page rebuilds the slider in the reset', async () => {
      const { element, form, rangeSlider } = mountInForm({ validationState: 'invalid', value: [20, 80] })

      form.addEventListener('reset', () => {
        rangeSlider.setValue([20, 50, 80])
      })
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(element).toHaveClass('is-invalid')
      expect(inputsOf(element).every(input => input.classList.contains('is-invalid'))).toBeTrue()
      expect(form.checkValidity()).toBeTrue()
    })

    it('should keep a state given in a reset listener of the form', async () => {
      const { element, form, rangeSlider } = mountInForm({ value: 40 })

      form.addEventListener('reset', () => rangeSlider.setValidationState('invalid'))
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(element).toHaveClass('is-invalid')
      expect(inputsOf(element).map(input => input.getAttribute('aria-invalid'))).toEqual(['true'])
    })

    it('should keep the description of the page on every handle and add the feedback only while invalid', () => {
      const { element, form, rangeSlider } = mountInForm({ validationState: 'invalid', value: [20, 80] }, 'aria-describedby="budgetHelp"')
      const feedback = form.querySelector('.invalid-feedback')

      expect(inputsOf(element).map(input => input.getAttribute('aria-describedby'))).toEqual([`budgetHelp ${feedback.id}`, `budgetHelp ${feedback.id}`])

      rangeSlider.setValidationState(null)

      expect(inputsOf(element).map(input => input.getAttribute('aria-describedby'))).toEqual(['budgetHelp', 'budgetHelp'])
    })

    it('should describe every handle with the feedback of the first handle', () => {
      const { element } = mountInForm({ validationState: 'invalid', value: [20, 80] })
      const inputs = inputsOf(element)
      const feedbackIds = getFeedbackIds(inputs[0])

      expect(feedbackIds).toEqual([fixtureEl.querySelector('.invalid-feedback').id])
      expect(inputs.map(input => input.getAttribute('aria-describedby'))).toEqual(inputs.map(() => feedbackIds.join(' ')))
    })

    it('should find the feedback named in data-coreui-invalid-feedback on the element', () => {
      const { element } = mountInForm({ validationState: 'invalid', value: [20, 80] }, 'data-coreui-invalid-feedback="budgetError"', '<p><span id="budgetError">Pick a budget.</span></p>')

      expect(inputsOf(element).map(input => input.getAttribute('aria-describedby'))).toEqual(['budgetError', 'budgetError'])
    })

    it('should show the state a validation reports for a handle the page sets a validity on, in a form with data-coreui-validate', () => {
      const { element, form } = mountInForm({ value: [20, 80] })
      form.setAttribute('data-coreui-validate', '')
      const [, second] = inputsOf(element)

      second.setCustomValidity('Too wide.')
      form.checkValidity()

      expect(element).toHaveClass('is-invalid')
      expect(inputsOf(element).map(input => input.getAttribute('aria-invalid'))).toEqual(['true', 'true'])
    })

    it('should keep the report a validation made on a handle for the handle that replaces it', () => {
      const { element, form, rangeSlider } = mountInForm({ value: [20, 80] })
      form.setAttribute('data-coreui-validate', '')

      const replaced = inputsOf(element)[1]
      replaced.setCustomValidity('Too wide.')
      form.checkValidity()
      rangeSlider.setValue([20, 50, 80])

      const [, second] = inputsOf(element)

      expect(second).not.toBe(replaced)

      second.setCustomValidity('Too wide.')
      second.dispatchEvent(new Event('focusout'))

      expect(element).toHaveClass('is-invalid')
    })

    it('should keep a given valid state over a validity the page sets on a handle when the form plugin validates', () => {
      const { element, form } = mountInForm({ validationState: 'valid', value: [20, 80] })
      const [, second] = inputsOf(element)

      form.setAttribute('data-coreui-validate', '')
      form.noValidate = true
      second.setCustomValidity('Too wide.')
      Form.getOrCreateInstance(form).validate()

      expect(element).toHaveClass('is-valid')
      expect(inputsOf(element).some(input => input.classList.contains('is-invalid') || input.hasAttribute('aria-invalid'))).toBeFalse()
    })

    it('should leave a state class the markup carried and give back the description on dispose, also after the user moved a handle', () => {
      const { element, rangeSlider } = mountInForm({ value: 40 }, 'class="is-invalid" aria-describedby="budgetHelp"')

      rangeSlider.dispose()

      expect(element).toHaveClass('is-invalid')
      expect(element.getAttribute('aria-describedby')).toEqual('budgetHelp')

      const { element: moved, rangeSlider: edited } = mountInForm({ value: 40 }, 'class="is-invalid"')

      move(inputsOf(moved)[0], 50)
      edited.dispose()

      expect(moved).toHaveClass('is-invalid')
    })
  })

  describe('setters', () => {
    it('should keep the focused handle through setValue and the same elements through disable() and enable()', () => {
      const { element, rangeSlider } = mount({ ticks: 3, value: [20, 80] })
      const wrapper = wrapperOf(element)
      const inputs = inputsOf(element)
      const tooltips = [...element.querySelectorAll('.form-range-tooltip')]
      const ticks = element.querySelector('.form-range-ticks')
      const events = []
      for (const type of ['input', 'change', 'input.coreui.range-slider', 'change.coreui.range-slider']) {
        element.addEventListener(type, () => events.push(type))
      }

      inputs[1].focus()

      rangeSlider.setValue([10, 60])

      expect(document.activeElement).toBe(inputs[1])

      rangeSlider.disable()
      rangeSlider.enable()

      const now = [...element.querySelectorAll('.form-range-tooltip')]

      expect(wrapperOf(element)).toBe(wrapper)
      for (const [index, input] of inputsOf(element).entries()) {
        expect(input).toBe(inputs[index])
        expect(now[index]).toBe(tooltips[index])
      }

      expect(element.querySelector('.form-range-ticks')).toBe(ticks)
      expect(inputs.map(input => input.value)).toEqual(['10', '60'])
      expect(events).toEqual([])
    })

    it('should show the value setValue gives in the tooltip and the fill', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] })

      rangeSlider.setValue([10, 60])

      expect([...element.querySelectorAll('.tooltip-inner')].map(tooltip => tooltip.textContent)).toEqual(['10', '60'])
      expect(wrapperOf(element).style.getPropertyValue('--cui-range-fill')).toBe('0.6')
    })

    it('should clamp a value setValue gives outside the limits', () => {
      const { element, rangeSlider } = mount({ max: 100, value: 40 })

      rangeSlider.setValue([200])

      expect(inputsOf(element)[0].value).toBe('100')
    })

    it('should take a value with another count as new handles with their names', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] })

      rangeSlider.setValue([10, 60, 90])

      expect(inputsOf(element).map(input => input.getAttribute('aria-label'))).toEqual(['Value 1', 'Value 2', 'Value 3'])

      rangeSlider.setValue(40)

      expect(inputsOf(element).map(input => input.value)).toEqual(['40'])
      expect(inputsOf(element)[0].hasAttribute('aria-label')).toBeFalse()
    })

    it('should write and take back the disabled state of the handles and the clickable ticks', () => {
      const { element, rangeSlider } = mount({ ticks: 3, value: [20, 80] })
      const ticks = element.querySelector('.form-range-ticks')

      rangeSlider.disable()

      expect(inputsOf(element).every(input => input.disabled)).toBeTrue()
      expect(ticks.classList.contains('form-range-ticks-clickable')).toBeFalse()

      rangeSlider.enable()

      expect(inputsOf(element).some(input => input.disabled)).toBeFalse()
      expect(ticks.classList.contains('form-range-ticks-clickable')).toBeTrue()
    })

    it('should ignore a press on the track once disable() runs and take one after enable()', () => {
      const { element, rangeSlider } = mount({ value: [25, 75] })

      rangeSlider.disable()
      pressAt(wrapperOf(element), 60)
      pressAt(wrapperOf(element), 60, 'pointerup')

      expect(inputsOf(element).map(input => input.value)).toEqual(['25', '75'])

      rangeSlider.enable()
      pressAt(wrapperOf(element), 60)
      pressAt(wrapperOf(element), 60, 'pointerup')

      expect(inputsOf(element).map(input => input.value)).toEqual(['25', '60'])
    })

    it('should stop a drag in progress on disable()', () => {
      const { element, rangeSlider } = mount({ value: [25, 75] })
      const wrapper = wrapperOf(element)

      pressAt(wrapper, 60)
      rangeSlider.disable()
      pressAt(wrapper, 90, 'pointermove')

      expect(inputsOf(element).map(input => input.value)).toEqual(['25', '60'])
      expect(rangeSlider._press).toBeNull()
    })

    it('should stop a drag in progress when its fieldset is disabled', async () => {
      fixtureEl.innerHTML = '<fieldset><div id="slider"></div></fieldset>'
      const fieldset = fixtureEl.querySelector('fieldset')
      const element = fixtureEl.querySelector('#slider')
      const rangeSlider = new RangeSlider(element, { value: [25, 75] })
      const wrapper = wrapperOf(element)

      pressAt(wrapper, 60)
      fieldset.disabled = true
      await Promise.resolve()
      pressAt(wrapper, 90, 'pointermove')

      expect(inputsOf(element).map(input => input.value)).toEqual(['25', '60'])
      expect(rangeSlider._press).toBeNull()
    })

    it('should go back to the start value on a form reset after setValue', () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = form.querySelector('div')
      const rangeSlider = new RangeSlider(element, { value: 40 })

      rangeSlider.setValue(30)
      form.reset()

      expect(inputsOf(element)[0].value).toBe('40')
    })

    it('should go back to the handles it was built with, through every change in the count', async () => {
      fixtureEl.innerHTML = '<form><div></div><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const [growing, shrinking] = form.querySelectorAll('div')
      const grown = new RangeSlider(growing, { value: [20, 80] })
      const shrunk = new RangeSlider(shrinking, { value: [20, 80] })

      grown.setValue([10, 50, 90])
      grown.setValue([1, 2, 3, 95])
      shrunk.setValue([10])
      shrunk.setValue([10, 50, 60])
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(inputsOf(growing).map(input => input.value)).toEqual(['20', '80'])
      expect(inputsOf(shrinking).map(input => input.value)).toEqual(['20', '80'])
    })

    it('should bring back the handles setValue removed, and the start values when the count comes back', async () => {
      fixtureEl.innerHTML = '<form><div></div><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const [shrunkElement, restoredElement] = form.querySelectorAll('div')
      const shrunk = new RangeSlider(shrunkElement, { value: [20, 80] })
      const restored = new RangeSlider(restoredElement, { value: [20, 80] })
      const changes = []
      shrunkElement.addEventListener('change.coreui.range-slider', event => changes.push(['shrunk', event.value]))
      restoredElement.addEventListener('change.coreui.range-slider', event => changes.push(['restored', event.value]))

      shrunk.setValue([10])
      restored.setValue([10])
      restored.setValue([10, 50])
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(inputsOf(shrunkElement).map(input => input.value)).toEqual(['20', '80'])
      expect(inputsOf(restoredElement).map(input => input.value)).toEqual(['20', '80'])
      expect(changes).toEqual([['shrunk', [20, 80]], ['restored', [20, 80]]])
    })

    it('should let a change listener dispose the slider during a form reset', async () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = form.querySelector('div')
      const rangeSlider = new RangeSlider(element, { value: [20, 95] })
      const errors = []
      const onError = event => {
        errors.push(event.error)
        event.preventDefault()
      }

      element.addEventListener('change.coreui.range-slider', () => rangeSlider.dispose())
      window.addEventListener('error', onError)
      rangeSlider.setValue([10, 50, 90])
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })
      window.removeEventListener('error', onError)

      expect(errors).toEqual([])
      expect(RangeSlider.getInstance(element)).toBeNull()
    })

    it('should report the handles it was built with once when a form reset takes back the handles setValue added', async () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = form.querySelector('div')
      const rangeSlider = new RangeSlider(element, { name: 'price', value: [20, 95] })
      const changes = []
      element.addEventListener('change.coreui.range-slider', event => changes.push(event.value))

      rangeSlider.setValue([10, 50, 90])

      expect(inputsOf(element).map(input => input.defaultValue)).toEqual(['20', '95', '90'])

      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(inputsOf(element).map(input => input.value)).toEqual(['20', '95'])
      expect(inputsOf(element).map(input => input.defaultValue)).toEqual(['20', '95'])
      expect([...new FormData(form).keys()]).toEqual(['price-0', 'price-1'])
      expect(changes).toEqual([[20, 95]])
    })

    it('should go on with a drag through setValue and fire no change for the value the code set', () => {
      const { element, rangeSlider } = mount({ value: [25, 75] })
      const wrapper = wrapperOf(element)
      const changes = []
      wrapper.addEventListener('change', event => changes.push(event.target.value))

      pressAt(wrapper, 60)
      rangeSlider.setValue([25, 50])
      pressAt(wrapper, 50, 'pointerup')

      expect(changes).toEqual([])

      pressAt(wrapper, 60)
      rangeSlider.setValue([25, 50])
      pressAt(wrapper, 90, 'pointermove')
      pressAt(wrapper, 90, 'pointerup')

      expect(inputsOf(element)[1].value).toBe('90')
      expect(changes).toEqual(['90'])
    })

    it('should not move a vertical handle by an arrow key once disable() runs', () => {
      const { element, rangeSlider } = mount({ value: [20, 80], vertical: true })
      const [first] = inputsOf(element)

      rangeSlider.disable()
      first.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowRight' }))

      expect(first.value).toBe('20')
    })

    it('should name the handles from what the element carried at start, whatever the count setValue gives', () => {
      const { element, rangeSlider } = mount({ value: 40 }, 'aria-label="Budget" data-coreui-invalid-feedback="Pick a budget."')

      element.setAttribute('aria-label', 'Price')
      element.setAttribute('data-coreui-invalid-feedback', 'Pick a price.')
      rangeSlider.setValue(30)

      expect(inputsOf(element)[0].getAttribute('aria-label')).toBe('Budget')

      rangeSlider.setValue([30, 60])
      rangeSlider.setValue(30)

      expect(inputsOf(element)[0].getAttribute('aria-label')).toBe('Budget')
      expect(inputsOf(element)[0].getAttribute('data-coreui-invalid-feedback')).toBe('Pick a budget.')
    })

    it('should keep the focus on the handle at the same place when setValue changes the count', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] })

      inputsOf(element)[1].focus()
      rangeSlider.setValue([10, 60, 90])

      expect(document.activeElement).toBe(inputsOf(element)[1])

      inputsOf(element)[2].focus()
      rangeSlider.setValue([10, 60])

      expect(document.activeElement).toBe(inputsOf(element)[1])

      document.activeElement.blur()
      rangeSlider.setValue([10, 60, 90])

      expect(element.contains(document.activeElement)).toBeFalse()
    })

    it('should take a value in every form the option takes and reject another type', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] })

      rangeSlider.setValue('10, 60')

      expect(inputsOf(element).map(input => input.value)).toEqual(['10', '60'])
      expect(() => rangeSlider.setValue(true)).toThrow('RANGE-SLIDER: Option "value" provided type "boolean" but expected type "(array|number)".')
    })

    it('should reject values out of order and keep the handles where they were', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] })

      expect(() => rangeSlider.setValue([90, 10])).toThrow('RANGE-SLIDER: Option "value" provided value "90,10" but expected values in ascending order, at least "distance" apart.')
      expect(() => rangeSlider.setValue([10, 50, 30])).toThrow('RANGE-SLIDER: Option "value" provided value "10,50,30" but expected values in ascending order, at least "distance" apart.')
      expect(inputsOf(element).map(input => input.value)).toEqual(['20', '80'])
    })

    it('should build the handles again for a value with another count and keep the page content of the element', () => {
      fixtureEl.innerHTML = '<div id="slider"><p class="note">Page content</p></div>'
      const element = fixtureEl.querySelector('#slider')
      const rangeSlider = new RangeSlider(element, { tooltips: false, value: [20, 80] })

      rangeSlider.setValue([10, 30, 60])

      expect(inputsOf(element).map(input => input.value)).toEqual(['10', '30', '60'])
      expect(element.querySelector('.note')).not.toBeNull()
      expect(element.querySelector('.form-range-tooltip')).toBeNull()
      expect(rangeSlider._config.tooltips).toBeFalse()
    })

    it('should keep the values the user picked when the change leaves value out', () => {
      const { element, rangeSlider } = mount({ value: [10, 40] })

      move(inputsOf(element)[0], 30)
      rangeSlider.disable()

      expect(inputsOf(element).map(input => input.value)).toEqual(['30', '40'])
      expect(inputsOf(element).every(input => input.disabled)).toBeTrue()

      rangeSlider.setValue([5, 15])
      expect(inputsOf(element).map(input => input.value)).toEqual(['5', '15'])
    })

    it('should not fire change from setValue', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] })
      const spy = jasmine.createSpy('change')

      element.addEventListener('change.coreui.range-slider', spy)
      rangeSlider.setValue([10, 90])

      expect(inputsOf(element).map(input => input.value)).toEqual(['10', '90'])
      expect(spy).not.toHaveBeenCalled()
    })

    it('should stop handling the wrapper it replaces', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] })
      const wrapper = wrapperOf(element)
      const off = spyOn(EventHandler, 'off').and.callThrough()

      rangeSlider.setValue([10, 50, 90])

      const removed = off.calls.allArgs().filter(([target]) => target === wrapper).map(([, type]) => type)
      expect(removed).toEqual(['input.coreui.range-slider', 'change.coreui.range-slider', 'keydown.coreui.range-slider', 'pointerdown.coreui.range-slider'])
      expect(wrapper.isConnected).toBeFalse()
      expect(wrapperOf(element)).not.toEqual(wrapper)
    })

    it('should not expose setConfig', () => {
      const { rangeSlider } = mount({ value: 40 })

      expect(typeof rangeSlider.setConfig).toEqual('undefined')
    })
  })

  describe('dispose', () => {
    it('should leave the group role it wrote for the next instance to rewrite', () => {
      fixtureEl.innerHTML = '<div id="slider"></div>'
      const element = fixtureEl.querySelector('#slider')

      new RangeSlider(element, { value: 40 }).dispose()

      expect(element.getAttribute('role')).toEqual('group')
    })

    it('should remove what it built, take off the state class it drew and keep the page content', () => {
      fixtureEl.innerHTML = '<div id="slider"><p class="note">Page content</p></div>'
      const element = fixtureEl.querySelector('#slider')
      const rangeSlider = new RangeSlider(element, { ticks: ['Low', 'High'], value: [20, 80], vertical: true })
      const wrapper = element.querySelector('.form-range')

      rangeSlider.dispose()

      expect(RangeSlider.getInstance(element)).toBeNull()
      expect(Range.getInstance(wrapper)).toBeNull()
      expect([...element.children].map(child => child.className)).toEqual(['note'])

      fixtureEl.innerHTML = '<div id="styled"></div>'
      const styled = fixtureEl.querySelector('#styled')
      const invalid = new RangeSlider(styled, { validationState: 'invalid', value: 40 })

      expect(styled).toHaveClass('is-invalid')

      invalid.dispose()

      expect(styled).not.toHaveClass('is-invalid')
    })

    it('should give the element back its label and description', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] }, 'aria-label="Budget" aria-labelledby="budgetLabel" aria-describedby="budgetHelp"')

      rangeSlider.dispose()

      expect(element.getAttribute('aria-label')).toEqual('Budget')
      expect(element.getAttribute('aria-labelledby')).toEqual('budgetLabel')
      expect(element.getAttribute('aria-describedby')).toEqual('budgetHelp')
    })

    it('should leave a description the page sets on the element later there, and give its own back before it', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] }, 'aria-describedby="budgetHelp"')

      element.setAttribute('aria-describedby', 'budgetNote')
      rangeSlider.setValue([20, 50, 80])

      expect(inputsOf(element).map(input => input.getAttribute('aria-describedby'))).toEqual(['budgetHelp', 'budgetHelp', 'budgetHelp'])
      expect(element.getAttribute('aria-describedby')).toEqual('budgetNote')

      rangeSlider.dispose()

      expect(element.getAttribute('aria-describedby')).toEqual('budgetHelp budgetNote')
    })

    it('should leave no label or description on an element that had none', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] })

      rangeSlider.dispose()

      expect(['aria-label', 'aria-labelledby', 'aria-describedby'].some(name => element.hasAttribute(name))).toBeFalse()
    })

    it('should keep a label the page set while the slider lived', () => {
      const { element, rangeSlider } = mount({ value: [20, 80] }, 'aria-label="Budget"')

      element.setAttribute('aria-label', 'Cost')
      rangeSlider.dispose()

      expect(element.getAttribute('aria-label')).toEqual('Cost')
    })

    it('should tolerate a second dispose', () => {
      const { rangeSlider } = mount({ value: [20, 80] })

      rangeSlider.dispose()

      expect(() => rangeSlider.dispose()).not.toThrow()
    })
  })

  describe('data-api', () => {
    it('should initialize every element with data-coreui-range-slider on load', () => {
      fixtureEl.innerHTML = '<div data-coreui-range-slider data-coreui-value="40"></div>'
      const element = fixtureEl.querySelector('[data-coreui-range-slider]')

      window.dispatchEvent(new Event('load'))

      expect(RangeSlider.getInstance(element)).toBeInstanceOf(RangeSlider)
      expect(inputsOf(element).map(input => input.value)).toEqual(['40'])
    })
  })

  describe('getInstance', () => {
    it('should return the instance or null', () => {
      const { element, rangeSlider } = mount({ value: 40 })

      expect(RangeSlider.getInstance(element)).toEqual(rangeSlider)

      fixtureEl.innerHTML = '<div></div>'
      expect(RangeSlider.getInstance(fixtureEl.querySelector('div'))).toBeNull()
    })
  })

  describe('getOrCreateInstance', () => {
    it('should return the existing instance or create one', () => {
      const { element, rangeSlider } = mount({ value: 40 })
      expect(RangeSlider.getOrCreateInstance(element)).toEqual(rangeSlider)

      fixtureEl.innerHTML = '<div id="other"></div>'
      expect(RangeSlider.getOrCreateInstance(fixtureEl.querySelector('#other'))).toBeInstanceOf(RangeSlider)
    })
  })

  describe('jQueryInterface', () => {
    it('should create a range slider and call a method with its arguments', () => {
      fixtureEl.innerHTML = '<div data-coreui-range-slider data-coreui-value="20"></div>'
      const element = fixtureEl.querySelector('[data-coreui-range-slider]')

      jQueryMock.fn.rangeSlider = RangeSlider.jQueryInterface
      jQueryMock.elements = [element]
      jQueryMock.fn.rangeSlider.call(jQueryMock)

      const rangeSlider = RangeSlider.getInstance(element)
      expect(rangeSlider).not.toBeNull()

      jQueryMock.fn.rangeSlider.call(jQueryMock, 'setValue', 60)
      expect(inputsOf(element).map(input => input.value)).toEqual(['60'])
    })

    it('should throw error on undefined method', () => {
      fixtureEl.innerHTML = '<div data-coreui-range-slider></div>'
      const element = fixtureEl.querySelector('[data-coreui-range-slider]')

      jQueryMock.fn.rangeSlider = RangeSlider.jQueryInterface
      jQueryMock.elements = [element]

      expect(() => {
        jQueryMock.fn.rangeSlider.call(jQueryMock, 'noMethod')
      }).toThrowError(TypeError, 'No method named "noMethod"')
    })
  })

  describe('validation of a disabled field', () => {
    const mount = () => {
      fixtureEl.innerHTML = '<form data-coreui-validate novalidate><fieldset><div></div></fieldset></form>'
      const fieldset = fixtureEl.querySelector('fieldset')
      const instance = new RangeSlider(fieldset.firstElementChild, { name: 'level' })
      fieldset.querySelector('input[type="range"]').setCustomValidity('Pick another level')

      fixtureEl.querySelector('form').checkValidity()

      return { fieldset, instance }
    }

    const drawing = element => ({
      ariaInvalid: Boolean(element.querySelector('[aria-invalid="true"]')),
      isInvalid: Boolean(element.querySelector('.is-invalid'))
    })

    it('should hide the reported error while a disabled fieldset leaves the field out of validation, and show it again once enabled', () => {
      const { fieldset, instance } = mount()

      expect(drawing(fieldset)).toEqual({ ariaInvalid: true, isInvalid: true })

      fieldset.disabled = true

      expect(drawing(fieldset)).toEqual({ ariaInvalid: false, isInvalid: false })

      fieldset.disabled = false

      expect(drawing(fieldset)).toEqual({ ariaInvalid: true, isInvalid: true })
      instance.dispose()
    })

    it('should hide the reported error on disable() and show it again on enable()', () => {
      const { fieldset, instance } = mount()

      instance.disable()

      expect(drawing(fieldset)).toEqual({ ariaInvalid: false, isInvalid: false })

      instance.enable()

      expect(drawing(fieldset)).toEqual({ ariaInvalid: true, isInvalid: true })
      instance.dispose()
    })
  })
})
