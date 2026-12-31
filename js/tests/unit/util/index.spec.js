import * as Util from '../../../src/util/index.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

describe('Util', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  describe('getUID', () => {
    it('should generate uid', () => {
      const uid = Util.getUID('bs')
      const uid2 = Util.getUID('bs')

      expect(uid).not.toEqual(uid2)
    })
  })

  describe('triggerTransitionEnd', () => {
    it('should trigger transitionend event', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div></div>'

        const el = fixtureEl.querySelector('div')
        const spy = spyOn(el, 'dispatchEvent').and.callThrough()

        el.addEventListener('transitionend', () => {
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        Util.triggerTransitionEnd(el)
      })
    })
  })

  describe('isElement', () => {
    it('should detect if the parameter is an element or not and return Boolean', () => {
      fixtureEl.innerHTML = [
        '<div id="foo" class="test"></div>',
        '<div id="bar" class="test"></div>'
      ].join('')

      const el = fixtureEl.querySelector('#foo')

      expect(Util.isElement(el)).toBeTrue()
      expect(Util.isElement({})).toBeFalse()
      expect(Util.isElement(fixtureEl.querySelectorAll('.test'))).toBeFalse()
    })

    it('should detect jQuery element', () => {
      fixtureEl.innerHTML = '<div></div>'

      const el = fixtureEl.querySelector('div')
      const fakejQuery = {
        0: el,
        jquery: 'foo'
      }

      expect(Util.isElement(fakejQuery)).toBeTrue()
    })
  })

  describe('getElement', () => {
    it('should try to parse element', () => {
      fixtureEl.innerHTML = [
        '<div id="foo" class="test"></div>',
        '<div id="bar" class="test"></div>'
      ].join('')

      const el = fixtureEl.querySelector('div')

      expect(Util.getElement(el)).toEqual(el)
      expect(Util.getElement('#foo')).toEqual(el)
      expect(Util.getElement('#fail')).toBeNull()
      expect(Util.getElement({})).toBeNull()
      expect(Util.getElement([])).toBeNull()
      expect(Util.getElement()).toBeNull()
      expect(Util.getElement(null)).toBeNull()
      expect(Util.getElement(fixtureEl.querySelectorAll('.test'))).toBeNull()

      const fakejQueryObject = {
        0: el,
        jquery: 'foo'
      }

      expect(Util.getElement(fakejQueryObject)).toEqual(el)
    })
  })

  describe('isVisible', () => {
    it('should return false if the element is not defined', () => {
      expect(Util.isVisible(null)).toBeFalse()
      expect(Util.isVisible(undefined)).toBeFalse()
    })

    it('should return false if the element provided is not a dom element', () => {
      expect(Util.isVisible({})).toBeFalse()
    })

    it('should return false if the element is not visible with display none', () => {
      fixtureEl.innerHTML = '<div style="display: none;"></div>'

      const div = fixtureEl.querySelector('div')

      expect(Util.isVisible(div)).toBeFalse()
    })

    it('should return false if the element is not visible with visibility hidden', () => {
      fixtureEl.innerHTML = '<div style="visibility: hidden;"></div>'

      const div = fixtureEl.querySelector('div')

      expect(Util.isVisible(div)).toBeFalse()
    })

    it('should return false if an ancestor element is display none', () => {
      fixtureEl.innerHTML = [
        '<div style="display: none;">',
        '  <div>',
        '    <div>',
        '      <div class="content"></div>',
        '    </div>',
        '  </div>',
        '</div>'
      ].join('')

      const div = fixtureEl.querySelector('.content')

      expect(Util.isVisible(div)).toBeFalse()
    })

    it('should return false if an ancestor element is visibility hidden', () => {
      fixtureEl.innerHTML = [
        '<div style="visibility: hidden;">',
        '  <div>',
        '    <div>',
        '      <div class="content"></div>',
        '    </div>',
        '  </div>',
        '</div>'
      ].join('')

      const div = fixtureEl.querySelector('.content')

      expect(Util.isVisible(div)).toBeFalse()
    })

    it('should return true if an ancestor element is visibility hidden, but reverted', () => {
      fixtureEl.innerHTML = [
        '<div style="visibility: hidden;">',
        '  <div style="visibility: visible;">',
        '    <div>',
        '      <div class="content"></div>',
        '    </div>',
        '  </div>',
        '</div>'
      ].join('')

      const div = fixtureEl.querySelector('.content')

      expect(Util.isVisible(div)).toBeTrue()
    })

    it('should return true if the element is visible', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div id="element"></div>',
        '</div>'
      ].join('')

      const div = fixtureEl.querySelector('#element')

      expect(Util.isVisible(div)).toBeTrue()
    })

    it('should return false if the element is hidden, but not via display or visibility', () => {
      fixtureEl.innerHTML = [
        '<details>',
        '  <div id="element"></div>',
        '</details>'
      ].join('')

      const div = fixtureEl.querySelector('#element')

      expect(Util.isVisible(div)).toBeFalse()
    })

    it('should return true if its a closed details element', () => {
      fixtureEl.innerHTML = '<details id="element"></details>'

      const div = fixtureEl.querySelector('#element')

      expect(Util.isVisible(div)).toBeTrue()
    })

    it('should return true if the element is visible inside an open details element', () => {
      fixtureEl.innerHTML = [
        '<details open>',
        '  <div id="element"></div>',
        '</details>'
      ].join('')

      const div = fixtureEl.querySelector('#element')

      expect(Util.isVisible(div)).toBeTrue()
    })

    it('should return true if the element is a visible summary in a closed details element', () => {
      fixtureEl.innerHTML = [
        '<details>',
        '  <summary id="element-1">',
        '    <span id="element-2"></span>',
        '  </summary>',
        '</details>'
      ].join('')

      const element1 = fixtureEl.querySelector('#element-1')
      const element2 = fixtureEl.querySelector('#element-2')

      expect(Util.isVisible(element1)).toBeTrue()
      expect(Util.isVisible(element2)).toBeTrue()
    })

    it('should return false for a summary of a closed details inside another closed details', () => {
      fixtureEl.innerHTML = [
        '<details>',
        '  <summary>Outer</summary>',
        '  <div>',
        '    <details id="inner">',
        '      <summary id="summary"><button type="button" id="button">Inner</button></summary>',
        '    </details>',
        '  </div>',
        '</details>'
      ].join('')

      expect(Util.isVisible(fixtureEl.querySelector('#summary'))).toBeFalse()
      expect(Util.isVisible(fixtureEl.querySelector('#button'))).toBeFalse()
      expect(Util.isVisible(fixtureEl.querySelector('#inner'))).toBeFalse()
    })

    it('should return false for a details that is a direct child of a closed details', () => {
      fixtureEl.innerHTML = '<details><summary>Outer</summary><details><summary id="summary">Inner</summary></details></details>'

      expect(Util.isVisible(fixtureEl.querySelector('#summary'))).toBeFalse()
    })

    it('should return false for a second summary of a closed details', () => {
      fixtureEl.innerHTML = '<details><summary>First</summary><summary id="element">Second</summary></details>'

      expect(Util.isVisible(fixtureEl.querySelector('#element'))).toBeFalse()
    })

    it('should return false for the content of a details closing with its content still rendered', () => {
      fixtureEl.innerHTML = [
        '<style>.rendered::details-content { content-visibility: visible; }</style>',
        '<details class="rendered">',
        '  <summary id="summary">Section</summary>',
        '  <summary id="second">Second</summary>',
        '  <button type="button" id="element">Inside</button>',
        '</details>'
      ].join('')

      const element = fixtureEl.querySelector('#element')
      const second = fixtureEl.querySelector('#second')

      expect(element.checkVisibility()).toBeTrue()
      expect(second.checkVisibility()).toBeTrue()
      expect(Util.isVisible(element)).toBeFalse()
      expect(Util.isVisible(second)).toBeFalse()
      expect(Util.isVisible(fixtureEl.querySelector('#summary'))).toBeTrue()
    })

    it('should return false for content skipped by content-visibility', () => {
      fixtureEl.innerHTML = '<div style="content-visibility: hidden;"><button type="button" id="element">Inside</button></div>'

      expect(Util.isVisible(fixtureEl.querySelector('#element'))).toBeFalse()
    })

    it('should return false for content hidden until found', () => {
      fixtureEl.innerHTML = '<div hidden="until-found"><a href="#" id="element">Inside</a></div>'

      expect(Util.isVisible(fixtureEl.querySelector('#element'))).toBeFalse()
    })
  })

  describe('isDisabled', () => {
    it('should return true if the element is not defined', () => {
      expect(Util.isDisabled(null)).toBeTrue()
      expect(Util.isDisabled(undefined)).toBeTrue()
      expect(Util.isDisabled()).toBeTrue()
    })

    it('should return true if the element provided is not a dom element', () => {
      expect(Util.isDisabled({})).toBeTrue()
      expect(Util.isDisabled('test')).toBeTrue()
    })

    it('should return true if the element has disabled attribute', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div id="element" disabled="disabled"></div>',
        '  <div id="element1" disabled="true"></div>',
        '  <div id="element2" disabled></div>',
        '</div>'
      ].join('')

      const div = fixtureEl.querySelector('#element')
      const div1 = fixtureEl.querySelector('#element1')
      const div2 = fixtureEl.querySelector('#element2')

      expect(Util.isDisabled(div)).toBeTrue()
      expect(Util.isDisabled(div1)).toBeTrue()
      expect(Util.isDisabled(div2)).toBeTrue()
    })

    it('should return false if the element has disabled attribute with "false" value, or doesn\'t have attribute', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div id="element" disabled="false"></div>',
        '  <div id="element1" ></div>',
        '</div>'
      ].join('')

      const div = fixtureEl.querySelector('#element')
      const div1 = fixtureEl.querySelector('#element1')

      expect(Util.isDisabled(div)).toBeFalse()
      expect(Util.isDisabled(div1)).toBeFalse()
    })

    it('should return false if the element is not disabled ', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <button id="button"></button>',
        '  <select id="select"></select>',
        '  <select id="input"></select>',
        '</div>'
      ].join('')

      const el = selector => fixtureEl.querySelector(selector)

      expect(Util.isDisabled(el('#button'))).toBeFalse()
      expect(Util.isDisabled(el('#select'))).toBeFalse()
      expect(Util.isDisabled(el('#input'))).toBeFalse()
    })

    it('should return true if the element has disabled attribute', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <input id="input" disabled="disabled">',
        '  <input id="input1" disabled="disabled">',
        '  <button id="button" disabled="true"></button>',
        '  <button id="button1" disabled="disabled"></button>',
        '  <button id="button2" disabled></button>',
        '  <select id="select" disabled></select>',
        '  <select id="input" disabled></select>',
        '</div>'
      ].join('')

      const el = selector => fixtureEl.querySelector(selector)

      expect(Util.isDisabled(el('#input'))).toBeTrue()
      expect(Util.isDisabled(el('#input1'))).toBeTrue()
      expect(Util.isDisabled(el('#button'))).toBeTrue()
      expect(Util.isDisabled(el('#button1'))).toBeTrue()
      expect(Util.isDisabled(el('#button2'))).toBeTrue()
      expect(Util.isDisabled(el('#input'))).toBeTrue()
    })

    it('should return true if the element has class "disabled"', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div id="element" class="disabled"></div>',
        '</div>'
      ].join('')

      const div = fixtureEl.querySelector('#element')

      expect(Util.isDisabled(div)).toBeTrue()
    })

    it('should return true if the element has class "disabled" but disabled attribute is false', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <input id="input" class="disabled" disabled="false">',
        '</div>'
      ].join('')

      const div = fixtureEl.querySelector('#input')

      expect(Util.isDisabled(div)).toBeTrue()
    })
  })

  describe('findShadowRoot', () => {
    it('should return null if shadow dom is not available', () => {
      // Only for newer browsers
      if (!document.documentElement.attachShadow) {
        expect().nothing()
        return
      }

      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      spyOn(document.documentElement, 'attachShadow').and.returnValue(null)

      expect(Util.findShadowRoot(div)).toBeNull()
    })

    it('should return null when we do not find a shadow root', () => {
      // Only for newer browsers
      if (!document.documentElement.attachShadow) {
        expect().nothing()
        return
      }

      spyOn(document, 'getRootNode').and.returnValue(undefined)

      expect(Util.findShadowRoot(document)).toBeNull()
    })

    it('should return the shadow root when found', () => {
      // Only for newer browsers
      if (!document.documentElement.attachShadow) {
        expect().nothing()
        return
      }

      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const shadowRoot = div.attachShadow({
        mode: 'open'
      })

      expect(Util.findShadowRoot(shadowRoot)).toEqual(shadowRoot)

      shadowRoot.innerHTML = '<button>Shadow Button</button>'

      expect(Util.findShadowRoot(shadowRoot.firstChild)).toEqual(shadowRoot)
    })
  })

  describe('noop', () => {
    it('should be a function', () => {
      expect(Util.noop).toEqual(jasmine.any(Function))
    })
  })

  describe('reflow', () => {
    it('should return element offset height to force the reflow', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const spy = spyOnProperty(div, 'offsetHeight')
      Util.reflow(div)
      expect(spy).toHaveBeenCalled()
    })
  })

  describe('getjQuery', () => {
    const fakejQuery = { trigger() {} }

    beforeEach(() => {
      Object.defineProperty(window, 'jQuery', {
        value: fakejQuery,
        writable: true
      })
    })

    afterEach(() => {
      window.jQuery = undefined
    })

    it('should return jQuery object when present', () => {
      expect(Util.getjQuery()).toEqual(fakejQuery)
    })

    it('should not return jQuery object when present if data-coreui-no-jquery', () => {
      document.body.setAttribute('data-coreui-no-jquery', '')

      expect(window.jQuery).toEqual(fakejQuery)
      expect(Util.getjQuery()).toBeNull()

      document.body.removeAttribute('data-coreui-no-jquery')
    })

    it('should not return jQuery if not present', () => {
      window.jQuery = undefined
      expect(Util.getjQuery()).toBeNull()
    })
  })

  describe('isRTL', () => {
    it('should read the direction of the element, not of the document', () => {
      fixtureEl.innerHTML = '<div dir="rtl"><span id="inside"></span></div><span id="outside"></span>'

      expect(Util.isRTL(fixtureEl.querySelector('#inside'))).toBeTrue()
      expect(Util.isRTL(fixtureEl.querySelector('#outside'))).toBeFalse()
    })

    it('should leave an element that sets its own direction out of an RTL subtree', () => {
      document.documentElement.dir = 'rtl'
      fixtureEl.innerHTML = '<div dir="ltr"><span id="island"></span></div>'

      expect(Util.isRTL(fixtureEl.querySelector('#island'))).toBeFalse()

      document.documentElement.dir = ''
    })

    it('should fall back to the document when given nothing', () => {
      document.documentElement.dir = 'rtl'
      expect(Util.isRTL()).toBeTrue()

      document.documentElement.dir = ''
      expect(Util.isRTL()).toBeFalse()
    })

    it('should answer the same for a detached element as for a connected one', () => {
      const cases = [
        ['<div dir="auto">مرحبا<span data-probe></span></div>', true],
        ['<div dir="rtl"><div dir="auto">hello<span data-probe></span></div></div>', false]
      ]

      for (const [markup, expected] of cases) {
        const detached = document.createElement('div')
        detached.innerHTML = markup

        expect(Util.isRTL(detached.querySelector('[data-probe]'))).toEqual(expected)

        fixtureEl.append(detached)

        expect(Util.isRTL(detached.querySelector('[data-probe]'))).toEqual(expected)
      }
    })

    it('should answer for the document when a detached element declares nothing', () => {
      document.documentElement.dir = 'rtl'

      expect(Util.isRTL(document.createElement('div'))).toBeTrue()

      document.documentElement.dir = ''
    })

    it('should answer for an element that is not in the document yet', () => {
      const detached = document.createElement('div')
      detached.dir = 'rtl'
      detached.innerHTML = '<span></span>'

      expect(Util.isRTL(detached.firstElementChild)).toBeTrue()
    })

    it('should resolve dir=auto from the content it has at the time', () => {
      fixtureEl.innerHTML = '<div dir="auto">مرحبا<span id="arabic"></span></div><div dir="auto">hello<span id="latin"></span></div>'

      expect(Util.isRTL(fixtureEl.querySelector('#arabic'))).toBeTrue()
      expect(Util.isRTL(fixtureEl.querySelector('#latin'))).toBeFalse()
    })

    it('should follow a direction set from CSS, which is what the layout follows', () => {
      fixtureEl.innerHTML = '<div style="direction: rtl"><span id="styled"></span></div>'

      expect(Util.isRTL(fixtureEl.querySelector('#styled'))).toBeTrue()

      const detached = document.createElement('div')
      detached.style.direction = 'rtl'
      detached.innerHTML = '<span></span>'

      expect(Util.isRTL(detached.firstElementChild)).toBeFalse()
    })
  })

  describe('onDOMContentLoaded', () => {
    it('should execute callbacks when DOMContentLoaded is fired and should not add more than one listener', () => {
      const spy = jasmine.createSpy()
      const spy2 = jasmine.createSpy()

      const spyAdd = spyOn(document, 'addEventListener').and.callThrough()
      spyOnProperty(document, 'readyState').and.returnValue('loading')

      Util.onDOMContentLoaded(spy)
      Util.onDOMContentLoaded(spy2)

      document.dispatchEvent(new Event('DOMContentLoaded', {
        bubbles: true,
        cancelable: true
      }))

      expect(spy).toHaveBeenCalled()
      expect(spy2).toHaveBeenCalled()
      expect(spyAdd).toHaveBeenCalledTimes(1)
    })

    it('should execute callback if readyState is not "loading"', () => {
      const spy = jasmine.createSpy()
      Util.onDOMContentLoaded(spy)
      expect(spy).toHaveBeenCalled()
    })
  })

  describe('defineJQueryPlugin', () => {
    const fakejQuery = { fn: {} }

    beforeEach(() => {
      Object.defineProperty(window, 'jQuery', {
        value: fakejQuery,
        writable: true
      })
    })

    afterEach(() => {
      window.jQuery = undefined
    })

    it('should define a plugin on the jQuery instance', () => {
      const pluginMock = Util.noop
      pluginMock.NAME = 'test'
      pluginMock.jQueryInterface = Util.noop

      Util.defineJQueryPlugin(pluginMock)
      expect(fakejQuery.fn.test).toEqual(pluginMock.jQueryInterface)
      expect(fakejQuery.fn.test.Constructor).toEqual(pluginMock)
      expect(fakejQuery.fn.test.noConflict).toEqual(jasmine.any(Function))
    })

    describe('jQueryInterface', () => {
      const el = document.createElement('div')
      const collection = {
        each(callback) {
          callback.call(el)
          return collection
        }
      }

      const component = () => {
        const show = jasmine.createSpy('show')
        return { NAME: 'test', getOrCreateInstance: () => ({ show }), show }
      }

      it('should pass the arguments that follow the method name and return the collection', () => {
        const Component = component()
        Util.defineJQueryPlugin(Component)

        expect(fakejQuery.fn.test).toBe(Component.jQueryInterface)
        expect(Component.jQueryInterface.call(collection, 'show', 'x', 2)).toBe(collection)
        expect(Component.show).toHaveBeenCalledWith('x', 2)
      })

      it('should pass the arguments the component asks for', () => {
        const Component = component()
        Util.defineJQueryPlugin(Component, element => [element])
        Component.jQueryInterface.call(collection, 'show', 'x')

        expect(Component.show).toHaveBeenCalledWith(el)
      })

      it('should keep the one the component defines', () => {
        const Component = component()
        const own = () => {}
        Component.jQueryInterface = own
        Util.defineJQueryPlugin(Component)

        expect(Component.jQueryInterface).toBe(own)
      })

      it('should not reuse the one of the parent component', () => {
        const Parent = component()
        const show = jasmine.createSpy('show')
        const Child = Object.create(Parent, { getOrCreateInstance: { value: () => ({ show }) } })

        Util.defineJQueryPlugin(Parent)
        Util.defineJQueryPlugin(Child)
        Child.jQueryInterface.call(collection, 'show')

        expect(show).toHaveBeenCalled()
        expect(Parent.show).not.toHaveBeenCalled()
      })
    })
  })

  describe('jQueryDispatch', () => {
    const collection = elements => ({
      each(callback) {
        for (const element of elements) {
          callback.call(element)
        }

        return collection
      }
    })

    const component = () => {
      const instance = { show: jasmine.createSpy('show'), _private: jasmine.createSpy('_private') }
      return {
        instance,
        getOrCreateInstance: jasmine.createSpy('getOrCreateInstance').and.returnValue(instance)
      }
    }

    it('should create or reuse the instance and stop there for a config object', () => {
      const Component = component()
      const el = document.createElement('div')

      Util.jQueryDispatch(collection([el]), Component, { a: 1 })

      expect(Component.getOrCreateInstance).toHaveBeenCalledWith(el, { a: 1 })
      expect(Component.instance.show).not.toHaveBeenCalled()
    })

    it('should call a public method by name with the given arguments', () => {
      const Component = component()
      const el = document.createElement('div')

      Util.jQueryDispatch(collection([el]), Component, 'show', ['x'])
      Util.jQueryDispatch(collection([el]), Component, 'show', element => [element])

      expect(Component.instance.show).toHaveBeenCalledWith('x')
      expect(Component.instance.show).toHaveBeenCalledWith(el)
    })

    it('should throw on an unknown, private or constructor name', () => {
      const Component = component()
      const el = document.createElement('div')

      for (const name of ['missing', '_private', 'constructor']) {
        expect(() => Util.jQueryDispatch(collection([el]), Component, name)).toThrowError(TypeError, `No method named "${name}"`)
      }

      expect(Component.instance._private).not.toHaveBeenCalled()
    })
  })

  describe('execute', () => {
    it('should execute if arg is function', () => {
      const spy = jasmine.createSpy('spy')
      Util.execute(spy)
      expect(spy).toHaveBeenCalled()
    })

    it('should execute if arg is function & return the result', () => {
      const functionFoo = (num1, num2 = 10) => num1 + num2
      const resultFoo = Util.execute(functionFoo, [undefined, 4, 5])
      expect(resultFoo).toBe(9)

      const resultFoo1 = Util.execute(functionFoo, [undefined, 4])
      expect(resultFoo1).toBe(14)

      const functionBar = () => 'foo'
      const resultBar = Util.execute(functionBar)
      expect(resultBar).toBe('foo')
    })

    it('should not execute if arg is not function & return default argument', () => {
      const foo = 'bar'
      expect(Util.execute(foo)).toBe('bar')
      expect(Util.execute(foo, [], 4)).toBe(4)
    })
  })

  describe('isForwardKey', () => {
    it('should point down and toward the end of the line to the next item', () => {
      expect(Util.isForwardKey('ArrowDown', false)).toBeTrue()
      expect(Util.isForwardKey('ArrowDown', true)).toBeTrue()
      expect(Util.isForwardKey('ArrowRight', false)).toBeTrue()
      expect(Util.isForwardKey('ArrowLeft', true)).toBeTrue()
    })

    it('should point up, toward the start of the line and any other key back', () => {
      expect(Util.isForwardKey('ArrowUp', false)).toBeFalse()
      expect(Util.isForwardKey('ArrowUp', true)).toBeFalse()
      expect(Util.isForwardKey('ArrowLeft', false)).toBeFalse()
      expect(Util.isForwardKey('ArrowRight', true)).toBeFalse()
      expect(Util.isForwardKey('Home', false)).toBeFalse()
    })
  })

  describe('getNextActiveElement', () => {
    it('should return first element if active not exists or not given and shouldGetNext is either true, or false with cycling being disabled', () => {
      const array = ['a', 'b', 'c', 'd']

      expect(Util.getNextActiveElement(array, '', true, true)).toEqual('a')
      expect(Util.getNextActiveElement(array, 'g', true, true)).toEqual('a')
      expect(Util.getNextActiveElement(array, '', true, false)).toEqual('a')
      expect(Util.getNextActiveElement(array, 'g', true, false)).toEqual('a')
      expect(Util.getNextActiveElement(array, '', false, false)).toEqual('a')
      expect(Util.getNextActiveElement(array, 'g', false, false)).toEqual('a')
    })

    it('should return last element if active not exists or not given and shouldGetNext is false but cycling is enabled', () => {
      const array = ['a', 'b', 'c', 'd']

      expect(Util.getNextActiveElement(array, '', false, true)).toEqual('d')
      expect(Util.getNextActiveElement(array, 'g', false, true)).toEqual('d')
    })

    it('should return next element or same if is last', () => {
      const array = ['a', 'b', 'c', 'd']

      expect(Util.getNextActiveElement(array, 'a', true, true)).toEqual('b')
      expect(Util.getNextActiveElement(array, 'b', true, true)).toEqual('c')
      expect(Util.getNextActiveElement(array, 'd', true, false)).toEqual('d')
    })

    it('should return next element or first, if is last and "isCycleAllowed = true"', () => {
      const array = ['a', 'b', 'c', 'd']

      expect(Util.getNextActiveElement(array, 'c', true, true)).toEqual('d')
      expect(Util.getNextActiveElement(array, 'd', true, true)).toEqual('a')
    })

    it('should return previous element or same if is first', () => {
      const array = ['a', 'b', 'c', 'd']

      expect(Util.getNextActiveElement(array, 'b', false, true)).toEqual('a')
      expect(Util.getNextActiveElement(array, 'd', false, true)).toEqual('c')
      expect(Util.getNextActiveElement(array, 'a', false, false)).toEqual('a')
    })

    it('should return next element or first, if is last and "isCycleAllowed = true"', () => {
      const array = ['a', 'b', 'c', 'd']

      expect(Util.getNextActiveElement(array, 'd', false, true)).toEqual('c')
      expect(Util.getNextActiveElement(array, 'a', false, true)).toEqual('d')
    })
  })

  describe('splitIds', () => {
    it('should split an id reference list into its ids, without empty entries', () => {
      expect(Util.splitIds('  hint   feedback ')).toEqual(['hint', 'feedback'])
      expect(Util.splitIds('')).toEqual([])
      expect(Util.splitIds(null)).toEqual([])
    })
  })

  describe('joinIds', () => {
    it('should join id lists in their order, without empty entries and repeated ids', () => {
      expect(Util.joinIds(' hint  feedback ', ['feedback', 'error', ''], 'hint error')).toBe('hint feedback error')
      expect(Util.joinIds('hint', ['hint feedback', ' error'])).toBe('hint feedback error')
    })

    it('should skip lists that are not given', () => {
      expect(Util.joinIds(null, undefined, false, '', [], 'hint')).toBe('hint')
      expect(Util.joinIds(null, false)).toBe('')
    })
  })

  describe('writeOwnIds', () => {
    it('should append the ids it gives after the ones already there and return the ones it wrote', () => {
      const element = document.createElement('div')
      element.setAttribute('aria-describedby', 'hint feedback')

      expect(Util.writeOwnIds(element, 'aria-describedby', ['feedback', 'error', 'error'])).toEqual(['error'])
      expect(element.getAttribute('aria-describedby')).toBe('hint feedback error')
    })

    it('should keep an id it gives again in its place', () => {
      const element = document.createElement('div')
      element.setAttribute('aria-describedby', 'hint error late')

      expect(Util.writeOwnIds(element, 'aria-describedby', ['error'], ['error'])).toEqual(['error'])
      expect(element.getAttribute('aria-describedby')).toBe('hint error late')
    })

    it('should write its ids in the order it gives them, where the first of them stood', () => {
      const element = document.createElement('div')
      element.setAttribute('aria-describedby', 'hint second late')

      expect(Util.writeOwnIds(element, 'aria-describedby', ['first', 'second'], ['second'])).toEqual(['first', 'second'])
      expect(element.getAttribute('aria-describedby')).toBe('hint first second late')
    })

    it('should own again an id it wrote that someone took out, and take it back later', () => {
      const element = document.createElement('div')
      element.setAttribute('aria-describedby', 'hint')

      expect(Util.writeOwnIds(element, 'aria-describedby', ['error'], ['error'])).toEqual(['error'])
      expect(element.getAttribute('aria-describedby')).toBe('hint error')

      Util.writeOwnIds(element, 'aria-describedby', [], ['error'])

      expect(element.getAttribute('aria-describedby')).toBe('hint')
    })

    it('should list an id someone else repeats once', () => {
      const element = document.createElement('div')
      element.setAttribute('aria-describedby', 'hint hint')

      Util.writeOwnIds(element, 'aria-describedby', ['error'])

      expect(element.getAttribute('aria-describedby')).toBe('hint error')
    })

    it('should take back only the ids it wrote and remove the attribute when none is left', () => {
      const element = document.createElement('div')
      element.setAttribute('aria-describedby', 'hint error')

      expect(Util.writeOwnIds(element, 'aria-describedby', [], ['error'])).toEqual([])
      expect(element.getAttribute('aria-describedby')).toBe('hint')

      element.setAttribute('aria-describedby', 'error')
      Util.writeOwnIds(element, 'aria-describedby', [], ['error'])

      expect(element.hasAttribute('aria-describedby')).toBeFalse()
    })
  })

  describe('writeAttribute', () => {
    it('should set the value, remove the attribute for null and leave an equal value untouched', () => {
      fixtureEl.innerHTML = '<div aria-describedby="hint"></div>'
      const div = fixtureEl.querySelector('div')
      const setAttribute = spyOn(div, 'setAttribute').and.callThrough()
      const removeAttribute = spyOn(div, 'removeAttribute').and.callThrough()

      Util.writeAttribute(div, 'aria-describedby', 'hint')
      Util.writeAttribute(div, 'aria-invalid', null)

      expect(setAttribute).not.toHaveBeenCalled()
      expect(removeAttribute).not.toHaveBeenCalled()

      Util.writeAttribute(div, 'aria-invalid', 'true')
      Util.writeAttribute(div, 'aria-describedby', null)

      expect(div.getAttribute('aria-invalid')).toEqual('true')
      expect(div.hasAttribute('aria-describedby')).toBeFalse()
    })
  })
})
