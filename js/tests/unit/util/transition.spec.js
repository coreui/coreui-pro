import { vi } from 'vitest'
import { reflow } from '../../../src/util/index.js'
import * as Transition from '../../../src/util/transition.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

const busy = ms => {
  const until = performance.now() + ms

  while (performance.now() < until) {
    Math.random()
  }
}

class FakeTransition {}

const runningTransition = (transitionProperty, endTime, currentTime = 0) => {
  const transition = Object.assign(Object.create(FakeTransition.prototype), {
    currentTime,
    effect: { getComputedTiming: () => ({ endTime }) },
    playState: 'running',
    transitionProperty
  })
  let resolveFinished
  let rejectFinished

  transition.finished = new Promise((resolve, reject) => {
    resolveFinished = resolve
    rejectFinished = reject
  })

  const finish = () => {
    transition.playState = 'finished'
    resolveFinished(transition)
  }

  const cancel = () => {
    transition.playState = 'idle'
    rejectFinished(new DOMException('cancelled', 'AbortError'))
  }

  return { cancel, finish, transition }
}

const flushPromises = async () => {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

describe('Transition utilities', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  describe('getTransitionDurationFromElement', () => {
    it('should get transition from element', () => {
      fixtureEl.innerHTML = '<div style="transition: all 300ms ease-out;"></div>'

      expect(Transition.getTransitionDurationFromElement(fixtureEl.querySelector('div'))).toEqual(300)
    })

    it('should return 0 if the element is undefined or null', () => {
      expect(Transition.getTransitionDurationFromElement(null)).toEqual(0)
      expect(Transition.getTransitionDurationFromElement(undefined)).toEqual(0)
    })

    it('should return 0 if the element do not possess transition', () => {
      fixtureEl.innerHTML = '<div></div>'

      expect(Transition.getTransitionDurationFromElement(fixtureEl.querySelector('div'))).toEqual(0)
    })
  })

  describe('executeAfterTransition', () => {
    it('should immediately execute a function when waitForTransition parameter is false', () => {
      const el = document.createElement('div')
      const callbackSpy = jasmine.createSpy('callback spy')
      const eventListenerSpy = spyOn(el, 'addEventListener')

      Transition.executeAfterTransition(callbackSpy, el, false)

      expect(callbackSpy).toHaveBeenCalled()
      expect(eventListenerSpy).not.toHaveBeenCalled()
    })

    it('should execute a function when a transitionend event is dispatched', () => {
      const el = document.createElement('div')
      const callbackSpy = jasmine.createSpy('callback spy')

      spyOn(window, 'getComputedStyle').and.returnValue({
        transitionDuration: '0.05s',
        transitionDelay: '0s'
      })

      Transition.executeAfterTransition(callbackSpy, el)

      el.dispatchEvent(new TransitionEvent('transitionend'))

      expect(callbackSpy).toHaveBeenCalled()
    })

    it('should execute a function after a computed CSS transition duration and there was no transitionend event dispatched', () => {
      return new Promise(resolve => {
        const el = document.createElement('div')
        const callbackSpy = jasmine.createSpy('callback spy')

        spyOn(window, 'getComputedStyle').and.returnValue({
          transitionDuration: '0.05s',
          transitionDelay: '0s'
        })

        Transition.executeAfterTransition(callbackSpy, el)

        setTimeout(() => {
          expect(callbackSpy).toHaveBeenCalled()
          resolve()
        }, 70)
      })
    })

    it('should leave a wait for one property alone when another wait times out, and finish it on its own timer', () => {
      return new Promise(resolve => {
        const el = document.createElement('div')
        const first = jasmine.createSpy('first')
        const second = jasmine.createSpy('second')
        const durations = ['0.02s', '0.1s']

        spyOn(window, 'getComputedStyle').and.callFake(() => ({
          transitionDuration: durations.shift() ?? '0.1s',
          transitionDelay: '0s'
        }))

        Transition.executeAfterTransition(first, el, true, 'left')
        Transition.executeAfterTransition(second, el, true, 'left')

        setTimeout(() => {
          expect(first).toHaveBeenCalled()
          expect(second).not.toHaveBeenCalled()
        }, 60)

        setTimeout(() => {
          expect(second).toHaveBeenCalled()
          resolve()
        }, 140)
      })
    })

    it('should not execute a function a second time after a computed CSS transition duration and if a transitionend event has already been dispatched', () => {
      return new Promise(resolve => {
        const el = document.createElement('div')
        const callbackSpy = jasmine.createSpy('callback spy')

        spyOn(window, 'getComputedStyle').and.returnValue({
          transitionDuration: '0.05s',
          transitionDelay: '0s'
        })

        Transition.executeAfterTransition(callbackSpy, el)

        setTimeout(() => {
          el.dispatchEvent(new TransitionEvent('transitionend'))
        }, 50)

        setTimeout(() => {
          expect(callbackSpy).toHaveBeenCalledTimes(1)
          resolve()
        }, 70)
      })
    })

    it('should ignore a transitionend of another property, or without one, while it waits for one property', () => {
      const el = document.createElement('div')
      const callbackSpy = jasmine.createSpy('callback spy')

      spyOn(window, 'getComputedStyle').and.returnValue({
        transitionDuration: '0.05s',
        transitionDelay: '0s'
      })

      Transition.executeAfterTransition(callbackSpy, el, true, 'height')
      el.dispatchEvent(new TransitionEvent('transitionend', { propertyName: 'opacity' }))
      el.dispatchEvent(new Event('transitionend'))

      expect(callbackSpy).not.toHaveBeenCalled()

      el.dispatchEvent(new TransitionEvent('transitionend', { propertyName: 'height' }))

      expect(callbackSpy).toHaveBeenCalledTimes(1)
    })

    it('should ignore transitionend events from nested elements', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<div class="outer">',
          '  <div class="nested"></div>',
          '</div>'
        ].join('')

        const outer = fixtureEl.querySelector('.outer')
        const nested = fixtureEl.querySelector('.nested')
        const callbackSpy = jasmine.createSpy('callback spy')

        spyOn(window, 'getComputedStyle').and.returnValue({
          transitionDuration: '0.05s',
          transitionDelay: '0s'
        })

        Transition.executeAfterTransition(callbackSpy, outer)

        nested.dispatchEvent(new TransitionEvent('transitionend', {
          bubbles: true
        }))

        setTimeout(() => {
          expect(callbackSpy).not.toHaveBeenCalled()
        }, 20)

        setTimeout(() => {
          expect(callbackSpy).toHaveBeenCalled()
          resolve()
        }, 70)
      })
    })

    it('should ignore a transitionend of a property whose transition still runs', () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 0s, transform 5s linear"></div>'
      const el = fixtureEl.querySelector('div')
      const callbackSpy = jasmine.createSpy('callback spy')

      reflow(el)
      el.style.transform = 'translateX(10px)'
      reflow(el)

      const stop = Transition.executeAfterTransition(callbackSpy, el)

      el.dispatchEvent(new TransitionEvent('transitionend', { propertyName: 'transform' }))

      expect(callbackSpy).not.toHaveBeenCalled()
      stop()
    })

    it('should not end on a transitionend while the transitions it started with run', () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 5s linear, visibility 0s"></div>'
      const el = fixtureEl.querySelector('div')
      const callbackSpy = jasmine.createSpy('callback spy')

      reflow(el)
      el.style.opacity = '0'
      reflow(el)

      const stop = Transition.executeAfterTransition(callbackSpy, el)

      el.dispatchEvent(new TransitionEvent('transitionend', { propertyName: 'visibility' }))

      expect(callbackSpy).not.toHaveBeenCalled()
      stop()
    })

    it('should ignore a transitionend of a pseudo-element whose transition still runs', () => {
      fixtureEl.innerHTML = [
        '<style>.stale-end::before { content: ""; transition: background-color 5s linear } .stale-end.on::before { background-color: red }</style>',
        '<div class="stale-end" style="transition: opacity 5s linear"></div>'
      ].join('')
      const el = fixtureEl.querySelector('.stale-end')
      const callbackSpy = jasmine.createSpy('callback spy')

      reflow(el)
      el.classList.add('on')
      reflow(el)

      const stop = Transition.executeAfterTransition(callbackSpy, el)

      el.dispatchEvent(new TransitionEvent('transitionend', { propertyName: 'background-color', pseudoElement: '::before' }))

      expect(callbackSpy).not.toHaveBeenCalled()
      stop()
    })

    it('should not settle before a transition it started with would have ended when it finishes early', async () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 200ms linear"></div>'
      const el = fixtureEl.querySelector('div')

      reflow(el)
      el.style.opacity = '0'
      reflow(el)

      const start = performance.now()
      const elapsed = new Promise(resolve => {
        Transition.executeAfterTransition(() => resolve(performance.now() - start), el)
      })

      for (const animation of el.getAnimations()) {
        animation.finish()
      }

      expect(await elapsed).toBeGreaterThan(190)
      expect(await elapsed).toBeLessThan(500)
    })

    it('should end on a transitionend of any property that does not run when the wait started with no transition', () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 5s linear, visibility 0s"></div>'
      const el = fixtureEl.querySelector('div')
      const callbackSpy = jasmine.createSpy('callback spy')

      Transition.executeAfterTransition(callbackSpy, el)

      el.dispatchEvent(new TransitionEvent('transitionend', { propertyName: 'visibility' }))

      expect(callbackSpy).toHaveBeenCalledTimes(1)
    })

    it('should wait for the transition of the given property until it finishes, past its own timer', async () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 0s, transform 300ms linear"></div>'
      const el = fixtureEl.querySelector('div')

      reflow(el)
      el.style.transform = 'translateX(10px)'

      const start = performance.now()
      const elapsed = await new Promise(resolve => {
        Transition.executeAfterTransition(() => resolve(performance.now() - start), el, true, 'transform')
      })

      expect(elapsed).toBeGreaterThan(280)
      expect(elapsed).toBeLessThan(1000)
    })

    it('should end at the transition of the given property when the first listed transition is longer', async () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 1s, transform 200ms linear"></div>'
      const el = fixtureEl.querySelector('div')

      reflow(el)
      el.style.transform = 'translateX(10px)'

      const start = performance.now()
      const elapsed = await new Promise(resolve => {
        Transition.executeAfterTransition(() => resolve(performance.now() - start), el, true, 'transform')
      })

      expect(elapsed).toBeGreaterThan(190)
      expect(elapsed).toBeLessThan(600)
    })

    it('should settle one second after the end of a transition that never finishes', async () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 200ms linear"></div>'
      const el = fixtureEl.querySelector('div')

      reflow(el)
      el.style.opacity = '0'
      reflow(el)

      const start = performance.now()
      const elapsed = new Promise(resolve => {
        Transition.executeAfterTransition(() => resolve(performance.now() - start), el)
      })

      for (const animation of el.getAnimations()) {
        animation.pause()
      }

      expect(await elapsed).toBeGreaterThan(1150)
      expect(await elapsed).toBeLessThan(1600)
    })

    it('should not settle before the transition it waits for would have ended when it is reversed', async () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 300ms linear"></div>'
      const el = fixtureEl.querySelector('div')

      reflow(el)
      el.style.opacity = '0'
      reflow(el)

      const start = performance.now()
      const elapsed = new Promise(resolve => {
        Transition.executeAfterTransition(() => resolve(performance.now() - start), el)
      })

      busy(50)
      el.style.opacity = '1'
      reflow(el)

      expect(await elapsed).toBeGreaterThan(290)
      expect(await elapsed).toBeLessThan(700)
    })

    it('should settle when the transition it waits for is cancelled, once that transition would have ended', async () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 0s, transform 300ms linear"></div>'
      const el = fixtureEl.querySelector('div')

      reflow(el)
      el.style.transform = 'translateX(10px)'

      const start = performance.now()
      const elapsed = new Promise(resolve => {
        Transition.executeAfterTransition(() => resolve(performance.now() - start), el, true, 'transform')
      })

      busy(50)
      setTimeout(() => {
        el.style.display = 'none'
      }, 50)

      expect(await elapsed).toBeGreaterThan(280)
      expect(await elapsed).toBeLessThan(700)
    })

    it('should settle once the transition would have ended when it was cancelled right after the call', async () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 0s, transform 300ms linear"></div>'
      const el = fixtureEl.querySelector('div')

      reflow(el)
      el.style.transform = 'translateX(10px)'

      const start = performance.now()
      const elapsed = new Promise(resolve => {
        Transition.executeAfterTransition(() => resolve(performance.now() - start), el, true, 'transform')
      })

      el.style.display = 'none'
      busy(50)

      expect(await elapsed).toBeGreaterThan(280)
      expect(await elapsed).toBeLessThan(700)
    })

    it('should ignore a transition that starts after the call', async () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 0s, transform 5s linear"></div>'
      const el = fixtureEl.querySelector('div')

      reflow(el)

      const start = performance.now()
      const elapsed = new Promise(resolve => {
        Transition.executeAfterTransition(() => resolve(performance.now() - start), el, true, 'transform')
      })

      el.style.transform = 'translateX(10px)'
      reflow(el)
      busy(50)

      expect(await elapsed).toBeLessThan(500)
    })

    it('should not wait for a transition longer than its own timer', async () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 50ms linear, background-color 2s linear"></div>'
      const el = fixtureEl.querySelector('div')

      reflow(el)
      el.style.backgroundColor = 'blue'
      reflow(el)

      const start = performance.now()
      const elapsed = new Promise(resolve => {
        Transition.executeAfterTransition(() => resolve(performance.now() - start), el)
      })

      busy(100)

      expect(await elapsed).toBeLessThan(500)
    })

    it('should leave another wait on the same element alone when one wait times out, and finish it on its own timer', () => {
      return new Promise(resolve => {
        const el = document.createElement('div')
        const first = jasmine.createSpy('first')
        const second = jasmine.createSpy('second')
        const durations = ['0.02s', '0.1s']

        spyOn(window, 'getComputedStyle').and.callFake(() => ({
          transitionDuration: durations.shift() ?? '0.1s',
          transitionDelay: '0s'
        }))

        Transition.executeAfterTransition(first, el)
        Transition.executeAfterTransition(second, el)

        let calledAt60 = []

        setTimeout(() => {
          calledAt60 = [first.calls.any(), second.calls.any()]
        }, 60)

        setTimeout(() => {
          expect(calledAt60).toEqual([true, false])
          expect(second).toHaveBeenCalled()
          resolve()
        }, 140)
      })
    })

    it('should not dispatch a transitionend event when the timer settles the wait', () => {
      return new Promise(resolve => {
        const el = document.createElement('div')
        const callbackSpy = jasmine.createSpy('callback spy')
        const events = jasmine.createSpy('transitionend')

        spyOn(window, 'getComputedStyle').and.returnValue({
          transitionDuration: '0.02s',
          transitionDelay: '0s'
        })
        el.addEventListener('transitionend', events)

        Transition.executeAfterTransition(callbackSpy, el)

        setTimeout(() => {
          expect(callbackSpy).toHaveBeenCalled()
          expect(events).not.toHaveBeenCalled()
          resolve()
        }, 50)
      })
    })

    it('should stop the wait without running the callback when the returned function is called', () => {
      return new Promise(resolve => {
        const el = document.createElement('div')
        const callbackSpy = jasmine.createSpy('callback spy')

        spyOn(window, 'getComputedStyle').and.returnValue({
          transitionDuration: '0.02s',
          transitionDelay: '0s'
        })

        const cancel = Transition.executeAfterTransition(callbackSpy, el)
        cancel()
        el.dispatchEvent(new TransitionEvent('transitionend'))

        setTimeout(() => {
          expect(callbackSpy).not.toHaveBeenCalled()
          resolve()
        }, 50)
      })
    })
  })

  describe('executeAfterTransition with covered transitions', () => {
    let el

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
      vi.stubGlobal('CSSTransition', FakeTransition)
      fixtureEl.innerHTML = '<div style="transition: opacity 0.1s"></div>'
      el = fixtureEl.querySelector('div')
    })

    afterEach(() => {
      vi.useRealTimers()
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    })

    it('should settle once all of the covered transitions have finished, not on its timer', async () => {
      const opacity = runningTransition('opacity', 100)
      const transform = runningTransition('transform', 80)
      el.getAnimations = () => [opacity.transition, transform.transition]
      const callbackSpy = jasmine.createSpy('callback spy')

      Transition.executeAfterTransition(callbackSpy, el)
      vi.advanceTimersByTime(105)
      transform.finish()
      await flushPromises()

      expect(callbackSpy).not.toHaveBeenCalled()

      opacity.finish()
      await flushPromises()

      expect(callbackSpy).toHaveBeenCalledTimes(1)
    })

    it('should not settle before its longest covered transition would have ended when they finish or are cancelled early', async () => {
      const opacity = runningTransition('opacity', 100)
      const transform = runningTransition('transform', 80)
      el.getAnimations = () => [opacity.transition, transform.transition]
      const callbackSpy = jasmine.createSpy('callback spy')

      Transition.executeAfterTransition(callbackSpy, el)
      transform.cancel()
      opacity.finish()
      await flushPromises()
      vi.advanceTimersByTime(104)
      await flushPromises()

      expect(callbackSpy).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1)
      await flushPromises()

      expect(callbackSpy).toHaveBeenCalledTimes(1)
    })

    it('should not end on a transitionend while its covered transitions run', async () => {
      const { transition } = runningTransition('opacity', 100)
      el.getAnimations = () => [transition]
      const callbackSpy = jasmine.createSpy('callback spy')

      Transition.executeAfterTransition(callbackSpy, el)
      el.dispatchEvent(new TransitionEvent('transitionend', { propertyName: 'opacity' }))
      await flushPromises()

      expect(callbackSpy).not.toHaveBeenCalled()
    })

    it('should settle one second after the end of its longest transition when its transitions never finish', () => {
      const opacity = runningTransition('opacity', 100, 40)
      const transform = runningTransition('transform', 80)
      el.getAnimations = () => [opacity.transition, transform.transition]
      const callbackSpy = jasmine.createSpy('callback spy')

      Transition.executeAfterTransition(callbackSpy, el)
      vi.advanceTimersByTime(85 + 999)

      expect(callbackSpy).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1)

      expect(callbackSpy).toHaveBeenCalledTimes(1)
    })

    it('should settle one second after the remaining time of a longer transition of the given property that never finishes', () => {
      const { transition } = runningTransition('opacity', 400, 100)
      el.getAnimations = () => [transition]
      const callbackSpy = jasmine.createSpy('callback spy')

      Transition.executeAfterTransition(callbackSpy, el, true, 'opacity')
      vi.advanceTimersByTime(305 + 999)

      expect(callbackSpy).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1)

      expect(callbackSpy).toHaveBeenCalledTimes(1)
    })

    it('should settle on its timer five milliseconds after the duration when nothing runs', () => {
      el.getAnimations = () => []
      const callbackSpy = jasmine.createSpy('callback spy')

      Transition.executeAfterTransition(callbackSpy, el)
      vi.advanceTimersByTime(104)

      expect(callbackSpy).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1)

      expect(callbackSpy).toHaveBeenCalledTimes(1)
    })

    it('should settle at the end of its longest transition in a hidden document', () => {
      const { transition } = runningTransition('opacity', 400, 100)
      el.getAnimations = () => [transition]
      const callbackSpy = jasmine.createSpy('callback spy')

      Transition.executeAfterTransition(callbackSpy, el, true, 'opacity')
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
      vi.advanceTimersByTime(304)

      expect(callbackSpy).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1)

      expect(callbackSpy).toHaveBeenCalledTimes(1)
    })

    it('should stop a wait for a covered transition when the returned function is called', async () => {
      const { finish, transition } = runningTransition('opacity', 100)
      el.getAnimations = () => [transition]
      const callbackSpy = jasmine.createSpy('callback spy')

      const cancel = Transition.executeAfterTransition(callbackSpy, el)
      vi.advanceTimersByTime(105)
      cancel()
      finish()
      await flushPromises()
      vi.advanceTimersByTime(2000)

      expect(callbackSpy).not.toHaveBeenCalled()
    })

    it('should leave out a transition that has already finished', () => {
      const running = runningTransition('opacity', 100)
      const finished = runningTransition('transform', 50)
      finished.transition.playState = 'finished'
      el.getAnimations = () => [running.transition, finished.transition]

      expect(Transition.getCoveredTransitions(el, 105)).toEqual([running.transition])
    })
  })

  describe('isStaleTransitionEnd', () => {
    it('should tell an end of a property whose transition still runs from one that has finished', () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 5s linear, visibility 0s"></div>'
      const el = fixtureEl.querySelector('div')

      reflow(el)
      el.style.opacity = '0'
      reflow(el)

      const end = propertyName => new TransitionEvent('transitionend', { propertyName })

      expect(Transition.isStaleTransitionEnd(el, end('opacity'))).toBeTrue()
      expect(Transition.isStaleTransitionEnd(el, end('visibility'))).toBeFalse()

      for (const animation of el.getAnimations()) {
        animation.finish()
      }

      expect(Transition.isStaleTransitionEnd(el, end('opacity'))).toBeFalse()
    })

    it('should match a running transition by its pseudo-element and by its own element, not a descendant', () => {
      fixtureEl.innerHTML = [
        '<style>.stale-inner::before { content: ""; transition: opacity 5s linear } .stale-inner.on::before { opacity: 0 }</style>',
        '<div class="outer" style="transition: background-color 5s linear">',
        '  <div class="stale-inner" style="transition: opacity 5s linear"></div>',
        '</div>'
      ].join('')
      const outer = fixtureEl.querySelector('.outer')
      const inner = fixtureEl.querySelector('.stale-inner')
      const end = init => new TransitionEvent('transitionend', init)

      reflow(outer)
      outer.style.backgroundColor = 'blue'
      inner.style.opacity = '0'
      inner.classList.add('on')
      reflow(outer)

      expect(Transition.isStaleTransitionEnd(outer, end({ propertyName: 'background-color' }))).toBeTrue()
      expect(Transition.isStaleTransitionEnd(outer, end({ propertyName: 'background-color', pseudoElement: '::before' }))).toBeFalse()
      expect(Transition.isStaleTransitionEnd(outer, end({ propertyName: 'opacity' }))).toBeFalse()
      expect(Transition.isStaleTransitionEnd(outer, end({ propertyName: 'opacity', pseudoElement: '::before' }))).toBeFalse()
    })
  })

  describe('getCoveredTransitions', () => {
    it('should return the unfinished transitions that end within the duration, or those of the given property', () => {
      fixtureEl.innerHTML = '<div style="transition: opacity 100ms linear, background-color 2s linear"></div>'
      const el = fixtureEl.querySelector('div')

      reflow(el)
      el.style.opacity = '0.5'
      el.style.backgroundColor = 'blue'
      reflow(el)

      expect(Transition.getCoveredTransitions(el, 105).map(transition => transition.transitionProperty)).toEqual(['opacity'])
      expect(Transition.getCoveredTransitions(el, 105, 'background-color').map(transition => transition.transitionProperty)).toEqual(['background-color'])
    })
  })
})
