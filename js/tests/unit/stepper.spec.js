// stepper.spec.js
import Stepper from '../../src/stepper.js'
import { clearFixture, getFixture, jQueryMock } from '../helpers/fixture.js'

describe('Stepper', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  const steps = ({ count = 3, current = 1, buttons = true, panes = true, contents = false, actions = false, attrs = '' } = {}) => {
    const items = Array.from({ length: count }, (_, index) => {
      const number = index + 1
      const isButton = Array.isArray(buttons) ? buttons.includes(number) : buttons
      const marker = number === current ? ' aria-current="step"' : ''
      const label = isButton ?
        `<button type="button" class="stepper-button"${marker}>Step ${number}</button>` :
        `Step ${number}`
      const content = contents ? `<div class="stepper-step-content"><input id="content-input-${number}"><button type="button" data-coreui-stepper-action="next" id="content-next-${number}">Next</button></div>` : ''
      const liMarker = !isButton && number === current ? ' aria-current="step"' : ''
      return `<li class="stepper-item"${liMarker}>${label}${content}</li>`
    }).join('')
    const paneMarkup = panes && !contents ?
      `<div class="stepper-content">${Array.from({ length: count }, (_, index) => `<div class="stepper-pane"><input id="pane-input-${index + 1}"><button type="button" id="pane-next-${index + 1}" data-coreui-stepper-action="next">Next</button></div>`).join('')}</div>` :
      ''
    const actionMarkup = actions ?
      '<div class="stepper-actions"><button type="button" data-coreui-stepper-action="prev">Prev</button><button type="button" data-coreui-stepper-action="next">Next</button><button type="button" data-coreui-stepper-action="finish">Finish</button></div>' :
      ''

    return `<div class="stepper" data-coreui-stepper ${attrs}><ol class="stepper-steps">${items}</ol>${paneMarkup}${actionMarkup}</div>`
  }

  const setup = (options = {}, config = {}) => {
    fixtureEl.innerHTML = steps(options)
    const element = fixtureEl.querySelector('.stepper')
    const stepper = new Stepper(element, config)
    const items = [...element.querySelectorAll('.stepper-item')]
    return { element, items, stepper }
  }

  const state = items => items.map(item => {
    const label = item.querySelector(':scope > .stepper-button, :scope > .stepper-label')
    const current = label.matches('[aria-current="step"]') || item.matches('[aria-current="step"]')
    return [item.classList.contains('active'), item.classList.contains('complete'), current]
  })

  const wait = (ms = 50) => new Promise(resolve => {
    setTimeout(resolve, ms)
  })

  describe('Default', () => {
    it('should return plugin default config and types', () => {
      expect(Stepper.Default).toEqual({ ariaCurrentStepLabel: 'current step', beforeStepChange: null, linear: true })
      expect(Stepper.DefaultType).toEqual({ ariaCurrentStepLabel: 'string', beforeStepChange: '(function|null)', linear: 'boolean' })
      expect(Stepper.NAME).toEqual('stepper')
    })
  })

  describe('step states', () => {
    it('should put .active on reached steps, .complete before the current and aria-current on the current', () => {
      const { items, stepper } = setup({}, { linear: false })

      stepper.showStep(3)

      expect(state(items)).toEqual([[true, true, false], [true, true, false], [true, false, true]])
    })

    it('should mark every step .active.complete without aria-current after finish()', () => {
      const { element, items, stepper } = setup({ current: 3 })

      stepper.finish()

      expect(state(items)).toEqual([[true, true, false], [true, true, false], [true, true, false]])
      expect(element.querySelector('[aria-selected="true"]')).toBeNull()
    })

    it('should derive the states from the start step after reset(), also when it is not the first step', () => {
      const { items, stepper } = setup({ current: 2 }, { linear: false })

      stepper.showStep(3)
      stepper.finish()
      stepper.reset()

      expect(state(items)).toEqual([[true, true, false], [true, false, true], [false, false, false]])
    })

    it('should start from aria-current over the last .active and align every marker at start', () => {
      fixtureEl.innerHTML = `<div class="stepper" data-coreui-stepper><ol class="stepper-steps">
        <li class="stepper-item active"><button type="button" class="stepper-button">One</button></li>
        <li class="stepper-item active"><button type="button" class="stepper-button" aria-current="step">Two</button></li>
        <li class="stepper-item active complete"><button type="button" class="stepper-button">Three</button></li>
        <li class="stepper-item active"><button type="button" class="stepper-button">Four</button></li>
      </ol></div>`
      const items = [...fixtureEl.querySelectorAll('.stepper-item')]

      // eslint-disable-next-line no-new
      new Stepper(fixtureEl.querySelector('.stepper'))

      expect(state(items)).toEqual([[true, true, false], [true, false, true], [false, false, false], [false, false, false]])
    })

    it('should open the start step when the page gave a step an id', () => {
      fixtureEl.innerHTML = steps().replace('<li class="stepper-item">', '<li class="stepper-item" id="first-step">')
      const element = fixtureEl.querySelector('.stepper')

      new Stepper(element) // eslint-disable-line no-new

      expect(element.querySelectorAll('.stepper-pane')[0]).toHaveClass('show')
    })

    it('should start from the last .active when no step has aria-current', () => {
      fixtureEl.innerHTML = `<div class="stepper" data-coreui-stepper><ol class="stepper-steps">
        <li class="stepper-item active"><button type="button" class="stepper-button">One</button></li>
        <li class="stepper-item active"><button type="button" class="stepper-button">Two</button></li>
        <li class="stepper-item active"><button type="button" class="stepper-button">Three</button></li>
      </ol></div>`
      const items = [...fixtureEl.querySelectorAll('.stepper-item')]

      // eslint-disable-next-line no-new
      new Stepper(fixtureEl.querySelector('.stepper'))

      expect(state(items)[2]).toEqual([true, false, true])
    })
  })

  describe('beforeStepChange', () => {
    it('should be asked once going forward from a step button, next(), showStep() and the next action', () => {
      const gate = jasmine.createSpy('gate')
      const { element, items, stepper } = setup({ count: 5, actions: true }, { beforeStepChange: gate, linear: false })

      items[1].querySelector('.stepper-button').click()
      stepper.next()
      stepper.showStep(4)
      element.querySelector('.stepper-actions [data-coreui-stepper-action="next"]').click()

      expect(gate.calls.allArgs()).toEqual([
        [{ finish: false, from: 1, to: 2 }],
        [{ finish: false, from: 2, to: 3 }],
        [{ finish: false, from: 3, to: 4 }],
        [{ finish: false, from: 4, to: 5 }]
      ])
    })

    it('should not be asked going back, on reset() or update()', () => {
      const gate = jasmine.createSpy('gate')
      const { items, stepper } = setup({ current: 3 }, { beforeStepChange: gate, linear: false })

      stepper.prev()
      items[0].querySelector('.stepper-button').click()
      stepper.showStep(1)
      stepper.reset()
      stepper.update()

      expect(gate).not.toHaveBeenCalled()
    })

    it('should be asked before finishing, with to null', () => {
      const gate = jasmine.createSpy('gate')
      const { stepper } = setup({ current: 3 }, { beforeStepChange: gate })

      stepper.next()

      expect(gate).toHaveBeenCalledTimes(1)
      expect(gate).toHaveBeenCalledWith({ finish: true, from: 3, to: null })
    })

    it('should stop only on false', () => {
      const results = [false, undefined, true, 0]
      const { items, stepper } = setup({ count: 5 }, { beforeStepChange: () => results.shift(), linear: false })

      stepper.next()
      expect(state(items)[0][2]).toBeTrue()
      stepper.next()
      expect(state(items)[1][2]).toBeTrue()
      stepper.next()
      expect(state(items)[2][2]).toBeTrue()
      stepper.next()
      expect(state(items)[3][2]).toBeTrue()
    })

    it('should change nothing and fire nothing when it refuses', () => {
      const { element, items, stepper } = setup({}, { beforeStepChange: () => false })
      const spy = jasmine.createSpy('events')
      element.addEventListener('stepChange.coreui.stepper', spy)
      element.addEventListener('stepChanged.coreui.stepper', spy)
      element.addEventListener('finish.coreui.stepper', spy)
      const focused = document.activeElement
      const regions = document.querySelectorAll('[aria-live]').length

      stepper.next()
      stepper.showStep(3)

      expect(spy).not.toHaveBeenCalled()
      expect(state(items)[0]).toEqual([true, false, true])
      expect(document.activeElement).toBe(focused)
      expect(document.querySelectorAll('[aria-live]')).toHaveSize(regions)
    })

    it('should not finish when it refuses the finish', () => {
      const spy = jasmine.createSpy('finish')
      const { element, items, stepper } = setup({ current: 3 }, { beforeStepChange: ({ finish }) => !finish })
      element.addEventListener('finish.coreui.stepper', spy)

      stepper.finish()

      expect(spy).not.toHaveBeenCalled()
      expect(state(items)[2]).toEqual([true, false, true])
    })

    it('should let an exception through and keep the step', () => {
      const { items, stepper } = setup({}, {
        beforeStepChange() {
          throw new Error('page')
        }
      })

      expect(() => stepper.next()).toThrowError('page')
      expect(state(items)[0][2]).toBeTrue()
      stepper.prev()
    })

    it('should ignore navigation called from inside the gate', () => {
      const ref = {}
      const gate = jasmine.createSpy('gate').and.callFake(() => {
        ref.stepper.next()
        ref.stepper.showStep(3)
        ref.stepper.finish()
        ref.stepper.reset()
        return true
      })
      const { items, stepper } = setup({}, { beforeStepChange: gate, linear: false })
      ref.stepper = stepper

      stepper.next()

      expect(gate).toHaveBeenCalledTimes(1)
      expect(state(items)[1][2]).toBeTrue()
    })

    it('should not be asked when there is no current step', () => {
      fixtureEl.innerHTML = '<div class="stepper" data-coreui-stepper><ol class="stepper-steps"><li class="stepper-item"><button type="button" class="stepper-button">One</button></li><li class="stepper-item"><button type="button" class="stepper-button">Two</button></li></ol></div>'
      const gate = jasmine.createSpy('gate')
      const stepper = new Stepper(fixtureEl.querySelector('.stepper'), { beforeStepChange: gate })

      stepper.showStep(1)

      expect(gate).not.toHaveBeenCalled()
    })
  })

  describe('linear mode', () => {
    it('should disable step buttons further than the next one and not ask the gate for a skip', () => {
      const gate = jasmine.createSpy('gate')
      const { items, stepper } = setup({ count: 4 }, { beforeStepChange: gate })
      const buttons = items.map(item => item.querySelector('.stepper-button'))

      expect(buttons.map(button => button.disabled)).toEqual([false, false, true, true])
      stepper.showStep(3)

      expect(gate).not.toHaveBeenCalled()
      expect(state(items)[0][2]).toBeTrue()
    })

    it('should let any step be reached when linear is false', () => {
      const { items, stepper } = setup({ count: 4 }, { linear: false })

      stepper.showStep(4)

      expect(state(items)[3][2]).toBeTrue()
      expect(items.some(item => item.querySelector('.stepper-button').disabled)).toBeFalse()
    })
  })

  describe('counted steps', () => {
    it('should count a step without a button and finish on the last li', () => {
      const { element, items, stepper } = setup({ buttons: [1, 2], actions: true }, { linear: false })
      const next = element.querySelector('.stepper-actions [data-coreui-stepper-action="next"]')
      const finish = element.querySelector('.stepper-actions [data-coreui-stepper-action="finish"]')

      stepper.next()
      expect([next.hidden, finish.hidden]).toEqual([false, true])
      stepper.next()
      expect([next.hidden, finish.hidden]).toEqual([true, false])
      expect(state(items)[2][2]).toBeTrue()
    })

    it('should start moving when no step has a button', () => {
      const { element, items } = setup({ buttons: false, actions: true })
      const next = element.querySelector('.stepper-actions [data-coreui-stepper-action="next"]')
      const finish = element.querySelector('.stepper-actions [data-coreui-stepper-action="finish"]')

      expect([next.hidden, finish.hidden]).toEqual([false, true])
      next.click()
      expect(state(items)[1][2]).toBeTrue()
    })

    it('should skip a step whose button the page marked .disabled, so next() finishes before it', () => {
      fixtureEl.innerHTML = steps({ actions: true })
      fixtureEl.querySelectorAll('.stepper-button')[2].classList.add('disabled')
      const element = fixtureEl.querySelector('.stepper')
      const spy = jasmine.createSpy('finish')
      element.addEventListener('finish.coreui.stepper', spy)
      const stepper = new Stepper(element, { linear: false })

      stepper.next()
      expect(element.querySelector('[data-coreui-stepper-action="finish"]').hidden).toBeFalse()
      stepper.next()

      expect(spy).toHaveBeenCalled()
    })

    it('should skip a step whose button the page marked .disabled going back with prev()', () => {
      fixtureEl.innerHTML = steps({ current: 3 })
      fixtureEl.querySelectorAll('.stepper-button')[1].classList.add('disabled')
      const stepper = new Stepper(fixtureEl.querySelector('.stepper'), { linear: false })

      stepper.prev()

      expect(state([...fixtureEl.querySelectorAll('.stepper-item')]).map(entry => entry[2])).toEqual([true, false, false])
    })

    it('should not open a step whose button the page marked .disabled after start when it is clicked', () => {
      const { items } = setup({}, { linear: false })
      const button = items[1].querySelector('.stepper-button')
      button.classList.add('disabled')

      button.click()

      expect(state(items).map(entry => entry[2])).toEqual([true, false, false])
    })

    it('should find the steps of a list wrapped in .stepper-overflow', () => {
      fixtureEl.innerHTML = steps().replace('<ol class="stepper-steps">', '<div class="stepper-overflow"><ol class="stepper-steps">').replace('</ol>', '</ol></div>')
      const stepper = new Stepper(fixtureEl.querySelector('.stepper'))

      stepper.next()

      expect(state([...fixtureEl.querySelectorAll('.stepper-item')])[1][2]).toBeTrue()
      expect(fixtureEl.querySelectorAll('.stepper-pane')[1]).toHaveClass('show')
    })
  })

  describe('finish()', () => {
    it('should do nothing before the last step', () => {
      const spy = jasmine.createSpy('finish')
      const { element, stepper } = setup()
      element.addEventListener('finish.coreui.stepper', spy)

      stepper.finish()

      expect(spy).not.toHaveBeenCalled()
    })

    it('should make the finished state terminal until reset()', () => {
      const { items, stepper } = setup({ current: 3 }, { linear: false })

      stepper.finish()
      stepper.prev()
      stepper.showStep(1)
      stepper.next()
      items[0].querySelector('.stepper-button').click()

      expect(items.every(item => item.classList.contains('complete'))).toBeTrue()
      stepper.reset()
      expect(state(items)[2][2]).toBeTrue()
    })

    it('should disable the step buttons and hide .stepper-actions', () => {
      const { element, items, stepper } = setup({ current: 3, actions: true })

      stepper.finish()

      expect(items.every(item => item.querySelector('.stepper-button').disabled)).toBeTrue()
      expect(element.querySelector('.stepper-actions').hidden).toBeTrue()
    })
  })

  describe('reset()', () => {
    it('should not touch forms in the steps', () => {
      fixtureEl.innerHTML = steps({ current: 2 }).replace('<input id="pane-input-1">', '<form><input id="pane-input-1" value="a"></form>')
      const stepper = new Stepper(fixtureEl.querySelector('.stepper'), { linear: false })
      const input = fixtureEl.querySelector('#pane-input-1')
      input.value = 'typed'

      stepper.reset()

      expect(input.value).toEqual('typed')
    })

    it('should fire stepChange, reset and stepChanged in this order when it changes the step', () => {
      const { element, stepper } = setup({}, { linear: false })
      const seen = []

      stepper.showStep(3)
      for (const name of ['stepChange', 'reset', 'stepChanged']) {
        element.addEventListener(`${name}.coreui.stepper`, event => seen.push([name, event.index]))
      }

      stepper.reset()

      expect(seen).toEqual([['stepChange', 1], ['reset', undefined], ['stepChanged', 1]])
    })
  })

  describe('events', () => {
    it('should fire stepChange before the change and stepChanged after it, with the 1-based index', () => {
      const { element, items, stepper } = setup({}, { linear: false })
      const seen = []

      element.addEventListener('stepChange.coreui.stepper', event => seen.push(['stepChange', event.index, state(items)[1][2]]))
      element.addEventListener('stepChanged.coreui.stepper', event => seen.push(['stepChanged', event.index, state(items)[1][2]]))
      stepper.next()

      expect(seen).toEqual([['stepChange', 2, false], ['stepChanged', 2, true]])
    })

    it('should fire no step event for the current step, at start or on finish()', () => {
      fixtureEl.innerHTML = steps({ current: 3 })
      const element = fixtureEl.querySelector('.stepper')
      const spy = jasmine.createSpy('events')
      element.addEventListener('stepChange.coreui.stepper', spy)
      element.addEventListener('stepChanged.coreui.stepper', spy)
      const stepper = new Stepper(element)

      stepper.showStep(3)
      stepper.update()
      stepper.finish()

      expect(spy).not.toHaveBeenCalled()
    })
  })

  describe('update()', () => {
    it('should fall back to the last step and fire stepChanged when the page removes the current step', () => {
      const { element, items, stepper } = setup({}, { linear: false })
      const spy = jasmine.createSpy('stepChanged')
      element.addEventListener('stepChanged.coreui.stepper', spy)

      stepper.showStep(3)
      spy.calls.reset()
      items[2].remove()
      stepper.update()

      expect(spy).toHaveBeenCalledTimes(1)
      expect(spy).toHaveBeenCalledWith(jasmine.objectContaining({ index: 2 }))
      expect(state(items.slice(0, 2))).toEqual([[true, true, false], [true, false, true]])
    })

    it('should give a new step its roles and wrap its bare text in a label', () => {
      const { element, stepper } = setup({ buttons: false })
      const item = document.createElement('li')
      item.className = 'stepper-item'
      item.textContent = 'Four'
      element.querySelector('.stepper-steps').append(item)
      const pane = document.createElement('div')
      pane.className = 'stepper-pane'
      element.querySelector('.stepper-content').append(pane)

      stepper.update()

      expect(item.querySelector(':scope > .stepper-label').textContent).toEqual('Four')
      expect(pane.getAttribute('role')).toEqual('region')
      expect(pane.getAttribute('aria-label')).toEqual('Four')
    })

    it('should give a step inserted before the others ids that no other element has', () => {
      const { element, stepper } = setup({ count: 3 })
      const item = document.createElement('li')
      item.className = 'stepper-item'
      item.innerHTML = '<button type="button" class="stepper-button">New</button>'
      element.querySelectorAll('.stepper-item')[0].after(item)
      const pane = document.createElement('div')
      pane.className = 'stepper-pane'
      element.querySelectorAll('.stepper-pane')[0].after(pane)

      stepper.update()

      const button = item.querySelector('.stepper-button')
      expect(element.querySelectorAll(`[id="${button.id}"]`).length).toEqual(1)
      expect(element.querySelectorAll(`[id="${pane.id}"]`).length).toEqual(1)
      expect(button.getAttribute('aria-controls')).toEqual(pane.id)
    })

    it('should drop the tab roles when a step without a button turns the tabs into a list', () => {
      const { element, items, stepper } = setup()
      const item = document.createElement('li')
      item.className = 'stepper-item'
      item.textContent = 'Four'
      element.querySelector('.stepper-steps').append(item)
      const pane = document.createElement('div')
      pane.className = 'stepper-pane'
      element.querySelector('.stepper-content').append(pane)

      stepper.update()

      const buttons = items.map(step => step.querySelector('.stepper-button'))
      const panes = [...element.querySelectorAll('.stepper-pane')]
      expect(element.querySelector('.stepper-steps').hasAttribute('role')).toBeFalse()
      expect(element.querySelector('.stepper-steps').hasAttribute('aria-orientation')).toBeFalse()
      expect(items.some(step => step.hasAttribute('role'))).toBeFalse()
      expect(buttons.some(button => ['role', 'aria-selected', 'tabindex'].some(name => button.hasAttribute(name)))).toBeFalse()
      expect(panes.map(part => [part.getAttribute('role'), part.hasAttribute('tabindex')])).toEqual(panes.map(() => ['region', false]))
    })

    it('should drop aria-expanded when panes turn steps with contents into tabs', () => {
      const { element, items, stepper } = setup({ contents: true })
      const buttons = items.map(step => step.querySelector('.stepper-button'))

      expect(buttons[0].getAttribute('aria-expanded')).toEqual('true')

      element.insertAdjacentHTML('beforeend', '<div class="stepper-content"><div class="stepper-pane"></div><div class="stepper-pane"></div><div class="stepper-pane"></div></div>')
      stepper.update()

      expect(buttons.map(button => button.getAttribute('role'))).toEqual(['tab', 'tab', 'tab'])
      expect(buttons.some(button => button.hasAttribute('aria-expanded') || button.hasAttribute('aria-disabled'))).toBeFalse()
    })
  })

  describe('roles', () => {
    it('should use the tab pattern when every step has a button and there are panes', () => {
      const { element, items } = setup()
      const list = element.querySelector('.stepper-steps')
      const buttons = items.map(item => item.querySelector('.stepper-button'))
      const panes = [...element.querySelectorAll('.stepper-pane')]

      expect(list.getAttribute('role')).toEqual('tablist')
      expect(items.map(item => item.getAttribute('role'))).toEqual(['presentation', 'presentation', 'presentation'])
      expect(buttons.map(button => [button.getAttribute('role'), button.getAttribute('aria-selected'), button.getAttribute('tabindex')])).toEqual([
        ['tab', 'true', '0'], ['tab', 'false', '-1'], ['tab', 'false', '-1']
      ])
      expect(buttons[0].getAttribute('aria-current')).toEqual('step')
      expect(panes.map(pane => [pane.getAttribute('role'), pane.getAttribute('tabindex'), pane.getAttribute('aria-labelledby')])).toEqual(
        buttons.map(button => ['tabpanel', '0', button.id])
      )
      expect(buttons.map(button => button.getAttribute('aria-controls'))).toEqual(panes.map(pane => pane.id))
      expect(items.some(item => item.hasAttribute('aria-current'))).toBeFalse()
    })

    it('should keep the roles the markup gave the list and its items', () => {
      fixtureEl.innerHTML = steps({ buttons: [1, 2] }).replace('<ol class="stepper-steps">', '<ol class="stepper-steps" role="list">').replaceAll('<li class="stepper-item"', '<li role="listitem" class="stepper-item"')
      const list = fixtureEl.querySelector('.stepper-steps')

      new Stepper(fixtureEl.querySelector('.stepper')) // eslint-disable-line no-new

      expect(list.getAttribute('role')).toEqual('list')
      expect([...list.children].map(item => item.getAttribute('role'))).toEqual(['listitem', 'listitem', 'listitem'])
    })

    it('should use the list pattern when a step has no button, with aria-current on its li', () => {
      const { element, items } = setup({ buttons: [1, 2] })

      expect(element.querySelector('.stepper-steps').hasAttribute('role')).toBeFalse()
      expect(items[0].querySelector('.stepper-button').getAttribute('aria-current')).toEqual('step')
      expect(items[0].querySelector('.stepper-button').hasAttribute('role')).toBeFalse()
      expect(items[1].querySelector('.stepper-button').hasAttribute('tabindex')).toBeFalse()
      expect(items[2].querySelector('.stepper-label').getAttribute('tabindex')).toEqual('-1')
    })

    it('should give buttons with content aria-expanded, aria-controls and aria-disabled on the current one', () => {
      const { items } = setup({ contents: true })
      const buttons = items.map(item => item.querySelector('.stepper-button'))
      const contents = items.map(item => item.querySelector('.stepper-step-content'))

      expect(buttons.map(button => [button.getAttribute('aria-expanded'), button.getAttribute('aria-disabled')])).toEqual([
        ['true', 'true'], ['false', 'false'], ['false', 'false']
      ])
      expect(buttons.map(button => button.getAttribute('aria-controls'))).toEqual(contents.map(content => content.id))
      expect(contents.map(content => [content.getAttribute('role'), content.getAttribute('aria-labelledby')])).toEqual(
        buttons.map(button => ['region', button.id])
      )
    })

    it('should not take ids from the step text', () => {
      fixtureEl.innerHTML = '<div class="stepper" data-coreui-stepper><ol class="stepper-steps"><li class="stepper-item" aria-current="step">Same</li><li class="stepper-item">Same</li></ol><div class="stepper-content"><div class="stepper-pane"></div><div class="stepper-pane"></div></div></div>'
      // eslint-disable-next-line no-new
      new Stepper(fixtureEl.querySelector('.stepper'))
      const labels = [...fixtureEl.querySelectorAll('.stepper-label')]

      expect(labels[0].id).not.toEqual(labels[1].id)
      expect(labels[0].id).not.toContain('Same')
    })
  })

  describe('step labels', () => {
    it('should wrap the text of a step without a button in .stepper-label, keeping content and indicator out', () => {
      fixtureEl.innerHTML = `<div class="stepper" data-coreui-stepper><ol class="stepper-steps">
        <li class="stepper-item" aria-current="step"><span class="stepper-indicator">A</span><div>Create</div><small>Account</small><div class="stepper-step-content">Body</div></li>
      </ol></div>`
      // eslint-disable-next-line no-new
      new Stepper(fixtureEl.querySelector('.stepper'))
      const item = fixtureEl.querySelector('.stepper-item')
      const label = item.querySelector(':scope > .stepper-label')

      expect(label.textContent).toContain('Create')
      expect(label.textContent).toContain('Account')
      expect(label.querySelector('.stepper-step-content, .stepper-indicator')).toBeNull()
      expect(item.querySelector(':scope > .stepper-step-content')).not.toBeNull()
    })

    it('should add ariaCurrentStepLabel as visually hidden text only to the current label, not to the panel name', () => {
      const { element, items, stepper } = setup({ buttons: false }, { ariaCurrentStepLabel: 'bieżący krok' })
      const panes = [...element.querySelectorAll('.stepper-pane')]

      expect(items[0].querySelector('.stepper-label .visually-hidden').textContent.trim()).toEqual('bieżący krok')
      expect(items[1].querySelector('.visually-hidden')).toBeNull()
      expect(panes[0].getAttribute('aria-label')).toEqual('Step 1')

      stepper.next()

      expect(items[0].querySelector('.visually-hidden')).toBeNull()
      expect(items[1].querySelector('.stepper-label .visually-hidden')).not.toBeNull()
    })

    it('should not add the hidden text to a step with a button', () => {
      const { element } = setup()

      expect(element.querySelector('.visually-hidden')).toBeNull()
    })
  })

  describe('focus after a step change', () => {
    it('should move focus to the new step button when the panel that held it hides', () => {
      const { items } = setup({}, { linear: false })
      const next = fixtureEl.querySelector('#pane-next-1')

      next.focus()
      next.click()

      expect(document.activeElement).toBe(items[1].querySelector('.stepper-button'))
    })

    it('should move focus to the .stepper-label of a new step without a button', () => {
      const { items } = setup({ buttons: false })
      const next = fixtureEl.querySelector('#pane-next-1')

      next.focus()
      next.click()

      expect(document.activeElement).toBe(items[1].querySelector('.stepper-label'))
    })

    it('should leave focus on an action in .stepper-actions that stays visible', () => {
      const { element } = setup({ actions: true }, { linear: false })
      const next = element.querySelector('.stepper-actions [data-coreui-stepper-action="next"]')

      next.focus()
      next.click()

      expect(document.activeElement).toBe(next)
    })

    it('should move focus from a hidden Next to Finish in .stepper-actions', () => {
      const { element } = setup({ actions: true }, { linear: false })
      const next = element.querySelector('.stepper-actions [data-coreui-stepper-action="next"]')

      next.click()
      next.focus()
      next.click()

      expect(document.activeElement).toBe(element.querySelector('.stepper-actions [data-coreui-stepper-action="finish"]'))
    })

    describe('after a press that gave the clicked button no focus', () => {
      const pressAndClick = button => {
        document.activeElement.blur()
        button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
        button.click()
      }

      it('should move focus to the start step button when the reset handler removes the message the finish handler focused', () => {
        fixtureEl.innerHTML = steps({}).replace('</div></div></div>', '<button type="button" id="finish" data-coreui-stepper-action="finish">Finish</button></div></div></div>')
        const element = fixtureEl.querySelector('.stepper')
        const stepper = new Stepper(element, { linear: false })
        const message = document.createElement('div')
        message.innerHTML = '<p tabindex="-1">Done</p><button type="button" data-coreui-stepper-action="reset">Reset</button>'
        element.addEventListener('finish.coreui.stepper', () => {
          element.append(message)
          message.querySelector('p').focus()
        })
        element.addEventListener('reset.coreui.stepper', () => {
          message.remove()
        })

        stepper.showStep(3)
        pressAndClick(fixtureEl.querySelector('#finish'))
        message.querySelector('button').click()

        expect(document.activeElement).toBe(element.querySelector('.stepper-button'))
      })

      it('should move focus to the label of the new step when the panel of the pressed Next hides', () => {
        const { items } = setup({ buttons: false })

        pressAndClick(fixtureEl.querySelector('#pane-next-1'))

        expect(document.activeElement).toBe(items[1].querySelector('.stepper-label'))
      })

      it('should leave focus on the body for a pressed action in .stepper-actions that stays visible', () => {
        const { element } = setup({ actions: true }, { linear: false })

        pressAndClick(element.querySelector('.stepper-actions [data-coreui-stepper-action="next"]'))

        expect(document.activeElement).toBe(document.body)
      })

      it('should move focus from a pressed Next that hides to Finish in .stepper-actions', () => {
        const { element } = setup({ actions: true }, { linear: false })
        const next = element.querySelector('.stepper-actions [data-coreui-stepper-action="next"]')

        next.click()
        pressAndClick(next)

        expect(document.activeElement).toBe(element.querySelector('.stepper-actions [data-coreui-stepper-action="finish"]'))
      })

      it('should move focus to the new step button in a stepper the data API creates on the click', () => {
        fixtureEl.innerHTML = steps({})
        const element = fixtureEl.querySelector('.stepper')
        element.setAttribute('data-coreui-stepper', '')

        pressAndClick(fixtureEl.querySelector('#pane-next-1'))

        expect(Stepper.getInstance(element)).not.toBeNull()
        expect(document.activeElement).toBe(element.querySelectorAll('.stepper-item')[1].querySelector('.stepper-button'))
      })

      it('should move focus to the start step button after a press on a Reset the reset handler hides', () => {
        fixtureEl.innerHTML = steps({}).replace('</ol>', '</ol><div id="message" hidden><button type="button" data-coreui-stepper-action="reset" id="reset">Reset</button></div>')
        const element = fixtureEl.querySelector('.stepper')
        const stepper = new Stepper(element, { linear: false })
        const message = fixtureEl.querySelector('#message')
        element.addEventListener('reset.coreui.stepper', () => {
          message.hidden = true
        })

        stepper.showStep(3)
        stepper.finish()
        message.hidden = false
        pressAndClick(fixtureEl.querySelector('#reset'))

        expect(document.activeElement).toBe(element.querySelector('.stepper-button'))
      })
    })
  })

  describe('vertical content', () => {
    it('should open the current content and hide the others', () => {
      const { items } = setup({ contents: true })
      const contents = items.map(item => item.querySelector('.stepper-step-content'))

      expect(contents.map(content => [content.classList.contains('show'), content.getAttribute('aria-hidden')])).toEqual([
        [true, 'false'], [false, 'true'], [false, 'true']
      ])
    })

    it('should fire stepChanged after the content opens', async () => {
      const { element, stepper } = setup({ contents: true }, { linear: false })
      const spy = jasmine.createSpy('stepChanged')
      element.addEventListener('stepChanged.coreui.stepper', spy)

      stepper.next()
      expect(spy).not.toHaveBeenCalled()
      await wait(400)

      expect(spy).toHaveBeenCalledTimes(1)
      expect(spy).toHaveBeenCalledWith(jasmine.objectContaining({ index: 2 }))
    })

    it('should ignore a Next in the content of a step that is not current', () => {
      const { items } = setup({ contents: true }, { linear: false })

      fixtureEl.querySelector('#content-next-3').click()

      expect(state(items)[0][2]).toBeTrue()
    })
  })

  describe('keyboard', () => {
    const press = (element, key, init = {}) => {
      const event = new KeyboardEvent('keydown', {
        key, bubbles: true, cancelable: true, ...init
      })
      element.dispatchEvent(event)
      return event
    }

    it('should move focus with arrows, Home and End in the tab pattern, wrapping at the ends', () => {
      const { items } = setup({}, { linear: false })
      const buttons = items.map(item => item.querySelector('.stepper-button'))

      buttons[0].focus()
      press(buttons[0], 'ArrowLeft')
      expect(document.activeElement).toBe(buttons[2])
      press(buttons[2], 'Home')
      expect(document.activeElement).toBe(buttons[0])
      press(buttons[0], 'End')
      expect(document.activeElement).toBe(buttons[2])
      press(buttons[2], 'ArrowRight')
      expect(document.activeElement).toBe(buttons[0])
    })

    it('should reverse left and right in rtl', () => {
      const { element, items } = setup({}, { linear: false })
      element.setAttribute('dir', 'rtl')
      const buttons = items.map(item => item.querySelector('.stepper-button'))

      buttons[0].focus()
      press(buttons[0], 'ArrowLeft')

      expect(document.activeElement).toBe(buttons[1])
    })

    it('should skip disabled buttons and not activate a step by focus', () => {
      const { items } = setup({ count: 4 })
      const buttons = items.map(item => item.querySelector('.stepper-button'))

      buttons[0].focus()
      press(buttons[0], 'ArrowRight')
      press(buttons[1], 'ArrowRight')

      expect(document.activeElement).toBe(buttons[0])
      expect(state(items)[0][2]).toBeTrue()
    })

    it('should keep a step button the page marked .disabled out of the arrows and the Tab order', () => {
      fixtureEl.innerHTML = steps()
      const buttons = [...fixtureEl.querySelectorAll('.stepper-button')]
      buttons[1].classList.add('disabled')
      new Stepper(fixtureEl.querySelector('.stepper'), { linear: false }) // eslint-disable-line no-new

      buttons[0].focus()
      press(buttons[0], 'ArrowRight')

      expect(buttons[1].disabled).toBeTrue()
      expect(document.activeElement).toBe(buttons[2])
    })

    it('should ignore arrows with a modifier key', () => {
      const { items } = setup()
      const button = items[0].querySelector('.stepper-button')

      button.focus()

      expect(press(button, 'ArrowRight', { ctrlKey: true }).defaultPrevented).toBeFalse()
    })
  })

  describe('data API', () => {
    it('should navigate on a step button click', () => {
      const { items } = setup({}, { linear: false })

      items[2].querySelector('.stepper-button').click()

      expect(state(items)[2][2]).toBeTrue()
    })

    it('should navigate a stepper started from JavaScript without data-coreui-stepper', () => {
      fixtureEl.innerHTML = steps({ actions: true }).replace(' data-coreui-stepper ', ' ')
      const element = fixtureEl.querySelector('.stepper')
      const items = [...element.querySelectorAll('.stepper-item')]
      // eslint-disable-next-line no-new
      new Stepper(element, { linear: false })

      items[1].querySelector('.stepper-button').click()
      element.querySelector('.stepper-actions [data-coreui-stepper-action="next"]').click()

      expect(state(items)[2][2]).toBeTrue()
    })

    it('should leave a static .stepper without data-coreui-stepper alone', () => {
      fixtureEl.innerHTML = '<div class="stepper"><a href="#next" role="button" class="stepper-item active">One</a><a href="#next" role="button" class="stepper-item">Two</a></div>'
      const element = fixtureEl.querySelector('.stepper')
      const link = element.querySelectorAll('a')[1]
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })

      link.dispatchEvent(event)

      expect(event.defaultPrevented).toBeFalse()
      expect(Stepper.getInstance(element)).toBeNull()
      expect(link.className).toEqual('stepper-item')
    })

    it('should not submit a form from an action button', () => {
      fixtureEl.innerHTML = `<form>${steps({ actions: true })}</form>`
      const form = fixtureEl.querySelector('form')
      const submit = jasmine.createSpy('submit').and.callFake(event => event.preventDefault())
      form.addEventListener('submit', submit)
      // eslint-disable-next-line no-new
      new Stepper(fixtureEl.querySelector('.stepper'))

      fixtureEl.querySelector('.stepper-actions [data-coreui-stepper-action="next"]').removeAttribute('type')
      fixtureEl.querySelector('.stepper-actions [data-coreui-stepper-action="next"]').click()

      expect(submit).not.toHaveBeenCalled()
    })

    it('should ignore the second click of a double click on Finish in .stepper-actions', () => {
      const { element } = setup({ current: 3, actions: true })
      const spy = jasmine.createSpy('finish')
      element.addEventListener('finish.coreui.stepper', spy)
      const finish = element.querySelector('.stepper-actions [data-coreui-stepper-action="finish"]')

      finish.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }))

      expect(spy).not.toHaveBeenCalled()
    })

    it('should ignore a held Enter on Finish in .stepper-actions', () => {
      const { element } = setup({ current: 3, actions: true })
      const finish = element.querySelector('.stepper-actions [data-coreui-stepper-action="finish"]')
      const held = new KeyboardEvent('keydown', {
        key: 'Enter', repeat: true, bubbles: true, cancelable: true
      })
      const first = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })

      finish.dispatchEvent(held)
      finish.dispatchEvent(first)

      expect(held.defaultPrevented).toBeTrue()
      expect(first.defaultPrevented).toBeFalse()
    })

    it('should disable Previous on the first step and show the actions again after reset()', () => {
      const { element, stepper } = setup({ actions: true }, { linear: false })
      const actions = element.querySelector('.stepper-actions')
      const prev = actions.querySelector('[data-coreui-stepper-action="prev"]')

      expect(prev.disabled).toBeTrue()
      stepper.showStep(3)
      expect(prev.disabled).toBeFalse()
      stepper.finish()
      stepper.reset()

      expect(actions.hidden).toBeFalse()
      expect(prev.disabled).toBeTrue()
    })

    it('should call prev() and reset() from their action buttons', () => {
      fixtureEl.innerHTML = steps({ current: 2 }).replace('</ol>', '</ol><button type="button" data-coreui-stepper-action="prev" id="prev"></button><button type="button" data-coreui-stepper-action="reset" id="reset"></button>')
      const element = fixtureEl.querySelector('.stepper')
      const stepper = new Stepper(element, { linear: false })
      const items = [...element.querySelectorAll('.stepper-item')]

      fixtureEl.querySelector('#prev').click()
      expect(state(items)[0][2]).toBeTrue()
      stepper.showStep(3)
      fixtureEl.querySelector('#reset').click()

      expect(state(items)[1][2]).toBeTrue()
    })
  })

  describe('dispose', () => {
    it('should remove the hidden current-step text and the instance', () => {
      const { element, stepper } = setup({ buttons: false })

      stepper.dispose()

      expect(element.querySelector('[data-coreui-stepper-current]')).toBeNull()
      expect(Stepper.getInstance(element)).toBeNull()
    })

    it('should give back the text it wrapped in .stepper-label', () => {
      const { element, items, stepper } = setup({ buttons: false })

      stepper.dispose()

      expect(element.querySelector('.stepper-label')).toBeNull()
      expect(items[0].textContent).toEqual('Step 1')
    })

    it('should leave the host with the elements of its markup after dispose, finished or not', () => {
      for (const options of [{}, { buttons: false }, { buttons: [1], contents: true }, { actions: true }]) {
        for (const finish of [false, true]) {
          fixtureEl.innerHTML = steps(options)
          const element = fixtureEl.querySelector('.stepper')
          const before = element.querySelectorAll('*').length
          const stepper = new Stepper(element, { linear: false })

          stepper.showStep(3)

          if (finish) {
            stepper.finish()
          }

          stepper.dispose()

          expect(element.querySelectorAll('*').length).toEqual(before)
        }
      }
    })

    it('should leave a step with an indicator as it was written', () => {
      fixtureEl.innerHTML = '<div class="stepper" data-coreui-stepper><ol class="stepper-steps"><li class="stepper-item" aria-current="step"><span class="stepper-indicator">A</span>Step 1</li><li class="stepper-item"><span class="stepper-indicator">B</span>Step 2</li></ol></div>'
      const element = fixtureEl.querySelector('.stepper')
      const nodes = item => [...item.childNodes].map(node => `${node.nodeName} ${node.textContent}`)
      const before = [...element.querySelectorAll('.stepper-item')].map(item => nodes(item))

      new Stepper(element).dispose()

      expect([...element.querySelectorAll('.stepper-item')].map(item => nodes(item))).toEqual(before)
    })
  })

  describe('jQueryInterface', () => {
    it('should create a stepper', () => {
      fixtureEl.innerHTML = steps()
      const element = fixtureEl.querySelector('.stepper')

      jQueryMock.fn.stepper = Stepper.jQueryInterface
      jQueryMock.elements = [element]
      jQueryMock.fn.stepper.call(jQueryMock)

      expect(Stepper.getInstance(element)).not.toBeNull()
    })

    it('should call a method', () => {
      fixtureEl.innerHTML = steps()
      const element = fixtureEl.querySelector('.stepper')
      const stepper = new Stepper(element)
      const spy = spyOn(stepper, 'next')

      jQueryMock.fn.stepper = Stepper.jQueryInterface
      jQueryMock.elements = [element]
      jQueryMock.fn.stepper.call(jQueryMock, 'next')

      expect(spy).toHaveBeenCalled()
    })

    it('should throw on an unknown method', () => {
      fixtureEl.innerHTML = steps()
      const element = fixtureEl.querySelector('.stepper')

      jQueryMock.fn.stepper = Stepper.jQueryInterface
      jQueryMock.elements = [element]

      expect(() => jQueryMock.fn.stepper.call(jQueryMock, 'noMethod')).toThrowError(TypeError, 'No method named "noMethod"')
    })
  })
})
