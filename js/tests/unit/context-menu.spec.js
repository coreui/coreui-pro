import ContextMenu from '../../src/context-menu.js'
import EventHandler from '../../src/dom/event-handler.js'
import Menu from '../../src/menu.js'
import {
  clearFixture, createEvent, getFixture, jQueryMock
} from '../helpers/fixture.js'

describe('ContextMenu', () => {
  let fixtureEl

  const markup = (attributes = '') => [
    '<div>',
    `  <div class="area" tabindex="0" data-coreui-toggle="context-menu" ${attributes}>Right click here</div>`,
    '  <div class="menu">',
    '    <a class="menu-item" href="#">Item 1</a>',
    '    <a class="menu-item" href="#">Item 2</a>',
    '  </div>',
    '</div>'
  ].join('')

  const rightClick = (element, x = 120, y = 80) => {
    const event = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: x,
      clientY: y
    })
    element.dispatchEvent(event)
    return event
  }

  const whenShown = (trigger, callback) => new Promise(resolve => {
    trigger.addEventListener('shown.coreui.context-menu', () => {
      setTimeout(() => {
        callback()
        resolve()
      }, 20)
    })
  })

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    for (const instance of Menu._openInstances) {
      instance.dispose()
    }

    clearFixture()
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(ContextMenu.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('Default', () => {
    it('should return plugin default config', () => {
      expect(ContextMenu.Default).toEqual(jasmine.any(Object))
      expect(ContextMenu.Default.reference).toEqual('pointer')
      expect(ContextMenu.Default.strategy).toEqual('fixed')
    })
  })

  describe('DefaultType', () => {
    it('should return plugin default type config', () => {
      expect(ContextMenu.DefaultType).toEqual(jasmine.any(Object))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(ContextMenu.DATA_KEY).toEqual('coreui.context-menu')
    })
  })

  describe('constructor', () => {
    it('should take care of element either passed as a CSS selector or DOM element', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const bySelector = new ContextMenu('[data-coreui-toggle="context-menu"]')
      expect(bySelector._element).toEqual(area)

      const byElement = new ContextMenu(area)
      expect(byElement._element).toEqual(area)
    })

    it('should make the menu focusable by script only when it opens, whatever tabindex the markup gives', () => {
      fixtureEl.innerHTML = markup().replace('class="menu"', 'class="menu" tabindex="0"')

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      const contextMenu = new ContextMenu(area)
      expect(menu.getAttribute('tabindex')).toEqual('0')

      contextMenu.show()
      expect(menu.getAttribute('tabindex')).toEqual('-1')
    })

    it('should resolve the menu from data-coreui-target', () => {
      fixtureEl.innerHTML = [
        '<div class="area" data-coreui-toggle="context-menu" data-coreui-target="#sharedMenu">Right click here</div>',
        '<div class="menu" id="sharedMenu">',
        '  <a class="menu-item" href="#">Item</a>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('#sharedMenu')
      const contextMenu = new ContextMenu(area)

      expect(contextMenu._menu).toEqual(menu)
    })

    it('should prefer the menu option over data-coreui-target', () => {
      fixtureEl.innerHTML = [
        '<div class="area" data-coreui-toggle="context-menu" data-coreui-target="#sharedMenu">Right click here</div>',
        '<div class="menu" id="sharedMenu"></div>',
        '<div class="menu" id="otherMenu"></div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const other = fixtureEl.querySelector('#otherMenu')
      const contextMenu = new ContextMenu(area, { menu: other })

      expect(contextMenu._menu).toEqual(other)
    })

    it('should not throw when no menu is present', () => {
      fixtureEl.innerHTML = '<div data-coreui-toggle="context-menu"></div>'

      const area = fixtureEl.querySelector('div')

      expect(() => new ContextMenu(area)).not.toThrow()
    })
  })

  describe('show', () => {
    it('should show the menu at the given point', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const contextMenu = new ContextMenu(area)
      let showEventTriggered = false

      area.addEventListener('show.coreui.context-menu', event => {
        showEventTriggered = true
        expect(event.relatedTarget).toEqual(area)
      })

      const done = whenShown(area, () => {
        expect(showEventTriggered).toBeTrue()
        expect(menu).toHaveClass('show')
        expect(area).not.toHaveClass('show')
        expect(area.hasAttribute('aria-expanded')).toBeFalse()
        expect(menu.style.position).toEqual('fixed')
        expect(Number.parseFloat(menu.style.left)).toBeCloseTo(120, 0)
        expect(Number.parseFloat(menu.style.top)).toBeCloseTo(82, 0)
        expect(menu.getAttribute('data-coreui-placement')).toEqual('bottom-start')
        expect(document.activeElement).toEqual(menu)
      })

      contextMenu.show({ x: 120, y: 80 })
      return done
    })

    it('should anchor to the element when no point is given', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const contextMenu = new ContextMenu(area)

      const done = whenShown(area, () => {
        expect(contextMenu._getReferenceElement()).toEqual(area)
      })

      contextMenu.show()
      return done
    })

    it('should honor the reference option', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const contextMenu = new ContextMenu(area, { reference: 'toggle' })

      const done = whenShown(area, () => {
        expect(contextMenu._getReferenceElement()).toEqual(area)
      })

      contextMenu.show({ x: 10, y: 10 })
      return done
    })

    it('should name the component when the reference object has no getBoundingClientRect', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')

      expect(() => new ContextMenu(area, { reference: {} })).toThrowError(TypeError, 'CONTEXT-MENU: Option "reference" provided type "object" without a required "getBoundingClientRect" method.')
    })

    it('should not show if the element is disabled', () => {
      fixtureEl.innerHTML = markup('class="area disabled"').replace('class="area" ', '')

      const area = fixtureEl.querySelector('[data-coreui-toggle="context-menu"]')
      const menu = fixtureEl.querySelector('.menu')
      const contextMenu = new ContextMenu(area)
      const spy = spyOn(contextMenu, '_createFloating')

      contextMenu.show({ x: 1, y: 1 })

      expect(menu).not.toHaveClass('show')
      expect(spy).not.toHaveBeenCalled()
    })

    it('should not show if already shown', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const contextMenu = new ContextMenu(area)

      const done = whenShown(area, () => {
        const spy = spyOn(contextMenu, '_createFloating')
        contextMenu.show({ x: 1, y: 1 })
        expect(spy).not.toHaveBeenCalled()
      })

      contextMenu.show({ x: 1, y: 1 })
      return done
    })

    it('should keep the point when shown again while open', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const contextMenu = new ContextMenu(area)

      const done = whenShown(area, () => {
        contextMenu.show({ x: 5, y: 5 })
        expect(contextMenu._point).toEqual({ x: 120, y: 80 })
      })

      contextMenu.show({ x: 120, y: 80 })
      return done
    })

    it('should not show if the show event is prevented', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const contextMenu = new ContextMenu(area)

      area.addEventListener('show.coreui.context-menu', event => {
        event.preventDefault()
      })

      contextMenu.show({ x: 1, y: 1 })

      expect(menu).not.toHaveClass('show')
      expect(Menu._openInstances.has(contextMenu)).toBeFalse()
    })
  })

  describe('hide', () => {
    it('should leave the instance that shares the panel open when the other area does not open', () => {
      fixtureEl.innerHTML = [
        '<div class="area" id="a1" data-coreui-toggle="context-menu" data-coreui-target="#shared">A1</div>',
        '<div class="area" id="a2" data-coreui-toggle="context-menu" data-coreui-target="#shared">A2</div>',
        '<div class="menu" id="shared"><a class="menu-item" href="#">Item</a></div>'
      ].join('')

      const first = ContextMenu.getOrCreateInstance(fixtureEl.querySelector('#a1'))
      fixtureEl.querySelector('#a2').addEventListener('show.coreui.context-menu', event => event.preventDefault())
      rightClick(fixtureEl.querySelector('#a1'))
      rightClick(fixtureEl.querySelector('#a2'))

      expect(first._isShown()).toBeTrue()
    })

    it('should close the instance whose area shares the panel when another area opens it, even one that stays open on clicks', () => {
      fixtureEl.innerHTML = [
        '<div class="area" id="a1" data-coreui-toggle="context-menu" data-coreui-target="#shared" data-coreui-auto-close="inside">A1</div>',
        '<div class="area" id="a2" data-coreui-toggle="context-menu" data-coreui-target="#shared">A2</div>',
        '<div class="menu" id="shared"><a class="menu-item" href="#">Item</a></div>'
      ].join('')

      const first = ContextMenu.getOrCreateInstance(fixtureEl.querySelector('#a1'))
      const second = ContextMenu.getOrCreateInstance(fixtureEl.querySelector('#a2'))
      rightClick(fixtureEl.querySelector('#a1'))
      rightClick(fixtureEl.querySelector('#a2'))

      expect(first._isShown()).toBeFalse()
      expect(second._isShown()).toBeTrue()

      second.hide()
      const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true })
      document.body.dispatchEvent(wheel)

      expect(wheel.defaultPrevented).toBeFalse()
    })

    it('should focus the menu and return the focus to the element without scrolling', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const contextMenu = new ContextMenu(area)
      const menuFocus = spyOn(menu, 'focus').and.callThrough()
      const areaFocus = spyOn(area, 'focus').and.callThrough()

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => {
          expect(areaFocus.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ preventScroll: true }))
          resolve()
        })
      })

      whenShown(area, () => {
        expect(menuFocus).toHaveBeenCalledWith({ preventScroll: true })
        contextMenu.hide()
      })

      contextMenu.show({ x: 5, y: 5 })
      return done
    })

    it('should hide the menu and return focus to the element', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const contextMenu = new ContextMenu(area)
      let hideEventTriggered = false

      area.addEventListener('hide.coreui.context-menu', () => {
        hideEventTriggered = true
      })

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', event => {
          expect(hideEventTriggered).toBeTrue()
          expect(event.relatedTarget).toEqual(area)
          expect(menu).not.toHaveClass('show')
          expect(menu.hasAttribute('data-coreui-placement')).toBeTrue()
          expect(document.activeElement).toEqual(area)
          expect(contextMenu._point).toBeNull()
          resolve()
        })
      })

      whenShown(area, () => {
        expect(document.activeElement).toEqual(menu)
        contextMenu.hide()
      })

      contextMenu.show({ x: 5, y: 5 })
      return done
    })

    it('should not return focus to the element when a right-click elsewhere closes the menu', () => {
      fixtureEl.innerHTML = `${markup()}<p id="elsewhere">elsewhere</p>`

      const area = fixtureEl.querySelector('.area')
      const contextMenu = new ContextMenu(area)

      const done = whenShown(area, () => {
        const focusSpy = spyOn(area, 'focus')
        fixtureEl.querySelector('#elsewhere').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))

        expect(contextMenu._isShown()).toBeFalse()
        expect(focusSpy).not.toHaveBeenCalled()
      })

      contextMenu.show({ x: 5, y: 5 })
      return done
    })

    it('should return focus to the element when the menu lives in a shadow root', async () => {
      fixtureEl.innerHTML = '<div></div>'

      const shadowRoot = fixtureEl.querySelector('div').attachShadow({ mode: 'open' })
      shadowRoot.innerHTML = markup()

      const area = shadowRoot.querySelector('.area')
      const menu = shadowRoot.querySelector('.menu')
      const contextMenu = new ContextMenu(area)

      const shown = whenShown(area, () => {
        expect(shadowRoot.activeElement).toEqual(menu)
        contextMenu.hide()
      })

      contextMenu.show({ x: 5, y: 5 })
      await shown

      expect(shadowRoot.activeElement).toEqual(area)
    })

    it('should leave focus alone when it was outside the menu', () => {
      fixtureEl.innerHTML = `${markup()}<button id="other">Other</button>`

      const area = fixtureEl.querySelector('.area')
      const other = fixtureEl.querySelector('#other')
      const contextMenu = new ContextMenu(area)

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => {
          expect(document.activeElement).toEqual(other)
          resolve()
        })
      })

      whenShown(area, () => {
        other.focus()
        contextMenu.hide()
      })

      contextMenu.show({ x: 5, y: 5 })
      return done
    })

    it('should not hide if the hide event is prevented', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const contextMenu = new ContextMenu(area)

      area.addEventListener('hide.coreui.context-menu', event => {
        event.preventDefault()
      })

      const done = whenShown(area, () => {
        contextMenu.hide()
        expect(menu).toHaveClass('show')
        expect(Menu._openInstances.has(contextMenu)).toBeTrue()
      })

      contextMenu.show({ x: 5, y: 5 })
      return done
    })

    it('should not hide if not shown', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const contextMenu = new ContextMenu(area)
      const spy = spyOn(contextMenu, '_completeHide')

      contextMenu.hide()

      expect(spy).not.toHaveBeenCalled()
    })
  })

  describe('toggle', () => {
    it('should show and hide the menu', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const contextMenu = new ContextMenu(area)

      const done = whenShown(area, () => {
        expect(menu).toHaveClass('show')
        contextMenu.toggle()
        expect(menu).not.toHaveClass('show')
      })

      contextMenu.toggle({ x: 5, y: 5 })
      return done
    })
  })

  describe('roles', () => {
    const treeMarkup = [
      '<div class="area" tabindex="0" data-coreui-toggle="context-menu">Right click here</div>',
      '<div class="menu">',
      '  <h6 class="menu-header">Edit</h6>',
      '  <button class="menu-item" type="button">Copy</button>',
      '  <a class="menu-item disabled" href="#">Paste</a>',
      '  <button class="menu-item" type="button" disabled>Cut</button>',
      '  <hr class="menu-divider">',
      '  <div class="menu-text">Plain text</div>',
      '  <div class="submenu">',
      '    <button class="menu-item" type="button">More</button>',
      '    <div class="menu">',
      '      <button class="menu-item" type="button">Deep</button>',
      '    </div>',
      '  </div>',
      '  <div class="foreign">',
      '    <div class="menu"><button class="menu-item" type="button">Foreign</button></div>',
      '  </div>',
      '</div>'
    ].join('')

    it('should write menu roles on the panel and every element of its tree when it opens', () => {
      fixtureEl.innerHTML = treeMarkup

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const [copy, paste, cut, more, deep] = fixtureEl.querySelectorAll('.menu-item')
      const submenuPanel = fixtureEl.querySelector('.submenu > .menu')

      const contextMenu = new ContextMenu(area)
      expect(menu.getAttribute('role')).toBeNull()
      expect(copy.getAttribute('role')).toBeNull()

      contextMenu.show()

      expect(menu.getAttribute('role')).toEqual('menu')
      expect(menu.getAttribute('aria-label')).toEqual('Context menu')

      for (const item of [copy, paste, cut, more, deep]) {
        expect(item.getAttribute('role')).toEqual('menuitem')
        expect(item.getAttribute('tabindex')).toEqual('-1')
      }

      expect(paste.getAttribute('aria-disabled')).toEqual('true')
      expect(copy.getAttribute('aria-disabled')).toBeNull()
      expect(fixtureEl.querySelector('.menu-header').getAttribute('role')).toEqual('none')
      expect(fixtureEl.querySelector('.submenu').getAttribute('role')).toEqual('none')
      expect(fixtureEl.querySelector('.menu-divider').getAttribute('role')).toBeNull()
      expect(fixtureEl.querySelector('.menu-text').getAttribute('role')).toBeNull()
      expect(submenuPanel.getAttribute('role')).toEqual('menu')
      expect(more.id).not.toEqual('')
      expect(submenuPanel.getAttribute('aria-labelledby')).toEqual(more.id)
      expect(more.getAttribute('aria-haspopup')).toEqual('menu')
      expect(more.getAttribute('aria-expanded')).toEqual('false')
    })

    it('should leave a menu nested outside its submenus and the trigger area alone', () => {
      fixtureEl.innerHTML = treeMarkup

      const area = fixtureEl.querySelector('.area')
      const foreignMenu = fixtureEl.querySelector('.foreign .menu')
      const foreignItem = foreignMenu.querySelector('.menu-item')

      new ContextMenu(area).show()

      expect(foreignMenu.getAttribute('role')).toBeNull()
      expect(foreignItem.getAttribute('role')).toBeNull()
      expect(area.getAttribute('role')).toBeNull()
      expect(area.getAttribute('aria-expanded')).toBeNull()
      expect(area.getAttribute('aria-haspopup')).toBeNull()
    })

    it('should name the panel from ariaMenuLabel only while it has no name', () => {
      fixtureEl.innerHTML = [
        '<div class="area-one" data-coreui-toggle="context-menu" data-coreui-target="#sharedMenu" data-coreui-aria-menu-label="Row actions">One</div>',
        '<div class="area-two" data-coreui-toggle="context-menu" data-coreui-target="#sharedMenu">Two</div>',
        '<div class="menu" id="sharedMenu"><button class="menu-item" type="button">Copy</button></div>'
      ].join('')

      const menu = fixtureEl.querySelector('.menu')
      const one = new ContextMenu(fixtureEl.querySelector('.area-one'))
      const two = new ContextMenu(fixtureEl.querySelector('.area-two'))

      one.show()
      expect(menu.getAttribute('aria-label')).toEqual('Row actions')
      one.hide()

      two.show()
      expect(menu.getAttribute('aria-label')).toEqual('Row actions')
      two.hide()

      menu.removeAttribute('aria-label')
      two.show()
      expect(menu.getAttribute('aria-label')).toEqual('Context menu')
      two.hide()

      menu.setAttribute('aria-label', 'Page name')
      one.show()
      expect(menu.getAttribute('aria-label')).toEqual('Page name')
    })

    it('should keep a menuitemcheckbox or menuitemradio role the page gave an item', () => {
      fixtureEl.innerHTML = markup().replace('<a class="menu-item" href="#">Item 1</a>', '<button class="menu-item" type="button" role="menuitemradio" aria-checked="true">Item 1</button>')

      const area = fixtureEl.querySelector('.area')
      const [radio, link] = fixtureEl.querySelectorAll('.menu-item')

      new ContextMenu(area).show()

      expect(radio.getAttribute('role')).toEqual('menuitemradio')
      expect(link.getAttribute('role')).toEqual('menuitem')
    })

    it('should drop aria-disabled from an item enabled between two openings', () => {
      fixtureEl.innerHTML = treeMarkup

      const area = fixtureEl.querySelector('.area')
      const paste = fixtureEl.querySelectorAll('.menu-item')[1]
      const contextMenu = new ContextMenu(area)

      contextMenu.show()
      expect(paste.getAttribute('aria-disabled')).toEqual('true')
      contextMenu.hide()

      paste.classList.remove('disabled')
      contextMenu.show()
      expect(paste.getAttribute('aria-disabled')).toBeNull()
    })

    it('should keep aria-disabled the page wrote on an item without the disabled class', () => {
      fixtureEl.innerHTML = [
        '<div class="area" data-coreui-toggle="context-menu">Right click here</div>',
        '<div class="menu">',
        '  <button class="menu-item" type="button" aria-disabled="true">Delete</button>',
        '</div>'
      ].join('')

      const contextMenu = new ContextMenu(fixtureEl.querySelector('.area'))

      contextMenu.show()
      contextMenu.update()

      expect(fixtureEl.querySelector('.menu-item').getAttribute('aria-disabled')).toEqual('true')
    })

    it('should leave the roles of a dropdown inside the panel alone', () => {
      fixtureEl.innerHTML = [
        '<div class="area" data-coreui-toggle="context-menu">Right click here</div>',
        '<div class="menu">',
        '  <button class="menu-item" type="button">Copy</button>',
        '  <div class="dropdown"><ul class="dropdown-menu" role="menu"><li class="inner"><a class="dropdown-item" href="#">Inner</a></li></ul></div>',
        '</div>'
      ].join('')

      new ContextMenu(fixtureEl.querySelector('.area')).show()

      expect(fixtureEl.querySelector('.dropdown-menu').getAttribute('role')).toEqual('menu')
      expect(fixtureEl.querySelector('.inner').hasAttribute('role')).toBeFalse()
    })

    it('should move the focus into the menu opened from an editable area', () => {
      fixtureEl.innerHTML = [
        '<div class="area" contenteditable="true" data-coreui-toggle="context-menu">Edit here</div>',
        '<div class="menu"><button class="menu-item" type="button">Copy</button></div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      area.focus()
      new ContextMenu(area).show()

      expect(document.activeElement).toEqual(fixtureEl.querySelector('.menu'))
    })

    it('should keep the group and separator roles the page gave to list wrappers', () => {
      fixtureEl.innerHTML = [
        '<div class="area" data-coreui-toggle="context-menu">Right click here</div>',
        '<div class="menu">',
        '  <ul class="group" role="group" aria-label="Sort by">',
        '    <li class="wrap"><button class="menu-item" type="button" role="menuitemradio" aria-checked="true">Name</button></li>',
        '  </ul>',
        '  <ul class="list"><li class="divider" role="separator"></li></ul>',
        '</div>'
      ].join('')

      new ContextMenu(fixtureEl.querySelector('.area')).show()

      expect(fixtureEl.querySelector('.group').getAttribute('role')).toEqual('group')
      expect(fixtureEl.querySelector('.divider').getAttribute('role')).toEqual('separator')
      expect(fixtureEl.querySelector('.wrap').getAttribute('role')).toEqual('none')
      expect(fixtureEl.querySelector('.list').getAttribute('role')).toEqual('none')
    })

    it('should give list wrappers of the panel role="none"', () => {
      fixtureEl.innerHTML = [
        '<div class="area" data-coreui-toggle="context-menu">Right click here</div>',
        '<ul class="menu">',
        '  <li><button class="menu-item" type="button">Copy</button></li>',
        '  <li><hr class="menu-divider"></li>',
        '  <li><button class="menu-item" type="button">Paste <ul class="inner"><li>Note</li></ul></button></li>',
        '</ul>'
      ].join('')

      new ContextMenu(fixtureEl.querySelector('.area')).show()

      for (const item of fixtureEl.querySelectorAll('.menu > li')) {
        expect(item.getAttribute('role')).toEqual('none')
      }

      expect(fixtureEl.querySelector('.inner li').getAttribute('role')).toBeNull()
    })

    it('should give lists inside a div panel role="none" and leave lists inside items alone', () => {
      fixtureEl.innerHTML = [
        '<div class="area" data-coreui-toggle="context-menu">Right click here</div>',
        '<div class="menu">',
        '  <ul class="group"><li class="wrap"><button class="menu-item" type="button">Copy <ol class="inner"><li>Note</li></ol></button></li></ul>',
        '</div>'
      ].join('')

      new ContextMenu(fixtureEl.querySelector('.area')).show()

      expect(fixtureEl.querySelector('.group').getAttribute('role')).toEqual('none')
      expect(fixtureEl.querySelector('.wrap').getAttribute('role')).toEqual('none')
      expect(fixtureEl.querySelector('.inner').getAttribute('role')).toBeNull()
      expect(fixtureEl.querySelector('.menu-item').getAttribute('role')).toEqual('menuitem')
    })

    it('should leave a menu that is not a direct child of a submenu wrapper without roles', () => {
      fixtureEl.innerHTML = [
        '<div class="area" data-coreui-toggle="context-menu">Right click here</div>',
        '<div class="menu">',
        '  <div class="submenu">',
        '    <button class="menu-item" type="button">More</button>',
        '    <div class="wrap"><div class="menu"><button class="menu-item deep" type="button">Deep</button></div></div>',
        '  </div>',
        '</div>'
      ].join('')

      new ContextMenu(fixtureEl.querySelector('.area')).show()

      expect(fixtureEl.querySelector('.wrap .menu').getAttribute('role')).toBeNull()
      expect(fixtureEl.querySelector('.deep').getAttribute('role')).toBeNull()
    })

    it('should announce a submenu added in the show event as a menu popup', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      area.addEventListener('show.coreui.context-menu', () => {
        menu.insertAdjacentHTML('beforeend', '<div class="submenu"><button class="menu-item added" type="button">More</button><div class="menu"><button class="menu-item" type="button">Deep</button></div></div>')
      })

      new ContextMenu(area).show()

      const added = menu.querySelector('.added')
      expect(added.getAttribute('aria-haspopup')).toEqual('menu')
      expect(added.getAttribute('aria-expanded')).toEqual('false')
    })

    it('should give items added while the menu is open their roles on update', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const contextMenu = new ContextMenu(area)

      contextMenu.show()
      menu.insertAdjacentHTML('beforeend', '<button class="menu-item later" type="button">Later</button>')
      expect(menu.querySelector('.later').getAttribute('role')).toBeNull()

      contextMenu.update()
      expect(menu.querySelector('.later').getAttribute('role')).toEqual('menuitem')
    })

    it('should not touch the panel tabindex before it opens', () => {
      fixtureEl.innerHTML = markup()

      // eslint-disable-next-line no-new
      new ContextMenu(fixtureEl.querySelector('.area'))

      expect(fixtureEl.querySelector('.menu').hasAttribute('tabindex')).toBeFalse()
    })

    it('should give items added in the show event their roles in the same opening', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      area.addEventListener('show.coreui.context-menu', () => {
        menu.insertAdjacentHTML('beforeend', '<button class="menu-item added" type="button">Added</button>')
      })

      new ContextMenu(area).show()

      expect(menu.querySelector('.added').getAttribute('role')).toEqual('menuitem')
    })
  })

  describe('touch devices', () => {
    it('should add and remove the mouseover handlers on body children', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const contextMenu = new ContextMenu(area)
      const defineOnTouchStart = value => Object.defineProperty(document.documentElement, 'ontouchstart', {
        value,
        writable: true,
        configurable: true
      })

      defineOnTouchStart(() => {})
      const onSpy = spyOn(EventHandler, 'on').and.callThrough()
      const offSpy = spyOn(EventHandler, 'off').and.callThrough()

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => {
          expect(offSpy).toHaveBeenCalledWith(jasmine.any(Object), 'mouseover', jasmine.any(Function))
          delete document.documentElement.ontouchstart
          resolve()
        })
      })

      whenShown(area, () => {
        expect(onSpy).toHaveBeenCalledWith(jasmine.any(Object), 'mouseover', jasmine.any(Function))
        contextMenu.hide()
      })

      contextMenu.show({ x: 5, y: 5 })
      return done
    })
  })

  describe('data-api', () => {
    it('should open the menu at the pointer on contextmenu and prevent the native menu', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      const contextmenuEvent = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        button: 2,
        clientX: 200,
        clientY: 100
      })
      let shownEvent

      area.addEventListener('show.coreui.context-menu', event => {
        expect(event.relatedTarget).toEqual(area)
        expect(event.contextmenuEvent).toEqual(contextmenuEvent)
      })

      area.addEventListener('shown.coreui.context-menu', event => {
        shownEvent = event
      })

      const done = whenShown(area, () => {
        expect(menu).toHaveClass('show')
        expect(Number.parseFloat(menu.style.left)).toBeCloseTo(200, 0)
        expect(Number.parseFloat(menu.style.top)).toBeCloseTo(102, 0)
        expect(shownEvent.contextmenuEvent).toEqual(contextmenuEvent)
      })

      area.dispatchEvent(contextmenuEvent)
      expect(contextmenuEvent.defaultPrevented).toBeTrue()
      return done
    })

    it('should open the menu from a child of the trigger', () => {
      fixtureEl.innerHTML = markup().replace('Right click here', '<span class="child">Right click here</span>')

      const area = fixtureEl.querySelector('.area')
      const child = fixtureEl.querySelector('.child')
      const menu = fixtureEl.querySelector('.menu')

      const done = whenShown(area, () => {
        expect(menu).toHaveClass('show')
      })

      rightClick(child)
      return done
    })

    it('should anchor to the element when the event carries no coordinates', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      const done = whenShown(area, () => {
        expect(menu).toHaveClass('show')
        expect(ContextMenu.getInstance(area)._point).toBeNull()
      })

      rightClick(area, 0, 0)
      return done
    })

    it('should ignore a disabled trigger', () => {
      fixtureEl.innerHTML = markup('class="area disabled"').replace('class="area" ', '')

      const area = fixtureEl.querySelector('[data-coreui-toggle="context-menu"]')
      const menu = fixtureEl.querySelector('.menu')

      const event = rightClick(area)

      expect(event.defaultPrevented).toBeFalse()
      expect(menu).not.toHaveClass('show')
      expect(ContextMenu.getInstance(area)).toBeNull()
    })

    it('should reposition when right-clicking the trigger again', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      let hiddenCount = 0

      area.addEventListener('hidden.coreui.context-menu', () => {
        hiddenCount++
      })

      const done = new Promise(resolve => {
        area.addEventListener('shown.coreui.context-menu', () => {
          if (hiddenCount === 0) {
            rightClick(area, 300, 200)
            return
          }

          setTimeout(() => {
            expect(menu).toHaveClass('show')
            expect(Number.parseFloat(menu.style.left)).toBeCloseTo(300, 0)
            expect(Number.parseFloat(menu.style.top)).toBeCloseTo(202, 0)
            resolve()
          }, 20)
        })
      })

      rightClick(area, 50, 50)
      return done
    })

    it('should close and reopen when right-clicking the trigger again', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const calls = []

      for (const type of ['hide', 'hidden', 'show', 'shown']) {
        area.addEventListener(`${type}.coreui.context-menu`, () => calls.push(type))
      }

      area.addEventListener('shown.coreui.context-menu', () => {
        calls.length = 0
        rightClick(area, 300, 200)
      }, { once: true })

      rightClick(area, 50, 50)

      expect(calls).toEqual(['hide', 'hidden', 'show', 'shown'])
    })

    it('should stay closed when the page prevents the show of a second right-click', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const hiddenSpy = jasmine.createSpy('hidden')
      area.addEventListener('hidden.coreui.context-menu', hiddenSpy)

      area.addEventListener('shown.coreui.context-menu', () => {
        area.addEventListener('show.coreui.context-menu', event => event.preventDefault())
        rightClick(area, 300, 200)
      }, { once: true })

      rightClick(area, 50, 50)

      expect(hiddenSpy).toHaveBeenCalledTimes(1)
      expect(menu).not.toHaveClass('show')
    })

    it('should keep the menu open on contextmenu inside it', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const item = menu.querySelector('.menu-item')

      const done = whenShown(area, () => {
        const event = rightClick(item)
        expect(event.defaultPrevented).toBeTrue()
        expect(menu).toHaveClass('show')
      })

      rightClick(area)
      return done
    })

    it('should close the open context menu on contextmenu elsewhere', () => {
      fixtureEl.innerHTML = `${markup()}<div class="outside">Outside</div>`

      const area = fixtureEl.querySelector('.area')
      const outside = fixtureEl.querySelector('.outside')
      const menu = fixtureEl.querySelector('.menu')

      const done = whenShown(area, () => {
        const event = rightClick(outside)
        expect(event.defaultPrevented).toBeFalse()
        expect(menu).not.toHaveClass('show')
      })

      rightClick(area)
      return done
    })

    it('should keep a manually closed context menu open on contextmenu elsewhere', () => {
      fixtureEl.innerHTML = `${markup('data-coreui-auto-close="false"')}<div class="outside">Outside</div>`

      const area = fixtureEl.querySelector('.area')
      const outside = fixtureEl.querySelector('.outside')
      const menu = fixtureEl.querySelector('.menu')

      const done = whenShown(area, () => {
        rightClick(outside)
        expect(menu).toHaveClass('show')
        document.body.click()
        expect(menu).toHaveClass('show')
      })

      rightClick(area)
      return done
    })

    it('should switch between triggers', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div class="area first" data-coreui-toggle="context-menu">First</div>',
        '  <div class="menu first-menu"><a class="menu-item" href="#">Item</a></div>',
        '</div>',
        '<div>',
        '  <div class="area second" data-coreui-toggle="context-menu">Second</div>',
        '  <div class="menu second-menu"><a class="menu-item" href="#">Item</a></div>',
        '</div>'
      ].join('')

      const first = fixtureEl.querySelector('.first')
      const second = fixtureEl.querySelector('.second')
      const firstMenu = fixtureEl.querySelector('.first-menu')
      const secondMenu = fixtureEl.querySelector('.second-menu')

      const done = whenShown(second, () => {
        expect(firstMenu).not.toHaveClass('show')
        expect(secondMenu).toHaveClass('show')
      })

      whenShown(first, () => {
        rightClick(second)
      })

      rightClick(first)
      return done
    })

    it('should close a menu opened by click when a context menu opens', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <button class="btn" data-coreui-toggle="menu">Menu</button>',
        '  <div class="menu click-menu"><a class="menu-item" href="#">Item</a></div>',
        '</div>',
        markup()
      ].join('')

      const toggle = fixtureEl.querySelector('[data-coreui-toggle="menu"]')
      const clickMenu = fixtureEl.querySelector('.click-menu')
      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu:not(.click-menu)')

      const done = whenShown(area, () => {
        expect(clickMenu).not.toHaveClass('show')
        expect(menu).toHaveClass('show')
      })

      toggle.addEventListener('shown.coreui.menu', () => {
        setTimeout(() => rightClick(area))
      })

      toggle.click()
      return done
    })

    it('should close on click outside', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', event => {
          expect(event.clickEvent).toEqual(jasmine.any(Event))
          expect(menu).not.toHaveClass('show')
          resolve()
        })
      })

      whenShown(area, () => {
        document.body.click()
      })

      rightClick(area)
      return done
    })

    it('should close on click inside the trigger but outside the menu', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => {
          expect(menu).not.toHaveClass('show')
          resolve()
        })
      })

      whenShown(area, () => {
        area.click()
      })

      rightClick(area)
      return done
    })

    it('should stay open when a press that started in the menu ends outside it', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      const done = whenShown(area, () => {
        menu.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
        expect(menu).toHaveClass('show')

        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
        expect(menu).not.toHaveClass('show')
      })

      rightClick(area)
      return done
    })

    it('should close on a click in the trigger area whose press started there', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => {
          expect(menu).not.toHaveClass('show')
          resolve()
        })
      })

      whenShown(area, () => {
        area.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
        area.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
      })

      rightClick(area)
      return done
    })

    it('should block wheel and touch scrolling outside the menu while open', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const item = menu.querySelector('.menu-item')
      const scroll = (target, type) => {
        const event = new Event(type, { bubbles: true, cancelable: true })
        target.dispatchEvent(event)
        return event.defaultPrevented
      }

      expect(scroll(document.body, 'wheel')).toBeFalse()

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => {
          expect(scroll(document.body, 'wheel')).toBeFalse()
          expect(scroll(area, 'touchmove')).toBeFalse()
          resolve()
        })
      })

      whenShown(area, () => {
        expect(scroll(document.body, 'wheel')).toBeTrue()
        expect(scroll(area, 'wheel')).toBeTrue()
        expect(scroll(document.body, 'touchmove')).toBeTrue()
        expect(scroll(item, 'wheel')).toBeFalse()
        expect(scroll(item, 'touchmove')).toBeFalse()
        ContextMenu.getInstance(area).hide()
      })

      rightClick(area)
      return done
    })

    it('should block the scroll keys on the menu container but not on its items', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const item = menu.querySelector('.menu-item')
      const press = (target, key) => {
        const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key })
        target.dispatchEvent(event)
        return event.defaultPrevented
      }

      const done = whenShown(area, () => {
        expect(press(menu, ' ')).toBeTrue()
        expect(press(menu, 'PageDown')).toBeTrue()
        expect(press(document.body, 'PageUp')).toBeTrue()
        expect(press(item, 'PageDown')).toBeFalse()
        expect(press(menu, 'a')).toBeFalse()
      })

      rightClick(area)
      return done
    })

    it('should activate a link item with Space', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const item = fixtureEl.querySelector('.menu-item')
      const onClick = jasmine.createSpy('click').and.callFake(event => event.preventDefault())
      item.addEventListener('click', onClick)

      const done = whenShown(area, () => {
        const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: ' ' })
        item.dispatchEvent(event)

        expect(event.defaultPrevented).toBeTrue()
        expect(onClick).toHaveBeenCalledTimes(1)
      })

      rightClick(area)
      return done
    })

    it('should close on click on an item', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const item = menu.querySelector('.menu-item')

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => {
          expect(menu).not.toHaveClass('show')
          resolve()
        })
      })

      whenShown(area, () => {
        item.click()
      })

      rightClick(area)
      return done
    })

    it('should close when tabbing out of the menu', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => {
          expect(menu).not.toHaveClass('show')
          resolve()
        })
      })

      whenShown(area, () => {
        const keyup = createEvent('keyup')
        keyup.key = 'Tab'
        document.dispatchEvent(keyup)
      })

      rightClick(area)
      return done
    })

    it('should move focus to the first item on ArrowDown and to the last on ArrowUp', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const items = menu.querySelectorAll('.menu-item')

      const done = whenShown(area, () => {
        const keydown = createEvent('keydown', { bubbles: true })
        keydown.key = 'ArrowDown'
        menu.dispatchEvent(keydown)
        expect(document.activeElement).toEqual(items[0])

        keydown.key = 'ArrowDown'
        items[0].dispatchEvent(keydown)
        expect(document.activeElement).toEqual(items[1])

        keydown.key = 'ArrowUp'
        items[1].dispatchEvent(keydown)
        expect(document.activeElement).toEqual(items[0])
      })

      rightClick(area)
      return done
    })

    it('should move from the last item to the first and back with loopFocus', () => {
      fixtureEl.innerHTML = markup('data-coreui-loop-focus="true"')

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const items = menu.querySelectorAll('.menu-item')

      const done = whenShown(area, () => {
        const keydown = createEvent('keydown', { bubbles: true })
        items[1].focus()
        keydown.key = 'ArrowDown'
        items[1].dispatchEvent(keydown)
        expect(document.activeElement).toEqual(items[0])

        keydown.key = 'ArrowUp'
        items[0].dispatchEvent(keydown)
        expect(document.activeElement).toEqual(items[1])
      })

      rightClick(area)
      return done
    })

    it('should close on Escape and return focus to the trigger', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => {
          setTimeout(() => {
            expect(menu).not.toHaveClass('show')
            expect(document.activeElement).toEqual(area)
            resolve()
          })
        })
      })

      whenShown(area, () => {
        const keydown = createEvent('keydown', { bubbles: true })
        keydown.key = 'Escape'
        menu.dispatchEvent(keydown)
      })

      rightClick(area)
      return done
    })

    it('should return the focus on Escape to the field the keyboard opened the menu from, in an area that takes no focus', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div class="area" data-coreui-toggle="context-menu"><input id="field"></div>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const field = fixtureEl.querySelector('#field')
      const menu = fixtureEl.querySelector('.menu')

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => {
          setTimeout(() => {
            expect(document.activeElement).toEqual(field)
            resolve()
          })
        })
      })

      whenShown(area, () => {
        expect(document.activeElement).not.toEqual(field)
        menu.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }))
      })

      field.focus()
      field.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'F10',
        shiftKey: true
      }))
      return done
    })

    it('should keep the focus on the row the keyboard opened the menu from while show fires', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <table class="area" tabindex="-1" data-coreui-toggle="context-menu"><tbody><tr id="row" tabindex="0"><td>Row</td></tr></tbody></table>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const row = fixtureEl.querySelector('#row')
      let focused = null
      area.addEventListener('show.coreui.context-menu', () => {
        focused = document.activeElement
      }, { once: true })

      row.focus()
      row.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'F10',
        shiftKey: true
      }))

      expect(focused).toEqual(row)
      expect(fixtureEl.querySelector('.menu')).toHaveClass('show')
    })

    it('should return the focus on Escape to the button inside the shadow host the keyboard opened the menu from', async () => {
      fixtureEl.innerHTML = [
        '<div class="area" tabindex="0" data-coreui-toggle="context-menu">',
        '  <div id="card"><div class="menu"><a class="menu-item" href="#">Item 1</a></div></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const card = fixtureEl.querySelector('#card')
      const menu = fixtureEl.querySelector('.menu')
      card.attachShadow({ mode: 'open' }).innerHTML = '<button>Edit</button><slot></slot>'
      new ContextMenu(area, { menu }) // eslint-disable-line no-new

      const shown = new Promise(resolve => {
        area.addEventListener('shown.coreui.context-menu', resolve, { once: true })
      })
      const hidden = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => setTimeout(resolve), { once: true })
      })

      const button = card.shadowRoot.querySelector('button')
      button.focus()
      button.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        composed: true,
        key: 'F10',
        shiftKey: true
      }))
      await shown
      expect(menu.contains(document.activeElement)).toBeTrue()

      menu.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }))
      await hidden

      expect(document.activeElement).toEqual(card)
      expect(card.shadowRoot.activeElement).toEqual(button)
    })

    const openFromShadowHost = async (shadowContent, focusedSelector) => {
      fixtureEl.innerHTML = [
        '<div class="area" tabindex="0" data-coreui-toggle="context-menu">',
        '  <div id="card" tabindex="-1"><div class="menu"><a class="menu-item" href="#">Item 1</a></div></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const card = fixtureEl.querySelector('#card')
      const menu = fixtureEl.querySelector('.menu')
      card.attachShadow({ mode: 'open' }).innerHTML = `${shadowContent}<slot></slot>`
      new ContextMenu(area, { menu }) // eslint-disable-line no-new

      const shown = new Promise(resolve => {
        area.addEventListener('shown.coreui.context-menu', resolve, { once: true })
      })
      const focused = card.shadowRoot.querySelector(focusedSelector)
      focused.focus()
      focused.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        composed: true,
        key: 'F10',
        shiftKey: true
      }))
      await shown
      expect(menu.contains(document.activeElement)).toBeTrue()

      const hidden = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => setTimeout(resolve), { once: true })
      })

      return {
        card, focused, hidden, menu
      }
    }

    it('should return the focus on Escape to the shadow host when the button inside it is gone', async () => {
      const { card, focused, hidden, menu } = await openFromShadowHost('<button>Edit</button>', 'button')
      focused.remove()

      menu.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }))
      await hidden

      expect(document.activeElement).toEqual(card)
      expect(card.shadowRoot.activeElement).toBeNull()
    })

    it('should return the focus on Escape to the shadow host when the focused element inside it is not an HTML element', async () => {
      const { card, hidden, menu } = await openFromShadowHost('<svg><a href="#"><text>Edit</text></a></svg>', 'a')

      menu.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }))
      await hidden

      expect(document.activeElement).toEqual(card)
    })

    it('should return the focus on Escape to the area when the button is gone and the shadow host around the menu takes no focus', async () => {
      fixtureEl.innerHTML = [
        '<div class="area" tabindex="0" data-coreui-toggle="context-menu">',
        '  <div id="card"><div class="menu"><a class="menu-item" href="#">Item 1</a></div></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const card = fixtureEl.querySelector('#card')
      const menu = fixtureEl.querySelector('.menu')
      card.attachShadow({ mode: 'open' }).innerHTML = '<button>Edit</button><slot></slot>'
      new ContextMenu(area, { menu }) // eslint-disable-line no-new

      const shown = new Promise(resolve => {
        area.addEventListener('shown.coreui.context-menu', resolve, { once: true })
      })
      const hidden = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => setTimeout(resolve), { once: true })
      })

      const button = card.shadowRoot.querySelector('button')
      button.focus()
      button.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        composed: true,
        key: 'F10',
        shiftKey: true
      }))
      await shown
      expect(menu.contains(document.activeElement)).toBeTrue()
      button.remove()

      menu.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }))
      await hidden

      expect(document.activeElement).toEqual(area)
    })

    it('should return the focus from hide() to the field the Menu key opened the menu from, before the area', async () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div class="area" tabindex="0" data-coreui-toggle="context-menu"><input id="field"></div>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const field = fixtureEl.querySelector('#field')
      const shown = whenShown(area, () => {
        expect(document.activeElement).not.toEqual(field)
        ContextMenu.getInstance(area).hide()
      })

      field.focus()
      field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ContextMenu' }))
      await shown

      expect(document.activeElement).toEqual(field)
    })

    it('should ignore the open keys inside the open menu', async () => {
      fixtureEl.innerHTML = [
        '<div class="area" tabindex="0" data-coreui-toggle="context-menu">',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const item = fixtureEl.querySelector('.menu-item')
      const hideSpy = jasmine.createSpy('hide')
      area.addEventListener('hide.coreui.context-menu', hideSpy)

      const shown = whenShown(area, () => {})
      area.focus()
      area.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true, cancelable: true, key: 'F10', shiftKey: true
      }))
      await shown

      item.focus()
      item.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true, cancelable: true, key: 'F10', shiftKey: true
      }))
      item.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ContextMenu' }))

      expect(hideSpy).not.toHaveBeenCalled()
      expect(fixtureEl.querySelector('.menu')).toHaveClass('show')
      expect(document.activeElement).toEqual(item)
    })

    it('should take the field the keyboard opens the menu from again while it is open', async () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div class="area" data-coreui-toggle="context-menu" data-coreui-auto-close="false"><input id="first"><input id="second"></div>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const first = fixtureEl.querySelector('#first')
      const second = fixtureEl.querySelector('#second')
      const item = fixtureEl.querySelector('.menu-item')
      const shiftF10 = target => target.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true, cancelable: true, key: 'F10', shiftKey: true
      }))

      const firstShown = whenShown(area, () => {})
      first.focus()
      shiftF10(first)
      await firstShown

      const secondShown = whenShown(area, () => {})
      second.focus()
      shiftF10(second)
      await secondShown

      item.focus()
      ContextMenu.getInstance(area).hide()

      expect(document.activeElement).toEqual(second)
    })

    it('should keep the focus on the element the keys were pressed on while show.coreui.context-menu runs', async () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div class="area" data-coreui-toggle="context-menu"><input id="field"></div>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const field = fixtureEl.querySelector('#field')
      let activeOnShow = null
      area.addEventListener('show.coreui.context-menu', () => {
        activeOnShow = document.activeElement
      })

      const shown = whenShown(area, () => {})
      field.focus()
      field.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true, cancelable: true, key: 'F10', shiftKey: true
      }))
      await shown

      expect(activeOnShow).toEqual(field)
      expect(document.activeElement).toEqual(fixtureEl.querySelector('.menu-item'))
    })

    it('should return the focus to the field that had it after a right-click opened the menu', async () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div class="area" tabindex="0" data-coreui-toggle="context-menu"><input id="field"></div>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const field = fixtureEl.querySelector('#field')
      const shown = whenShown(area, () => {
        ContextMenu.getInstance(area).hide()
      })

      field.focus()
      rightClick(field)
      await shown

      expect(document.activeElement).toEqual(field)
    })

    it('should return the focus to the row a second right-click opened the menu from', async () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <table class="area" tabindex="-1" data-coreui-toggle="context-menu"><tbody>',
        '    <tr id="first" tabindex="0"><td>Row 1</td></tr>',
        '    <tr id="second" tabindex="0"><td>Row 2</td></tr>',
        '  </tbody></table>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const first = fixtureEl.querySelector('#first')
      const second = fixtureEl.querySelector('#second')

      first.focus()
      rightClick(first)
      second.focus()
      rightClick(second)

      expect(fixtureEl.querySelector('.menu')).toHaveClass('show')

      fixtureEl.querySelector('.menu-item').focus()
      await ContextMenu.getInstance(area).hide()

      expect(document.activeElement).toEqual(second)
    })

    it('should return the focus to the area, not the first row, after a second right-click with the focus in the menu', async () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <table class="area" tabindex="-1" data-coreui-toggle="context-menu"><tbody>',
        '    <tr id="first" tabindex="0"><td>Row 1</td></tr>',
        '    <tr id="second" tabindex="0"><td>Row 2</td></tr>',
        '  </tbody></table>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      fixtureEl.querySelector('#first').focus()
      rightClick(fixtureEl.querySelector('#first'))

      expect(menu.contains(document.activeElement)).toBeTrue()

      rightClick(fixtureEl.querySelector('#second'))

      expect(menu).toHaveClass('show')

      fixtureEl.querySelector('.menu-item').focus()
      await ContextMenu.getInstance(area).hide()

      expect(document.activeElement).toEqual(area)
    })

    it('should return the focus to the area after a right-click opened the menu while nothing in it held the focus', async () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <button id="outside" type="button">Outside</button>',
        '  <div class="area" tabindex="-1" data-coreui-toggle="context-menu"><span id="text">Text</span></div>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const shown = whenShown(area, () => {
        ContextMenu.getInstance(area).hide()
      })

      fixtureEl.querySelector('#outside').focus()
      rightClick(fixtureEl.querySelector('#text'))
      await shown

      expect(document.activeElement).toEqual(area)
    })

    it('should anchor to the trigger when a contextmenu event without coordinates opens the menu from a focused field', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div class="area" tabindex="-1" data-coreui-toggle="context-menu" style="position: fixed; top: 0; left: 0"><input id="field"></div>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const field = fixtureEl.querySelector('#field')

      field.focus()
      rightClick(field, 0, 0)

      expect(fixtureEl.querySelector('.menu')).toHaveClass('show')
      expect(ContextMenu.getInstance(area)._getReferenceElement()).toEqual(area)
    })

    it('should return the focus to the field that had it after show() opened the menu', async () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <div class="area" tabindex="-1" data-coreui-toggle="context-menu" style="position: fixed; top: 0; left: 0"><input id="field"></div>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const field = fixtureEl.querySelector('#field')
      const contextMenu = ContextMenu.getOrCreateInstance(area)

      field.focus()
      await contextMenu.show()

      expect(contextMenu._getReferenceElement()).toEqual(area)

      fixtureEl.querySelector('.menu-item').focus()
      await contextMenu.hide()

      expect(document.activeElement).toEqual(field)
    })

    it('should focus the first item when the keyboard opens the menu and the panel on a right-click', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const [first] = menu.querySelectorAll('.menu-item')

      area.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'F10',
        shiftKey: true
      }))
      expect(document.activeElement).toEqual(first)

      ContextMenu.getInstance(area).hide()
      rightClick(area)
      expect(document.activeElement).toEqual(menu)
    })

    it('should keep Tab in the open menu and leave Tab elsewhere alone', () => {
      fixtureEl.innerHTML = [
        markup(),
        '<button type="button" class="outside">Outside</button>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const [first] = menu.querySelectorAll('.menu-item')
      const outside = fixtureEl.querySelector('.outside')

      new ContextMenu(area, { autoClose: false }).show()

      const tabInMenu = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Tab' })
      first.dispatchEvent(tabInMenu)
      expect(tabInMenu.defaultPrevented).toBeTrue()

      const shiftTabInMenu = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'Tab',
        shiftKey: true
      })
      menu.dispatchEvent(shiftTabInMenu)
      expect(shiftTabInMenu.defaultPrevented).toBeTrue()

      const tabOutside = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Tab' })
      outside.dispatchEvent(tabOutside)
      expect(tabOutside.defaultPrevented).toBeFalse()
      expect(menu).toHaveClass('show')
    })

    it('should keep a submenu opened by hover when Tab is pressed in the menu', () => {
      fixtureEl.innerHTML = [
        '<div class="area" tabindex="0" data-coreui-toggle="context-menu">Right click here</div>',
        '<div class="menu">',
        '  <div class="submenu">',
        '    <button class="menu-item" type="button">More</button>',
        '    <div class="menu"><button class="menu-item" type="button">Deep</button></div>',
        '  </div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const trigger = fixtureEl.querySelector('.submenu > .menu-item')
      const submenu = fixtureEl.querySelector('.submenu > .menu')

      rightClick(area)
      trigger.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
      trigger.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
      trigger.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: 1 }))
      expect(submenu).toHaveClass('show')

      const keyup = new KeyboardEvent('keyup', { bubbles: true, key: 'Tab' })
      menu.dispatchEvent(keyup)

      expect(submenu).toHaveClass('show')
    })

    it('should close on Escape with the focus on the area and leave a submenu Escape to the submenu', () => {
      fixtureEl.innerHTML = [
        '<div class="area" tabindex="0" data-coreui-toggle="context-menu">',
        '  Right click here',
        '  <div class="menu">',
        '    <div class="submenu">',
        '      <button class="menu-item" type="button">More</button>',
        '      <div class="menu"><button class="menu-item" type="button">Deep</button></div>',
        '    </div>',
        '  </div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.area > .menu')
      const trigger = fixtureEl.querySelector('.submenu > .menu-item')
      const submenu = fixtureEl.querySelector('.submenu > .menu')
      const deep = submenu.querySelector('.menu-item')

      rightClick(area)
      trigger.click()
      expect(submenu).toHaveClass('show')

      deep.focus()
      deep.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }))
      expect(submenu).not.toHaveClass('show')
      expect(menu).toHaveClass('show')

      area.focus()
      area.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }))
      expect(menu).not.toHaveClass('show')
    })

    it('should keep Escape on the area from reaching an enclosing dialog', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      new ContextMenu(area, { autoClose: 'inside' }).show()

      area.focus()
      const escape = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' })
      area.dispatchEvent(escape)

      expect(escape.defaultPrevented).toBeTrue()
      expect(menu).not.toHaveClass('show')
    })

    it('should move a shared panel to the area right-clicked next', () => {
      fixtureEl.innerHTML = [
        '<div class="area-one" tabindex="0" data-coreui-toggle="context-menu" data-coreui-target="#sharedMenu">One</div>',
        '<div class="area-two" tabindex="0" data-coreui-toggle="context-menu" data-coreui-target="#sharedMenu">Two</div>',
        '<div class="menu" id="sharedMenu"><button class="menu-item" type="button">Copy</button></div>'
      ].join('')

      const areaOne = fixtureEl.querySelector('.area-one')
      const areaTwo = fixtureEl.querySelector('.area-two')
      rightClick(areaOne)
      rightClick(areaTwo)

      expect(ContextMenu.getInstance(areaOne)._isShown()).toBeFalse()
      expect(ContextMenu.getInstance(areaTwo)._isShown()).toBeTrue()
      expect(fixtureEl.querySelector('#sharedMenu')).toHaveClass('show')
    })

    it('should close a shared panel through the instance that opened it on Escape from another area', () => {
      fixtureEl.innerHTML = [
        '<div class="area-one" tabindex="0" data-coreui-toggle="context-menu" data-coreui-target="#sharedMenu">One</div>',
        '<div class="area-two" tabindex="0" data-coreui-toggle="context-menu" data-coreui-target="#sharedMenu">Two</div>',
        '<div class="menu" id="sharedMenu"><button class="menu-item" type="button">Copy</button></div>'
      ].join('')

      const areaTwo = fixtureEl.querySelector('.area-two')
      const one = new ContextMenu(fixtureEl.querySelector('.area-one'), { autoClose: 'inside' })
      // eslint-disable-next-line no-new
      new ContextMenu(areaTwo, { autoClose: 'inside' })

      one.show()
      areaTwo.focus()
      areaTwo.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }))

      expect(Menu._openInstances.has(one)).toBeFalse()
    })

    it('should close a shared panel on Escape from an area that never opened it', () => {
      fixtureEl.innerHTML = [
        '<div class="area-one" tabindex="0" data-coreui-toggle="context-menu" data-coreui-target="#sharedMenu">One</div>',
        '<div class="area-two" tabindex="0" data-coreui-toggle="context-menu" data-coreui-target="#sharedMenu">Two</div>',
        '<div class="menu" id="sharedMenu"><button class="menu-item" type="button">Copy</button></div>'
      ].join('')

      const areaTwo = fixtureEl.querySelector('.area-two')
      const one = new ContextMenu(fixtureEl.querySelector('.area-one'), { autoClose: 'inside' })

      one.show()
      areaTwo.focus()
      areaTwo.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }))

      expect(Menu._openInstances.has(one)).toBeFalse()
    })

    it('should close an open menu when it opens from a right-click or from Shift+F10', () => {
      fixtureEl.innerHTML = [
        markup(),
        '<div><button id="toggle" data-coreui-toggle="menu">Menu</button><div class="menu" id="other"><button class="menu-item">Other</button></div></div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const other = new Menu(fixtureEl.querySelector('#toggle'))

      other.show()
      rightClick(area)

      expect(other._isShown()).toBeFalse()

      ContextMenu.getInstance(area).hide()
      other.show()
      area.focus()
      area.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true, cancelable: true, key: 'F10', shiftKey: true
      }))

      expect(other._isShown()).toBeFalse()
      expect(ContextMenu.getInstance(area)._isShown()).toBeTrue()
    })

    it('should open anchored to the trigger on Shift+F10 and on the Menu key when nothing in it holds the focus', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      const shiftF10 = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'F10',
        shiftKey: true
      })
      area.dispatchEvent(shiftF10)

      expect(shiftF10.defaultPrevented).toBeTrue()
      expect(menu).toHaveClass('show')
      expect(ContextMenu.getInstance(area)._point).toBeNull()
      expect(ContextMenu.getInstance(area)._getReferenceElement()).toEqual(area)

      const menuKey = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'ContextMenu'
      })
      area.dispatchEvent(menuKey)

      expect(menuKey.defaultPrevented).toBeTrue()
      expect(menu).toHaveClass('show')
    })

    it('should open at the visible centre of the element that holds the focus on Shift+F10', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <table class="area" tabindex="0" data-coreui-toggle="context-menu" style="position: fixed; top: 0; left: 0"><tbody>',
        '    <tr><td style="height: 30px">Row 1</td></tr>',
        '    <tr id="row" tabindex="0"><td style="height: 30px">Row 2</td></tr>',
        '  </tbody></table>',
        '  <div class="menu"><a class="menu-item" href="#">Item 1</a></div>',
        '</div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const row = fixtureEl.querySelector('#row')
      const shiftF10 = target => target.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true, cancelable: true, key: 'F10', shiftKey: true
      }))

      row.focus()
      shiftF10(row)

      const rect = row.getBoundingClientRect()
      const contextMenu = ContextMenu.getInstance(area)
      expect(contextMenu._point).toEqual({ x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 })
      const { height, width, x, y } = contextMenu._getReferenceElement().getBoundingClientRect()
      expect({
        height, width, x, y
      }).toEqual({ height: 0, width: 0, ...contextMenu._point })

      contextMenu.hide()
      area.focus()
      shiftF10(area)

      const areaRect = area.getBoundingClientRect()
      expect(contextMenu._point).toEqual({ x: (areaRect.left + areaRect.right) / 2, y: (areaRect.top + areaRect.bottom) / 2 })
    })

    it('should open at the visible centre of the trigger on Shift+F10 when no part of the focused element is visible', () => {
      fixtureEl.innerHTML = [
        '<div class="area" tabindex="-1" data-coreui-toggle="context-menu" style="position: fixed; top: 0; left: 0; width: 200px; height: 40px; overflow: hidden">',
        '  <div style="height: 100px"></div>',
        '  <div id="row" tabindex="0" style="height: 20px">Row</div>',
        '</div>',
        '<div class="menu"><a class="menu-item" href="#">Item 1</a></div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const row = fixtureEl.querySelector('#row')

      row.focus({ preventScroll: true })
      area.scrollTop = 0
      row.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true, cancelable: true, key: 'F10', shiftKey: true
      }))

      expect(ContextMenu.getInstance(area)._point).toEqual({ x: 100, y: 20 })
    })

    it('should anchor to the trigger on Shift+F10 when neither the focused element nor the trigger is visible', () => {
      fixtureEl.innerHTML = [
        '<div class="area" tabindex="-1" data-coreui-toggle="context-menu" style="position: fixed; top: -100px; left: 0; width: 200px; height: 40px; overflow: hidden">',
        '  <div id="row" tabindex="0" style="height: 20px">Row</div>',
        '</div>',
        '<div class="menu"><a class="menu-item" href="#">Item 1</a></div>'
      ].join('')

      const area = fixtureEl.querySelector('.area')
      const row = fixtureEl.querySelector('#row')

      row.focus({ preventScroll: true })
      row.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true, cancelable: true, key: 'F10', shiftKey: true
      }))

      expect(ContextMenu.getInstance(area)._point).toBeNull()
      expect(ContextMenu.getInstance(area)._getReferenceElement()).toEqual(area)
    })

    it('should ignore other keys and disabled triggers', () => {
      fixtureEl.innerHTML = markup('class="area disabled"').replace('class="area" ', '')

      const area = fixtureEl.querySelector('[data-coreui-toggle="context-menu"]')
      const menu = fixtureEl.querySelector('.menu')

      const f10 = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'F10'
      })
      area.dispatchEvent(f10)
      expect(f10.defaultPrevented).toBeFalse()
      expect(ContextMenu.getInstance(area)).toBeNull()

      const menuKey = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'ContextMenu'
      })
      area.dispatchEvent(menuKey)
      expect(menuKey.defaultPrevented).toBeFalse()
      expect(menu).not.toHaveClass('show')
    })

    it('should keep keyboard navigation when the menu is moved to a container', () => {
      fixtureEl.innerHTML = markup('data-coreui-container="body"')

      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')
      const item = menu.querySelector('.menu-item')

      const done = new Promise(resolve => {
        area.addEventListener('hidden.coreui.context-menu', () => {
          expect(menu.parentNode).toEqual(area.parentNode)
          resolve()
        })
      })

      whenShown(area, () => {
        expect(menu.parentNode).toEqual(document.body)

        const keydown = createEvent('keydown', { bubbles: true })
        keydown.key = 'ArrowDown'
        menu.dispatchEvent(keydown)
        expect(document.activeElement).toEqual(item)

        keydown.key = 'Escape'
        item.dispatchEvent(keydown)
      })

      rightClick(area)
      return done
    })

    it('should put the menu in a modal dialog when its container is the body', () => {
      fixtureEl.innerHTML = `<dialog id="host">${markup('data-coreui-container="body"')}</dialog>`

      const dialog = fixtureEl.querySelector('#host')
      const area = fixtureEl.querySelector('.area')
      const menu = fixtureEl.querySelector('.menu')

      dialog.showModal()

      const done = whenShown(area, () => {
        expect(menu.parentNode).toEqual(dialog)
        dialog.close()
      })

      rightClick(area)
      return done
    })
  })

  describe('dispose', () => {
    it('should dispose the context menu', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const contextMenu = new ContextMenu(area)

      const done = whenShown(area, () => {
        contextMenu.dispose()
        expect(ContextMenu.getInstance(area)).toBeNull()
        expect(Menu._openInstances.has(contextMenu)).toBeFalse()

        const wheel = new Event('wheel', { bubbles: true, cancelable: true })
        document.body.dispatchEvent(wheel)
        expect(wheel.defaultPrevented).toBeFalse()
      })

      contextMenu.show({ x: 5, y: 5 })
      return done
    })

    it('should keep the submenu listeners of another area sharing the menu', () => {
      fixtureEl.innerHTML = [
        '<div class="area" id="first" tabindex="0" data-coreui-toggle="context-menu" data-coreui-target="#shared">First</div>',
        '<div class="area" id="second" tabindex="0" data-coreui-toggle="context-menu" data-coreui-target="#shared">Second</div>',
        '<div class="menu" id="shared">',
        '  <div class="submenu">',
        '    <button class="menu-item" type="button">More options</button>',
        '    <div class="menu">',
        '      <a class="menu-item" href="#">Sub-action</a>',
        '    </div>',
        '  </div>',
        '</div>'
      ].join('')

      const submenuTrigger = fixtureEl.querySelector('.submenu > .menu-item')
      const clickSpy = spyOn(ContextMenu.prototype, '_onSubmenuTriggerClick')
      const first = new ContextMenu('#first', { submenuTrigger: 'click' })
      // eslint-disable-next-line no-new
      new ContextMenu('#second', { submenuTrigger: 'click' })

      first.dispose()
      submenuTrigger.click()

      expect(clickSpy).toHaveBeenCalledTimes(1)
    })

    describe('from a focus listener while it opens', () => {
      const collectErrors = async callback => {
        const errors = []
        const onError = event => {
          errors.push(event.error ?? event.reason)
          event.preventDefault()
        }

        window.addEventListener('error', onError)
        window.addEventListener('unhandledrejection', onError)

        try {
          await callback()
          await new Promise(resolve => {
            setTimeout(resolve, 20)
          })
        } finally {
          window.removeEventListener('error', onError)
          window.removeEventListener('unhandledrejection', onError)
        }

        return errors
      }

      const later = () => {
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
        document.body.dispatchEvent(new KeyboardEvent('keyup', { key: 'Tab', bubbles: true }))
      }

      const openings = [
        ['a right click', area => rightClick(area)],
        ['Shift+F10', area => area.dispatchEvent(new KeyboardEvent('keydown', {
          bubbles: true, cancelable: true, key: 'F10', shiftKey: true
        }))],
        ['show()', (area, contextMenu) => contextMenu.show({ x: 5, y: 5 })]
      ]

      for (const type of ['focus', 'focusin']) {
        for (const [name, open] of openings) {
          it(`should leave no open instance behind when a ${type} listener disposes it during ${name}`, async () => {
            fixtureEl.innerHTML = markup()

            const area = fixtureEl.querySelector('.area')
            const contextMenu = ContextMenu.getOrCreateInstance(area)

            area.focus()
            document.addEventListener(type, () => contextMenu.dispose(), { capture: true, once: true })

            expect(await collectErrors(() => open(area, contextMenu))).toEqual([])
            expect(ContextMenu.getInstance(area)).toBeNull()
            expect(Menu._openInstances.has(contextMenu)).toBeFalse()
            expect(await collectErrors(later)).toEqual([])

            const wheel = new Event('wheel', { bubbles: true, cancelable: true })
            document.body.dispatchEvent(wheel)
            expect(wheel.defaultPrevented).toBeFalse()
          })
        }
      }
    })
  })

  describe('jQueryInterface', () => {
    it('should create a context menu', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')

      jQueryMock.fn['context-menu'] = ContextMenu.jQueryInterface
      jQueryMock.elements = [area]

      jQueryMock.fn['context-menu'].call(jQueryMock)

      expect(ContextMenu.getInstance(area)).not.toBeNull()
    })
    it('should pass the arguments to the method', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const instance = ContextMenu.getOrCreateInstance(area)
      const spy = spyOn(instance, 'show')

      jQueryMock.fn['context-menu'] = ContextMenu.jQueryInterface
      jQueryMock.elements = [area]

      jQueryMock.fn['context-menu'].call(jQueryMock, 'show', { x: 10, y: 20 })

      expect(spy).toHaveBeenCalledWith({ x: 10, y: 20 })
      instance.dispose()
    })

    it('should not re create a context menu', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const contextMenu = new ContextMenu(area)

      jQueryMock.fn['context-menu'] = ContextMenu.jQueryInterface
      jQueryMock.elements = [area]

      jQueryMock.fn['context-menu'].call(jQueryMock)

      expect(ContextMenu.getInstance(area)).toEqual(contextMenu)
    })

    it('should call a context menu method', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')
      const contextMenu = new ContextMenu(area)
      const spy = spyOn(contextMenu, 'show')

      jQueryMock.fn['context-menu'] = ContextMenu.jQueryInterface
      jQueryMock.elements = [area]

      jQueryMock.fn['context-menu'].call(jQueryMock, 'show')

      expect(spy).toHaveBeenCalled()
    })

    it('should throw error on undefined method', () => {
      fixtureEl.innerHTML = markup()

      const area = fixtureEl.querySelector('.area')

      jQueryMock.fn['context-menu'] = ContextMenu.jQueryInterface
      jQueryMock.elements = [area]

      expect(() => {
        jQueryMock.fn['context-menu'].call(jQueryMock, 'undefinedMethod')
      }).toThrowError(TypeError, 'No method named "undefinedMethod"')
    })
  })
})
