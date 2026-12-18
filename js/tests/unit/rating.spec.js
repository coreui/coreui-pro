import { userEvent } from 'vitest/browser'

import Rating from '../../src/rating.js'
import EventHandler from '../../src/dom/event-handler.js'
import Form from '../../src/form.js'
import Tooltip from '../../src/tooltip.js'
import {
  captureErrors, getFixture, clearFixture, createEvent, jQueryMock
} from '../helpers/fixture.js'

describe('Rating', () => {
  let fixtureEl
  const tipEvent = (element, name) => new Promise(resolve => {
    element.addEventListener(`${name}.coreui.tooltip`, resolve, { once: true })
  })
  const tipText = () => document.querySelector('.tooltip.show .tooltip-inner')?.textContent

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  describe('Default', () => {
    it('should return plugin default config', () => {
      expect(Rating.Default).toEqual(jasmine.any(Object))
    })
  })

  describe('DefaultType', () => {
    it('should return plugin default type config', () => {
      expect(Rating.DefaultType).toEqual(jasmine.any(Object))
    })
  })

  describe('NAME', () => {
    it('should return plugin NAME', () => {
      expect(Rating.NAME).toEqual('rating')
    })
  })

  describe('constructor', () => {
    it('should let the options decide a state class the markup wrote', () => {
      fixtureEl.innerHTML = '<div class="rating disabled"></div>'
      const div = fixtureEl.querySelector('div')

      Rating.getOrCreateInstance(div)

      expect(div).not.toHaveClass('disabled')
    })

    it('should be created again after an invalid config', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')

      expect(() => new Rating(div, { size: 3 })).toThrow()
      expect(() => new Rating(div, { size: 'lg' })).not.toThrow()
      expect(div.querySelectorAll('.rating-item')).toHaveSize(5)
    })

    it('should create a Rating instance with default config if no config is provided', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)

      expect(rating).toBeInstanceOf(Rating)
      expect(rating._config).toBeDefined()
      expect(rating._element).toEqual(div)
    })

    it('should allow overriding default config', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, {
        itemCount: 3,
        value: 2,
        readonly: true
      })

      expect(rating._config.itemCount).toEqual(3)
      expect(rating._currentValue).toEqual(2)
      expect(rating._config.readonly).toBeTrue()
    })

    it('should apply the "disabled" class when config.disabled = true', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { disabled: true })
      expect(rating._element.classList).toContain('disabled')
    })

    it('should apply the "readonly" class when config.readonly = true', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { readonly: true })
      expect(rating._element.classList).toContain('readonly')
    })

    it('should create the correct number of rating items', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5 }) // eslint-disable-line no-new

      expect(div.querySelectorAll('.rating-item')).toHaveSize(5)
    })

    it('should create 10 rating items when itemCount is 10', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 10 }) // eslint-disable-line no-new

      expect(div.querySelectorAll('.rating-item')).toHaveSize(10)
    })

    it('should set a default aria-label on each rating radio', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5 }) // eslint-disable-line no-new

      const inputs = div.querySelectorAll('.rating-item-input')
      expect(inputs[0].getAttribute('aria-label')).toEqual('1 of 5')
      expect(inputs[4].getAttribute('aria-label')).toEqual('5 of 5')
    })

    it('should use a custom ariaItemLabel function', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { // eslint-disable-line no-new
        itemCount: 5,
        ariaItemLabel: (value, itemCount) => `${value} star of ${itemCount}`
      })

      const inputs = div.querySelectorAll('.rating-item-input')
      expect(inputs[2].getAttribute('aria-label')).toEqual('3 star of 5')
    })

    it('should set the initial checked input if "value" is provided', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { value: 2 }) // eslint-disable-line no-new

      const checkedInputs = div.querySelectorAll('.rating-item-input:checked')
      expect(checkedInputs).toHaveSize(1)
      expect(checkedInputs[0].value).toEqual('2')
    })

    it('should set role="radiogroup" on the element', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div) // eslint-disable-line no-new

      expect(div.getAttribute('role')).toEqual('radiogroup')
    })

    it('should add "rating" class to the element', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div) // eslint-disable-line no-new

      expect(div.classList.contains('rating')).toBeTrue()
    })

    it('should generate a name attribute for hidden inputs if no name provided', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)

      expect(rating._name).toBeDefined()
      expect(rating._name).toContain('rating-name-')
    })

    it('should use the provided name attribute', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { name: 'my-rating' })

      expect(rating._name).toEqual('my-rating')
      const inputs = div.querySelectorAll('.rating-item-input')
      for (const input of inputs) {
        expect(input.name).toEqual('my-rating')
      }
    })

    it('should disable all inputs when disabled is true', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { disabled: true }) // eslint-disable-line no-new

      const inputs = div.querySelectorAll('.rating-item-input')
      for (const input of inputs) {
        expect(input.disabled).toBeTrue()
      }
    })

    it('should keep the inputs enabled when readonly is true, so the form submits the value', () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const div = fixtureEl.querySelector('div')
      new Rating(div, { name: 'score', readonly: true, value: 3 }) // eslint-disable-line no-new

      for (const input of div.querySelectorAll('.rating-item-input')) {
        expect(input.disabled).toBeFalse()
      }

      expect(new FormData(form).get('score')).toEqual('3')
    })

    it('should submit a readonly rating only under the name the page gives it', () => {
      fixtureEl.innerHTML = '<form id="readonly"><div></div></form><form id="editable"><div></div></form>'
      const [readonlyForm, editableForm] = fixtureEl.querySelectorAll('form')
      new Rating(readonlyForm.querySelector('div'), { readonly: true, value: 3 }) // eslint-disable-line no-new
      new Rating(editableForm.querySelector('div'), { value: 3 }) // eslint-disable-line no-new

      expect([...new FormData(readonlyForm).keys()]).toEqual([])
      expect([...new FormData(editableForm).keys()]).toHaveSize(1)
    })
  })

  describe('value', () => {
    for (const [config, title] of [
      [{ value: 4.3 }, 'off the precision'],
      [{ itemCount: 5, value: 9 }, 'above itemCount'],
      [{ precision: 0.5, value: 1.25 }, 'off a fractional precision'],
      [{ value: -1 }, 'negative'],
      [{ value: Number.NaN }, 'that is not a number'],
      [{ precision: 0.1, value: 3 * 0.1 }, 'with float noise']
    ]) {
      it(`should throw on a value ${title}`, () => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')

        expect(() => new Rating(div, config)).toThrow(new TypeError(`RATING: Option "value" provided value "${config.value}" but expected the value of a star.`))
      })
    }

    it('should leave the element as it was when it throws', () => {
      fixtureEl.innerHTML = '<form><div class="is-invalid"></div></form>'
      const form = fixtureEl.querySelector('form')
      const div = fixtureEl.querySelector('div')
      let fired = false

      div.addEventListener('change.coreui.rating', () => {
        fired = true
      })

      expect(() => new Rating(div, { value: 4.3 })).toThrow(TypeError)
      expect(div.children).toHaveLength(0)
      expect(div.hasAttribute('role')).toBe(false)
      expect(div.className).toBe('is-invalid')

      form.reset()

      expect(fired).toBe(false)
    })

    it('should be created again after a value no star has', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')

      expect(() => new Rating(div, { value: 4.3 })).toThrow(TypeError)
      expect(() => new Rating(div, { value: 4 })).not.toThrow()
      expect(div.querySelector('input:checked').value).toBe('4')
    })

    it('should accept the value of a fractional star', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { precision: 0.1, value: 0.3 })

      expect(rating._currentValue).toBe(0.3)
      expect(div.querySelector('input:checked').value).toBe('0.3')
    })

    for (const value of [0, null]) {
      it(`should start without a rating on ${value}`, () => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        const rating = new Rating(div, { value })

        expect(rating._currentValue).toBeNull()
        expect(div.querySelector('input:checked')).toBeNull()
        expect(div.querySelector('.rating-item-label.active')).toBeNull()
      })
    }
  })

  describe('size', () => {
    it('should add size class when size is provided', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { size: 'lg' }) // eslint-disable-line no-new

      expect(div.classList.contains('rating-lg')).toBeTrue()
    })

    it('should add "rating-sm" class when size is "sm"', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { size: 'sm' }) // eslint-disable-line no-new

      expect(div.classList.contains('rating-sm')).toBeTrue()
    })

    it('should not add size class when size is null', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { size: null }) // eslint-disable-line no-new

      expect(div.className).not.toContain('rating-null')
    })
  })

  describe('precision', () => {
    it('should create 2 inputs per item when precision is 0.5', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { precision: 0.5, itemCount: 5 }) // eslint-disable-line no-new

      const inputs = div.querySelectorAll('.rating-item-input')
      expect(inputs).toHaveSize(10) // 5 items * 2 inputs per item
    })

    it('should create 4 inputs per item when precision is 0.25', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { precision: 0.25, itemCount: 5 }) // eslint-disable-line no-new

      const inputs = div.querySelectorAll('.rating-item-input')
      expect(inputs).toHaveSize(20) // 5 items * 4 inputs per item
    })

    it('should set correct values for half precision inputs', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { precision: 0.5, itemCount: 3 }) // eslint-disable-line no-new

      const inputs = div.querySelectorAll('.rating-item-input')
      // First item: 0.5, 1; Second item: 1.5, 2; Third item: 2.5, 3
      expect(inputs[0].value).toEqual('0.5')
      expect(inputs[1].value).toEqual('1')
      expect(inputs[2].value).toEqual('1.5')
      expect(inputs[3].value).toEqual('2')
      expect(inputs[4].value).toEqual('2.5')
      expect(inputs[5].value).toEqual('3')
    })

    it('should wrap sub-items in a div when precision is not 1', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { precision: 0.5, itemCount: 3 }) // eslint-disable-line no-new

      const ratingItems = div.querySelectorAll('.rating-item')
      for (const item of ratingItems) {
        // Each rating-item should have wrapper divs containing label + input
        const wrappers = item.querySelectorAll(':scope > div')
        expect(wrappers.length).toEqual(2) // 2 sub-items per item
      }
    })

    it('should set partial width and position styles on non-last sub-items', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { precision: 0.5, itemCount: 3 }) // eslint-disable-line no-new

      const ratingItems = div.querySelectorAll('.rating-item')
      const firstItem = ratingItems[0]
      const labels = firstItem.querySelectorAll('.rating-item-label')

      // First label (left half) should have position absolute and 50% width
      expect(labels[0].style.position).toEqual('absolute')
      expect(labels[0].style.width).toEqual('50%')
      expect(labels[0].style.overflow).toEqual('hidden')
      expect(labels[0].style.opacity).toEqual('0')
    })

    it('should not set position styles on last sub-item label', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { precision: 0.5, itemCount: 3 }) // eslint-disable-line no-new

      const ratingItems = div.querySelectorAll('.rating-item')
      const firstItem = ratingItems[0]
      const labels = firstItem.querySelectorAll('.rating-item-label')

      // Last label should not have position: absolute
      expect(labels[1].style.position).not.toEqual('absolute')
    })

    it('should highlight correct labels with half precision and value', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { precision: 0.5, itemCount: 5, value: 2.5 }) // eslint-disable-line no-new

      const checkedInputs = div.querySelectorAll('.rating-item-input:checked')
      expect(checkedInputs).toHaveSize(1)
      expect(checkedInputs[0].value).toEqual('2.5')
    })
  })

  describe('custom icons', () => {
    it('should use custom icon string when icon is provided', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { icon: '<svg><path d="M1"></path></svg>' }) // eslint-disable-line no-new

      const customIcons = div.querySelectorAll('.rating-item-custom-icon')
      expect(customIcons.length).toEqual(5)
    })

    it('should use custom icon object (per item) when icon is an object', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const icons = {
        1: '<svg><path d="M1"></path></svg>',
        2: '<svg><path d="M2"></path></svg>',
        3: '<svg><path d="M3"></path></svg>',
        4: '<svg><path d="M4"></path></svg>',
        5: '<svg><path d="M5"></path></svg>'
      }
      new Rating(div, { icon: icons }) // eslint-disable-line no-new

      const customIcons = div.querySelectorAll('.rating-item-custom-icon')
      expect(customIcons.length).toEqual(5)
    })

    it('should use default icon class when no custom icon provided', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div) // eslint-disable-line no-new

      const defaultIcons = div.querySelectorAll('.rating-item-icon')
      expect(defaultIcons.length).toEqual(5)
      const customIcons = div.querySelectorAll('.rating-item-custom-icon')
      expect(customIcons.length).toEqual(0)
    })

    it('should add active icon element when both icon and activeIcon are provided', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { // eslint-disable-line no-new
        icon: '<svg><path d="M1"></path></svg>',
        activeIcon: '<svg><path d="M2"></path></svg>'
      })

      const activeIcons = div.querySelectorAll('.rating-item-custom-icon-active')
      expect(activeIcons.length).toEqual(5)
    })

    it('should not add active icon element when only icon is provided (no activeIcon)', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { icon: '<svg><path d="M1"></path></svg>' }) // eslint-disable-line no-new

      const activeIcons = div.querySelectorAll('.rating-item-custom-icon-active')
      expect(activeIcons.length).toEqual(0)
    })

    it('should not add active icon when activeIcon is set but icon is not', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { activeIcon: '<svg><path d="M2"></path></svg>' }) // eslint-disable-line no-new

      const activeIcons = div.querySelectorAll('.rating-item-custom-icon-active')
      expect(activeIcons.length).toEqual(0)
    })

    it('should use activeIcon object (per item) when activeIcon is an object', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const icons = {
        1: '<svg><path d="M1"></path></svg>',
        2: '<svg><path d="M2"></path></svg>',
        3: '<svg><path d="M3"></path></svg>',
        4: '<svg><path d="M4"></path></svg>',
        5: '<svg><path d="M5"></path></svg>'
      }
      const activeIcons = {
        1: '<svg><path d="A1"></path></svg>',
        2: '<svg><path d="A2"></path></svg>',
        3: '<svg><path d="A3"></path></svg>',
        4: '<svg><path d="A4"></path></svg>',
        5: '<svg><path d="A5"></path></svg>'
      }
      new Rating(div, { icon: icons, activeIcon: activeIcons }) // eslint-disable-line no-new

      const activeIconEls = div.querySelectorAll('.rating-item-custom-icon-active')
      expect(activeIconEls.length).toEqual(5)
    })

    it('should sanitize icon HTML by default', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { icon: '<script>alert("xss")</script>' }) // eslint-disable-line no-new

      const customIcons = div.querySelectorAll('.rating-item-custom-icon')
      for (const iconEl of customIcons) {
        expect(iconEl.innerHTML).not.toContain('<script>')
      }
    })

    it('should not sanitize icon HTML when sanitize is false', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { icon: '<div class="custom">star</div>', sanitize: false }) // eslint-disable-line no-new

      const customIcons = div.querySelectorAll('.rating-item-custom-icon')
      expect(customIcons[0].innerHTML).toContain('<div class="custom">star</div>')
    })
  })

  describe('highlightOnlySelected', () => {
    it('should only highlight the selected star when highlightOnlySelected is true', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5, value: 3, highlightOnlySelected: true }) // eslint-disable-line no-new

      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(1)
    })

    it('should highlight all stars up to selected when highlightOnlySelected is false', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5, value: 3, highlightOnlySelected: false }) // eslint-disable-line no-new

      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(3)
    })

    it('should highlight only hovered star on mouseenter when highlightOnlySelected is true', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5, highlightOnlySelected: true }) // eslint-disable-line no-new

      const label = div.querySelectorAll('.rating-item-label')[2] // 3rd star
      const mouseover = createEvent('mouseover')
      label.dispatchEvent(mouseover)

      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(1)
      expect(activeLabels[0]).toEqual(label)
    })

    it('should restore only selected star on mouseleave when highlightOnlySelected is true', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5, value: 2, highlightOnlySelected: true }) // eslint-disable-line no-new

      const label = div.querySelectorAll('.rating-item-label')[3] // 4th star
      const mouseover = createEvent('mouseover')
      label.dispatchEvent(mouseover)

      const mouseout = createEvent('mouseout')
      label.dispatchEvent(mouseout)

      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(1)
    })

    it('should highlight only the changed item on change event when highlightOnlySelected is true', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5, highlightOnlySelected: true }) // eslint-disable-line no-new

      // Click the 3rd label (triggers input change which updates labels)
      const input = div.querySelectorAll('.rating-item-input')[2]
      input.checked = true
      input.dispatchEvent(new Event('change', { bubbles: true }))

      // After the change handler completes, only one label should be active
      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(1)
    })
  })

  describe('setters', () => {
    it('should keep the focused star when enable() finds the rating enabled', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { value: 2 })
      const star = div.querySelector('input:checked')

      star.focus()
      rating.enable()

      expect(document.activeElement).toBe(star)
    })

    it('should highlight the stars up to the value setValue gives, on the same items', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 5, value: 1 })
      const items = [...div.querySelectorAll('.rating-item')]

      rating.setValue(3)

      expect([...div.querySelectorAll('.rating-item')]).toEqual(items)
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveSize(3)
      const checkedInput = div.querySelector('.rating-item-input:checked')
      expect(checkedInput.value).toEqual('3')
    })

    it('should update the value', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 5, value: 2 })

      rating.setValue(4)
      const checkedInput = div.querySelector('.rating-item-input:checked')
      expect(checkedInput.value).toEqual('4')
    })

    it('should not fire change from setValue', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { value: 2 })
      const spy = jasmine.createSpy('change')

      div.addEventListener('change.coreui.rating', spy)
      rating.setValue(4)

      expect(div.querySelector('.rating-item-input:checked').value).toEqual('4')
      expect(spy).not.toHaveBeenCalled()
    })

    it('should keep the options given to the constructor', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, value: 1 })

      rating.setValue(2)

      expect(rating._config.itemCount).toEqual(3)
      expect(div.querySelectorAll('.rating-item')).toHaveSize(3)
    })

    it('should type check the options it is given', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)

      expect(() => rating.setValue('five')).toThrowError(TypeError)
      expect(rating._config.value).toBeNull()
    })

    it('should keep one set of listeners through disable() and enable()', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3 })
      const spy = jasmine.createSpy('change')

      rating.disable()
      rating.enable()
      div.addEventListener('change.coreui.rating', spy)

      const input = div.querySelectorAll('.rating-item-input')[1]
      input.checked = true
      input.dispatchEvent(createEvent('change', { bubbles: true }))

      expect(spy).toHaveBeenCalledTimes(1)
    })

    it('should keep the focused star and the same elements through setValue, disable() and enable()', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { value: 2 })
      const radios = [...div.querySelectorAll('input')]

      radios[1].focus()
      rating.setValue(4)

      expect(document.activeElement).toBe(radios[1])
      expect(radios[3].checked).toBeTrue()

      rating.disable()

      expect(div).toHaveClass('disabled')
      expect(radios.every(radio => radio.disabled)).toBeTrue()

      rating.enable()

      expect([...div.querySelectorAll('input')]).toEqual(radios)
      expect(radios.some(radio => radio.disabled)).toBeFalse()
    })

    it('should throw on a value setValue gives that no star has and keep the current one', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 5, value: 2 })

      expect(() => rating.setValue(9)).toThrow(new TypeError('RATING: Option "value" provided value "9" but expected the value of a star.'))
      expect(rating._currentValue).toBe(2)
      expect(div.querySelector('input:checked').value).toBe('2')
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveLength(2)
    })

    it('should treat 0 given to setValue as no rating', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 5, value: 2 })

      rating.setValue(0)

      expect(rating._currentValue).toBeNull()
      expect(div.querySelector('input:checked')).toBeNull()
      expect(div.querySelector('.rating-item-label.active')).toBeNull()
    })

    it('should keep the items and their tooltip through setValue', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, tooltips: true })

      const label = div.querySelectorAll('.rating-item-label')[1]
      const item = label.parentElement
      const shown = tipEvent(div, 'shown')
      label.dispatchEvent(createEvent('mouseover'))
      await shown

      rating.setValue(2)

      expect(div.querySelectorAll('.rating-item')[1]).toBe(item)
      expect(tipText()).toBe('2')
      rating.dispose()
    })

    it('should update disabled state', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 5, disabled: false })

      expect(div.classList.contains('disabled')).toBeFalse()

      rating.disable()
      expect(div.classList.contains('disabled')).toBeTrue()
    })

    it('should drop the disabled state when it is turned off', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { disabled: true })

      rating.enable()

      expect(div).not.toHaveClass('disabled')
      for (const input of div.querySelectorAll('.rating-item-input')) {
        expect(input.disabled).toBeFalse()
      }
    })

    it('should not expose setConfig', () => {
      fixtureEl.innerHTML = '<div></div>'
      const rating = new Rating(fixtureEl.querySelector('div'))

      expect(typeof rating.setConfig).toEqual('undefined')
    })

    it('should drop a state class the page wrote once the option turns it off', () => {
      fixtureEl.innerHTML = '<div class="rating disabled"></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { disabled: true })

      rating.enable()

      expect(div).not.toHaveClass('disabled')
    })

    it('should replace a size class the page wrote', () => {
      fixtureEl.innerHTML = '<div class="rating rating-lg"></div>'
      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Rating(div, { size: 'sm' })

      expect(div).toHaveClass('rating-sm')
      expect(div).not.toHaveClass('rating-lg')
    })

    it('should take off a size class the page wrote while the size option is empty', () => {
      fixtureEl.innerHTML = '<div class="rating-lg"></div>'
      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Rating(div)

      expect(div).not.toHaveClass('rating-lg')
    })

    it('should take the size of a new instance from its options after dispose', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')

      new Rating(div, { size: 'lg' }).dispose()
      // eslint-disable-next-line no-new
      new Rating(div)

      expect(div).not.toHaveClass('rating-lg')
    })

    it('should recover from a size it cannot apply', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')

      expect(() => new Rating(div, { size: 'x y' })).toThrow()

      // eslint-disable-next-line no-new
      new Rating(div, { size: 'lg' })

      expect(div).toHaveClass('rating-lg')
      expect(div.querySelectorAll('.rating-item')).toHaveSize(5)
    })

    it('should keep the value the user picked through disable() and enable()', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { value: 2 })
      const input = div.querySelectorAll('.rating-item-input')[3]

      input.checked = true
      input.dispatchEvent(createEvent('change', { bubbles: true }))
      rating.disable()
      rating.enable()

      expect(div.querySelector('.rating-item-input:checked').value).toEqual('4')
    })

    it('should not light every star when a change listener disables and enables the rating', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)
      const input = div.querySelectorAll('.rating-item-input')[1]

      div.addEventListener('change.coreui.rating', () => {
        rating.disable()
        rating.enable()
      })
      input.checked = true
      input.dispatchEvent(createEvent('change', { bubbles: true }))

      expect(div.querySelectorAll('.rating-item-label.active')).toHaveLength(2)
    })

    it('should drop the tooltip and the hover highlight when disable() runs over a hovered star', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { value: 2, tooltips: true })
      const label = div.querySelectorAll('.rating-item-label')[4]
      const shown = tipEvent(div, 'shown')

      label.dispatchEvent(createEvent('mouseover'))
      await shown

      expect(div.querySelectorAll('.rating-item-label.active')).toHaveSize(5)
      expect(tipText()).toBe('5')

      const hidden = tipEvent(div, 'hidden')
      rating.disable()
      label.dispatchEvent(createEvent('mouseout'))
      await hidden

      expect(div.querySelectorAll('.rating-item-label.active')).toHaveLength(2)
      expect(document.querySelector('.tooltip')).toBeNull()

      label.dispatchEvent(createEvent('mouseover'))
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(document.querySelector('.tooltip')).toBeNull()
      rating.dispose()
    })
  })

  describe('reset', () => {
    it('should treat 0 as no rating and fire nothing when there was none', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)
      let fired = false

      div.addEventListener('change.coreui.rating', () => {
        fired = true
      })

      rating.reset(0)

      expect(fired).toBe(false)
    })

    it('should report no rating when 0 clears a value', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { value: 2 })
      let reported

      div.addEventListener('change.coreui.rating', event => {
        reported = event.value
      })

      rating.reset(0)

      expect(reported).toBeNull()
    })

    it('should throw on a value no star has, keep the current one and fire nothing', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 5, value: 2 })
      let fired = false

      div.addEventListener('change.coreui.rating', () => {
        fired = true
      })

      expect(() => rating.reset(9)).toThrow(TypeError)
      expect(rating._currentValue).toBe(2)
      expect(fired).toBe(false)
    })

    it('should keep content the page put in the element through a reset and dispose', () => {
      fixtureEl.innerHTML = '<div><span class="rating-note">12 reviews</span></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { size: 'lg' })

      rating.reset(2)

      expect(div.querySelector('.rating-note')).not.toBeNull()

      rating.dispose()

      expect(div.innerHTML).toEqual('<span class="rating-note">12 reviews</span>')
    })

    it('should report a reset that changes the value once, and one that does not never', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 5, value: 4 })
      const values = []

      div.addEventListener('change.coreui.rating', event => values.push(event.value))
      rating.reset(4)
      rating.reset(2)
      rating.reset(2)
      rating.reset()
      rating.reset()

      expect(values).toEqual([2, null])
    })

    it('should reset the rating to the new given value', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 5, value: 4 })

      rating.reset(2)
      const checkedInput = div.querySelector('.rating-item-input:checked')
      expect(checkedInput.value).toEqual('2')
    })

    it('should reset the rating to null if no argument is provided', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { value: 3 })

      rating.reset()
      const checkedInput = div.querySelector('.rating-item-input:checked')
      expect(checkedInput).toBeNull()
    })

    it('should emit a "change.coreui.rating" event on reset', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { value: 3 })
      const listener = jasmine.createSpy('listener')

      div.addEventListener('change.coreui.rating', listener)
      rating.reset()
      expect(listener).toHaveBeenCalled()
    })

    it('should emit change event with the reset value', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { value: 3 })
      let eventValue

      div.addEventListener('change.coreui.rating', event => {
        eventValue = event.value
      })

      rating.reset(2)
      expect(eventValue).toEqual(2)
    })

    it('should emit change event with null when reset with no argument', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { value: 3 })
      let eventValue = 'not-set'

      div.addEventListener('change.coreui.rating', event => {
        eventValue = event.value
      })

      rating.reset()
      expect(eventValue).toBeNull()
    })
  })

  describe('events', () => {
    it('should emit "change.coreui.rating" when a rating input is changed', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Rating(div, { itemCount: 3 }) // eslint-disable-line no-new

        div.addEventListener('change.coreui.rating', event => {
          expect(event.value).toBe(2)
          resolve()
        })

        // Simulate clicking the second radio
        const input = div.querySelectorAll('.rating-item-label')[1]
        input.click()
      })
    })

    it('should clear the rating if "allowClear" is true and the same value is clicked again', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        // eslint-disable-next-line no-new
        new Rating(div, {
          value: 2,
          allowClear: true,
          itemCount: 5
        })

        // Listen for a new change event
        div.addEventListener('change.coreui.rating', event => {
          expect(event.value).toBeNull()
          resolve()
        })

        const input2 = div.querySelectorAll('.rating-item-input')[1] // value="2"
        input2.click()
      })
    })

    it('should not clear the rating when allowClear is false and same value is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { // eslint-disable-line no-new
        value: 2,
        allowClear: false,
        itemCount: 5
      })

      const input2 = div.querySelectorAll('.rating-item-input')[1] // value="2"
      input2.click()

      // Value should remain 2 (no clearing)
      const checkedInput = div.querySelector('.rating-item-input:checked')
      expect(checkedInput).not.toBeNull()
    })

    it('should emit "hover.coreui.rating" on mouseenter with the hovered value', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Rating(div, { itemCount: 3 }) // eslint-disable-line no-new

        const label = div.querySelectorAll('.rating-item-label')[1]
        div.addEventListener('hover.coreui.rating', event => {
          expect(event.value).toBe(2)
          resolve()
        })

        const mouseover = createEvent('mouseover')
        label.dispatchEvent(mouseover)
      })
    })

    it('should emit "hover.coreui.rating" with null on mouseleave', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Rating(div, { itemCount: 3 }) // eslint-disable-line no-new

        const label = div.querySelectorAll('.rating-item-label')[1]

        // First mouseenter
        const mouseover = createEvent('mouseover')
        label.dispatchEvent(mouseover)

        div.addEventListener('hover.coreui.rating', event => {
          if (event.value === null) {
            resolve()
          }
        })

        const mouseout = createEvent('mouseout')
        label.dispatchEvent(mouseout)
      })
    })

    it('should remove "active" class from all labels when mouse leaves, unless an input is checked', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 3, value: 2 }) // eslint-disable-line no-new

      const label = div.querySelectorAll('.rating-item-label')[2]
      // first hover:
      const mouseenter = createEvent('mouseenter')
      label.dispatchEvent(mouseenter)
      // all previous labels (0,1,2) active

      const mouseleave = createEvent('mouseleave')
      label.dispatchEvent(mouseleave)

      // Because the rating has a checked input for value="2", items 0 & 1 should remain active
      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(2)
    })

    it('should remove all "active" classes if no input is checked and mouse leaves', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 3, value: null }) // eslint-disable-line no-new

      const label = div.querySelectorAll('.rating-item-label')[1]
      const mouseover = createEvent('mouseover')
      label.dispatchEvent(mouseover)

      let activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(2) // items[0] and items[1]

      const mouseout = createEvent('mouseout')
      label.dispatchEvent(mouseout)

      activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(0)
    })

    it('should highlight all labels up to hovered item on mouseenter', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5 }) // eslint-disable-line no-new

      const label = div.querySelectorAll('.rating-item-label')[3] // 4th star
      const mouseover = createEvent('mouseover')
      label.dispatchEvent(mouseover)

      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(4)
    })

    it('should neither paint nor emit "hover.coreui.rating" when a star takes or loses the focus', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const hoverSpy = jasmine.createSpy('hover')
      new Rating(div, { itemCount: 3 }) // eslint-disable-line no-new

      div.addEventListener('hover.coreui.rating', hoverSpy)
      const input = div.querySelectorAll('.rating-item-input')[1]
      input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))

      expect(div.querySelectorAll('.rating-item-label.active')).toHaveSize(0)

      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))

      expect(hoverSpy).not.toHaveBeenCalled()
    })

    it('should update currentValue on change event from input', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 5 })

      const label = div.querySelectorAll('.rating-item-label')[2]
      label.click()

      expect(rating._currentValue).toBe(3)
    })
  })

  describe('readonly & disabled', () => {
    it('should cancel a click on a readonly star and keep the value', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const changeSpy = jasmine.createSpy('change')
      // eslint-disable-next-line no-new
      new Rating(div, { readonly: true, value: 2 })
      const inputs = div.querySelectorAll('.rating-item-input')
      const click = new MouseEvent('click', { bubbles: true, cancelable: true })

      div.addEventListener('change.coreui.rating', changeSpy)
      inputs[3].dispatchEvent(click)
      inputs[0].click()

      expect(click.defaultPrevented).toBeTrue()
      expect(div.querySelector('.rating-item-input:checked').value).toEqual('2')
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveLength(2)
      expect(changeSpy).not.toHaveBeenCalled()
    })

    it('should keep the focus and the value on the checked star when an arrow key is pressed in a readonly rating', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const changeSpy = jasmine.createSpy('change')
      // eslint-disable-next-line no-new
      new Rating(div, { name: 'score', readonly: true, value: 2 })
      const inputs = div.querySelectorAll('.rating-item-input')

      div.addEventListener('change.coreui.rating', changeSpy)
      inputs[1].focus()
      await userEvent.keyboard('{ArrowRight}{ArrowDown}')

      expect(document.activeElement).toBe(inputs[1])

      await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{ArrowUp}')

      expect(document.activeElement).toBe(inputs[1])
      expect(div.querySelector('.rating-item-input:checked').value).toEqual('2')
      expect(changeSpy).not.toHaveBeenCalled()
    })

    it('should give a readonly rating without a value one tab stop, on its first star', async () => {
      fixtureEl.innerHTML = '<button type="button">Before</button><div></div><button type="button">After</button>'
      const div = fixtureEl.querySelector('div')
      const [before, after] = fixtureEl.querySelectorAll('button')
      // eslint-disable-next-line no-new
      new Rating(div, { readonly: true })

      before.focus()
      await userEvent.tab()

      expect(document.activeElement).toBe(div.querySelector('.rating-item-input'))

      await userEvent.tab()

      expect(document.activeElement).toBe(after)
    })

    it('should keep an empty readonly rating empty when its focused first star gets Space or an arrow key', async () => {
      fixtureEl.innerHTML = '<button type="button">Before</button><div></div>'
      const div = fixtureEl.querySelector('div')
      const changeSpy = jasmine.createSpy('change')
      // eslint-disable-next-line no-new
      new Rating(div, { name: 'score', readonly: true })

      div.addEventListener('change.coreui.rating', changeSpy)
      fixtureEl.querySelector('button').focus()
      await userEvent.tab()
      await userEvent.keyboard(' {ArrowRight}')

      expect(document.activeElement).toBe(div.querySelector('.rating-item-input'))
      expect(div.querySelector('.rating-item-input:checked')).toBeNull()
      expect(changeSpy).not.toHaveBeenCalled()
    })

    it('should put the tab stop of a readonly rating on its first star while no star is checked', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Rating(div, { readonly: true, value: 0 })

      expect([...div.querySelectorAll('.rating-item-input')].map(input => input.tabIndex)).toEqual([0, -1, -1, -1, -1])
    })

    it('should put the tab stop of a readonly half-star rating without a value on its first half', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Rating(div, { precision: 0.5, readonly: true })
      const stops = [...div.querySelectorAll('.rating-item-input')].filter(input => input.tabIndex === 0)

      expect(stops.map(input => input.value)).toEqual(['0.5'])
    })

    it('should leave only the checked star of a readonly rating in the tab order, and the first one without a value', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { readonly: true, value: 2 })
      const tabIndexes = () => [...div.querySelectorAll('.rating-item-input')].map(input => input.tabIndex)

      expect(tabIndexes()).toEqual([-1, 0, -1, -1, -1])

      rating.setValue(null)

      expect(tabIndexes()).toEqual([0, -1, -1, -1, -1])
    })

    it('should not fire hover or build a tooltip when a readonly star gets focus', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const hoverSpy = jasmine.createSpy('hover')
      // eslint-disable-next-line no-new
      new Rating(div, { readonly: true, tooltips: true, value: 2 })
      const input = div.querySelectorAll('.rating-item-input')[1]

      div.addEventListener('hover.coreui.rating', hoverSpy)
      input.dispatchEvent(createEvent('focusin', { bubbles: true }))
      input.dispatchEvent(createEvent('focusout', { bubbles: true }))

      expect(hoverSpy).not.toHaveBeenCalled()
      expect(Tooltip.getInstance(input.parentElement)).toBeNull()
    })

    it('should mark a readonly rating with aria-readonly', () => {
      fixtureEl.innerHTML = '<div data-coreui-rating></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { readonly: true }) // eslint-disable-line no-new

      expect(div.getAttribute('aria-readonly')).toEqual('true')
    })

    it('should let the readonly option decide over an aria-readonly the markup has', () => {
      fixtureEl.innerHTML = '<div id="writable" aria-readonly="false"></div><div id="locked" aria-readonly="true"></div>'
      const writable = fixtureEl.querySelector('#writable')
      const locked = fixtureEl.querySelector('#locked')
      new Rating(writable, { readonly: true }) // eslint-disable-line no-new

      Rating.getOrCreateInstance(locked)

      expect(writable.getAttribute('aria-readonly')).toEqual('true')
      expect(locked.hasAttribute('aria-readonly')).toBeFalse()
    })

    it('should not change or hover if readonly is true', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 3, readonly: true }) // eslint-disable-line no-new

      // Attempt to click on an input
      const inputs = div.querySelectorAll('.rating-item-input')
      inputs[1].click()

      const checkedInput = div.querySelector('.rating-item-input:checked')
      expect(checkedInput).toBeNull() // Did not change

      // Attempt to trigger mouseenter
      const label = div.querySelectorAll('.rating-item-label')[1]
      const mouseenter = createEvent('mouseenter')
      label.dispatchEvent(mouseenter)

      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(0)
    })

    it('should not change or hover if disabled is true', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 3, disabled: true }) // eslint-disable-line no-new

      // Attempt to click on an input
      const inputs = div.querySelectorAll('.rating-item-input')
      inputs[1].click()

      const checkedInput = div.querySelector('.rating-item-input:checked')
      expect(checkedInput).toBeNull() // Did not change
    })

    it('should not emit change event when disabled and input is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 3, disabled: true }) // eslint-disable-line no-new

      const listener = jasmine.createSpy('listener')
      div.addEventListener('change.coreui.rating', listener)

      const inputs = div.querySelectorAll('.rating-item-input')
      inputs[1].click()

      expect(listener).not.toHaveBeenCalled()
    })

    it('should not emit change event when readonly and input is clicked', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 3, readonly: true }) // eslint-disable-line no-new

      const listener = jasmine.createSpy('listener')
      div.addEventListener('change.coreui.rating', listener)

      const inputs = div.querySelectorAll('.rating-item-input')
      inputs[1].click()

      expect(listener).not.toHaveBeenCalled()
    })

    it('should not highlight labels on mouseover when disabled', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 3, disabled: true }) // eslint-disable-line no-new

      const label = div.querySelectorAll('.rating-item-label')[1]
      const mouseover = createEvent('mouseover')
      label.dispatchEvent(mouseover)

      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(0)
    })

    it('should not clear labels on mouseleave when readonly', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 3, readonly: true, value: 2 }) // eslint-disable-line no-new

      const label = div.querySelectorAll('.rating-item-label')[2]
      const mouseout = createEvent('mouseout')
      label.dispatchEvent(mouseout)

      // Active labels should still reflect value=2
      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(2)
    })

    it('should not clear on click when readonly even with allowClear', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { // eslint-disable-line no-unused-vars
        itemCount: 3, readonly: true, value: 2, allowClear: true
      })

      const inputs = div.querySelectorAll('.rating-item-input')
      inputs[1].click()

      // Value should remain unchanged
      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(2)
    })

    it('should not clear on click when disabled even with allowClear', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { // eslint-disable-line no-unused-vars
        itemCount: 3, disabled: true, value: 2, allowClear: true
      })

      const inputs = div.querySelectorAll('.rating-item-input')
      inputs[1].click()

      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(2)
    })
  })

  describe('tooltips', () => {
    it('should not create tooltip when tooltips is false', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, tooltips: false })

      const label = div.querySelectorAll('.rating-item-label')[1]
      const mouseover = createEvent('mouseover')
      label.dispatchEvent(mouseover)

      expect(rating._tooltip).toBeNull()
    })

    it('should create tooltip on mouseenter when tooltips is true', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, tooltips: true })

      const label = div.querySelectorAll('.rating-item-label')[1]
      const mouseover = createEvent('mouseover')
      label.dispatchEvent(mouseover)

      expect(rating._tooltip).not.toBeNull()
    })

    it('should register its tooltip on the rating element next to itself', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const consoleError = spyOn(console, 'error')
      const rating = new Rating(div, { itemCount: 3, tooltips: true })

      div.querySelectorAll('.rating-item-label')[1].dispatchEvent(createEvent('mouseover'))

      expect(Rating.getInstance(div)).toBe(rating)
      expect(Tooltip.getInstance(div)).toBe(rating._tooltip)
      expect(consoleError).not.toHaveBeenCalled()

      rating.dispose()

      expect(Rating.getInstance(div)).toBeNull()
      expect(Tooltip.getInstance(div)).toBeNull()
    })

    it('should create tooltip on focusin when tooltips is true', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, tooltips: true })

      const input = div.querySelectorAll('.rating-item-input')[1]
      const focusin = createEvent('focusin', { bubbles: true })
      input.dispatchEvent(focusin)

      expect(rating._tooltip).not.toBeNull()
    })

    it('should use value as tooltip title when tooltips is true (boolean)', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, tooltips: true })
      const shown = tipEvent(div, 'shown')

      div.querySelectorAll('.rating-item-label')[1].dispatchEvent(createEvent('mouseover'))
      await shown

      expect(tipText()).toBe('2')
      rating.dispose()
    })

    it('should use object values for tooltip titles when tooltips is an object', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, tooltips: { 1: 'Bad', 2: 'OK', 3: 'Good' } })
      const shown = tipEvent(div, 'shown')

      div.querySelectorAll('.rating-item-label')[1].dispatchEvent(createEvent('mouseover'))
      await shown

      expect(tipText()).toBe('OK')
      rating.dispose()
    })

    it('should use array values for tooltip titles when tooltips is an array', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, tooltips: ['Bad', 'OK', 'Good'] })
      const shown = tipEvent(div, 'shown')

      div.querySelectorAll('.rating-item-label')[2].dispatchEvent(createEvent('mouseover'))
      await shown

      expect(tipText()).toBe('Good')
      rating.dispose()
    })

    it('should give the radios values without floating point noise', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 1, precision: 0.1 })

      expect(div.querySelectorAll('.rating-item-input')[2].value).toBe('0.3')
      rating.dispose()
    })

    it('should use the title of the star for a fractional value when tooltips is an array', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, precision: 0.25, tooltips: ['Bad', 'OK', 'Good'] })
      const shown = tipEvent(div, 'shown')

      div.querySelectorAll('.rating-item-label')[8].dispatchEvent(createEvent('mouseover'))
      await shown

      expect(tipText()).toBe('Good')
      rating.dispose()
    })

    it('should hide tooltip on mouseleave', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, tooltips: true })
      const label = div.querySelectorAll('.rating-item-label')[1]
      const shown = tipEvent(div, 'shown')

      label.dispatchEvent(createEvent('mouseover'))
      await shown

      const hidden = tipEvent(div, 'hidden')
      label.dispatchEvent(createEvent('mouseout'))
      await hidden

      expect(document.querySelector('.tooltip')).toBeNull()
      rating.dispose()
    })

    it('should hide tooltip on focusout', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, tooltips: true })
      const input = div.querySelectorAll('.rating-item-input')[1]
      const shown = tipEvent(div, 'shown')

      input.dispatchEvent(createEvent('focusin', { bubbles: true }))
      await shown

      const hidden = tipEvent(div, 'hidden')
      input.dispatchEvent(createEvent('focusout', { bubbles: true }))
      await hidden

      expect(document.querySelector('.tooltip')).toBeNull()
      rating.dispose()
    })

    it('should keep a read-only rating without tooltips through disable and enable', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, readonly: true, tooltips: true })

      rating.disable()
      rating.enable()
      div.querySelectorAll('.rating-item-label')[1].dispatchEvent(createEvent('mouseover'))
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(document.querySelector('.tooltip')).toBeNull()
      rating.dispose()
    })

    it('should move one tooltip to the star the pointer moves onto', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, tooltips: true })
      const labels = div.querySelectorAll('.rating-item-label')
      const shown = tipEvent(div, 'shown')

      labels[0].dispatchEvent(createEvent('mouseover'))
      await shown
      const tip = document.querySelector('.tooltip')

      const moved = tipEvent(div, 'moved')
      labels[1].dispatchEvent(createEvent('mouseover', { relatedTarget: labels[0] }))
      await moved

      expect(document.querySelectorAll('.tooltip')).toHaveSize(1)
      expect(document.querySelector('.tooltip')).toBe(tip)
      expect(tipText()).toBe('2')
      rating.dispose()
    })
  })

  describe('configAfterMerge', () => {
    it('should convert comma-separated string tooltips to array', () => {
      fixtureEl.innerHTML = '<div data-coreui-rating data-coreui-tooltips="Bad,OK,Good,Great,Excellent"></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)

      expect(Array.isArray(rating._config.tooltips)).toBeTrue()
      expect(rating._config.tooltips).toEqual(['Bad', 'OK', 'Good', 'Great', 'Excellent'])
    })
  })

  describe('data-api', () => {
    it('should create rating elements when CoreUI loads after the page', async () => {
      fixtureEl.innerHTML = '<div id="myRating" data-coreui-rating data-coreui-value="2" data-coreui-item-count="4"></div>'

      await import('../../src/rating.js?late')
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(Rating.getInstance(fixtureEl.querySelector('#myRating'))).not.toBeNull()
    })

    it('should keep the options a page gives right after loading CoreUI late', async () => {
      fixtureEl.innerHTML = '<div id="myRating" data-coreui-rating></div>'

      const { default: LateRating } = await import('../../src/rating.js?options')
      const rating = LateRating.getOrCreateInstance(fixtureEl.querySelector('#myRating'), { itemCount: 3 })
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(rating._config.itemCount).toEqual(3)
      expect(LateRating.getInstance(fixtureEl.querySelector('#myRating'))).toBe(rating)
    })

    it('should create rating elements on window load event', () => {
      fixtureEl.innerHTML = `
        <div id="myRating" data-coreui-rating data-coreui-value="2" data-coreui-item-count="4"></div>
      `
      const ratingEl = fixtureEl.querySelector('#myRating')

      // Manually trigger the load event
      const loadEvent = createEvent('load')
      window.dispatchEvent(loadEvent)

      const ratingInstance = Rating.getInstance(ratingEl)
      expect(ratingInstance).not.toBeNull()
      expect(ratingInstance._config.itemCount).toEqual(4)
      expect(ratingInstance._currentValue).toEqual(2) // from data attribute
    })

    it('should initialize with data attributes for disabled', () => {
      fixtureEl.innerHTML = `
        <div id="myRating" data-coreui-rating data-coreui-disabled="true"></div>
      `
      const ratingEl = fixtureEl.querySelector('#myRating')

      const loadEvent = createEvent('load')
      window.dispatchEvent(loadEvent)

      const ratingInstance = Rating.getInstance(ratingEl)
      expect(ratingInstance._config.disabled).toBeTrue()
      expect(ratingEl.classList.contains('disabled')).toBeTrue()
    })

    it('should initialize with data attributes for readonly', () => {
      fixtureEl.innerHTML = `
        <div id="myRating" data-coreui-rating data-coreui-readonly="true"></div>
      `
      const ratingEl = fixtureEl.querySelector('#myRating')

      const loadEvent = createEvent('load')
      window.dispatchEvent(loadEvent)

      const ratingInstance = Rating.getInstance(ratingEl)
      expect(ratingInstance._config.readonly).toBeTrue()
      expect(ratingEl.classList.contains('readonly')).toBeTrue()
    })

    it('should not include disallowed attributes from data attributes', () => {
      fixtureEl.innerHTML = `
        <div id="myRating" data-coreui-rating data-coreui-item-count="3"></div>
      `
      const ratingEl = fixtureEl.querySelector('#myRating')

      // Create instance directly - data API uses same _getConfig path
      const ratingInstance = new Rating(ratingEl)

      // sanitize defaults to true when not set via data attributes
      expect(ratingInstance._config.sanitize).toBeTrue()
      expect(ratingInstance._config.itemCount).toEqual(3)
    })
  })

  describe('jQueryInterface', () => {
    it('should create a rating via jQueryInterface', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')

      jQueryMock.fn.rating = Rating.jQueryInterface
      jQueryMock.elements = [div]
      jQueryMock.fn.rating.call(jQueryMock)

      expect(Rating.getInstance(div)).not.toBeNull()
    })

    it('should pass the arguments to the method', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')

      jQueryMock.fn.rating = Rating.jQueryInterface
      jQueryMock.elements = [div]

      const instance = Rating.getOrCreateInstance(div)
      const spy = spyOn(instance, 'reset')

      jQueryMock.fn.rating.call(jQueryMock, 'reset', 3)

      expect(spy).toHaveBeenCalledWith(3)
      instance.dispose()
    })

    it('should throw error on undefined method', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      jQueryMock.fn.rating = Rating.jQueryInterface
      jQueryMock.elements = [div]

      expect(() => {
        jQueryMock.fn.rating.call(jQueryMock, 'noMethod')
      }).toThrowError(TypeError, 'No method named "noMethod"')
    })

    it('should throw error on private method', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      jQueryMock.fn.rating = Rating.jQueryInterface
      jQueryMock.elements = [div]

      expect(() => {
        jQueryMock.fn.rating.call(jQueryMock, '_createRating')
      }).toThrowError(TypeError, 'No method named "_createRating"')
    })

    it('should throw error on constructor method', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      jQueryMock.fn.rating = Rating.jQueryInterface
      jQueryMock.elements = [div]

      expect(() => {
        jQueryMock.fn.rating.call(jQueryMock, 'constructor')
      }).toThrowError(TypeError, 'No method named "constructor"')
    })

    it('should call a public method via jQueryInterface', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      jQueryMock.fn.rating = Rating.jQueryInterface
      jQueryMock.elements = [div]

      // First create the instance
      jQueryMock.fn.rating.call(jQueryMock, { itemCount: 5, value: 3 })

      // Then call reset
      jQueryMock.fn.rating.call(jQueryMock, 'reset')

      const checkedInput = div.querySelector('.rating-item-input:checked')
      expect(checkedInput).toBeNull()
    })

    it('should not re-initialize an existing instance with object config', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      jQueryMock.fn.rating = Rating.jQueryInterface
      jQueryMock.elements = [div]

      jQueryMock.fn.rating.call(jQueryMock, { itemCount: 3 })
      const instance1 = Rating.getInstance(div)

      jQueryMock.fn.rating.call(jQueryMock, { itemCount: 7 })
      const instance2 = Rating.getInstance(div)

      expect(instance1).toEqual(instance2)
    })
  })

  describe('getInstance', () => {
    it('should return rating instance', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)

      expect(Rating.getInstance(div)).toEqual(rating)
      expect(Rating.getInstance(div)).toBeInstanceOf(Rating)
    })

    it('should return null when there is no rating instance', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')

      expect(Rating.getInstance(div)).toBeNull()
    })
  })

  describe('getOrCreateInstance', () => {
    it('should return rating instance', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)

      expect(Rating.getOrCreateInstance(div)).toEqual(rating)
      expect(Rating.getInstance(div)).toEqual(Rating.getOrCreateInstance(div, {}))
      expect(Rating.getOrCreateInstance(div)).toBeInstanceOf(Rating)
    })

    it('should return new instance when there is no rating instance', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')

      expect(Rating.getInstance(div)).toBeNull()
      expect(Rating.getOrCreateInstance(div)).toBeInstanceOf(Rating)
    })

    it('should return the same instance when exists, ignoring new configuration', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3 })

      const rating2 = Rating.getOrCreateInstance(div, { itemCount: 5 })
      expect(rating2).toEqual(rating)
      // config should still show itemCount as 3
      expect(rating2._config.itemCount).toEqual(3)
    })
  })

  describe('form reset', () => {
    const wait = () => new Promise(resolve => {
      setTimeout(resolve)
    })

    it('should mark the star of the initial value as the default', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Rating(div, { value: 2 })

      const defaults = [...div.querySelectorAll('.rating-item-input')].filter(input => input.defaultChecked)

      expect(defaults.map(input => input.value)).toEqual(['2'])
    })

    it('should go back to its initial value when the form resets', async () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const div = fixtureEl.querySelector('div')
      const changeSpy = jasmine.createSpy('change')
      // eslint-disable-next-line no-new
      new Rating(div, { name: 'score', value: 2 })
      const input = div.querySelectorAll('.rating-item-input')[3]

      input.checked = true
      input.dispatchEvent(createEvent('change', { bubbles: true }))
      div.addEventListener('change.coreui.rating', changeSpy)
      form.reset()
      await wait()

      expect(new FormData(form).get('score')).toEqual('2')
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveLength(2)
      expect(changeSpy).toHaveBeenCalledTimes(1)
      expect(changeSpy.calls.mostRecent().args[0].value).toEqual(2)
    })

    it('should move the tab stop of a readonly rating to its first star when a form reset empties it', async () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { name: 'score', readonly: true })
      const tabIndexes = () => [...div.querySelectorAll('.rating-item-input')].map(input => input.tabIndex)

      rating.setValue(3)

      expect(tabIndexes()).toEqual([-1, -1, 0, -1, -1])

      form.reset()
      await wait()

      expect(tabIndexes()).toEqual([0, -1, -1, -1, -1])
    })

    it('should go back to the value it was built with, not one setValue gave later, when the form resets', async () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { name: 'score', value: 2 })

      rating.setValue(4)
      form.reset()
      await wait()

      expect(new FormData(form).get('score')).toEqual('2')
    })

    it('should keep the restored star of a read-only rating the one tab stop after a form reset', async () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { readonly: true, value: 2 })

      rating.setValue(4)
      form.reset()
      await wait()

      expect([...div.querySelectorAll('.rating-item-input')].map(input => input.tabIndex)).toEqual([-1, 0, -1, -1, -1])
    })

    it('should keep the rating when a listener cancels the form reset', async () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const div = fixtureEl.querySelector('div')
      const changeSpy = jasmine.createSpy('change')
      // eslint-disable-next-line no-new
      new Rating(div, { name: 'score', value: 2 })
      const input = div.querySelectorAll('.rating-item-input')[3]

      input.checked = true
      input.dispatchEvent(createEvent('change', { bubbles: true }))
      form.addEventListener('reset', event => event.preventDefault())
      div.addEventListener('change.coreui.rating', changeSpy)
      form.reset()
      await wait()

      expect(new FormData(form).get('score')).toEqual('4')
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveSize(4)
      expect(changeSpy).not.toHaveBeenCalled()
    })

    it('should keep focus on the star when the form resets', async () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Rating(div, { value: 2 })
      const input = div.querySelectorAll('.rating-item-input')[3]

      input.focus()
      input.checked = true
      input.dispatchEvent(createEvent('change', { bubbles: true }))
      form.reset()
      await wait()

      expect(document.activeElement).toBe(input)
    })

    it('should clear a rating without an initial value when the form resets', async () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Rating(div, { name: 'score' })
      const input = div.querySelectorAll('.rating-item-input')[3]

      input.checked = true
      input.dispatchEvent(createEvent('change', { bubbles: true }))
      form.reset()
      await wait()

      expect(new FormData(form).has('score')).toBeFalse()
      expect(div.querySelector('.rating-item-label.active')).toBeNull()
    })

    it('should not fire a change when the form resets to the value it already has', async () => {
      fixtureEl.innerHTML = '<form><div></div></form>'
      const form = fixtureEl.querySelector('form')
      const div = fixtureEl.querySelector('div')
      const changeSpy = jasmine.createSpy('change')
      // eslint-disable-next-line no-new
      new Rating(div, { value: 2 })

      div.addEventListener('change.coreui.rating', changeSpy)
      form.reset()
      await wait()

      expect(changeSpy).not.toHaveBeenCalled()
    })

    it('should stop following the form once disposed, and leave the other ratings listening', async () => {
      fixtureEl.innerHTML = '<form><div id="first"></div><div id="second"></div></form>'
      const form = fixtureEl.querySelector('form')
      const firstEl = fixtureEl.querySelector('#first')
      const first = new Rating(firstEl, { value: 1 })
      const secondEl = fixtureEl.querySelector('#second')
      // eslint-disable-next-line no-new
      new Rating(secondEl, { value: 2 })
      const firstInput = firstEl.querySelectorAll('.rating-item-input')[3]
      const input = secondEl.querySelectorAll('.rating-item-input')[3]
      const firstChangeSpy = jasmine.createSpy('firstChange')
      const changeSpy = jasmine.createSpy('change')
      const errors = []
      const onError = event => errors.push(event.message)

      firstInput.checked = true
      firstInput.dispatchEvent(createEvent('change', { bubbles: true }))
      first.dispose()

      input.checked = true
      input.dispatchEvent(createEvent('change', { bubbles: true }))
      firstEl.addEventListener('change.coreui.rating', firstChangeSpy)
      secondEl.addEventListener('change.coreui.rating', changeSpy)
      window.addEventListener('error', onError)
      form.reset()
      await wait()
      window.removeEventListener('error', onError)

      expect(errors).toEqual([])
      expect(firstChangeSpy).not.toHaveBeenCalled()
      expect(changeSpy).toHaveBeenCalledTimes(1)
      expect(secondEl.querySelectorAll('.rating-item-label.active')).toHaveSize(2)
    })
  })

  describe('validation', () => {
    const wait = () => new Promise(resolve => {
      setTimeout(resolve)
    })

    const mountInForm = (config = {}, attributes = '', after = '<div class="invalid-feedback">Rate the delivery.</div>') => {
      fixtureEl.innerHTML = `<form><div id="score" ${attributes}></div>${after}</form>`
      const element = fixtureEl.querySelector('#score')

      return { element, form: fixtureEl.querySelector('form'), rating: new Rating(element, { name: 'score', ...config }) }
    }

    const radiosOf = element => [...element.querySelectorAll('.rating-item-input')]

    it('should show a given state on the element, describe the stars with the message, and let the form submit', () => {
      const { element, form } = mountInForm({ validationState: 'invalid' })
      const feedback = form.querySelector('.invalid-feedback')

      expect(element).toHaveClass('is-invalid')
      expect(element.getAttribute('aria-invalid')).toEqual('true')
      expect(element.hasAttribute('aria-describedby')).toBeFalse()
      expect(radiosOf(element).every(radio => radio.getAttribute('aria-describedby') === feedback.id)).toBeTrue()
      expect(radiosOf(element).some(radio => radio.hasAttribute('aria-invalid'))).toBeFalse()
      expect(radiosOf(element).some(radio => radio.validity.customError)).toBeFalse()
      expect(form.checkValidity()).toBeTrue()
    })

    it('should write aria-invalid="true" over a value set after build once the state is invalid', () => {
      const { element, rating } = mountInForm()

      element.setAttribute('aria-invalid', 'false')
      rating.setValidationState('invalid')

      expect(element.getAttribute('aria-invalid')).toEqual('true')
    })

    it('should show a valid or a custom state without aria-invalid', () => {
      const { element, form, rating } = mountInForm({ validationState: 'valid' })

      expect(element).toHaveClass('is-valid')
      expect(element.hasAttribute('aria-invalid')).toBeFalse()
      expect(form.checkValidity()).toBeTrue()

      rating.setValidationState('warning')

      expect(element).toHaveClass('is-warning')
      expect(element).not.toHaveClass('is-valid')
      expect(form.checkValidity()).toBeTrue()
    })

    it('should show a given state but not block the submit while disabled or read-only', () => {
      for (const config of [{ disabled: true }, { readonly: true }]) {
        const { element, form } = mountInForm({ validationState: 'invalid', ...config })

        expect(element).toHaveClass('is-invalid')
        expect(form.checkValidity()).toBeTrue()
      }
    })

    it('should not read a state class written on the element, at start or later', () => {
      const { element } = mountInForm({}, 'class="is-invalid"')

      expect(element).toHaveClass('is-invalid')
      expect(element.hasAttribute('aria-invalid')).toBeFalse()

      element.classList.add('is-valid')
      radiosOf(element)[0].dispatchEvent(createEvent('focusout'))

      expect(element.hasAttribute('aria-invalid')).toBeFalse()

      const { element: valid } = mountInForm({}, 'class="is-valid"')

      expect(valid).toHaveClass('is-valid')

      valid.querySelectorAll('.rating-item-label')[1].click()

      expect(valid).toHaveClass('is-valid')
    })

    it('should keep a given state when the user picks a star, at the change event and after', () => {
      const { element, form } = mountInForm({ validationState: 'invalid' })
      const seen = []

      element.addEventListener('change.coreui.rating', () => seen.push(element.classList.contains('is-invalid'), form.checkValidity()))
      element.querySelectorAll('.rating-item-label')[3].click()

      expect(seen).toEqual([true, true])
      expect(element.getAttribute('aria-invalid')).toEqual('true')
      expect(radiosOf(element).some(radio => radio.hasAttribute('aria-describedby'))).toBeTrue()
    })

    it('should keep a given state while listeners on the rating see the native input event', () => {
      const { element } = mountInForm({ validationState: 'invalid' })
      const seen = []

      element.addEventListener('input', () => seen.push(element.classList.contains('is-invalid'), element.getAttribute('aria-invalid')), true)
      element.querySelectorAll('.rating-item-label')[3].click()

      expect(seen).toEqual([true, 'true'])
    })

    it('should keep a given valid state when the user picks a star', () => {
      const { element } = mountInForm({ validationState: 'valid' })

      element.querySelectorAll('.rating-item-label')[3].click()

      expect(element).toHaveClass('is-valid')
    })

    it('should keep a given state when the user clears the rating', () => {
      const { element, form } = mountInForm({ allowClear: true, validationState: 'invalid', value: 3 })
      const seen = []

      element.addEventListener('change.coreui.rating', () => seen.push(element.classList.contains('is-invalid')))
      element.querySelectorAll('.rating-item-label')[2].click()

      expect(seen).toEqual([true])
      expect(radiosOf(element).some(radio => radio.checked)).toBeFalse()
      expect(element).toHaveClass('is-invalid')
      expect(form.checkValidity()).toBeTrue()
    })

    it('should keep a given state when the value changes from code', () => {
      const { element, rating } = mountInForm({ validationState: 'invalid', value: 2 })

      rating.setValue(4)
      rating.reset(3)

      expect(element).toHaveClass('is-invalid')
      expect(element.getAttribute('aria-invalid')).toEqual('true')
    })

    it('should change the state on setValidationState without building the stars again', () => {
      const { element, form, rating } = mountInForm()
      const before = radiosOf(element)

      rating.setValidationState('invalid')

      expect(radiosOf(element)).toEqual(before)
      expect(element).toHaveClass('is-invalid')
      expect(element.getAttribute('aria-invalid')).toEqual('true')

      rating.setValidationState(null)

      expect(element).not.toHaveClass('is-invalid')
      expect(form.checkValidity()).toBeTrue()
    })

    it('should keep a state given before a native reset, also when a reset listener disables and enables the rating', async () => {
      const { element, form, rating } = mountInForm({ validationState: 'invalid' })

      form.addEventListener('reset', () => {
        rating.disable()
        rating.enable()
      })
      form.reset()
      await wait()

      expect(element).toHaveClass('is-invalid')
      expect(form.checkValidity()).toBeTrue()
    })

    it('should answer a native reset of the form the rating was put in after it started', async () => {
      fixtureEl.innerHTML = '<form></form>'
      const form = fixtureEl.querySelector('form')
      const element = document.createElement('div')
      const rating = new Rating(element, { name: 'score', validationState: 'invalid', value: 2 })

      form.append(element)
      element.querySelectorAll('.rating-item-label')[3].click()
      form.reset()
      await wait()

      expect(String(rating._currentValue)).toEqual('2')
      expect(element).toHaveClass('is-invalid')
      expect(form.checkValidity()).toBeTrue()
    })

    it('should follow a native reset of a form inside a shadow root', async () => {
      const host = document.createElement('div')
      fixtureEl.append(host)
      host.attachShadow({ mode: 'open' }).innerHTML = '<form><div></div></form>'
      const shadowed = host.shadowRoot.querySelector('div')
      const rating = new Rating(shadowed, { name: 'score', validationState: 'invalid', value: 2 })

      shadowed.querySelectorAll('.rating-item-label')[3].click()
      host.shadowRoot.querySelector('form').reset()
      await wait()

      expect(String(rating._currentValue)).toEqual('2')
      expect(shadowed).toHaveClass('is-invalid')
    })

    it('should let a change listener of a reset dispose the rating', async () => {
      const { element, form, rating } = mountInForm({ value: 2 })
      const errors = []
      const onError = event => errors.push(event.message)

      element.querySelectorAll('.rating-item-label')[3].click()
      element.addEventListener('change.coreui.rating', () => rating.dispose())
      window.addEventListener('error', onError)
      form.reset()
      await wait()
      window.removeEventListener('error', onError)

      expect(errors).toEqual([])
      expect(radiosOf(element)).toHaveSize(0)
    })

    it('should keep a report when a reset listener disables and enables the rating and a later one cancels the reset', async () => {
      const { element, form, rating } = mountInForm({ required: true })
      form.setAttribute('data-coreui-validate', '')

      form.checkValidity()
      form.addEventListener('reset', () => {
        rating.disable()
        rating.enable()
      })
      form.addEventListener('reset', event => event.preventDefault())
      form.reset()
      await wait()

      expect(element).toHaveClass('is-invalid')
      expect(element.getAttribute('aria-invalid')).toEqual('true')
    })

    it('should keep a state given in a reset listener the page added before the rating', async () => {
      fixtureEl.innerHTML = '<form><div id="score"></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = fixtureEl.querySelector('#score')
      let rating = null

      form.addEventListener('reset', () => rating.setValidationState('invalid'))
      rating = new Rating(element, { name: 'score' })
      form.reset()
      await wait()

      expect(element).toHaveClass('is-invalid')
      expect(element.getAttribute('aria-invalid')).toEqual('true')
    })

    it('should make every radio required and the element aria-required, unless it is read-only', () => {
      const { element, form } = mountInForm({ required: true })

      expect(radiosOf(element).every(radio => radio.required)).toBeTrue()
      expect(element.getAttribute('aria-required')).toEqual('true')
      expect(form.checkValidity()).toBeFalse()

      element.querySelectorAll('.rating-item-label')[1].click()

      expect(form.checkValidity()).toBeTrue()

      const { element: readonlyElement, form: readonlyForm } = mountInForm({ readonly: true, required: true })

      expect(radiosOf(readonlyElement).some(radio => radio.required)).toBeFalse()
      expect(readonlyElement.hasAttribute('aria-required')).toBeFalse()
      expect(readonlyForm.checkValidity()).toBeTrue()
    })

    it('should show the state a validation reports for a required rating without a value in a form with data-coreui-validate, and drop it once a star is picked', () => {
      const { element, form } = mountInForm({ required: true })
      form.setAttribute('data-coreui-validate', '')
      const feedback = form.querySelector('.invalid-feedback')

      form.checkValidity()

      expect(element).toHaveClass('is-invalid')
      expect(element.getAttribute('aria-invalid')).toEqual('true')
      expect(radiosOf(element)[0].getAttribute('aria-describedby')).toEqual(feedback.id)

      element.querySelectorAll('.rating-item-label')[1].click()

      expect(element).not.toHaveClass('is-invalid')
      expect(element.hasAttribute('aria-invalid')).toBeFalse()
    })

    it('should keep the state a validation reported through disable() and enable()', () => {
      const { element, form, rating } = mountInForm({ required: true })
      form.setAttribute('data-coreui-validate', '')

      form.checkValidity()
      rating.disable()
      rating.enable()

      expect(element).toHaveClass('is-invalid')
      expect(element.getAttribute('aria-invalid')).toEqual('true')
    })

    it('should block a required rating again once setValue(null) empties it', () => {
      const { form, rating } = mountInForm({ required: true, value: 2, name: 'r' })

      expect(form.checkValidity()).toBeTrue()

      rating.setValue(null)

      expect(form.checkValidity()).toBeFalse()
    })

    it('should keep a given valid state over what the form plugin reports', () => {
      const { element, form } = mountInForm({ required: true, validationState: 'valid' })

      form.setAttribute('data-coreui-validate', '')
      form.noValidate = true
      Form.getOrCreateInstance(form).validate()

      expect(element).toHaveClass('is-valid')
      expect(element.hasAttribute('aria-invalid')).toBeFalse()
      expect(radiosOf(element).some(radio => radio.classList.contains('is-invalid') || radio.hasAttribute('aria-invalid'))).toBeFalse()
    })

    it('should keep the description of the page and add the feedback to every star only while invalid', () => {
      const { element, form, rating } = mountInForm({ validationState: 'invalid' }, 'aria-describedby="scoreHelp"')
      const feedback = form.querySelector('.invalid-feedback')

      expect(element.getAttribute('aria-describedby')).toEqual('scoreHelp')
      expect(radiosOf(element).every(radio => radio.getAttribute('aria-describedby') === feedback.id)).toBeTrue()

      rating.setValidationState(null)

      expect(element.getAttribute('aria-describedby')).toEqual('scoreHelp')
      expect(radiosOf(element).some(radio => radio.hasAttribute('aria-describedby'))).toBeFalse()
    })

    it('should describe every star with the invalid feedback while a star is checked', () => {
      const { element } = mountInForm({ validationState: 'invalid', value: 3 })
      const radios = radiosOf(element)
      const { id } = fixtureEl.querySelector('.invalid-feedback')

      expect(radios[2].checked).toBeTrue()
      expect(radios.map(radio => radio.getAttribute('aria-describedby'))).toEqual(radios.map(() => id))
    })

    it('should keep showing the picked stars when a blocked submit moves the focus to the checked star', () => {
      const { element, form } = mountInForm({ value: 4 }, '', '')
      const checked = form.querySelector('input[name="score"]:checked') ?? form.querySelector('input[name="score"]')

      form.setAttribute('data-coreui-validate', '')
      form.noValidate = true
      form.addEventListener('submit', event => event.preventDefault())
      Form.getOrCreateInstance(form)
      checked.setCustomValidity('Rate the delivery.')
      form.requestSubmit()

      expect(checked).toBe(radiosOf(element)[3])
      expect(document.activeElement).toBe(checked)
      expect(element.querySelectorAll('.rating-item-label.active')).toHaveLength(4)
    })

    it('should find the feedback named in data-coreui-invalid-feedback on the element', () => {
      const { element } = mountInForm({ validationState: 'invalid' }, 'data-coreui-invalid-feedback="scoreError"', '<p><span id="scoreError">Rate the delivery.</span></p>')

      expect(radiosOf(element)[0].getAttribute('aria-describedby')).toEqual('scoreError')
    })

    it('should let the options decide aria-invalid and aria-required over what the page set on the element', () => {
      const { element, rating } = mountInForm({ required: true, validationState: 'invalid' }, 'aria-invalid="false" aria-required="false"')

      expect(element.getAttribute('aria-invalid')).toEqual('true')
      expect(element.getAttribute('aria-required')).toEqual('true')

      rating.setValidationState(null)

      expect(element.hasAttribute('aria-invalid')).toBeFalse()

      const { element: marked } = mountInForm({}, 'aria-invalid="true" aria-required="true"')

      expect(marked.hasAttribute('aria-invalid')).toBeFalse()
      expect(marked.hasAttribute('aria-required')).toBeFalse()
    })

    it('should leave a state class the markup carried and give back the description, also after the user picked a star, and take off the aria-invalid it wrote on dispose', () => {
      const { element, rating } = mountInForm({ required: true }, 'class="is-invalid" aria-describedby="scoreHelp"')

      rating.dispose()

      expect(element).toHaveClass('is-invalid')
      expect(element.getAttribute('aria-describedby')).toEqual('scoreHelp')
      expect(element.hasAttribute('aria-invalid')).toBeFalse()

      const { element: picked, rating: edited } = mountInForm({}, 'class="is-invalid"')

      picked.querySelectorAll('.rating-item-label')[1].click()
      edited.dispose()

      expect(picked).toHaveClass('is-invalid')

      const { element: plain, rating: given } = mountInForm({ validationState: 'invalid' })

      expect(plain.getAttribute('aria-invalid')).toEqual('true')

      given.dispose()

      expect(plain).not.toHaveClass('is-invalid')
      expect(plain.hasAttribute('aria-invalid')).toBeFalse()
    })
  })

  describe('dispose', () => {
    it('should leave the role and the aria state it wrote for the next instance to rewrite', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')

      new Rating(div, { readonly: true }).dispose()

      expect(div.getAttribute('role')).toEqual('radiogroup')
      expect(div.getAttribute('aria-readonly')).toEqual('true')

      new Rating(div, { required: true }).dispose()

      expect(div.hasAttribute('aria-readonly')).toBeFalse()
      expect(div.getAttribute('aria-required')).toEqual('true')
    })

    it('should take back the items and radios it rendered', () => {
      fixtureEl.innerHTML = '<form><div data-coreui-rating></div></form>'
      const form = fixtureEl.querySelector('form')
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { name: 'score', value: 3 })

      rating.dispose()

      expect(div.querySelector('.rating-item')).toBeNull()
      expect(new FormData(form).has('score')).toBeFalse()
    })

    it('should remove what it rendered and keep the page content', () => {
      fixtureEl.innerHTML = '<div data-coreui-rating data-coreui-value="3"><span class="rating-note">12 reviews</span></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { disabled: true, readonly: true, size: 'lg' })

      rating.dispose()

      expect(div.innerHTML).toEqual('<span class="rating-note">12 reviews</span>')
      expect(div.getAttribute('data-coreui-value')).toEqual('3')
    })

    it('should make the element a radiogroup over a role the page wrote, on every init', () => {
      fixtureEl.innerHTML = '<div role="group" data-coreui-rating></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)

      expect(div.getAttribute('role')).toEqual('radiogroup')

      rating.dispose()
      div.setAttribute('role', 'group')
      Rating.getOrCreateInstance(div)

      expect(div.getAttribute('role')).toEqual('radiogroup')
    })

    it('should keep rating items the page wrote', () => {
      fixtureEl.innerHTML = '<div data-coreui-rating><div class="rating-item">Fallback</div></div>'
      const div = fixtureEl.querySelector('div')

      new Rating(div).dispose()

      expect(div.innerHTML).toEqual('<div class="rating-item">Fallback</div>')
    })

    it('should dispose the tooltip of half-star items', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, precision: 0.5, tooltips: true })
      const shown = tipEvent(div, 'shown')

      div.querySelectorAll('.rating-item-label')[1].dispatchEvent(createEvent('mouseover'))
      await shown

      expect(tipText()).toBe('1')

      rating.dispose()

      expect(Tooltip.getInstance(div)).toBeNull()
      expect(document.querySelector('.tooltip')).toBeNull()
    })

    it('should not throw when a change listener disposes the rating', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)
      const input = div.querySelectorAll('.rating-item-input')[1]

      const errors = []
      const onError = event => {
        errors.push(event.error)
        event.preventDefault()
      }

      div.addEventListener('change.coreui.rating', () => rating.dispose())
      window.addEventListener('error', onError)
      input.checked = true
      EventHandler.trigger(input, 'change')
      window.removeEventListener('error', onError)

      expect(errors).toEqual([])
      expect(div.querySelector('.rating-item')).toBeNull()
    })

    it('should keep the classes and role the page wrote', () => {
      fixtureEl.innerHTML = '<div class="rating rating-lg" role="radiogroup" data-coreui-rating></div>'
      const div = fixtureEl.querySelector('div')
      const markup = div.outerHTML
      const rating = new Rating(div, { size: 'lg' })

      rating.dispose()

      expect(div.outerHTML).toEqual(markup)
    })

    it('should render a single set of items when initialized again', () => {
      fixtureEl.innerHTML = '<div data-coreui-rating></div>'
      const div = fixtureEl.querySelector('div')

      new Rating(div, { itemCount: 5 }).dispose()
      // eslint-disable-next-line no-new
      new Rating(div, { itemCount: 5 })

      expect(div.querySelectorAll('.rating-item')).toHaveSize(5)
    })

    it('should leave the markup alone when called again', () => {
      fixtureEl.innerHTML = '<div data-coreui-rating></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)

      rating.dispose()
      const markup = div.outerHTML

      expect(() => rating.dispose()).not.toThrow()
      expect(div.outerHTML).toEqual(markup)
    })

    it('should remove the instance on dispose', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)

      expect(Rating.getInstance(div)).not.toBeNull()
      rating.dispose()
      expect(Rating.getInstance(div)).toBeNull()
    })

    it('should create no tooltip on the items', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 3, tooltips: true })
      const labels = div.querySelectorAll('.rating-item-label')
      const shown = tipEvent(div, 'shown')

      labels[0].dispatchEvent(createEvent('mouseover'))
      await shown

      expect([...div.querySelectorAll('.rating-item')].map(item => Tooltip.getInstance(item))).toEqual([null, null, null])
      rating.dispose()
    })
  })

  describe('keyboard navigation', () => {
    it('should change value with ArrowRight key on input', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Rating(div, { itemCount: 5, value: 2 }) // eslint-disable-line no-new

        div.addEventListener('change.coreui.rating', event => {
          expect(event.value).toBe(3)
          resolve()
        })

        const input = div.querySelectorAll('.rating-item-input')[2] // value 3
        // Simulate the browser behavior of radio selection changing via keyboard
        input.checked = true
        const changeEvent = createEvent('change', { bubbles: true })
        input.dispatchEvent(changeEvent)
      })
    })

    it('should change value with ArrowLeft key on input', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Rating(div, { itemCount: 5, value: 3 }) // eslint-disable-line no-new

        div.addEventListener('change.coreui.rating', event => {
          expect(event.value).toBe(2)
          resolve()
        })

        const input = div.querySelectorAll('.rating-item-input')[1] // value 2
        input.checked = true
        const changeEvent = createEvent('change', { bubbles: true })
        input.dispatchEvent(changeEvent)
      })
    })

    it('should ignore a keydown without a key on a read-only rating, as autofill sends it', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { readonly: true, value: 2 }) // eslint-disable-line no-new

      const errors = captureErrors(() => {
        div.querySelector('.rating-item-input').dispatchEvent(new Event('keydown', { bubbles: true }))
      })

      expect(errors).toEqual([])
    })
  })

  describe('click to rate', () => {
    it('should set value when clicking a label', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Rating(div, { itemCount: 5 }) // eslint-disable-line no-new

        div.addEventListener('change.coreui.rating', event => {
          expect(event.value).toBe(4)
          resolve()
        })

        const label = div.querySelectorAll('.rating-item-label')[3] // 4th star
        label.click()
      })
    })

    it('should activate all labels up to clicked label', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5 }) // eslint-disable-line no-new

      const label = div.querySelectorAll('.rating-item-label')[2] // 3rd star
      label.click()

      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(3)
    })

    it('should change value when clicking a different star', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 5, value: 2 })

      const label = div.querySelectorAll('.rating-item-label')[4] // 5th star
      label.click()

      expect(rating._currentValue).toBe(5)
    })
  })

  describe('allowClear', () => {
    it('should clear rating when clicking the currently selected value with allowClear true', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Rating(div, { itemCount: 5, value: 3, allowClear: true }) // eslint-disable-line no-new

        div.addEventListener('change.coreui.rating', event => {
          expect(event.value).toBeNull()
          resolve()
        })

        const input = div.querySelectorAll('.rating-item-input')[2] // value="3"
        input.click()
      })
    })

    it('should uncheck the input when clearing', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5, value: 3, allowClear: true }) // eslint-disable-line no-new

      const input = div.querySelectorAll('.rating-item-input')[2] // value="3"
      input.click()

      expect(input.checked).toBeFalse()
    })

    it('should reset all labels when clearing', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5, value: 3, allowClear: true }) // eslint-disable-line no-new

      const input = div.querySelectorAll('.rating-item-input')[2] // value="3"
      input.click()

      const activeLabels = div.querySelectorAll('.rating-item-label.active')
      expect(activeLabels).toHaveSize(0)
    })

    it('should set currentValue to null when clearing', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div, { itemCount: 5, value: 3, allowClear: true })

      const input = div.querySelectorAll('.rating-item-input')[2] // value="3"
      input.click()

      expect(rating._currentValue).toBeNull()
    })
  })

  describe('half precision click', () => {
    it('should set value to 0.5 when clicking first half of first star', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Rating(div, { precision: 0.5, itemCount: 5 }) // eslint-disable-line no-new

        div.addEventListener('change.coreui.rating', event => {
          expect(event.value).toBe(0.5)
          resolve()
        })

        const inputs = div.querySelectorAll('.rating-item-input')
        // First input should have value 0.5
        inputs[0].checked = true
        const changeEvent = createEvent('change', { bubbles: true })
        inputs[0].dispatchEvent(changeEvent)
      })
    })

    it('should set value to 1 when clicking second half of first star', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'
        const div = fixtureEl.querySelector('div')
        new Rating(div, { precision: 0.5, itemCount: 5 }) // eslint-disable-line no-new

        div.addEventListener('change.coreui.rating', event => {
          expect(event.value).toBe(1)
          resolve()
        })

        const inputs = div.querySelectorAll('.rating-item-input')
        // Second input should have value 1
        inputs[1].checked = true
        const changeEvent = createEvent('change', { bubbles: true })
        inputs[1].dispatchEvent(changeEvent)
      })
    })
  })

  describe('multiple interactions', () => {
    it('should correctly handle multiple hover and leave cycles', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5, value: 2 }) // eslint-disable-line no-new

      const labels = div.querySelectorAll('.rating-item-label')

      // Hover 4th star
      labels[3].dispatchEvent(createEvent('mouseover'))
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveSize(4)

      // Leave
      labels[3].dispatchEvent(createEvent('mouseout'))
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveLength(2)

      // Hover 1st star
      labels[0].dispatchEvent(createEvent('mouseover'))
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveSize(1)

      // Leave
      labels[0].dispatchEvent(createEvent('mouseout'))
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveLength(2)
    })

    it('should update active state after clicking and then hovering', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      new Rating(div, { itemCount: 5 }) // eslint-disable-line no-new

      const labels = div.querySelectorAll('.rating-item-label')

      // Click 3rd star
      labels[2].click()
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveSize(3)

      // Hover 5th star
      labels[4].dispatchEvent(createEvent('mouseover'))
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveSize(5)

      // Leave - should go back to 3
      labels[4].dispatchEvent(createEvent('mouseout'))
      expect(div.querySelectorAll('.rating-item-label.active')).toHaveSize(3)
    })
  })

  describe('sanitize', () => {
    it('should strip event-handler attributes from a custom icon', () => {
      fixtureEl.innerHTML = '<div></div>'
      const div = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Rating(div, { readonly: true, value: 1, icon: '<img src=x onerror="window.xss = true">' })

      const icon = div.querySelector('.rating-item-custom-icon img')
      expect(icon.hasAttribute('onerror')).toBeFalse()
    })

    it('should not disable sanitization via a data attribute', () => {
      fixtureEl.innerHTML = '<div data-coreui-sanitize="false" data-coreui-readonly="true" data-coreui-value="1" data-coreui-icon="<img src=x onerror=alert(1)>"></div>'
      const div = fixtureEl.querySelector('div')
      const rating = new Rating(div)

      expect(rating._config.sanitize).toBeTrue()
      expect(div.querySelector('.rating-item-custom-icon img').hasAttribute('onerror')).toBeFalse()
    })
  })

  describe('validation of a disabled field', () => {
    const mount = () => {
      fixtureEl.innerHTML = '<form data-coreui-validate novalidate><fieldset><div></div></fieldset></form>'
      const fieldset = fixtureEl.querySelector('fieldset')
      const instance = new Rating(fieldset.firstElementChild, { name: 'rate', required: true })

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

  describe('hover preview and value writes', () => {
    const label = (div, index) => div.querySelectorAll('.rating-item-label')[index]
    const enter = (div, index) => label(div, index).dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    const leave = (div, index) => label(div, index).dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))
    const activeCount = div => div.querySelectorAll('.rating-item-label.active').length
    const mount = (config = {}) => {
      fixtureEl.innerHTML = '<form><fieldset><div></div></fieldset></form>'
      const div = fixtureEl.querySelector('div')
      const events = []
      const rating = new Rating(div, { name: 'score', value: 2, ...config })

      div.addEventListener('change.coreui.rating', event => events.push(['change', event.value]))
      div.addEventListener('hover.coreui.rating', event => events.push(['hover', event.value]))

      return { div, events, rating }
    }

    it('should end the preview when the page writes the value under the pointer', () => {
      const { div, rating } = mount()

      enter(div, 3)
      rating.setValue(1)

      expect(activeCount(div)).toEqual(1)
    })

    it('should end the preview when an arrow key picks another star under the pointer', () => {
      const { div, rating } = mount()

      enter(div, 4)
      const radio = div.querySelectorAll('.rating-item-input')[2]
      radio.checked = true
      radio.dispatchEvent(new Event('change', { bubbles: true }))
      rating.disable()
      rating.enable()

      expect(activeCount(div)).toEqual(3)
    })

    it('should end the preview when the form resets to the same value under the pointer', async () => {
      const { div } = mount()

      enter(div, 4)
      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(activeCount(div)).toEqual(2)
    })

    it('should show the preview again when the rating is enabled under a pointer that has not moved', () => {
      const { div, rating } = mount()

      enter(div, 3)
      rating.disable()

      expect(activeCount(div)).toEqual(2)

      rating.enable()

      expect(activeCount(div)).toEqual(4)
    })

    it('should paint what a change listener writes', () => {
      const { div, rating } = mount()

      div.addEventListener('change.coreui.rating', () => rating.setValue(1), { once: true })
      label(div, 3).click()

      expect(activeCount(div)).toEqual(1)
      expect(div.querySelector('.rating-item-input:checked').value).toEqual('1')
    })

    it('should report the end of a hover after the star under the pointer was cleared', () => {
      const { div, events } = mount({ allowClear: true })

      enter(div, 1)
      label(div, 1).click()

      expect(activeCount(div)).toEqual(0)

      leave(div, 1)

      expect(events).toEqual([['hover', 2], ['change', null], ['hover', null]])
    })

    it('should report numbers from a pick, a native form reset and a hover', async () => {
      const { div, events } = mount({ precision: 0.5 })

      enter(div, 2)
      label(div, 2).click()
      leave(div, 2)
      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(events).toEqual([['hover', 1.5], ['change', 1.5], ['hover', null], ['change', 2]])
    })

    it('should refuse a value that is not a number in reset() and keep the state', () => {
      const { div, rating } = mount()

      expect(() => rating.reset('3')).toThrowError(TypeError)
      expect(div.querySelector('.rating-item-input:checked').value).toEqual('2')
    })
  })

  describe('in a disabled fieldset', () => {
    it('should report no hover when the pointer crosses a rating locked from the start', () => {
      fixtureEl.innerHTML = '<fieldset disabled><div></div></fieldset>'
      const div = fixtureEl.querySelector('div')
      const hoverSpy = jasmine.createSpy('hover')
      const instance = new Rating(div, { value: 2 })
      const label = div.querySelectorAll('.rating-item-label')[3]

      div.addEventListener('hover.coreui.rating', hoverSpy)
      label.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
      label.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))

      expect(hoverSpy).not.toHaveBeenCalled()
      instance.dispose()
    })

    it('should disable its tooltip while the fieldset is disabled, from the start and on toggle', async () => {
      fixtureEl.innerHTML = '<fieldset disabled><div></div></fieldset>'
      const fieldset = fixtureEl.querySelector('fieldset')
      const instance = new Rating(fixtureEl.querySelector('div'), { tooltips: true, value: 2 })

      expect(instance._tooltip._isEnabled).toBeFalse()

      fieldset.disabled = false
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(instance._tooltip._isEnabled).toBeTrue()

      fieldset.disabled = true
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(instance._tooltip._isEnabled).toBeFalse()
      instance.dispose()
    })

    it('should leave the radios as they are when the fieldset changes', async () => {
      fixtureEl.innerHTML = '<fieldset><div></div></fieldset>'
      const fieldset = fixtureEl.querySelector('fieldset')
      const div = fixtureEl.querySelector('div')
      const instance = new Rating(div, { value: 2 })
      const radios = div.querySelectorAll('.rating-item-input')

      radios[3].checked = true
      fieldset.disabled = true
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(radios[3].checked).toBeTrue()
      instance.dispose()
    })

    const hover = (div, index, type = 'mouseover') => {
      div.querySelectorAll('.rating-item-label')[index].dispatchEvent(new MouseEvent(type, { bubbles: true }))
    }

    const activeCount = div => div.querySelectorAll('.rating-item-label.active').length

    it('should look disabled and show no hover preview when the fieldset is disabled at start', () => {
      fixtureEl.innerHTML = '<fieldset disabled><div></div></fieldset>'
      const div = fixtureEl.querySelector('div')
      const hoverSpy = jasmine.createSpy('hover')
      const instance = new Rating(div, { value: 2 })

      div.addEventListener('hover.coreui.rating', hoverSpy)
      hover(div, 3)

      expect(div).toHaveClass('disabled')
      expect(activeCount(div)).toEqual(2)
      expect(hoverSpy).not.toHaveBeenCalled()
      instance.dispose()
    })

    it('should drop the hover preview when the fieldset is disabled under the pointer, and report the end of the hover on leave', async () => {
      fixtureEl.innerHTML = '<fieldset><div></div></fieldset>'
      const fieldset = fixtureEl.querySelector('fieldset')
      const div = fixtureEl.querySelector('div')
      const values = []
      const instance = new Rating(div, { value: 2 })

      div.addEventListener('hover.coreui.rating', event => values.push(event.value))
      hover(div, 3)

      expect(activeCount(div)).toEqual(4)

      fieldset.disabled = true
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(div).toHaveClass('disabled')
      expect(activeCount(div)).toEqual(2)

      hover(div, 3, 'mouseout')
      fieldset.disabled = false
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(div).not.toHaveClass('disabled')
      expect(activeCount(div)).toEqual(2)
      expect(values).toEqual([4, null])
      instance.dispose()
    })
  })
})
