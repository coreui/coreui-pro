import { vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { watchHover } from '../../../src/util/hover.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

describe('watchHover', () => {
  let fixtureEl
  let left
  let stop

  const el = selector => fixtureEl.querySelector(selector)

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  beforeEach(() => {
    fixtureEl.innerHTML = [
      '<div id="box" style="position: fixed; top: 40px; left: 40px"><div id="row"><button id="button">Undo</button></div></div>',
      '<p id="other" style="position: fixed; top: 160px; left: 40px">Other</p>'
    ].join('')
    left = vi.fn()
    el('#box').addEventListener('mouseout', left)
    stop = watchHover(el('#box'))
  })

  afterEach(async () => {
    stop()
    clearFixture()
    await userEvent.hover(document.documentElement, { position: { x: 0, y: 0 } })
  })

  const over = (target, relatedTarget = null) => target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget }))

  it('should send a mouseout from the innermost element that stayed once the pointer is elsewhere', () => {
    const row = el('#row')
    over(el('#button'))
    el('#button').remove()
    expect(left).not.toHaveBeenCalled()

    over(el('#other'))

    expect(left).toHaveBeenCalledTimes(1)
    expect(left.mock.calls[0][0].target).toBe(row)
    expect(left.mock.calls[0][0].relatedTarget).toBeNull()
  })

  it('should send it from the element itself when everything in it is gone', () => {
    over(el('#button'))
    el('#row').remove()

    over(el('#other'))

    expect(left.mock.calls.map(([event]) => event.target)).toEqual([el('#box')])
  })

  it('should send it once something elsewhere is pressed', () => {
    over(el('#button'))

    el('#other').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))

    expect(left).toHaveBeenCalledTimes(1)
  })

  it('should send it when a page stops the event on the element the pointer reached', () => {
    el('#other').addEventListener('mouseover', event => event.stopPropagation())
    over(el('#button'))

    over(el('#other'))

    expect(left).toHaveBeenCalledTimes(1)
  })

  it('should send nothing while the pointer stays inside', () => {
    over(el('#button'))
    el('#button').remove()

    over(el('#row'))

    expect(left).not.toHaveBeenCalled()
  })

  it('should send nothing for a pointer that was never inside, and only once for one that was', () => {
    over(el('#other'))
    expect(left).not.toHaveBeenCalled()

    over(el('#button'))
    over(el('#other'))
    over(el('#other'))

    expect(left).toHaveBeenCalledTimes(1)
  })

  it('should add nothing to the mouseout of the browser', async () => {
    await userEvent.hover(el('#button'))
    await userEvent.hover(el('#other'))

    expect(left.mock.calls.every(([event]) => event.isTrusted)).toBe(true)
    expect(left.mock.calls.filter(([event]) => event.relatedTarget === el('#other'))).toHaveLength(1)
  })

  it('should send it when the browser names an element inside as left but sends no mouseout from it', () => {
    over(el('#button'))
    el('#button').remove()

    over(el('#other'), el('#row'))

    expect(left).toHaveBeenCalledTimes(1)
  })

  it('should send it from the host when the pointer was in a shadow root', () => {
    const inner = document.createElement('span')
    el('#row').attachShadow({ mode: 'open' }).append(inner)
    inner.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, composed: true }))

    over(el('#other'))

    expect(left.mock.calls.map(([event]) => event.target)).toEqual([el('#row')])
  })

  it('should send nothing once stopped', () => {
    over(el('#button'))
    stop()

    over(el('#other'))
    el('#other').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))

    expect(left).not.toHaveBeenCalled()
  })
})
