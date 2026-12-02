import EventHandler from '../../../src/dom/event-handler.js'
import { noop } from '../../../src/util/index.js'
import { listenTouchMouseover } from '../../../src/util/touch-mouseover.js'

describe('listenTouchMouseover', () => {
  let ontouchstart
  let children

  beforeEach(() => {
    ontouchstart = document.documentElement.ontouchstart
    children = [document.createElement('div'), document.createElement('main')]
    document.body.append(...children)
  })

  afterEach(() => {
    document.documentElement.ontouchstart = ontouchstart
    for (const element of document.body.children) {
      EventHandler.off(element, 'mouseover')
    }

    document.body.replaceChildren()
  })

  const calls = spy => spy.calls.allArgs().filter(args => args[1] === 'mouseover')

  it('should add nothing without touch support', () => {
    delete document.documentElement.ontouchstart
    const spy = spyOn(EventHandler, 'on')

    expect(listenTouchMouseover()).toBe(noop)
    expect(calls(spy)).toEqual([])
  })

  it('should add a mouseover listener to every child of body on a touch device', () => {
    document.documentElement.ontouchstart = noop
    const spy = spyOn(EventHandler, 'on').and.callThrough()

    listenTouchMouseover()

    expect(calls(spy).map(args => args[0])).toEqual(children)
  })

  it('should remove only its own listener, from the elements it added it to', () => {
    document.documentElement.ontouchstart = noop
    const spyAdd = spyOn(EventHandler, 'on').and.callThrough()
    const spyOff = spyOn(EventHandler, 'off').and.callThrough()

    const stopFirst = listenTouchMouseover()
    const stopSecond = listenTouchMouseover()
    const [first, second] = [calls(spyAdd)[0][2], calls(spyAdd).at(-1)[2]]
    document.body.append(document.createElement('div'))

    stopFirst()

    expect(first).not.toBe(second)
    expect(calls(spyOff)).toEqual(children.map(element => [element, 'mouseover', first]))

    stopSecond()

    expect(calls(spyOff).slice(children.length)).toEqual(children.map(element => [element, 'mouseover', second]))
  })
})
