import { vi } from 'vitest'
import { watchDismissSwipe } from '../../../src/util/swipe.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

describe('watchDismissSwipe', () => {
  let fixtureEl
  let onSwipe
  let stop

  const el = selector => fixtureEl.querySelector(selector)

  const watch = (className, { dir = 'ltr' } = {}) => {
    stop?.()
    onSwipe = vi.fn()
    fixtureEl.innerHTML = [
      `<div dir="${dir}"><dialog class="drawer ${className}" id="panel" open>`,
      '  <div class="drawer-header"><h5 class="drawer-title">Title</h5><button class="btn-close"></button><input type="range"><select></select><textarea></textarea><p contenteditable="true"></p></div>',
      '  <div class="drawer-body">Body</div>',
      '</dialog></div>'
    ].join('')
    stop = watchDismissSwipe(el('#panel'), 'drawer', onSwipe)
  }

  const send = (type, target, [clientX, clientY], options = {}) => target.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, clientX, clientY, isPrimary: true, pointerId: 1, pointerType: 'touch', ...options
  }))

  const swipe = (x, y, { from = '.drawer-title', ...options } = {}) => {
    send('pointerdown', el(from), [100, 100], options)
    send('pointerup', el(from), [100 + x, 100 + y], options)
  }

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    stop?.()
    stop = null
    clearFixture()
  })

  const edges = [
    { className: 'drawer-start', toward: [-40, 0] },
    { className: 'drawer-end', toward: [40, 0] },
    { className: 'drawer-top', toward: [0, -40] },
    { className: 'drawer-bottom', toward: [0, 40] },
    { className: 'drawer-fullscreen', toward: [0, 40] },
    { className: 'drawer-top drawer-fullscreen', toward: [0, 40] },
    { className: 'drawer-end drawer-fullscreen', dir: 'rtl', toward: [0, 40] },
    { className: 'drawer-start', dir: 'rtl', toward: [40, 0] },
    { className: 'drawer-end', dir: 'rtl', toward: [-40, 0] }
  ]

  for (const { className, dir, toward: [x, y] } of edges) {
    it(`should call back once for a swipe toward the edge of a ${className} panel${dir ? ' in RTL' : ''}`, () => {
      watch(className, { dir })
      swipe(-x, -y)
      swipe(y, x)
      expect(onSwipe).not.toHaveBeenCalled()

      swipe(x, y)
      expect(onSwipe).toHaveBeenCalledOnce()
    })
  }

  it('should ignore a swipe that is too short or goes further across', () => {
    watch('drawer-end')
    swipe(39, 0)
    swipe(50, 50)
    swipe(50, -60)
    expect(onSwipe).not.toHaveBeenCalled()

    swipe(50, 49)
    expect(onSwipe).toHaveBeenCalledOnce()

    for (const [className, y] of [['drawer-bottom', 45], ['drawer-top', -45]]) {
      watch(className)
      swipe(200, y)
      expect(onSwipe).not.toHaveBeenCalled()
    }
  })

  it('should measure from where the finger went down to where it was lifted', () => {
    watch('drawer-end')
    send('pointerdown', el('.drawer-title'), [100, 100])
    send('pointermove', el('.drawer-title'), [300, 100])
    send('pointerup', el('.drawer-title'), [110, 100])
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('should ignore a mouse and a pen, which select the title', () => {
    watch('drawer-end')
    swipe(80, 0, { pointerType: 'mouse' })
    swipe(80, 0, { pointerType: 'pen' })
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('should ignore a drag on a zoomed page', () => {
    watch('drawer-end')
    const scale = vi.spyOn(visualViewport, 'scale', 'get').mockReturnValue(1.5)
    swipe(80, 0)
    expect(onSwipe).not.toHaveBeenCalled()

    scale.mockRestore()
    swipe(80, 0)
    expect(onSwipe).toHaveBeenCalledOnce()
  })

  it('should ignore a press that a control in the header took, also after the panel saw it', () => {
    watch('drawer-end')
    const take = event => event.preventDefault()

    for (const owner of [el('.drawer-title'), document]) {
      owner.addEventListener('pointerdown', take, { once: true })
      swipe(80, 0)
    }

    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('should drop a swipe the browser cancels', () => {
    watch('drawer-end')
    send('pointerdown', el('.drawer-title'), [100, 100])
    send('pointercancel', el('.drawer-title'), [180, 100])
    send('pointerup', el('.drawer-title'), [180, 100])
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('should drop a swipe when a second finger comes down', () => {
    watch('drawer-end')
    send('pointerdown', el('.drawer-title'), [100, 100])
    send('pointerdown', el('.drawer-title'), [120, 100], { isPrimary: false, pointerId: 2 })
    send('pointerup', el('.drawer-title'), [200, 100])
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('should start on a button in the header but not on a form field or below the header', () => {
    watch('drawer-end')
    for (const from of ['input', 'select', 'textarea', '[contenteditable]']) {
      swipe(80, 0, { from })
    }

    swipe(80, 0, { from: '.drawer-body' })
    expect(onSwipe).not.toHaveBeenCalled()

    swipe(80, 0, { from: '.btn-close' })
    expect(onSwipe).toHaveBeenCalledOnce()
  })

  it('should ignore a swipe on the header of a panel inside the panel', () => {
    watch('drawer-end')
    el('.drawer-body').innerHTML = '<dialog class="drawer drawer-end" open><div class="drawer-header" id="inner">Inner</div></dialog>'
    swipe(80, 0, { from: '#inner' })
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('should read the placement and the direction when the finger is lifted', () => {
    watch('drawer-end')
    fixtureEl.firstElementChild.dir = 'rtl'
    swipe(-80, 0)
    expect(onSwipe).toHaveBeenCalledOnce()

    onSwipe.mockClear()
    el('#panel').classList.replace('drawer-end', 'drawer-bottom')
    swipe(80, 0)
    expect(onSwipe).not.toHaveBeenCalled()

    swipe(0, 80)
    expect(onSwipe).toHaveBeenCalledOnce()
  })

  it('should use the class prefix it is given', () => {
    watch('drawer-end')
    stop()
    el('#panel').className = 'offcanvas offcanvas-top'
    el('.drawer-header').className = 'offcanvas-header'
    stop = watchDismissSwipe(el('#panel'), 'offcanvas', onSwipe)
    swipe(0, -80)
    expect(onSwipe).toHaveBeenCalledOnce()
  })

  it('should stop watching, also in the middle of a swipe', () => {
    watch('drawer-end')
    send('pointerdown', el('.drawer-title'), [100, 100])
    stop()
    send('pointerup', el('.drawer-title'), [180, 100])
    swipe(80, 0)
    expect(onSwipe).not.toHaveBeenCalled()
  })
})
