import PasswordInput from '../../src/password-input.js'
import PasswordStrength from '../../src/password-strength.js'
import EventHandler from '../../src/dom/event-handler.js'
import { getFixture, clearFixture } from '../helpers/fixture.js'

describe('PasswordStrength', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  const setup = (config = {}, value = '') => {
    fixtureEl.innerHTML = [
      `<input type="password" class="form-control" value="${value}">`,
      '<div></div>'
    ].join('')

    const input = fixtureEl.querySelector('input')
    const element = fixtureEl.querySelector('div')
    const instance = new PasswordStrength(element, { debounce: 0, ...config })

    return { element, input, instance }
  }

  const type = (input, value) => {
    input.value = value
    input.dispatchEvent(new Event('input'))
  }

  describe('markup', () => {
    it('should build the meter and the feedback region', () => {
      const { element } = setup()

      expect(element.classList.contains('password-strength')).toBeTrue()
      expect(element.querySelectorAll('.password-strength-segment').length).toBe(4)

      const meter = element.querySelector('.password-strength-meter')
      const feedback = element.querySelector('.password-strength-feedback')

      expect(meter.getAttribute('aria-hidden')).toBe('true')
      expect(feedback.getAttribute('role')).toBe('status')
      expect(feedback.getAttribute('aria-live')).toBe('polite')
    })

    it('should build one segment fewer than there are levels', () => {
      const { element } = setup({ levels: ['None', 'Low', 'High'] })

      expect(element.querySelectorAll('.password-strength-segment').length).toBe(2)
    })

    it('should take over markup rendered on the server', () => {
      fixtureEl.innerHTML = [
        '<input type="password">',
        '<div class="password-strength" data-coreui-strength="2" data-coreui-password-strength data-coreui-debounce="0">',
        '  <div class="password-strength-meter" aria-hidden="true">',
        '    <span class="password-strength-segment active"></span>',
        '    <span class="password-strength-segment active"></span>',
        '    <span class="password-strength-segment"></span>',
        '    <span class="password-strength-segment"></span>',
        '  </div>',
        '  <div class="password-strength-feedback" role="status">',
        '    <span class="password-strength-text">Fair</span>',
        '  </div>',
        '</div>'
      ].join('')

      const input = fixtureEl.querySelector('input')
      const element = fixtureEl.querySelector('.password-strength')

      PasswordStrength._initializeDataApi()

      expect(element.querySelectorAll('.password-strength-meter').length).toBe(1)
      expect(element.querySelectorAll('[role="status"]').length).toBe(1)
      expect(element.textContent.trim()).toBe('')
      expect(element.dataset.coreuiStrength).toBeUndefined()

      type(input, 'Str0ng!&Passphrase99')

      expect(element.textContent.trim()).toBe('Strong')
      expect(element.querySelectorAll('.password-strength-segment.active').length).toBe(4)

      PasswordStrength.getInstance(element).dispose()

      expect(element.childElementCount).toBe(0)
    })
  })

  describe('built-in scorer', () => {
    it('should show nothing for an empty password', () => {
      const { element, instance } = setup()

      expect(instance.getScore()).toBeNull()
      expect(element.querySelector('.password-strength-text').textContent).toBe('')
      expect(element.dataset.coreuiStrength).toBeUndefined()
    })

    it('should score a strong password higher than a weak one', () => {
      const { input, instance } = setup()

      type(input, 'abc')
      const weak = instance.getScore()

      type(input, 'Str0ng!&Passphrase99')
      const strong = instance.getScore()

      expect(strong).toBeGreaterThan(weak)
    })

    it('should activate one segment per score point', () => {
      const { element, input, instance } = setup()

      type(input, 'Str0ng!&Passphrase99')

      const active = element.querySelectorAll('.password-strength-segment.active')

      expect(active.length).toBe(instance.getScore())
    })

    it('should reject a password that contains a user input', () => {
      const { input, instance } = setup({ userInputs: ['ada.lovelace@example.com'] })

      type(input, 'Ada.Lovelace@example.com!99')

      expect(instance.getScore()).toBe(0)
    })

    it('should pin the documented defaults to a score', () => {
      const { input, instance } = setup()

      for (const [password, score] of [
        ['abc', 1],
        ['abcdefgh', 1],
        ['abcdefghijkl', 2],
        ['Abcdefghijkl1', 3],
        ['Str0ng!&Passphrase99', 4]
      ]) {
        type(input, password)
        expect(instance.getScore()).toBe(score)
      }
    })

    it('should keep the defaults for the weights the config leaves out', () => {
      const { input, instance } = setup({ weights: { special: 0, multipleSpecial: 0 } })

      type(input, 'Str0ng!&Passphrase99')

      expect(instance.getScore()).toBe(3)
    })

    it('should ignore a weight that is not a number', () => {
      const { input, instance } = setup({ weights: { special: undefined, uppercase: Number.NaN } })

      type(input, 'Abcdefgh!')

      expect(instance.getScore()).toBe(2)
    })

    it('should keep the defaults for the thresholds the config leaves out', () => {
      const { input, instance } = setup({ thresholds: [3] })

      type(input, 'abcdefghijkl')

      expect(instance.getScore()).toBe(1)
    })

    it('should still reject an option of the wrong type', () => {
      expect(() => setup({ thresholds: '2,4,6' })).toThrowError(TypeError)
      expect(() => setup({ weights: null })).toThrowError(TypeError)
    })

    it('should stay inside a shorter levels array', () => {
      const { element, input, instance } = setup({ levels: ['Weak', 'Fair', 'Strong'] })

      type(input, 'Str0ng!&Passphrase99')

      expect(instance.getScore()).toBe(2)
      expect(element.querySelector('.password-strength-text').textContent).toBe('Strong')
    })

    it('should read user inputs from a function on every evaluation', () => {
      let current = ['nothing']
      const { input, instance } = setup({ userInputs: () => current })

      type(input, 'Str0ng!&Passphrase99')
      expect(instance.getScore()).toBeGreaterThan(0)

      current = ['Str0ng!&Passphrase99']
      type(input, 'Str0ng!&Passphrase99x')

      expect(instance.getScore()).toBe(0)
    })
  })

  describe('custom scorer', () => {
    it('should accept a bare number', () => {
      const { element, input, instance } = setup({ scorer: () => 3 })

      type(input, 'anything')

      expect(instance.getScore()).toBe(3)
      expect(element.querySelector('.password-strength-text').textContent).toBe('Good')
    })

    it('should accept an object with a warning and suggestions', () => {
      const { element, input } = setup({
        scorer: () => ({
          score: 1,
          warning: 'This is a top-10 common password.',
          suggestions: ['Add another word or two.', 'Avoid common phrases.']
        })
      })

      type(input, 'password')

      expect(element.querySelector('.password-strength-warning').textContent)
        .toBe('This is a top-10 common password.')
      expect(element.querySelectorAll('.password-strength-suggestions li').length).toBe(2)
    })

    it('should receive the password and the user inputs', () => {
      const calls = []
      const { input } = setup({
        scorer(password, userInputs) {
          calls.push([password, userInputs])
          return 2
        },
        userInputs: ['ada']
      })

      type(input, 'secret')

      expect(calls.at(-1)).toEqual(['secret', ['ada']])
    })

    it('should clamp a score outside the level range', () => {
      const { input, instance } = setup({ scorer: () => 99 })

      type(input, 'anything')

      expect(instance.getScore()).toBe(4)
    })

    it('should clear the score when the scorer throws', () => {
      const { input, instance } = setup({
        scorer() {
          throw new Error('boom')
        }
      })

      type(input, 'anything')

      expect(instance.getScore()).toBeNull()
    })
  })

  describe('async scorer', () => {
    it('should show the busy state while a promise is pending', async () => {
      let resolve
      const { element, input } = setup({
        scorer: () => new Promise(r => {
          resolve = r
        })
      })

      type(input, 'anything')

      expect(element.classList.contains('password-strength-busy')).toBeTrue()
      expect(element.querySelector('.password-strength-text').textContent).toBe('Checking…')

      resolve(4)
      await Promise.resolve()

      expect(element.classList.contains('password-strength-busy')).toBeFalse()
    })

    it('should not show the busy state for a synchronous scorer', () => {
      const { element, input } = setup({ scorer: () => 2 })

      type(input, 'anything')

      expect(element.classList.contains('password-strength-busy')).toBeFalse()
    })

    it('should ignore a stale result that resolves after a newer one', async () => {
      const resolvers = []
      const { input, instance } = setup({
        scorer: () => new Promise(resolve => {
          resolvers.push(resolve)
        })
      })

      type(input, 'a')
      type(input, 'ab')

      expect(resolvers.length).toBe(2)

      // The newer request answers first, then the older one arrives late.
      resolvers[1](4)
      await Promise.resolve()
      resolvers[0](0)
      await Promise.resolve()

      expect(instance.getScore()).toBe(4)
    })

    it('should clear the score when the promise rejects', async () => {
      const { input, instance } = setup({ scorer: () => Promise.reject(new Error('offline')) })

      type(input, 'anything')
      await Promise.resolve()
      await Promise.resolve()

      expect(instance.getScore()).toBeNull()
    })
  })

  describe('event', () => {
    it('should mask the password it reports', () => {
      const { element, input } = setup()
      const payloads = []

      element.addEventListener('change.coreui.password-strength', event => {
        payloads.push(event)
      })

      type(input, 'Str0ng!&Passphrase99')

      expect(payloads.length).toBe(1)
      expect(payloads[0].password).toBe('***')
      expect(payloads[0].score).toBeGreaterThan(0)
      expect(payloads[0].level).toBe('Strong')
    })

    it('should not fire again while the score is unchanged', () => {
      const { element, input } = setup({ scorer: () => 2 })
      let count = 0

      element.addEventListener('change.coreui.password-strength', () => {
        count += 1
      })

      type(input, 'one')
      type(input, 'two')
      type(input, 'three')

      expect(count).toBe(1)
    })
  })

  describe('debounce', () => {
    it('should evaluate once for a burst of input', async () => {
      let calls = 0
      const { input, instance } = setup({
        debounce: 20,
        scorer() {
          calls += 1
          return 2
        }
      })

      type(input, 'a')
      type(input, 'ab')
      type(input, 'abc')

      expect(calls).toBe(0)

      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(calls).toBe(1)
      expect(instance.getScore()).toBe(2)
    })
  })

  describe('stale answers', () => {
    for (const [title, next] of [['cleared', ''], ['given another password', 'abc']]) {
      it(`should ignore a scorer answer for a password the field no longer holds when it is ${title}`, async () => {
        const resolvers = []
        const changes = []
        const { element, input, instance } = setup({
          debounce: 20,
          scorer: () => new Promise(resolve => {
            resolvers.push(resolve)
          })
        }, 'Correct-horse-1')

        element.addEventListener('change.coreui.password-strength', event => changes.push(event.score))
        type(input, next)
        resolvers[0](4)
        await Promise.resolve()

        expect(instance.getScore()).toBeNull()
        expect(element.dataset.coreuiStrength).toBeUndefined()
        expect(changes).not.toContain(4)
      })
    }
  })

  describe('dispose while pending', () => {
    it('should drop an answer that settles after dispose', async () => {
      const resolvers = []
      const changes = []
      const { element, instance } = setup({
        scorer: () => new Promise(resolve => {
          resolvers.push(resolve)
        })
      }, 'Correct-horse-1')

      element.addEventListener('change.coreui.password-strength', event => changes.push(event.score))
      instance.dispose()
      resolvers[0](4)
      await Promise.resolve()

      expect(changes).toEqual([])
      expect(element.dataset.coreuiStrength).toBeUndefined()
    })
  })

  describe('unchanged value', () => {
    it('should keep the pending answer when the field fires change without a new value', async () => {
      const resolvers = []
      const { element, input, instance } = setup({
        debounce: 20,
        scorer: () => new Promise(resolve => {
          resolvers.push(resolve)
        })
      })

      type(input, 'Correct-horse-1')
      await new Promise(resolve => {
        setTimeout(resolve, 30)
      })
      input.dispatchEvent(new Event('change'))
      resolvers[0](4)
      await Promise.resolve()

      expect(instance.getScore()).toBe(4)
      expect(element.classList.contains('password-strength-busy')).toBeFalse()
      await new Promise(resolve => {
        setTimeout(resolve, 30)
      })
      expect(resolvers).toHaveLength(1)
    })
  })

  describe('live region', () => {
    const watch = element => {
      const observer = new MutationObserver(() => {})
      observer.observe(element.querySelector('.password-strength-feedback'), {
        attributes: true, characterData: true, childList: true, subtree: true
      })

      return () => observer.takeRecords().map(record => record.target.className)
    }

    it('should leave the region alone when the built-in scorer gives the same score', () => {
      const { element, input, instance } = setup()

      type(input, 'Str0ng!&Passphrase99')
      const writes = watch(element)
      const score = instance.getScore()

      type(input, 'Str0ng!&Passphrase99x')

      expect(instance.getScore()).toBe(score)
      expect(writes()).toEqual([])
    })

    it('should leave an unchanged warning and unchanged suggestions alone', () => {
      const { element, input } = setup({
        scorer: () => ({ score: 1, warning: 'Too common.', suggestions: ['Add a word.', 'Avoid phrases.'] })
      })

      type(input, 'password')
      const writes = watch(element)

      type(input, 'password1')

      expect(writes()).toEqual([])
    })

    it('should write only the part that changes while the score stays the same', () => {
      let result = { score: 1, warning: 'Too common.', suggestions: ['Add a word.'] }
      const { element, input } = setup({ scorer: () => result })
      const items = () => [...element.querySelectorAll('.password-strength-suggestions li')].map(item => item.textContent)

      type(input, 'password')
      const writes = watch(element)

      result = { score: 1, warning: 'Too common.', suggestions: ['Add a word.', 'Avoid phrases.'] }
      type(input, 'password1')

      expect(writes()).toEqual(['password-strength-suggestions'])
      expect(items()).toEqual(['Add a word.', 'Avoid phrases.'])

      result = { score: 1, warning: 'Too common.', suggestions: ['Add a digit.', 'Avoid phrases.'] }
      type(input, 'password11')

      expect(writes()).toEqual(['password-strength-suggestions'])
      expect(items()).toEqual(['Add a digit.', 'Avoid phrases.'])

      result = { score: 1, warning: 'Too short.', suggestions: ['Add a digit.', 'Avoid phrases.'] }
      type(input, 'password12')

      expect(writes()).toEqual(['password-strength-warning'])

      result = 1
      type(input, 'password123')

      expect(writes()).toEqual(['password-strength-warning', 'password-strength-suggestions'])
      expect(items()).toEqual([])
    })

    it('should not write the busy label again for a password typed while the scorer is pending', () => {
      const { element, input } = setup({ scorer: () => new Promise(() => {}) })

      type(input, 'anything')
      const writes = watch(element)

      type(input, 'anything else')

      expect(element.querySelector('.password-strength-text').textContent).toBe('Checking…')
      expect(writes()).toEqual([])
    })

    it('should put the label back after the busy state when the score is the same', async () => {
      const { element, input } = setup({ scorer: () => Promise.resolve(4) })

      type(input, 'anything')
      await Promise.resolve()
      type(input, 'anything else')

      expect(element.querySelector('.password-strength-text').textContent).toBe('Checking…')

      await Promise.resolve()

      expect(element.querySelector('.password-strength-text').textContent).toBe('Strong')
    })
  })

  describe('form reset', () => {
    const nextTask = () => new Promise(resolve => {
      setTimeout(resolve)
    })

    const setupForm = (config = {}, value = '') => {
      fixtureEl.innerHTML = `<form id="resetForm"></form><input type="password" form="resetForm" value="${value}"><div></div>`

      const form = fixtureEl.querySelector('form')
      const input = fixtureEl.querySelector('input')
      const element = fixtureEl.querySelector('div')
      const instance = new PasswordStrength(element, { debounce: 0, ...config })

      return { element, form, input, instance }
    }

    it('should clear the score when a reset empties the field', async () => {
      const { element, form, input, instance } = setupForm()
      const scores = []

      type(input, 'Correct-Horse-Battery-1')
      element.addEventListener('change.coreui.password-strength', event => scores.push(event.score))
      form.reset()
      await nextTask()

      expect(instance.getScore()).toBeNull()
      expect(element.dataset.coreuiStrength).toBeUndefined()
      expect(element.querySelector('.password-strength-text').textContent).toBe('')
      expect(element.querySelectorAll('.password-strength-segment.active').length).toBe(0)
      expect(scores).toEqual([null])
    })

    it('should score the password the reset restores', async () => {
      const { form, input, instance } = setupForm({}, 'abc')

      type(input, 'Correct-Horse-Battery-1')
      expect(instance.getScore()).toBe(4)

      form.reset()
      await nextTask()

      expect(instance.getScore()).toBe(1)
    })

    it('should wait for the browser to restore the field', async () => {
      const { form, input, instance } = setupForm()

      type(input, 'secret')
      form.dispatchEvent(new Event('reset'))
      await Promise.resolve()
      input.value = ''
      await nextTask()

      expect(instance.getScore()).toBeNull()
    })

    it('should keep the score and not ask the scorer again when the reset is canceled', async () => {
      const scorer = jasmine.createSpy('scorer').and.returnValue(3)
      const { form, input, instance } = setupForm({ scorer })

      type(input, 'secret')
      form.addEventListener('reset', event => event.preventDefault())
      form.reset()
      await nextTask()

      expect(instance.getScore()).toBe(3)
      expect(scorer).toHaveBeenCalledTimes(1)
    })

    it('should drop an answer that settles after the reset', async () => {
      let resolveScore
      const scorer = () => new Promise(resolve => {
        resolveScore = resolve
      })
      const { element, form, input, instance } = setupForm({ scorer })

      type(input, 'secret')
      form.reset()
      await nextTask()
      resolveScore(4)
      await nextTask()

      expect(instance.getScore()).toBeNull()
      expect(element.classList.contains('password-strength-busy')).toBeFalse()
    })

    it('should stop following resets when disposed between a reset and its task', async () => {
      const { form, input, instance } = setupForm()
      const handler = instance._resetHandler
      const off = spyOn(EventHandler, 'off').and.callThrough()

      type(input, 'secret')
      form.reset()
      instance.dispose()
      await nextTask()

      expect(off).toHaveBeenCalledWith(form, 'reset.coreui.password-strength', handler)
    })
  })

  describe('dispose', () => {
    it('should remove what it built and stop listening', () => {
      const { element, input, instance } = setup()

      instance.dispose()

      expect(element.querySelector('.password-strength-meter')).toBeNull()
      expect(element.querySelector('.password-strength-feedback')).toBeNull()

      type(input, 'Str0ng!&Passphrase99')

      expect(element.querySelector('.password-strength-text')).toBeNull()
    })

    it('should take off the busy class when disposed while a promise is pending', () => {
      const { element, input, instance } = setup({ scorer: () => new Promise(() => {}) })

      type(input, 'anything')

      expect(element.classList.contains('password-strength-busy')).toBeTrue()

      instance.dispose()

      expect(element.classList.contains('password-strength-busy')).toBeFalse()
    })

    it('should keep the class the page wrote on the element', () => {
      fixtureEl.innerHTML = '<input type="password"><div class="password-strength"></div>'
      const element = fixtureEl.querySelector('div')

      new PasswordStrength(element).dispose()

      expect(element.getAttribute('class')).toEqual('password-strength')
    })

    it('should leave other input listeners on the field alone', () => {
      const { input, instance } = setup()
      const spy = jasmine.createSpy('input')
      EventHandler.on(input, 'input', spy)

      instance.dispose()
      type(input, 'Str0ng!&Passphrase99')

      expect(spy).toHaveBeenCalledTimes(1)
      EventHandler.off(input, 'input', spy)
    })
  })

  describe('data api', () => {
    it('should find the preceding password input when none is configured', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <input type="password" class="form-control" value="Str0ng!&Passphrase99">',
        '  <div id="meter" data-coreui-password-strength></div>',
        '</div>'
      ].join('')

      const instance = new PasswordStrength(fixtureEl.querySelector('#meter'))

      expect(instance.getScore()).toBeGreaterThan(0)
    })

    it('should use the configured input selector', () => {
      fixtureEl.innerHTML = [
        '<input type="password" id="pw" value="Str0ng!&Passphrase99">',
        '<section><div id="meter"></div></section>'
      ].join('')

      const instance = new PasswordStrength(fixtureEl.querySelector('#meter'), { input: '#pw' })

      expect(instance.getScore()).toBeGreaterThan(0)
    })

    it('should use a configured selector that says more than an id', () => {
      fixtureEl.innerHTML = [
        '<input type="password" id="pw" class="form-control" value="Str0ng!&Passphrase99">',
        '<section><div id="meter"></div></section>'
      ].join('')

      const instance = new PasswordStrength(fixtureEl.querySelector('#meter'), { input: '#pw.form-control' })

      expect(instance.getScore()).toBeGreaterThan(0)
    })

    it('should ignore a plain text input', () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <input type="text" class="form-control" value="Str0ng!&Passphrase99">',
        '  <div id="meter"></div>',
        '</div>'
      ].join('')

      const instance = new PasswordStrength(fixtureEl.querySelector('#meter'))

      expect(instance.getScore()).toBeNull()
    })
  })

  describe('paired with Password Input', () => {
    const pair = () => {
      fixtureEl.innerHTML = [
        '<div>',
        '  <input type="password" class="form-control" id="pw" data-coreui-password-input value="Str0ng!&Passphrase99">',
        '  <div id="meter"></div>',
        '</div>'
      ].join('')

      return {
        input: fixtureEl.querySelector('#pw'),
        meterEl: fixtureEl.querySelector('#meter')
      }
    }

    it('should find the field while the password is revealed', () => {
      const { input, meterEl } = pair()
      const passwordInput = new PasswordInput(input)

      passwordInput.toggle()
      expect(input.type).toBe('text')

      // The meter is created only now, so the fallback runs against a field
      // that is no longer type="password".
      const instance = new PasswordStrength(meterEl, { debounce: 0 })

      expect(instance.getScore()).toBeGreaterThan(0)
    })

    it('should keep scoring across a visibility round-trip', () => {
      const { input, meterEl } = pair()
      const passwordInput = new PasswordInput(input)
      const instance = new PasswordStrength(meterEl, { debounce: 0 })

      const initial = instance.getScore()

      passwordInput.toggle()
      passwordInput.toggle()

      expect(input.type).toBe('password')
      expect(instance.getScore()).toBe(initial)

      type(input, 'abc')

      expect(instance.getScore()).toBeLessThan(initial)
    })
  })
})
