import Tab from '../../src/tab.js'
import {
  clearFixture, createEvent, getFixture, jQueryMock
} from '../helpers/fixture.js'

const setHash = hash => {
  const url = new URL(window.location.href)
  url.hash = hash
  window.history.replaceState(null, '', url)
}

const clearHash = () => {
  setHash('')
}

describe('Tab', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
    clearHash()
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(Tab.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('constructor', () => {
    it('should take care of element either passed as a CSS selector or DOM element', () => {
      fixtureEl.innerHTML = [
        '<ul class="nav">',
        '  <li><a href="#home" role="tab">Home</a></li>',
        '</ul>',
        '<ul>',
        '  <li id="home"></li>',
        '</ul>'
      ].join('')

      const tabEl = fixtureEl.querySelector('[href="#home"]')
      const tabBySelector = new Tab('[href="#home"]')
      expect(tabBySelector._element).toEqual(tabEl)

      const tabByElement = new Tab(tabEl)
      expect(tabByElement._element).toEqual(tabEl)
    })

    it('should throw a TypeError when the element has no tab-panel parent', () => {
      fixtureEl.innerHTML = '<div class=""><div class="nav-link"></div></div>'
      const navEl = fixtureEl.querySelector('.nav-link')

      expect(() => {
        new Tab(navEl) // eslint-disable-line no-new
      }).toThrowError(TypeError)
    })
  })

  describe('show', () => {
    it('should activate element by tab id (using buttons, the preferred semantic way)', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav" role="tablist">',
          '  <li><button type="button" data-coreui-target="#home" role="tab">Home</button></li>',
          '  <li><button type="button" id="triggerProfile" data-coreui-target="#profile" role="tab">Profile</button></li>',
          '</ul>',
          '<ul>',
          '  <li id="home" role="tabpanel"></li>',
          '  <li id="profile" role="tabpanel"></li>',
          '</ul>'
        ].join('')

        const profileTriggerEl = fixtureEl.querySelector('#triggerProfile')
        const tab = new Tab(profileTriggerEl)

        profileTriggerEl.addEventListener('shown.coreui.tab', () => {
          expect(fixtureEl.querySelector('#profile')).toHaveClass('active')
          expect(profileTriggerEl.getAttribute('aria-selected')).toEqual('true')
          resolve()
        })

        tab.show()
      })
    })

    it('should activate element by tab id (using links for tabs - not ideal, but still supported)', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav" role="tablist">',
          '  <li><a href="#home" role="tab">Home</a></li>',
          '  <li><a id="triggerProfile" href="#profile" role="tab">Profile</a></li>',
          '</ul>',
          '<ul>',
          '  <li id="home" role="tabpanel"></li>',
          '  <li id="profile" role="tabpanel"></li>',
          '</ul>'
        ].join('')

        const profileTriggerEl = fixtureEl.querySelector('#triggerProfile')
        const tab = new Tab(profileTriggerEl)

        profileTriggerEl.addEventListener('shown.coreui.tab', () => {
          expect(fixtureEl.querySelector('#profile')).toHaveClass('active')
          expect(profileTriggerEl.getAttribute('aria-selected')).toEqual('true')
          resolve()
        })

        tab.show()
      })
    })

    it('should activate element by tab id in ordered list', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ol class="nav nav-pills">',
          '  <li><button type="button" data-coreui-target="#home" role="tab">Home</button></li>',
          '  <li><button type="button" id="triggerProfile" href="#profile" role="tab">Profile</button></li>',
          '</ol>',
          '<ol>',
          '  <li id="home" role="tabpanel"></li>',
          '  <li id="profile" role="tabpanel"></li>',
          '</ol>'
        ].join('')

        const profileTriggerEl = fixtureEl.querySelector('#triggerProfile')
        const tab = new Tab(profileTriggerEl)

        profileTriggerEl.addEventListener('shown.coreui.tab', () => {
          expect(fixtureEl.querySelector('#profile')).toHaveClass('active')
          resolve()
        })

        tab.show()
      })
    })

    it('should activate element by tab id in nav list', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<nav class="nav">',
          '  <button type="button" data-coreui-target="#home" role="tab">Home</button>',
          '  <button type="button" id="triggerProfile" data-coreui-target="#profile" role="tab">Profile</button>',
          '</nav>',
          '<div>',
          '  <div id="home" role="tabpanel"></div>',
          '  <div id="profile" role="tabpanel"></div>',
          '</div>'
        ].join('')

        const profileTriggerEl = fixtureEl.querySelector('#triggerProfile')
        const tab = new Tab(profileTriggerEl)

        profileTriggerEl.addEventListener('shown.coreui.tab', () => {
          expect(fixtureEl.querySelector('#profile')).toHaveClass('active')
          resolve()
        })

        tab.show()
      })
    })

    it('should activate element by tab id in list group', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<div class="list-group" role="tablist">',
          '  <button type="button" data-coreui-target="#home" role="tab">Home</button>',
          '  <button type="button" id="triggerProfile" data-coreui-target="#profile" role="tab">Profile</button>',
          '</div>',
          '<div>',
          '  <div id="home" role="tabpanel"></div>',
          '  <div id="profile" role="tabpanel"></div>',
          '</div>'
        ].join('')

        const profileTriggerEl = fixtureEl.querySelector('#triggerProfile')
        const tab = new Tab(profileTriggerEl)

        profileTriggerEl.addEventListener('shown.coreui.tab', () => {
          expect(fixtureEl.querySelector('#profile')).toHaveClass('active')
          resolve()
        })

        tab.show()
      })
    })

    it('should work with tab id being an int', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<div class="card-header d-block d-inline-block">',
          '  <ul class="nav nav-tabs card-header-tabs" id="page_tabs">',
          '    <li class="nav-item">',
          '      <a class="nav-link" draggable="false" data-toggle="tab" href="#tab1">',
          '        Working Tab 1 (#tab1)',
          '     </a>',
          '    </li>',
          '    <li class="nav-item">',
          '      <a id="trigger2" class="nav-link" draggable="false" data-toggle="tab" href="#2">',
          '        Tab with numeric ID should work (#2)',
          '      </a>',
          '    </li>',
          '  </ul>',
          '</div>',
          '<div class="card-body">',
          '  <div class="tab-content" id="page_content">',
          '     <div class="tab-pane fade" id="tab1">',
          '      Working Tab 1 (#tab1) Content Here',
          '  </div>',
          '  <div class="tab-pane fade" id="2">',
          '      Working Tab 2 (#2) with numeric ID',
          '  </div>',
          '</div>'
        ].join('')
        const profileTriggerEl = fixtureEl.querySelector('#trigger2')
        const tab = new Tab(profileTriggerEl)

        profileTriggerEl.addEventListener('shown.coreui.tab', () => {
          expect(fixtureEl.querySelector(`#${CSS.escape('2')}`)).toHaveClass('active')
          resolve()
        })

        tab.show()
      })
    })

    it('should not fire shown when show is prevented', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = '<div class="nav"><div class="nav-link"></div></div>'

        const navEl = fixtureEl.querySelector('.nav > div')
        const tab = new Tab(navEl)
        const expectDone = () => {
          setTimeout(() => {
            expect().nothing()
            resolve()
          }, 30)
        }

        navEl.addEventListener('show.coreui.tab', ev => {
          ev.preventDefault()
          expectDone()
        })

        navEl.addEventListener('shown.coreui.tab', () => {
          reject(new Error('should not trigger shown event'))
        })

        tab.show()
      })
    })

    it('should not fire shown when tab is already active', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation"><button type="button" data-coreui-target="#home" class="nav-link active" role="tab" aria-selected="true">Home</button></li>',
          '  <li class="nav-item" role="presentation"><button type="button" data-coreui-target="#profile" class="nav-link" role="tab">Profile</button></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="home" role="tabpanel"></div>',
          '  <div class="tab-pane" id="profile" role="tabpanel"></div>',
          '</div>'
        ].join('')

        const triggerActive = fixtureEl.querySelector('button.active')
        const tab = new Tab(triggerActive)

        triggerActive.addEventListener('shown.coreui.tab', () => {
          reject(new Error('should not trigger shown event'))
        })

        tab.show()
        setTimeout(() => {
          expect().nothing()
          resolve()
        }, 30)
      })
    })

    it('show and shown events should reference correct relatedTarget', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation"><button type="button" data-coreui-target="#home" class="nav-link active" role="tab" aria-selected="true">Home</button></li>',
          '  <li class="nav-item" role="presentation"><button type="button" id="triggerProfile" data-coreui-target="#profile" class="nav-link" role="tab">Profile</button></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="home" role="tabpanel"></div>',
          '  <div class="tab-pane" id="profile" role="tabpanel"></div>',
          '</div>'
        ].join('')

        const secondTabTrigger = fixtureEl.querySelector('#triggerProfile')
        const secondTab = new Tab(secondTabTrigger)

        secondTabTrigger.addEventListener('show.coreui.tab', ev => {
          expect(ev.relatedTarget.getAttribute('data-coreui-target')).toEqual('#home')
        })

        secondTabTrigger.addEventListener('shown.coreui.tab', ev => {
          expect(ev.relatedTarget.getAttribute('data-coreui-target')).toEqual('#home')
          expect(secondTabTrigger.getAttribute('aria-selected')).toEqual('true')
          expect(fixtureEl.querySelector('button:not(.active)').getAttribute('aria-selected')).toEqual('false')
          resolve()
        })

        secondTab.show()
      })
    })

    it('should fire hide and hidden events', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav" role="tablist">',
          '  <li><button type="button" data-coreui-target="#home" role="tab">Home</button></li>',
          '  <li><button type="button" data-coreui-target="#profile" role="tab">Profile</button></li>',
          '</ul>'
        ].join('')

        const triggerList = fixtureEl.querySelectorAll('button')
        const firstTab = new Tab(triggerList[0])
        const secondTab = new Tab(triggerList[1])

        let hideCalled = false
        triggerList[0].addEventListener('shown.coreui.tab', () => {
          secondTab.show()
        })

        triggerList[0].addEventListener('hide.coreui.tab', ev => {
          hideCalled = true
          expect(ev.relatedTarget.getAttribute('data-coreui-target')).toEqual('#profile')
        })

        triggerList[0].addEventListener('hidden.coreui.tab', ev => {
          expect(hideCalled).toBeTrue()
          expect(ev.relatedTarget.getAttribute('data-coreui-target')).toEqual('#profile')
          resolve()
        })

        firstTab.show()
      })
    })

    it('should not fire hidden when hide is prevented', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = [
          '<ul class="nav" role="tablist">',
          '  <li><button type="button" data-coreui-target="#home" role="tab">Home</button></li>',
          '  <li><button type="button" data-coreui-target="#profile" role="tab">Profile</button></li>',
          '</ul>'
        ].join('')

        const triggerList = fixtureEl.querySelectorAll('button')
        const firstTab = new Tab(triggerList[0])
        const secondTab = new Tab(triggerList[1])
        const expectDone = () => {
          setTimeout(() => {
            expect().nothing()
            resolve()
          }, 30)
        }

        triggerList[0].addEventListener('shown.coreui.tab', () => {
          secondTab.show()
        })

        triggerList[0].addEventListener('hide.coreui.tab', ev => {
          ev.preventDefault()
          expectDone()
        })

        triggerList[0].addEventListener('hidden.coreui.tab', () => {
          reject(new Error('should not trigger hidden'))
        })

        firstTab.show()
      })
    })

    it('should handle removed tabs', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation">',
          '    <a class="nav-link nav-tab" href="#profile" role="tab" data-coreui-toggle="tab">',
          '      <button class="btn-close" aria-label="Close"></button>',
          '    </a>',
          '  </li>',
          '  <li class="nav-item" role="presentation">',
          '    <a id="secondNav" class="nav-link nav-tab" href="#buzz" role="tab" data-coreui-toggle="tab">',
          '      <button class="btn-close" aria-label="Close"></button>',
          '    </a>',
          '  </li>',
          '  <li class="nav-item" role="presentation">',
          '    <a class="nav-link nav-tab" href="#references" role="tab" data-coreui-toggle="tab">',
          '      <button id="btnClose" class="btn-close" aria-label="Close"></button>',
          '    </a>',
          '  </li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div role="tabpanel" class="tab-pane fade show active" id="profile">test 1</div>',
          '  <div role="tabpanel" class="tab-pane fade" id="buzz">test 2</div>',
          '  <div role="tabpanel" class="tab-pane fade" id="references">test 3</div>',
          '</div>'
        ].join('')

        const secondNavEl = fixtureEl.querySelector('#secondNav')
        const btnCloseEl = fixtureEl.querySelector('#btnClose')
        const secondNavTab = new Tab(secondNavEl)

        secondNavEl.addEventListener('shown.coreui.tab', () => {
          expect(fixtureEl.querySelectorAll('.nav-tab')).toHaveSize(2)
          resolve()
        })

        btnCloseEl.addEventListener('click', () => {
          const linkEl = btnCloseEl.parentNode
          const liEl = linkEl.parentNode
          const tabId = linkEl.getAttribute('href')
          const tabIdEl = fixtureEl.querySelector(tabId)

          liEl.remove()
          tabIdEl.remove()
          secondNavTab.show()
        })

        btnCloseEl.click()
      })
    })

    it('should not focus on opened tab', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav" role="tablist">',
          '  <li><button type="button" id="home" data-coreui-target="#home" role="tab">Home</button></li>',
          '  <li><button type="button" id="triggerProfile" data-coreui-target="#profile" role="tab">Profile</button></li>',
          '</ul>',
          '<ul>',
          '  <li id="home" role="tabpanel"></li>',
          '  <li id="profile" role="tabpanel"></li>',
          '</ul>'
        ].join('')

        const firstTab = fixtureEl.querySelector('#home')
        firstTab.focus()

        const profileTriggerEl = fixtureEl.querySelector('#triggerProfile')
        const tab = new Tab(profileTriggerEl)

        profileTriggerEl.addEventListener('shown.coreui.tab', () => {
          expect(document.activeElement).toBe(firstTab)
          expect(document.activeElement).not.toBe(profileTriggerEl)
          resolve()
        })

        tab.show()
      })
    })

    describe('focus', () => {
      beforeEach(() => {
        fixtureEl.innerHTML = [
          '<button type="button" id="outside">Outside</button>',
          '<ul class="nav" role="tablist">',
          '  <li><button type="button" id="one" class="active" data-coreui-target="#pane-one" role="tab" aria-selected="true">One</button></li>',
          '  <li><button type="button" id="two" data-coreui-target="#pane-two" role="tab" aria-selected="false" tabindex="-1">Two</button></li>',
          '  <li><button type="button" id="three" data-coreui-target="#pane-three" role="tab" aria-selected="false" tabindex="-1">Three</button></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="pane-one" role="tabpanel" tabindex="0"><input id="field-one"></div>',
          '  <div class="tab-pane" id="pane-two" role="tabpanel" tabindex="0"><input id="field-two"></div>',
          '  <div class="tab-pane" id="pane-three" role="tabpanel" tabindex="0">Three</div>',
          '</div>'
        ].join('')
      })

      for (const [start, place] of [['#one', 'the active tab'], ['#pane-one', 'the pane of the active tab'], ['#field-one', 'a field in the pane of the active tab']]) {
        it(`should move the focus to the shown tab when it was on ${place}`, async () => {
          fixtureEl.querySelector(start).focus()

          await new Tab(fixtureEl.querySelector('#two')).show()

          expect(document.activeElement).toBe(fixtureEl.querySelector('#two'))
          expect(fixtureEl.querySelector('#one').getAttribute('aria-selected')).toBe('false')
        })
      }

      it('should leave the focus where it was when it was outside the tabs', async () => {
        const outside = fixtureEl.querySelector('#outside')
        outside.focus()

        await new Tab(fixtureEl.querySelector('#two')).show()

        expect(document.activeElement).toBe(outside)
      })

      it('should focus the shown tab without scrolling the page', async () => {
        const two = fixtureEl.querySelector('#two')
        const focusSpy = spyOn(two, 'focus').and.callThrough()
        fixtureEl.querySelector('#one').focus()

        await new Tab(two).show()

        expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true })
      })

      it('should leave the focus on the outgoing tab when the shown tab cannot take it', async () => {
        const one = fixtureEl.querySelector('#one')
        const two = fixtureEl.querySelector('#two')
        two.disabled = true
        one.focus()

        await new Tab(two).show()

        expect(document.activeElement).toBe(one)
      })

      it('should leave the focus on the page when it left the active tab during the switch', async () => {
        const one = fixtureEl.querySelector('#one')
        one.focus()
        one.addEventListener('hidden.coreui.tab', () => one.blur())

        await new Tab(fixtureEl.querySelector('#two')).show()

        expect(document.activeElement).toBe(document.body)
      })

      it('should leave the focus on the page when no element had it', async () => {
        document.activeElement.blur()

        await new Tab(fixtureEl.querySelector('#two')).show()

        expect(document.activeElement).toBe(document.body)
      })

      it('should leave the focus where a shown listener put it', async () => {
        const two = fixtureEl.querySelector('#two')
        const fieldTwo = fixtureEl.querySelector('#field-two')
        fixtureEl.querySelector('#one').focus()
        two.addEventListener('shown.coreui.tab', () => fieldTwo.focus())

        await new Tab(two).show()

        expect(document.activeElement).toBe(fieldTwo)
      })

      it('should move the focus to the tab shown last when another tab is shown before the first finishes', async () => {
        const three = fixtureEl.querySelector('#three')
        fixtureEl.querySelector('#one').focus()

        await Promise.all([new Tab(fixtureEl.querySelector('#two')).show(), new Tab(three).show()])

        expect(document.activeElement).toBe(three)
      })
    })

    it('should leave a tab switched away from before its pane faded in unselected', async () => {
      fixtureEl.innerHTML = [
        '<ul class="nav" role="tablist">',
        '  <li><button type="button" id="one" class="active" data-coreui-target="#pane-one" role="tab" aria-selected="true">One</button></li>',
        '  <li><button type="button" id="two" data-coreui-target="#pane-two" role="tab" aria-selected="false" tabindex="-1">Two</button></li>',
        '</ul>',
        '<div class="tab-content">',
        '  <div class="tab-pane active" id="pane-one" role="tabpanel" style="transition: opacity .1s">One</div>',
        '  <div class="tab-pane" id="pane-two" role="tabpanel" style="transition: opacity .1s">Two</div>',
        '</div>'
      ].join('')

      const one = fixtureEl.querySelector('#one')
      const two = fixtureEl.querySelector('#two')

      new Tab(two).show()
      new Tab(one).show()
      await new Promise(resolve => {
        setTimeout(resolve, 200)
      })

      expect(two.getAttribute('aria-selected')).toEqual('false')
      expect(two.getAttribute('tabindex')).toEqual('-1')
      expect(one.getAttribute('aria-selected')).toEqual('true')
    })

    it('should fire shown once for a tab selected again before its pane faded in', async () => {
      fixtureEl.innerHTML = [
        '<ul class="nav" role="tablist">',
        '  <li><button type="button" id="one" class="active" data-coreui-target="#pane-one" role="tab" aria-selected="true">One</button></li>',
        '  <li><button type="button" id="two" data-coreui-target="#pane-two" role="tab" aria-selected="false" tabindex="-1">Two</button></li>',
        '</ul>',
        '<div class="tab-content">',
        '  <div class="tab-pane active" id="pane-one" role="tabpanel" style="transition: opacity .1s">One</div>',
        '  <div class="tab-pane" id="pane-two" role="tabpanel" style="transition: opacity .1s">Two</div>',
        '</div>'
      ].join('')

      const one = fixtureEl.querySelector('#one')
      const two = fixtureEl.querySelector('#two')
      let shown = 0
      two.addEventListener('shown.coreui.tab', () => {
        shown++
      })

      Tab.getOrCreateInstance(two).show()
      Tab.getOrCreateInstance(one).show()
      Tab.getOrCreateInstance(two).show()
      await new Promise(resolve => {
        setTimeout(resolve, 200)
      })

      expect(shown).toEqual(1)
      expect(two.getAttribute('aria-selected')).toEqual('true')
      expect(one.getAttribute('aria-selected')).toEqual('false')
    })

    const fadingTabs = (list, count) => [
      `<ul class="nav" role="tablist" id="${list}">`,
      ...Array.from({ length: count }, (_, index) => `<li><button type="button" id="${list}${index + 1}" ${index === 0 ? 'class="active" aria-selected="true"' : 'aria-selected="false" tabindex="-1"'} data-coreui-target="#${list}-pane${index + 1}" role="tab">${index + 1}</button></li>`),
      '</ul>',
      '<div class="tab-content">',
      ...Array.from({ length: count }, (_, index) => `<div class="tab-pane${index === 0 ? ' active' : ''}" id="${list}-pane${index + 1}" role="tabpanel" style="transition: opacity .1s">${index + 1}</div>`),
      '</div>'
    ].join('')

    const fadeOut = () => new Promise(resolve => {
      setTimeout(resolve, 200)
    })

    it('should report the latest tab it replaced when a tab selected again fades in', async () => {
      fixtureEl.innerHTML = fadingTabs('t', 3)
      const [one, two, three] = ['#t1', '#t2', '#t3'].map(selector => fixtureEl.querySelector(selector))
      const related = []
      two.addEventListener('shown.coreui.tab', event => {
        related.push(event.relatedTarget)
      })

      Tab.getOrCreateInstance(two).show()
      Tab.getOrCreateInstance(three).show()
      Tab.getOrCreateInstance(two).show()
      await fadeOut()

      expect(related).toEqual([three])
      expect([one, two, three].map(tab => tab.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false'])
    })

    it('should complete two tab lists switching at the same time', async () => {
      fixtureEl.innerHTML = fadingTabs('a', 2) + fadingTabs('b', 2)
      const a2 = fixtureEl.querySelector('#a2')
      const b2 = fixtureEl.querySelector('#b2')
      let shown = 0
      for (const tab of [a2, b2]) {
        tab.addEventListener('shown.coreui.tab', () => {
          shown++
        })
      }

      Tab.getOrCreateInstance(a2).show()
      Tab.getOrCreateInstance(b2).show()
      await fadeOut()

      expect(shown).toEqual(2)
      expect([a2, b2].map(tab => tab.getAttribute('aria-selected'))).toEqual(['true', 'true'])
    })

    it('should complete a fading tab when another tab is refused or the same tab is shown again', async () => {
      fixtureEl.innerHTML = fadingTabs('t', 2)
      const one = fixtureEl.querySelector('#t1')
      const two = fixtureEl.querySelector('#t2')
      let shown = 0
      two.addEventListener('shown.coreui.tab', () => {
        shown++
      })
      one.addEventListener('show.coreui.tab', event => {
        event.preventDefault()
      })

      Tab.getOrCreateInstance(two).show()
      Tab.getOrCreateInstance(one).show()
      Tab.getOrCreateInstance(two).show()
      await fadeOut()

      expect(shown).toEqual(1)
      expect(two.getAttribute('aria-selected')).toEqual('true')
      expect(two.hasAttribute('tabindex')).toBeFalse()
    })
  })

  describe('dispose', () => {
    it('should dispose a tab', () => {
      fixtureEl.innerHTML = '<div class="nav"><div class="nav-link"></div></div>'

      const el = fixtureEl.querySelector('.nav > div')
      const tab = new Tab(fixtureEl.querySelector('.nav > div'))

      expect(Tab.getInstance(el)).not.toBeNull()

      tab.dispose()

      expect(Tab.getInstance(el)).toBeNull()
    })
  })

  describe('_activate', () => {
    it('should not be called if element argument is null', () => {
      fixtureEl.innerHTML = [
        '<ul class="nav" role="tablist">',
        '  <li class="nav-link"></li>',
        '</ul>'
      ].join('')

      const tabEl = fixtureEl.querySelector('.nav-link')
      const tab = new Tab(tabEl)
      const spy = jasmine.createSpy('spy')

      const spyQueue = spyOn(tab, '_queueCallback')
      tab._activate(null, spy)
      expect(spyQueue).not.toHaveBeenCalled()
      expect(spy).not.toHaveBeenCalled()
    })

    it('should complete an activation that carries no id after a show in the same list', async () => {
      fixtureEl.innerHTML = [
        '<ul class="nav" role="tablist">',
        '  <li><button type="button" id="one" class="active" data-coreui-target="#pane-one" role="tab" aria-selected="true">One</button></li>',
        '  <li><button type="button" id="two" data-coreui-target="#pane-two" role="tab" aria-selected="false" tabindex="-1">Two</button></li>',
        '  <li><button type="button" id="three" data-coreui-target="#pane-three" role="tab" aria-selected="false" tabindex="-1">Three</button></li>',
        '</ul>',
        '<div class="tab-content">',
        '  <div class="tab-pane active" id="pane-one" role="tabpanel">One</div>',
        '  <div class="tab-pane" id="pane-two" role="tabpanel">Two</div>',
        '  <div class="tab-pane" id="pane-three" role="tabpanel">Three</div>',
        '</div>'
      ].join('')

      const two = fixtureEl.querySelector('#two')
      const three = fixtureEl.querySelector('#three')
      await Tab.getOrCreateInstance(two).show()
      const tab = Tab.getOrCreateInstance(three)
      tab._deactivate(two, three)
      await tab._activate(three, two)

      expect(three.getAttribute('aria-selected')).toEqual('true')
      expect(three.hasAttribute('tabindex')).toBeFalse()
    })
  })

  describe('_setInitialAttributes', () => {
    it('should put aria attributes', () => {
      fixtureEl.innerHTML = [
        '<ul class="nav">',
        '  <li class="nav-link" id="foo" data-coreui-target="#panel"></li>',
        '  <li class="nav-link" data-coreui-target="#panel2"></li>',
        '</ul>',
        '<div id="panel"></div>',
        '<div id="panel2"></div>'
      ].join('')

      const tabEl = fixtureEl.querySelector('.nav-link')
      const parent = fixtureEl.querySelector('.nav')
      const children = fixtureEl.querySelectorAll('.nav-link')
      const tabPanel = fixtureEl.querySelector('#panel')
      const tabPanel2 = fixtureEl.querySelector('#panel2')

      expect(parent.getAttribute('role')).toEqual(null)
      expect(tabEl.getAttribute('role')).toEqual(null)
      expect(tabPanel.getAttribute('role')).toEqual(null)
      const tab = new Tab(tabEl)
      tab._setInitialAttributes(parent, children)

      expect(parent.getAttribute('role')).toEqual('tablist')
      expect(tabEl.getAttribute('role')).toEqual('tab')

      expect(tabPanel.getAttribute('role')).toEqual('tabpanel')
      expect(tabPanel2.getAttribute('role')).toEqual('tabpanel')
      expect(tabPanel.hasAttribute('tabindex')).toBeFalse()
      expect(tabPanel.hasAttribute('tabindex2')).toBeFalse()

      expect(tabPanel.getAttribute('aria-labelledby')).toEqual('foo')
      expect(tabPanel2.hasAttribute('aria-labelledby')).toBeFalse()
    })
  })

  describe('_keydown', () => {
    it('if event is not one of left/right/up/down arrow, ignore it', () => {
      fixtureEl.innerHTML = [
        '<ul class="nav">',
        '  <li class="nav-link" data-coreui-toggle="tab"></li>',
        '</ul>'
      ].join('')

      const tabEl = fixtureEl.querySelector('.nav-link')
      const tab = new Tab(tabEl)

      const keydown = createEvent('keydown')
      keydown.key = 'Enter'
      const spyStop = spyOn(Event.prototype, 'stopPropagation').and.callThrough()
      const spyPrevent = spyOn(Event.prototype, 'preventDefault').and.callThrough()
      const spyKeydown = spyOn(tab, '_keydown')
      const spyGet = spyOn(tab, '_getChildren')

      tabEl.dispatchEvent(keydown)
      expect(spyKeydown).toHaveBeenCalled()
      expect(spyGet).not.toHaveBeenCalled()

      expect(spyStop).not.toHaveBeenCalled()
      expect(spyPrevent).not.toHaveBeenCalled()
    })

    it('if keydown event is right/down arrow, handle it', () => {
      fixtureEl.innerHTML = [
        '<div class="nav" aria-orientation="vertical">',
        '  <span id="tab1" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab2" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab3" class="nav-link" data-coreui-toggle="tab"></span>',
        '</div>'
      ].join('')

      const tabEl1 = fixtureEl.querySelector('#tab1')
      const tabEl2 = fixtureEl.querySelector('#tab2')
      const tabEl3 = fixtureEl.querySelector('#tab3')
      const tab1 = new Tab(tabEl1)
      const tab2 = new Tab(tabEl2)
      const tab3 = new Tab(tabEl3)
      const spyShow1 = spyOn(tab1, 'show').and.callThrough()
      const spyShow2 = spyOn(tab2, 'show').and.callThrough()
      const spyShow3 = spyOn(tab3, 'show').and.callThrough()
      const spyFocus1 = spyOn(tabEl1, 'focus').and.callThrough()
      const spyFocus2 = spyOn(tabEl2, 'focus').and.callThrough()
      const spyFocus3 = spyOn(tabEl3, 'focus').and.callThrough()

      const spyStop = spyOn(Event.prototype, 'stopPropagation').and.callThrough()
      const spyPrevent = spyOn(Event.prototype, 'preventDefault').and.callThrough()

      let keydown = createEvent('keydown')
      keydown.key = 'ArrowRight'

      tabEl1.dispatchEvent(keydown)
      expect(spyShow2).toHaveBeenCalled()
      expect(spyFocus2).toHaveBeenCalled()

      keydown = createEvent('keydown')
      keydown.key = 'ArrowDown'

      tabEl2.dispatchEvent(keydown)
      expect(spyShow3).toHaveBeenCalled()
      expect(spyFocus3).toHaveBeenCalled()

      tabEl3.dispatchEvent(keydown)
      expect(spyShow1).toHaveBeenCalled()
      expect(spyFocus1).toHaveBeenCalled()

      expect(spyStop).toHaveBeenCalledTimes(3)
      expect(spyPrevent).toHaveBeenCalledTimes(3)
    })

    it('if keydown event carries a modifier key, do not handle it', () => {
      fixtureEl.innerHTML = [
        '<div class="nav">',
        '  <span id="tab1" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab2" class="nav-link" data-coreui-toggle="tab"></span>',
        '</div>'
      ].join('')

      const tabEl1 = fixtureEl.querySelector('#tab1')
      const tabEl2 = fixtureEl.querySelector('#tab2')
      const tab1 = new Tab(tabEl1)
      const tab2 = new Tab(tabEl2)
      const spyShow1 = spyOn(tab1, 'show').and.callThrough()
      const spyShow2 = spyOn(tab2, 'show').and.callThrough()
      const spyPrevent = spyOn(Event.prototype, 'preventDefault').and.callThrough()

      for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
        for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']) {
          const keydown = createEvent('keydown')
          keydown.key = key
          keydown[modifier] = true

          tabEl1.dispatchEvent(keydown)
        }
      }

      expect(spyShow1).not.toHaveBeenCalled()
      expect(spyShow2).not.toHaveBeenCalled()
      expect(spyPrevent).not.toHaveBeenCalled()
    })

    it('if keydown event is left arrow, handle it', () => {
      fixtureEl.innerHTML = [
        '<div class="nav" aria-orientation="vertical">',
        '  <span id="tab1" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab2" class="nav-link" data-coreui-toggle="tab"></span>',
        '</div>'
      ].join('')

      const tabEl1 = fixtureEl.querySelector('#tab1')
      const tabEl2 = fixtureEl.querySelector('#tab2')
      const tab1 = new Tab(tabEl1)
      const tab2 = new Tab(tabEl2)
      const spyShow1 = spyOn(tab1, 'show').and.callThrough()
      const spyShow2 = spyOn(tab2, 'show').and.callThrough()
      const spyFocus1 = spyOn(tabEl1, 'focus').and.callThrough()
      const spyFocus2 = spyOn(tabEl2, 'focus').and.callThrough()

      const spyStop = spyOn(Event.prototype, 'stopPropagation').and.callThrough()
      const spyPrevent = spyOn(Event.prototype, 'preventDefault').and.callThrough()

      let keydown = createEvent('keydown')
      keydown.key = 'ArrowLeft'

      tabEl2.dispatchEvent(keydown)
      expect(spyShow1).toHaveBeenCalled()
      expect(spyFocus1).toHaveBeenCalled()

      keydown = createEvent('keydown')
      keydown.key = 'ArrowUp'

      tabEl1.dispatchEvent(keydown)
      expect(spyShow2).toHaveBeenCalled()
      expect(spyFocus2).toHaveBeenCalled()

      expect(spyStop).toHaveBeenCalledTimes(2)
      expect(spyPrevent).toHaveBeenCalledTimes(2)
    })

    it('if the tab list runs right to left, left arrow goes to the next tab and right arrow to the previous one', () => {
      fixtureEl.innerHTML = [
        '<div class="nav" dir="rtl" aria-orientation="vertical">',
        '  <span id="tab1" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab2" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab3" class="nav-link" data-coreui-toggle="tab"></span>',
        '</div>'
      ].join('')

      const tabEl1 = fixtureEl.querySelector('#tab1')
      const tabEl2 = fixtureEl.querySelector('#tab2')
      const tabEl3 = fixtureEl.querySelector('#tab3')
      const tab1 = new Tab(tabEl1)
      const tab2 = new Tab(tabEl2)
      const tab3 = new Tab(tabEl3)
      const spyShow1 = spyOn(tab1, 'show').and.callThrough()
      const spyShow2 = spyOn(tab2, 'show').and.callThrough()
      const spyShow3 = spyOn(tab3, 'show').and.callThrough()

      let keydown = createEvent('keydown')
      keydown.key = 'ArrowLeft'

      tabEl1.dispatchEvent(keydown)
      expect(spyShow2).toHaveBeenCalled()
      expect(spyShow3).not.toHaveBeenCalled()

      keydown = createEvent('keydown')
      keydown.key = 'ArrowRight'

      tabEl2.dispatchEvent(keydown)
      expect(spyShow1).toHaveBeenCalled()
      expect(spyShow3).not.toHaveBeenCalled()

      keydown = createEvent('keydown')
      keydown.key = 'ArrowDown'

      tabEl2.dispatchEvent(keydown)
      expect(spyShow3).toHaveBeenCalled()
    })

    const pressIn = (list, key) => {
      fixtureEl.innerHTML = [
        list,
        '  <button id="tab1" class="nav-link active" data-coreui-toggle="tab" type="button">One</button>',
        '  <button id="tab2" class="nav-link" data-coreui-toggle="tab" type="button">Two</button>',
        '</div>'
      ].join('')

      const [first] = fixtureEl.querySelectorAll('.nav-link')
      const keydown = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      new Tab(first) // eslint-disable-line no-new
      first.focus()
      first.dispatchEvent(keydown)

      return { focused: document.activeElement.id, prevented: keydown.defaultPrevented }
    }

    it('should leave the up and down arrows of a horizontal tab list to the page', () => {
      for (const list of ['<div role="tablist" style="display: flex">', '<div role="tablist" aria-orientation="horizontal" style="display: flex; flex-direction: column">']) {
        for (const key of ['ArrowUp', 'ArrowDown']) {
          expect(pressIn(list, key)).toEqual({ focused: 'tab1', prevented: false })
        }

        expect(pressIn(list, 'ArrowRight')).toEqual({ focused: 'tab2', prevented: true })
      }
    })

    it('should move with the up and down arrows in a tab list that says or shows it is vertical', () => {
      for (const list of ['<div role="tablist" aria-orientation="vertical">', '<div role="tablist" style="display: flex; flex-direction: column">']) {
        expect(pressIn(list, 'ArrowDown')).toEqual({ focused: 'tab2', prevented: true })
        expect(pressIn(list, 'ArrowUp')).toEqual({ focused: 'tab2', prevented: true })
      }
    })

    it('should scroll the tab it focuses into view in a strip that overflows', () => {
      fixtureEl.innerHTML = [
        '<div role="tablist" style="display: flex; width: 200px; overflow-x: auto">',
        ...Array.from({ length: 10 }, (_, index) => `<button class="nav-link${index === 0 ? ' active' : ''}" data-coreui-toggle="tab" type="button" style="flex: 0 0 100px">${index}</button>`),
        '</div>'
      ].join('')

      const list = fixtureEl.querySelector('[role="tablist"]')
      const tabs = fixtureEl.querySelectorAll('.nav-link')
      new Tab(tabs[0]) // eslint-disable-line no-new
      tabs[0].focus()
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }))

      expect(document.activeElement).toEqual(tabs[9])
      expect(list.scrollLeft).toEqual(800)
    })

    it('if keydown event is Home, handle it', () => {
      fixtureEl.innerHTML = [
        '<div class="nav">',
        '  <span id="tab1" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab2" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab3" class="nav-link" data-coreui-toggle="tab"></span>',
        '</div>'
      ].join('')

      const tabEl1 = fixtureEl.querySelector('#tab1')
      const tabEl3 = fixtureEl.querySelector('#tab3')

      const tab3 = new Tab(tabEl3)
      tab3.show()

      const spyShown = jasmine.createSpy()
      tabEl1.addEventListener('shown.coreui.tab', spyShown)

      const keydown = createEvent('keydown')
      keydown.key = 'Home'

      tabEl3.dispatchEvent(keydown)

      expect(spyShown).toHaveBeenCalled()
    })

    it('if keydown event is End, handle it', () => {
      fixtureEl.innerHTML = [
        '<div class="nav">',
        '  <span id="tab1" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab2" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab3" class="nav-link" data-coreui-toggle="tab"></span>',
        '</div>'
      ].join('')

      const tabEl1 = fixtureEl.querySelector('#tab1')
      const tabEl3 = fixtureEl.querySelector('#tab3')

      const tab1 = new Tab(tabEl1)
      tab1.show()

      const spyShown = jasmine.createSpy()
      tabEl3.addEventListener('shown.coreui.tab', spyShown)

      const keydown = createEvent('keydown')
      keydown.key = 'End'

      tabEl1.dispatchEvent(keydown)

      expect(spyShown).toHaveBeenCalled()
    })

    it('if keydown event is right arrow and next element is disabled', () => {
      fixtureEl.innerHTML = [
        '<div class="nav">',
        '  <span id="tab1" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab2" class="nav-link" data-coreui-toggle="tab" disabled></span>',
        '  <span id="tab3" class="nav-link disabled" data-coreui-toggle="tab"></span>',
        '  <span id="tab4" class="nav-link" data-coreui-toggle="tab"></span>',
        '</div>'
      ].join('')

      const tabEl1 = fixtureEl.querySelector('#tab1')
      const tabEl2 = fixtureEl.querySelector('#tab2')
      const tabEl3 = fixtureEl.querySelector('#tab3')
      const tabEl4 = fixtureEl.querySelector('#tab4')
      const tab1 = new Tab(tabEl1)
      const tab2 = new Tab(tabEl2)
      const tab3 = new Tab(tabEl3)
      const tab4 = new Tab(tabEl4)
      const spy1 = spyOn(tab1, 'show').and.callThrough()
      const spy2 = spyOn(tab2, 'show').and.callThrough()
      const spy3 = spyOn(tab3, 'show').and.callThrough()
      const spy4 = spyOn(tab4, 'show').and.callThrough()
      const spyFocus1 = spyOn(tabEl1, 'focus').and.callThrough()
      const spyFocus2 = spyOn(tabEl2, 'focus').and.callThrough()
      const spyFocus3 = spyOn(tabEl3, 'focus').and.callThrough()
      const spyFocus4 = spyOn(tabEl4, 'focus').and.callThrough()

      const keydown = createEvent('keydown')
      keydown.key = 'ArrowRight'

      tabEl1.dispatchEvent(keydown)
      expect(spy1).not.toHaveBeenCalled()
      expect(spy2).not.toHaveBeenCalled()
      expect(spy3).not.toHaveBeenCalled()
      expect(spy4).toHaveBeenCalledTimes(1)
      expect(spyFocus1).not.toHaveBeenCalled()
      expect(spyFocus2).not.toHaveBeenCalled()
      expect(spyFocus3).not.toHaveBeenCalled()
      expect(spyFocus4).toHaveBeenCalledTimes(1)
    })

    it('if keydown event is left arrow and next element is disabled', () => {
      fixtureEl.innerHTML = [
        '<div class="nav">',
        '  <span id="tab1" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab2" class="nav-link" data-coreui-toggle="tab" disabled></span>',
        '  <span id="tab3" class="nav-link disabled" data-coreui-toggle="tab"></span>',
        '  <span id="tab4" class="nav-link" data-coreui-toggle="tab"></span>',
        '</div>'
      ].join('')

      const tabEl1 = fixtureEl.querySelector('#tab1')
      const tabEl2 = fixtureEl.querySelector('#tab2')
      const tabEl3 = fixtureEl.querySelector('#tab3')
      const tabEl4 = fixtureEl.querySelector('#tab4')
      const tab1 = new Tab(tabEl1)
      const tab2 = new Tab(tabEl2)
      const tab3 = new Tab(tabEl3)
      const tab4 = new Tab(tabEl4)
      const spy1 = spyOn(tab1, 'show').and.callThrough()
      const spy2 = spyOn(tab2, 'show').and.callThrough()
      const spy3 = spyOn(tab3, 'show').and.callThrough()
      const spy4 = spyOn(tab4, 'show').and.callThrough()
      const spyFocus1 = spyOn(tabEl1, 'focus').and.callThrough()
      const spyFocus2 = spyOn(tabEl2, 'focus').and.callThrough()
      const spyFocus3 = spyOn(tabEl3, 'focus').and.callThrough()
      const spyFocus4 = spyOn(tabEl4, 'focus').and.callThrough()

      const keydown = createEvent('keydown')
      keydown.key = 'ArrowLeft'

      tabEl4.dispatchEvent(keydown)
      expect(spy4).not.toHaveBeenCalled()
      expect(spy3).not.toHaveBeenCalled()
      expect(spy2).not.toHaveBeenCalled()
      expect(spy1).toHaveBeenCalledTimes(1)
      expect(spyFocus4).not.toHaveBeenCalled()
      expect(spyFocus3).not.toHaveBeenCalled()
      expect(spyFocus2).not.toHaveBeenCalled()
      expect(spyFocus1).toHaveBeenCalledTimes(1)
    })

    it('if keydown event is Home and first element is disabled', () => {
      fixtureEl.innerHTML = [
        '<div class="nav">',
        '  <span id="tab1" class="nav-link disabled" data-coreui-toggle="tab" disabled></span>',
        '  <span id="tab2" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab3" class="nav-link" data-coreui-toggle="tab"></span>',
        '</div>'
      ].join('')

      const tabEl1 = fixtureEl.querySelector('#tab1')
      const tabEl2 = fixtureEl.querySelector('#tab2')
      const tabEl3 = fixtureEl.querySelector('#tab3')
      const tab3 = new Tab(tabEl3)

      tab3.show()

      const spyShown1 = jasmine.createSpy()
      const spyShown2 = jasmine.createSpy()
      tabEl1.addEventListener('shown.coreui.tab', spyShown1)
      tabEl2.addEventListener('shown.coreui.tab', spyShown2)

      const keydown = createEvent('keydown')
      keydown.key = 'Home'

      tabEl3.dispatchEvent(keydown)

      expect(spyShown1).not.toHaveBeenCalled()
      expect(spyShown2).toHaveBeenCalled()
    })

    it('if keydown event is End and last element is disabled', () => {
      fixtureEl.innerHTML = [
        '<div class="nav">',
        '  <span id="tab1" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab2" class="nav-link" data-coreui-toggle="tab"></span>',
        '  <span id="tab3" class="nav-link" data-coreui-toggle="tab" disabled></span>',
        '</div>'
      ].join('')

      const tabEl1 = fixtureEl.querySelector('#tab1')
      const tabEl2 = fixtureEl.querySelector('#tab2')
      const tabEl3 = fixtureEl.querySelector('#tab3')
      const tab1 = new Tab(tabEl1)

      tab1.show()

      const spyShown2 = jasmine.createSpy()
      const spyShown3 = jasmine.createSpy()
      tabEl2.addEventListener('shown.coreui.tab', spyShown2)
      tabEl3.addEventListener('shown.coreui.tab', spyShown3)

      const keydown = createEvent('keydown')
      keydown.key = 'End'

      tabEl1.dispatchEvent(keydown)

      expect(spyShown3).not.toHaveBeenCalled()
      expect(spyShown2).toHaveBeenCalled()
    })
  })

  describe('jQueryInterface', () => {
    it('should create a tab', () => {
      fixtureEl.innerHTML = '<div class="nav"><div class="nav-link"></div></div>'

      const div = fixtureEl.querySelector('.nav > div')

      jQueryMock.fn.tab = Tab.jQueryInterface
      jQueryMock.elements = [div]

      jQueryMock.fn.tab.call(jQueryMock)

      expect(Tab.getInstance(div)).not.toBeNull()
    })

    it('should not re create a tab', () => {
      fixtureEl.innerHTML = '<div class="nav"><div class="nav-link"></div></div>'

      const div = fixtureEl.querySelector('.nav > div')
      const tab = new Tab(div)

      jQueryMock.fn.tab = Tab.jQueryInterface
      jQueryMock.elements = [div]

      jQueryMock.fn.tab.call(jQueryMock)

      expect(Tab.getInstance(div)).toEqual(tab)
    })

    it('should call a tab method', () => {
      fixtureEl.innerHTML = '<div class="nav"><div class="nav-link"></div></div>'

      const div = fixtureEl.querySelector('.nav > div')
      const tab = new Tab(div)

      const spy = spyOn(tab, 'show')

      jQueryMock.fn.tab = Tab.jQueryInterface
      jQueryMock.elements = [div]

      jQueryMock.fn.tab.call(jQueryMock, 'show')

      expect(Tab.getInstance(div)).toEqual(tab)
      expect(spy).toHaveBeenCalled()
    })

    it('should throw error on undefined method', () => {
      fixtureEl.innerHTML = '<div class="nav"><div class="nav-link"></div></div>'

      const div = fixtureEl.querySelector('.nav > div')
      const action = 'undefinedMethod'

      jQueryMock.fn.tab = Tab.jQueryInterface
      jQueryMock.elements = [div]

      expect(() => {
        jQueryMock.fn.tab.call(jQueryMock, action)
      }).toThrowError(TypeError, `No method named "${action}"`)
    })
  })

  describe('getInstance', () => {
    it('should return null if there is no instance', () => {
      expect(Tab.getInstance(fixtureEl)).toBeNull()
    })

    it('should return this instance', () => {
      fixtureEl.innerHTML = '<div class="nav"><div class="nav-link"></div></div>'

      const divEl = fixtureEl.querySelector('.nav > div')
      const tab = new Tab(divEl)

      expect(Tab.getInstance(divEl)).toEqual(tab)
      expect(Tab.getInstance(divEl)).toBeInstanceOf(Tab)
    })
  })

  describe('getOrCreateInstance', () => {
    it('should return tab instance', () => {
      fixtureEl.innerHTML = '<div class="nav"><div class="nav-link"></div></div>'

      const div = fixtureEl.querySelector('div')
      const tab = new Tab(div)

      expect(Tab.getOrCreateInstance(div)).toEqual(tab)
      expect(Tab.getInstance(div)).toEqual(Tab.getOrCreateInstance(div, {}))
      expect(Tab.getOrCreateInstance(div)).toBeInstanceOf(Tab)
    })

    it('should return new instance when there is no tab instance', () => {
      fixtureEl.innerHTML = '<div class="nav"><div class="nav-link"></div></div>'

      const div = fixtureEl.querySelector('div')

      expect(Tab.getInstance(div)).toBeNull()
      expect(Tab.getOrCreateInstance(div)).toBeInstanceOf(Tab)
    })
  })

  describe('data-api', () => {
    it('should create dynamically a tab', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation"><button type="button" data-coreui-target="#home" class="nav-link active" role="tab" aria-selected="true">Home</button></li>',
          '  <li class="nav-item" role="presentation"><button type="button" id="triggerProfile" data-coreui-toggle="tab" data-coreui-target="#profile" class="nav-link" role="tab">Profile</button></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="home" role="tabpanel"></div>',
          '  <div class="tab-pane" id="profile" role="tabpanel"></div>',
          '</div>'
        ].join('')

        const secondTabTrigger = fixtureEl.querySelector('#triggerProfile')

        secondTabTrigger.addEventListener('shown.coreui.tab', () => {
          expect(secondTabTrigger).toHaveClass('active')
          expect(fixtureEl.querySelector('#profile')).toHaveClass('active')
          resolve()
        })

        secondTabTrigger.click()
      })
    })

    it('selected tab should deactivate previous selected link in dropdown', () => {
      fixtureEl.innerHTML = [
        '<ul class="nav nav-tabs">',
        '  <li class="nav-item"><a class="nav-link" href="#home" data-coreui-toggle="tab">Home</a></li>',
        '  <li class="nav-item"><a class="nav-link" href="#profile" data-coreui-toggle="tab">Profile</a></li>',
        '  <li class="nav-item dropdown">',
        '    <a class="nav-link dropdown-toggle active" data-coreui-toggle="dropdown" href="#">Dropdown</a>',
        '    <div class="dropdown-menu">',
        '      <a class="dropdown-item active" href="#dropdown1" id="dropdown1-tab" data-coreui-toggle="tab">@fat</a>',
        '      <a class="dropdown-item" href="#dropdown2" id="dropdown2-tab" data-coreui-toggle="tab">@mdo</a>',
        '    </div>',
        '  </li>',
        '</ul>'
      ].join('')

      const firstLiLinkEl = fixtureEl.querySelector('li:first-child a')

      firstLiLinkEl.click()
      expect(firstLiLinkEl).toHaveClass('active')
      expect(fixtureEl.querySelector('li:last-child a')).not.toHaveClass('active')
      expect(fixtureEl.querySelector('li:last-child .dropdown-menu a:first-child')).not.toHaveClass('active')
    })

    it('should set aria-expanded on the dropdown toggle, not on the nav item', () => {
      fixtureEl.innerHTML = [
        '<ul class="nav nav-tabs">',
        '  <li class="nav-item"><a class="nav-link" href="#home" data-coreui-toggle="tab">Home</a></li>',
        '  <li class="nav-item dropdown">',
        '    <a class="nav-link dropdown-toggle" data-coreui-toggle="dropdown" href="#">Dropdown</a>',
        '    <div class="dropdown-menu">',
        '      <a class="dropdown-item" href="#dropdown1" id="dropdown1-tab" data-coreui-toggle="tab">@fat</a>',
        '    </div>',
        '  </li>',
        '</ul>'
      ].join('')

      const dropdownItem = fixtureEl.querySelector('.dropdown-item')
      const dropdownToggle = fixtureEl.querySelector('.dropdown-toggle')
      const navItem = fixtureEl.querySelector('li.dropdown')

      dropdownItem.click()
      expect(dropdownToggle.getAttribute('aria-expanded')).toEqual('true')
      expect(navItem.hasAttribute('aria-expanded')).toBeFalse()

      fixtureEl.querySelector('li:first-child a').click()
      expect(dropdownToggle.getAttribute('aria-expanded')).toEqual('false')
      expect(navItem.hasAttribute('aria-expanded')).toBeFalse()
    })

    it('selecting a dropdown tab does not activate another', () => {
      const nav1 = [
        '<ul class="nav nav-tabs" id="nav1">',
        '  <li class="nav-item active"><a class="nav-link" href="#home" data-coreui-toggle="tab">Home</a></li>',
        '  <li class="nav-item dropdown">',
        '    <a class="nav-link dropdown-toggle" data-coreui-toggle="dropdown" href="#">Dropdown</a>',
        '    <div class="dropdown-menu">',
        '      <a class="dropdown-item" href="#dropdown1" id="dropdown1-tab" data-coreui-toggle="tab">@fat</a>',
        '    </div>',
        '  </li>',
        '</ul>'
      ].join('')
      const nav2 = [
        '<ul class="nav nav-tabs" id="nav2">',
        '  <li class="nav-item active"><a class="nav-link" href="#home" data-coreui-toggle="tab">Home</a></li>',
        '  <li class="nav-item dropdown">',
        '    <a class="nav-link dropdown-toggle" data-coreui-toggle="dropdown" href="#">Dropdown</a>',
        '    <div class="dropdown-menu">',
        '      <a class="dropdown-item" href="#dropdown1" id="dropdown1-tab" data-coreui-toggle="tab">@fat</a>',
        '    </div>',
        '  </li>',
        '</ul>'
      ].join('')

      fixtureEl.innerHTML = nav1 + nav2

      const firstDropItem = fixtureEl.querySelector('#nav1 .dropdown-item')

      firstDropItem.click()
      expect(firstDropItem).toHaveClass('active')
      expect(fixtureEl.querySelector('#nav1 .dropdown-toggle')).toHaveClass('active')
      expect(fixtureEl.querySelector('#nav2 .dropdown-toggle')).not.toHaveClass('active')
      expect(fixtureEl.querySelector('#nav2 .dropdown-item')).not.toHaveClass('active')
    })

    it('should support li > .dropdown-item', () => {
      fixtureEl.innerHTML = [
        '<ul class="nav nav-tabs">',
        '  <li class="nav-item"><a class="nav-link active" href="#home" data-coreui-toggle="tab">Home</a></li>',
        '  <li class="nav-item"><a class="nav-link" href="#profile" data-coreui-toggle="tab">Profile</a></li>',
        '  <li class="nav-item dropdown">',
        '    <a class="nav-link dropdown-toggle" data-coreui-toggle="dropdown" href="#">Dropdown</a>',
        '    <ul class="dropdown-menu">',
        '      <li><a class="dropdown-item" href="#dropdown1" id="dropdown1-tab" data-coreui-toggle="tab">@fat</a></li>',
        '      <li><a class="dropdown-item" href="#dropdown2" id="dropdown2-tab" data-coreui-toggle="tab">@mdo</a></li>',
        '    </ul>',
        '  </li>',
        '</ul>'
      ].join('')

      const dropItems = fixtureEl.querySelectorAll('.dropdown-item')

      dropItems[1].click()
      expect(dropItems[0]).not.toHaveClass('active')
      expect(dropItems[1]).toHaveClass('active')
      expect(fixtureEl.querySelector('.nav-link')).not.toHaveClass('active')
    })

    it('should handle nested tabs', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<nav class="nav nav-tabs" role="tablist">',
          '  <button type="button" id="tab1" data-coreui-target="#x-tab1" class="nav-link" data-coreui-toggle="tab" role="tab" aria-controls="x-tab1">Tab 1</button>',
          '  <button type="button" data-coreui-target="#x-tab2" class="nav-link active" data-coreui-toggle="tab" role="tab" aria-controls="x-tab2" aria-selected="true">Tab 2</button>',
          '  <button type="button" data-coreui-target="#x-tab3" class="nav-link" data-coreui-toggle="tab" role="tab" aria-controls="x-tab3">Tab 3</button>',
          '</nav>',
          '<div class="tab-content">',
          '  <div class="tab-pane" id="x-tab1" role="tabpanel">',
          '    <nav class="nav nav-tabs" role="tablist">',
          '      <button type="button" data-coreui-target="#nested-tab1" class="nav-link active" data-coreui-toggle="tab" role="tab" aria-controls="x-tab1" aria-selected="true">Nested Tab 1</button>',
          '      <button type="button" id="tabNested2" data-coreui-target="#nested-tab2" class="nav-link" data-coreui-toggle="tab" role="tab" aria-controls="x-profile">Nested Tab2</button>',
          '    </nav>',
          '    <div class="tab-content">',
          '      <div class="tab-pane active" id="nested-tab1" role="tabpanel">Nested Tab1 Content</div>',
          '      <div class="tab-pane" id="nested-tab2" role="tabpanel">Nested Tab2 Content</div>',
          '    </div>',
          '  </div>',
          '  <div class="tab-pane active" id="x-tab2" role="tabpanel">Tab2 Content</div>',
          '  <div class="tab-pane" id="x-tab3" role="tabpanel">Tab3 Content</div>',
          '</div>'
        ].join('')

        const tab1El = fixtureEl.querySelector('#tab1')
        const tabNested2El = fixtureEl.querySelector('#tabNested2')
        const xTab1El = fixtureEl.querySelector('#x-tab1')

        tabNested2El.addEventListener('shown.coreui.tab', () => {
          expect(xTab1El).toHaveClass('active')
          resolve()
        })

        tab1El.addEventListener('shown.coreui.tab', () => {
          expect(xTab1El).toHaveClass('active')
          tabNested2El.click()
        })

        tab1El.click()
      })
    })

    it('should not remove fade class if no active pane is present', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation"><button type="button" id="tab-home" data-coreui-target="#home" class="nav-link" data-coreui-toggle="tab" role="tab">Home</button></li>',
          '  <li class="nav-item" role="presentation"><button type="button" id="tab-profile" data-coreui-target="#profile" class="nav-link" data-coreui-toggle="tab" role="tab">Profile</button></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane fade" id="home" role="tabpanel"></div>',
          '  <div class="tab-pane fade" id="profile" role="tabpanel"></div>',
          '</div>'
        ].join('')

        const triggerTabProfileEl = fixtureEl.querySelector('#tab-profile')
        const triggerTabHomeEl = fixtureEl.querySelector('#tab-home')
        const tabProfileEl = fixtureEl.querySelector('#profile')
        const tabHomeEl = fixtureEl.querySelector('#home')

        triggerTabHomeEl.addEventListener('shown.coreui.tab', () => {
          setTimeout(() => {
            expect(tabProfileEl).toHaveClass('fade')
            expect(tabProfileEl).not.toHaveClass('show')

            expect(tabHomeEl).toHaveClass('fade')
            expect(tabHomeEl).toHaveClass('show')

            resolve()
          }, 10)
        })

        triggerTabProfileEl.addEventListener('shown.coreui.tab', () => {
          setTimeout(() => {
            expect(tabProfileEl).toHaveClass('fade')
            expect(tabProfileEl).toHaveClass('show')
            triggerTabHomeEl.click()
          }, 10)
        })

        triggerTabProfileEl.click()
      })
    })

    it('should add `show` class to tab panes if there is no `.fade` class', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation">',
          '    <button type="button" class="nav-link nav-tab" data-coreui-target="#home" role="tab" data-coreui-toggle="tab">Home</button>',
          '  </li>',
          '  <li class="nav-item" role="presentation">',
          '    <button type="button" id="secondNav" class="nav-link nav-tab" data-coreui-target="#profile" role="tab" data-coreui-toggle="tab">Profile</button>',
          '  </li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div role="tabpanel" class="tab-pane" id="home">test 1</div>',
          '  <div role="tabpanel" class="tab-pane" id="profile">test 2</div>',
          '</div>'
        ].join('')

        const secondNavEl = fixtureEl.querySelector('#secondNav')

        secondNavEl.addEventListener('shown.coreui.tab', () => {
          expect(fixtureEl.querySelectorAll('.tab-content .show')).toHaveSize(1)
          resolve()
        })

        secondNavEl.click()
      })
    })

    it('should add show class to tab panes if there is a `.fade` class', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation">',
          '    <button type="button" class="nav-link nav-tab" data-coreui-target="#home" role="tab" data-coreui-toggle="tab">Home</button>',
          '  </li>',
          '  <li class="nav-item" role="presentation">',
          '    <button type="button" id="secondNav" class="nav-link nav-tab" data-coreui-target="#profile" role="tab" data-coreui-toggle="tab">Profile</button>',
          '  </li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div role="tabpanel" class="tab-pane fade" id="home">test 1</div>',
          '  <div role="tabpanel" class="tab-pane fade" id="profile">test 2</div>',
          '</div>'
        ].join('')

        const secondNavEl = fixtureEl.querySelector('#secondNav')

        secondNavEl.addEventListener('shown.coreui.tab', () => {
          setTimeout(() => {
            expect(fixtureEl.querySelectorAll('.show')).toHaveSize(1)
            resolve()
          }, 10)
        })

        secondNavEl.click()
      })
    })

    it('should prevent default when the trigger is <a> or <area>', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav" role="tablist">',
          '  <li><a type="button" href="#test"  class="active" role="tab" data-coreui-toggle="tab">Home</a></li>',
          '  <li><a type="button" href="#test2" role="tab" data-coreui-toggle="tab">Home</a></li>',
          '</ul>'
        ].join('')

        const tabEl = fixtureEl.querySelector('[href="#test2"]')
        const spy = spyOn(Event.prototype, 'preventDefault').and.callThrough()

        tabEl.addEventListener('shown.coreui.tab', () => {
          expect(tabEl).toHaveClass('active')
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        tabEl.click()
      })
    })

    it('should not fire shown when tab has disabled attribute', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation"><button type="button" data-coreui-target="#home" class="nav-link active" role="tab" aria-selected="true">Home</button></li>',
          '  <li class="nav-item" role="presentation"><button type="button" data-coreui-target="#profile" class="nav-link" disabled role="tab">Profile</button></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="home" role="tabpanel"></div>',
          '  <div class="tab-pane" id="profile" role="tabpanel"></div>',
          '</div>'
        ].join('')

        const triggerDisabled = fixtureEl.querySelector('button[disabled]')
        triggerDisabled.addEventListener('shown.coreui.tab', () => {
          reject(new Error('should not trigger shown event'))
        })

        triggerDisabled.click()
        setTimeout(() => {
          expect().nothing()
          resolve()
        }, 30)
      })
    })

    it('should not fire shown when tab has disabled class', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation"><a href="#home" class="nav-link active" role="tab" aria-selected="true">Home</a></li>',
          '  <li class="nav-item" role="presentation"><a href="#profile" class="nav-link disabled" role="tab">Profile</a></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="home" role="tabpanel"></div>',
          '  <div class="tab-pane" id="profile" role="tabpanel"></div>',
          '</div>'
        ].join('')

        const triggerDisabled = fixtureEl.querySelector('a.disabled')

        triggerDisabled.addEventListener('shown.coreui.tab', () => {
          reject(new Error('should not trigger shown event'))
        })

        triggerDisabled.click()
        setTimeout(() => {
          expect().nothing()
          resolve()
        }, 30)
      })
    })
  })

  describe('hash target', () => {
    it('should scroll the trigger, show the pane, then scroll the pane on load', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation"><button type="button" data-coreui-toggle="tab" data-coreui-target="#homeHash" class="nav-link active" role="tab" aria-selected="true">Home</button></li>',
          '  <li class="nav-item" role="presentation"><button type="button" id="triggerProfileHash" data-coreui-toggle="tab" data-coreui-target="#profileHash" class="nav-link" role="tab">Profile</button></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="homeHash" role="tabpanel"></div>',
          '  <div class="tab-pane" id="profileHash" role="tabpanel" data-coreui-hash></div>',
          '</div>'
        ].join('')

        const trigger = fixtureEl.querySelector('#triggerProfileHash')
        const pane = fixtureEl.querySelector('#profileHash')
        const triggerScrollSpy = spyOn(trigger, 'scrollIntoView')

        spyOn(pane, 'scrollIntoView').and.callFake(() => {
          expect(triggerScrollSpy).toHaveBeenCalled()
          expect(trigger).toHaveClass('active')
          expect(pane).toHaveClass('active')
          resolve()
        })

        setHash('profileHash')
        window.dispatchEvent(createEvent('load'))
      })
    })

    it('should scroll the trigger, show the pane, then scroll the pane on hashchange', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation"><button type="button" data-coreui-toggle="tab" data-coreui-target="#homeHashChange" class="nav-link active" role="tab" aria-selected="true">Home</button></li>',
          '  <li class="nav-item" role="presentation"><button type="button" id="triggerProfileHashChange" data-coreui-toggle="tab" data-coreui-target="#profileHashChange" class="nav-link" role="tab">Profile</button></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="homeHashChange" role="tabpanel"></div>',
          '  <div class="tab-pane" id="profileHashChange" role="tabpanel" data-coreui-hash></div>',
          '</div>'
        ].join('')

        const trigger = fixtureEl.querySelector('#triggerProfileHashChange')
        const pane = fixtureEl.querySelector('#profileHashChange')
        const triggerScrollSpy = spyOn(trigger, 'scrollIntoView')

        spyOn(pane, 'scrollIntoView').and.callFake(() => {
          expect(triggerScrollSpy).toHaveBeenCalled()
          expect(trigger).toHaveClass('active')
          expect(pane).toHaveClass('active')
          resolve()
        })

        setHash('profileHashChange')
        window.dispatchEvent(createEvent('hashchange'))
      })
    })

    it('should focus the pane after it opens from the hash', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation"><button type="button" data-coreui-toggle="tab" data-coreui-target="#homeHashFocus" class="nav-link active" role="tab" aria-selected="true">Home</button></li>',
          '  <li class="nav-item" role="presentation"><button type="button" id="triggerProfileHashFocus" data-coreui-toggle="tab" data-coreui-target="#profileHashFocus" class="nav-link" role="tab">Profile</button></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="homeHashFocus" role="tabpanel" tabindex="0"></div>',
          '  <div class="tab-pane" id="profileHashFocus" role="tabpanel" tabindex="0" data-coreui-hash></div>',
          '</div>'
        ].join('')

        const pane = fixtureEl.querySelector('#profileHashFocus')

        pane.addEventListener('focus', () => {
          expect(pane).toHaveClass('active')
          expect(document.activeElement).toBe(pane)
          resolve()
        })

        setHash('profileHashFocus')
        window.dispatchEvent(createEvent('hashchange'))
      })
    })

    it('should focus the pane a link in the active pane points to', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-tabs" role="tablist">',
          '  <li class="nav-item" role="presentation"><button type="button" data-coreui-toggle="tab" data-coreui-target="#homeHashLink" class="nav-link active" role="tab" aria-selected="true">Home</button></li>',
          '  <li class="nav-item" role="presentation"><button type="button" data-coreui-toggle="tab" data-coreui-target="#profileHashLink" class="nav-link" role="tab">Profile</button></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="homeHashLink" role="tabpanel" tabindex="0"><a href="#profileHashLink">Profile</a></div>',
          '  <div class="tab-pane" id="profileHashLink" role="tabpanel" tabindex="0" data-coreui-hash></div>',
          '</div>'
        ].join('')

        const pane = fixtureEl.querySelector('#profileHashLink')
        fixtureEl.querySelector('a').focus()

        pane.addEventListener('focus', () => {
          expect(document.activeElement).toBe(pane)
          resolve()
        })

        setHash('profileHashLink')
        window.dispatchEvent(createEvent('hashchange'))
      })
    })

    it('should open the pane of a pill trigger linked by href', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<ul class="nav nav-pills" role="tablist">',
          '  <li class="nav-item" role="presentation"><a href="#homeHashPill" data-coreui-toggle="pill" class="nav-link active" role="tab" aria-selected="true">Home</a></li>',
          '  <li class="nav-item" role="presentation"><a href="#profileHashPill" id="triggerProfileHashPill" data-coreui-toggle="pill" class="nav-link" role="tab">Profile</a></li>',
          '</ul>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="homeHashPill" role="tabpanel"></div>',
          '  <div class="tab-pane" id="profileHashPill" role="tabpanel" data-coreui-hash></div>',
          '</div>'
        ].join('')

        const trigger = fixtureEl.querySelector('#triggerProfileHashPill')
        const pane = fixtureEl.querySelector('#profileHashPill')

        spyOn(pane, 'scrollIntoView').and.callFake(() => {
          expect(trigger).toHaveClass('active')
          expect(pane).toHaveClass('active')
          resolve()
        })

        setHash('profileHashPill')
        window.dispatchEvent(createEvent('hashchange'))
      })
    })

    it('should leave a pane whose tab is disabled hidden', () => {
      fixtureEl.innerHTML = [
        '<ul class="nav nav-tabs" role="tablist">',
        '  <li class="nav-item" role="presentation"><button type="button" id="triggerHomeHashDisabled" data-coreui-toggle="tab" data-coreui-target="#homeHashDisabled" class="nav-link active" role="tab" aria-selected="true">Home</button></li>',
        '  <li class="nav-item" role="presentation"><button type="button" id="triggerOffHashDisabled" data-coreui-toggle="tab" data-coreui-target="#offHashDisabled" class="nav-link" role="tab" disabled>Off</button></li>',
        '</ul>',
        '<div class="tab-content">',
        '  <div class="tab-pane active" id="homeHashDisabled" role="tabpanel"></div>',
        '  <div class="tab-pane" id="offHashDisabled" role="tabpanel" data-coreui-hash></div>',
        '</div>'
      ].join('')

      const showSpy = spyOn(Tab.prototype, 'show').and.callThrough()

      setHash('offHashDisabled')
      window.dispatchEvent(createEvent('hashchange'))

      expect(showSpy).not.toHaveBeenCalled()
      expect(fixtureEl.querySelector('#triggerOffHashDisabled')).not.toHaveClass('active')
      expect(fixtureEl.querySelector('#triggerHomeHashDisabled')).toHaveClass('active')
    })

    it('should open the pane of a list trigger when the pane is labelled by something else', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<h3 id="listHashHeading">Settings</h3>',
          '<div class="list-group" role="tablist">',
          '  <a href="#homeHashList" data-coreui-toggle="list" class="list-group-item active" role="tab" aria-selected="true">Home</a>',
          '  <a href="#profileHashList" id="triggerProfileHashList" data-coreui-toggle="list" class="list-group-item" role="tab">Profile</a>',
          '</div>',
          '<div class="tab-content">',
          '  <div class="tab-pane active" id="homeHashList" role="tabpanel"></div>',
          '  <div class="tab-pane" id="profileHashList" role="tabpanel" aria-labelledby="listHashHeading" data-coreui-hash></div>',
          '</div>'
        ].join('')

        const trigger = fixtureEl.querySelector('#triggerProfileHashList')
        const pane = fixtureEl.querySelector('#profileHashList')

        spyOn(pane, 'scrollIntoView').and.callFake(() => {
          expect(trigger).toHaveClass('active')
          expect(pane).toHaveClass('active')
          resolve()
        })

        setHash('profileHashList')
        window.dispatchEvent(createEvent('hashchange'))
      })
    })

    it('should scroll an already-active hash tab pane into view', () => {
      fixtureEl.innerHTML = [
        '<ul class="nav nav-tabs" role="tablist">',
        '  <li class="nav-item" role="presentation"><button type="button" data-coreui-toggle="tab" data-coreui-target="#homeHashOpen" class="nav-link active" role="tab" aria-selected="true">Home</button></li>',
        '</ul>',
        '<div class="tab-content">',
        '  <div class="tab-pane active" id="homeHashOpen" role="tabpanel" data-coreui-hash></div>',
        '</div>'
      ].join('')

      const pane = fixtureEl.querySelector('#homeHashOpen')
      const scrollSpy = spyOn(pane, 'scrollIntoView')
      const showSpy = spyOn(Tab.prototype, 'show').and.callThrough()

      setHash('homeHashOpen')
      window.dispatchEvent(createEvent('load'))

      expect(showSpy).not.toHaveBeenCalled()
      expect(scrollSpy).toHaveBeenCalled()
    })

    it('should ignore tab panes without data-coreui-hash', () => {
      fixtureEl.innerHTML = [
        '<ul class="nav nav-tabs" role="tablist">',
        '  <li class="nav-item" role="presentation"><button type="button" data-coreui-toggle="tab" data-coreui-target="#homeNoHash" class="nav-link active" role="tab" aria-selected="true">Home</button></li>',
        '  <li class="nav-item" role="presentation"><button type="button" id="triggerProfileNoHash" data-coreui-toggle="tab" data-coreui-target="#profileNoHash" class="nav-link" role="tab">Profile</button></li>',
        '</ul>',
        '<div class="tab-content">',
        '  <div class="tab-pane active" id="homeNoHash" role="tabpanel"></div>',
        '  <div class="tab-pane" id="profileNoHash" role="tabpanel"></div>',
        '</div>'
      ].join('')

      const trigger = fixtureEl.querySelector('#triggerProfileNoHash')
      const showSpy = spyOn(Tab.prototype, 'show').and.callThrough()

      setHash('profileNoHash')
      window.dispatchEvent(createEvent('load'))

      expect(trigger).not.toHaveClass('active')
      expect(showSpy).not.toHaveBeenCalled()
    })
  })
})
