import Carousel from '../../src/carousel.js'
import EventHandler from '../../src/dom/event-handler.js'
import {
  clearFixture, createEvent, getFixture, jQueryMock
} from '../helpers/fixture.js'

describe('Carousel', () => {
  let fixtureEl
  let realIntersectionObserver
  let scrollToSpy
  let animateScrollSpy
  let scrollTarget
  // Completion callback captured from the most recent stubbed `_animateScroll`,
  // so a test can decide when the (otherwise instant in tests) scroll "settles".
  let pendingScrollComplete

  // Run the pending scroll's completion callback (clone teleport, active sync,
  // snap restore, …), simulating the animation finishing.
  const settleScroll = () => {
    const complete = pendingScrollComplete
    pendingScrollComplete = null
    if (complete) {
      complete()
    }
  }

  // A no-op IntersectionObserver so the real one doesn't fire during tests;
  // active-slide syncing is driven explicitly via `scrollViewport`.
  class MockIntersectionObserver {
    constructor(callback, options = {}) {
      this.callback = callback
      this.root = options.root ?? null
      this.thresholds = options.threshold ?? []
    }

    observe() {}

    unobserve() {}

    disconnect() {}
  }

  const basicMarkup = ({ classes = 'carousel slide', autoplay = false, indicators = false } = {}) => {
    const autoplayAttr = autoplay ? ' data-coreui-autoplay="true"' : ''
    const indicatorsMarkup = indicators ?
      [
        '  <div class="carousel-indicators">',
        '    <button type="button" data-coreui-target="#myCarousel" data-coreui-slide-to="0" class="active"></button>',
        '    <button type="button" data-coreui-target="#myCarousel" data-coreui-slide-to="1"></button>',
        '    <button type="button" data-coreui-target="#myCarousel" data-coreui-slide-to="2"></button>',
        '  </div>'
      ].join('') :
      ''

    return [
      `<div id="myCarousel" class="${classes}"${autoplayAttr}>`,
      indicatorsMarkup,
      '  <div class="carousel-inner">',
      '    <div id="item1" class="carousel-item active">item 1</div>',
      '    <div id="item2" class="carousel-item">item 2</div>',
      '    <div id="item3" class="carousel-item">item 3</div>',
      '  </div>',
      '</div>'
    ].join('')
  }

  // Give the viewport and items a deterministic horizontal layout so the
  // bounding-rect maths in `_offset` produces predictable scroll targets.
  // (Unit tests run without the carousel CSS, so real layout would collapse
  // every item to the same x and yield a zero delta.)
  const stubLayout = (carousel, { viewportLeft = 0, viewportWidth = 300, itemWidth = 100, gap = 0, peek = 0 } = {}) => {
    const rect = (left, width) => ({
      left, width, right: left + width, top: 0, bottom: 0, height: 0, x: left, y: 0, toJSON() {}
    })

    const viewport = carousel._viewport
    const step = itemWidth + gap
    const isRTL = getComputedStyle(carousel._element).direction === 'rtl'
    const sign = isRTL ? -1 : 1
    const start = isRTL ? viewportLeft + viewportWidth - peek - itemWidth : viewportLeft + peek
    viewport.style.paddingInline = `${peek}px`

    Object.defineProperties(viewport, {
      clientWidth: { configurable: true, value: viewportWidth },
      scrollLeft: { configurable: true, value: carousel._activeIndex * step * sign, writable: true },
      scrollWidth: { configurable: true, value: viewportWidth + ((carousel._getItems().length - 1) * step) }
    })
    spyOn(viewport, 'getBoundingClientRect').and.returnValue(rect(viewportLeft, viewportWidth))
    scrollToSpy.and.callFake(function ({ left }) {
      this.scrollLeft = left
    })

    for (const [index, item] of carousel._getItems().entries()) {
      Object.defineProperty(item, 'offsetWidth', { configurable: true, value: itemWidth })
      spyOn(item, 'getBoundingClientRect').and.callFake(() => rect(start + (index * step * sign) - viewport.scrollLeft, itemWidth))
    }
  }

  const scrollViewport = (carousel, scrollLeft) => {
    carousel._viewport.scrollLeft = scrollLeft
    carousel._viewport.dispatchEvent(new Event('scroll'))
  }

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  beforeEach(() => {
    realIntersectionObserver = window.IntersectionObserver
    window.IntersectionObserver = MockIntersectionObserver
    // Stub `scrollTo` so it doesn't move the fixture; assertions go through
    // `scrollToSpy`/`animateScrollSpy`.
    scrollToSpy = spyOn(Element.prototype, 'scrollTo')
    // Stub the JS scroll: record the target and capture the completion callback
    // (run on demand via `settleScroll`) instead of waiting out the real rAF
    // animation. Tests that exercise the real animator opt back in with
    // `animateScrollSpy.and.callThrough()`.
    pendingScrollComplete = null
    scrollTarget = null
    animateScrollSpy = spyOn(Carousel.prototype, '_animateScroll').and.callFake(function (offset, onComplete) {
      const targetLeft = getComputedStyle(this._element).direction === 'rtl' ? 0 - offset : Math.max(offset, 0)
      scrollTarget = targetLeft
      pendingScrollComplete = () => {
        this._viewport.scrollLeft = targetLeft
        onComplete?.()
        this._followScroll()
      }
    })
  })

  afterEach(() => {
    window.IntersectionObserver = realIntersectionObserver
    document.documentElement.dir = ''
    clearFixture()
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(Carousel.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('Default', () => {
    it('should return plugin default config', () => {
      expect(Carousel.Default).toEqual(jasmine.any(Object))
    })

    it('should default autoplay to false and pause to hover', () => {
      expect(Carousel.Default.autoplay).toBeFalse()
      expect(Carousel.Default.pause).toEqual('hover')
    })

    it('should default `ends` to `loop`', () => {
      expect(Carousel.Default.ends).toEqual('loop')
    })

    it('should fall back to the default `ends` for unknown values', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'nope' })
      expect(carousel._config.ends).toEqual('loop')
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(Carousel.DATA_KEY).toEqual('coreui.carousel')
    })
  })

  describe('constructor', () => {
    it('should take care of element either passed as a CSS selector or DOM element', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carouselBySelector = new Carousel('#myCarousel')
      expect(carouselBySelector._element).toEqual(carouselEl)

      const carouselByElement = new Carousel(carouselEl)
      expect(carouselByElement._element).toEqual(carouselEl)
    })

    it('should find the scroll viewport', () => {
      fixtureEl.innerHTML = basicMarkup({ indicators: true })

      const carousel = new Carousel('#myCarousel')

      expect(carousel._viewport).toEqual(fixtureEl.querySelector('.carousel-inner'))
    })

    it('should set the initial active index from the active item', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner">',
        '    <div class="carousel-item">item 1</div>',
        '    <div class="carousel-item active">item 2</div>',
        '    <div class="carousel-item">item 3</div>',
        '  </div>',
        '</div>'
      ].join('')

      const carousel = new Carousel('#myCarousel')
      expect(carousel._activeIndex).toEqual(1)
    })

    it('should start cycling if `autoplay` is `true`', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carousel = new Carousel('#myCarousel')
      expect(carousel._interval).not.toBeNull()
      expect(carousel._playing).toBeTrue()
    })

    it('should not start cycling if `autoplay` is not `true`', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      expect(carousel._interval).toBeNull()
    })

    it('should observe items for active syncing', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      expect(carousel._observer).toEqual(jasmine.any(MockIntersectionObserver))
      expect(carousel._observer.root).toEqual(carousel._viewport)
    })

    it('should not observe items in fade mode', () => {
      fixtureEl.innerHTML = basicMarkup({ classes: 'carousel slide carousel-fade' })

      const carousel = new Carousel('#myCarousel')
      expect(carousel._observer).toBeNull()
    })

    it('should fall back to the element as the viewport when there is no inner', () => {
      fixtureEl.innerHTML = '<div id="myCarousel" class="carousel"><div class="carousel-item active">item 1</div></div>'

      const carousel = new Carousel('#myCarousel')
      expect(carousel._viewport).toEqual(carousel._element)
    })

    it('should not create an observer when IntersectionObserver is unavailable', () => {
      const original = window.IntersectionObserver
      window.IntersectionObserver = undefined

      try {
        fixtureEl.innerHTML = basicMarkup()

        const carousel = new Carousel('#myCarousel')
        expect(carousel._observer).toBeNull()
      } finally {
        window.IntersectionObserver = original
      }
    })
  })

  describe('navigation', () => {
    it('should scroll the viewport to the next item and fire `slide`', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      stubLayout(carousel)
      const slideSpy = jasmine.createSpy('slide')
      EventHandler.on(carouselEl, 'slide.coreui.carousel', slideSpy)

      carousel.next()

      expect(animateScrollSpy).toHaveBeenCalled()
      // item2 sits one item-width (100) to the right of the viewport's start, so
      // the absolute scroll target is 0 + 100
      expect(scrollTarget).toEqual(100)
      expect(slideSpy).toHaveBeenCalledTimes(1)
      expect(slideSpy.calls.mostRecent().args[0].to).toEqual(1)
      expect(slideSpy.calls.mostRecent().args[0].direction).toEqual('left')
    })

    it('should disable scroll snapping for the duration of the programmatic scroll', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel)
      animateScrollSpy.and.callThrough()

      carousel.next()

      // `scroll-snap-stop: always` would otherwise clamp the scroll to a single
      // slide, so snapping is turned off while we drive the viewport.
      expect(carousel._viewport.style.scrollSnapType).toEqual('none')
    })

    it('should not scroll when the `slide` event is prevented', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      stubLayout(carousel)
      EventHandler.on(carouselEl, 'slide.coreui.carousel', event => event.preventDefault())

      carousel.next()

      expect(animateScrollSpy).not.toHaveBeenCalled()
    })

    it('should wrap to the last item when going prev from the first (wrap: true)', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'wrap' })
      stubLayout(carousel)
      carousel.prev()

      // item3 is two item-widths (200) to the right — a full multi-slide jump
      expect(scrollTarget).toEqual(200)
    })

    it('should not move past the ends when `ends` is `stop`', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      stubLayout(carousel)
      carousel.prev()

      expect(animateScrollSpy).not.toHaveBeenCalled()
    })

    it('should center the active slide when `.carousel-center` is present', () => {
      fixtureEl.innerHTML = basicMarkup({ classes: 'carousel slide carousel-center' })

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel, { viewportWidth: 300, itemWidth: 200 })
      carousel.next()

      // Center mode aligns the item's center to the viewport's center:
      // (itemLeft 200 + itemWidth/2 100) - (viewportLeft 0 + viewportWidth/2 150) = 150
      // (start alignment would instead be itemLeft - viewportLeft = 200)
      expect(scrollTarget).toEqual(150)
    })

    it('should rest the slide at the scroll-padding (peek) offset', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel)
      // Emulate `--cui-carousel-items-peek` via the resulting padding so
      // the slide settles where snapping will (no secondary snap afterwards).
      carousel._viewport.style.paddingInlineStart = '30px'
      carousel.next()

      // itemLeft 100 - (viewportLeft 0 + padStart 30) = 70 (vs 100 without peek)
      expect(scrollTarget).toEqual(70)
    })

    it('should do nothing when navigating to the current index', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel)
      carousel.to(0)

      expect(animateScrollSpy).not.toHaveBeenCalled()
    })

    it('should not advance past the last item when `ends` is `stop`', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      carousel._activeIndex = 2
      stubLayout(carousel)
      carousel.next()

      expect(animateScrollSpy).not.toHaveBeenCalled()
    })

    it('should ignore a non-numeric index', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel)
      carousel.to('not-a-number')

      expect(animateScrollSpy).not.toHaveBeenCalled()
    })

    it('should report mirrored slide directions in RTL', () => {
      fixtureEl.innerHTML = basicMarkup()
      document.documentElement.dir = 'rtl'

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      stubLayout(carousel)
      const slideSpy = jasmine.createSpy('slide')
      EventHandler.on(carouselEl, 'slide.coreui.carousel', slideSpy)

      carousel.next()
      expect(slideSpy.calls.mostRecent().args[0].direction).toEqual('right')

      settleScroll()
      carousel.to(0)
      expect(slideSpy.calls.mostRecent().args[0].direction).toEqual('left')
    })

    it('should report mirrored slide directions inside an RTL subtree of an LTR page', () => {
      fixtureEl.innerHTML = `<div dir="rtl">${basicMarkup()}</div>`

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      stubLayout(carousel)
      const slideSpy = jasmine.createSpy('slide')
      EventHandler.on(carouselEl, 'slide.coreui.carousel', slideSpy)

      carousel.next()

      expect(slideSpy.calls.mostRecent().args[0].direction).toEqual('right')
    })

    for (const dir of ['ltr', 'rtl']) {
      it(`should go back to the start of a slide wider than the viewport before the previous one (${dir})`, () => {
        fixtureEl.innerHTML = `<div dir="${dir}">${basicMarkup()}</div>`

        const sign = dir === 'rtl' ? -1 : 1
        const carouselEl = fixtureEl.querySelector('#myCarousel')
        const carousel = new Carousel(carouselEl, { ends: 'wrap' })
        stubLayout(carousel, { itemWidth: 900 })
        const slideSpy = jasmine.createSpy('slide')
        EventHandler.on(carouselEl, 'slide.coreui.carousel', slideSpy)
        scrollViewport(carousel, 1300 * sign)

        carousel.prev()
        expect(scrollTarget).toEqual(900 * sign)
        expect(slideSpy).not.toHaveBeenCalled()

        scrollViewport(carousel, 900 * sign)
        carousel.prev()
        expect(scrollTarget).toEqual(0)
        expect(slideSpy).toHaveBeenCalledTimes(1)
      })
    }

    it('should go back to the slide that `next` is leaving when `prev` interrupts it', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl, { ends: 'wrap' })
      stubLayout(carousel, { itemWidth: 900 })
      const slideSpy = jasmine.createSpy('slide')
      EventHandler.on(carouselEl, 'slide.coreui.carousel', slideSpy)
      carousel._viewport.scrollLeft = 700
      carousel._scrollFrame = requestAnimationFrame(() => {})
      carousel._landing = 900

      carousel.prev()

      expect(scrollTarget).toEqual(0)
      expect(slideSpy).toHaveBeenCalledTimes(1)
    })

    it('should go back to the start of a slide wider than the viewport when its indicator is clicked', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      stubLayout(carousel, { itemWidth: 900 })
      const slideSpy = jasmine.createSpy('slide')
      EventHandler.on(carouselEl, 'slide.coreui.carousel', slideSpy)
      scrollViewport(carousel, 1500)

      carousel.to(1)

      expect(scrollTarget).toEqual(900)
      expect(slideSpy).not.toHaveBeenCalled()
    })

    for (const dir of ['ltr', 'rtl']) {
      it(`should show the rest of the last slide wider than the viewport before going past it (${dir})`, () => {
        fixtureEl.innerHTML = `<div dir="${dir}">${basicMarkup({ classes: 'carousel slide carousel-auto' })}</div>`

        const sign = dir === 'rtl' ? -1 : 1
        const carouselEl = fixtureEl.querySelector('#myCarousel')
        const carousel = new Carousel(carouselEl, { ends: 'wrap' })
        stubLayout(carousel, { itemWidth: 900 })
        Object.defineProperty(carousel._viewport, 'scrollWidth', { configurable: true, value: 2700 })
        scrollViewport(carousel, 1800 * sign)
        const slideSpy = jasmine.createSpy('slide')
        EventHandler.on(carouselEl, 'slide.coreui.carousel', slideSpy)

        carousel.next()
        expect(scrollTarget).toEqual(2400 * sign)
        expect(slideSpy).not.toHaveBeenCalled()

        settleScroll()
        expect(carousel._activeIndex).toEqual(2)

        carousel.next()
        expect(scrollTarget).toEqual(0)
        expect(slideSpy).toHaveBeenCalledTimes(1)
      })
    }

    it('should show the rest of the last slide again after a scroll back to its start', () => {
      fixtureEl.innerHTML = basicMarkup({ classes: 'carousel slide carousel-auto' })

      const carousel = new Carousel('#myCarousel', { ends: 'wrap' })
      stubLayout(carousel, { itemWidth: 900, peek: 40 })
      Object.defineProperty(carousel._viewport, 'scrollWidth', { configurable: true, value: 2780 })
      scrollViewport(carousel, 1800)

      carousel.next()
      expect(scrollTarget).toEqual(2440)

      settleScroll()
      scrollViewport(carousel, 1800)
      scrollTarget = null
      carousel.next()
      expect(scrollTarget).toEqual(2440)

      settleScroll()
      carousel.next()
      expect(scrollTarget).toEqual(0)
    })

    it('should go past the last slide while a scroll settles on it', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'wrap' })
      stubLayout(carousel, { itemWidth: 300 })
      scrollViewport(carousel, 580)

      carousel.next()

      expect(scrollTarget).toEqual(0)
    })

    it('should enable the control at the start as soon as a step leaves it', () => {
      fixtureEl.innerHTML = basicMarkup()
      const carouselEl = fixtureEl.querySelector('#myCarousel')
      carouselEl.insertAdjacentHTML('beforeend', '<button type="button" data-coreui-target="#myCarousel" data-coreui-slide="prev"></button>')

      const prevControl = carouselEl.querySelector('button')
      const carousel = new Carousel(carouselEl, { ends: 'stop' })
      stubLayout(carousel, { itemWidth: 300 })
      const slidSpy = jasmine.createSpy('slid')
      EventHandler.on(carouselEl, 'slid.coreui.carousel', slidSpy)
      expect(prevControl.disabled).toBeTrue()

      animateScrollSpy.and.callThrough()
      spyOn(window, 'requestAnimationFrame').and.returnValue(1)
      carousel.next()
      scrollViewport(carousel, 20)

      expect(prevControl.disabled).toBeFalse()
      expect(carousel._activeIndex).toEqual(0)
      expect(slidSpy).not.toHaveBeenCalled()
    })

    it('should keep the next control enabled until the step to the last slide completes', () => {
      fixtureEl.innerHTML = basicMarkup()
      const carouselEl = fixtureEl.querySelector('#myCarousel')
      carouselEl.insertAdjacentHTML('beforeend', '<button type="button" data-coreui-target="#myCarousel" data-coreui-slide="prev"></button><button type="button" data-coreui-target="#myCarousel" data-coreui-slide="next"></button>')

      const [prevControl, nextControl] = carouselEl.querySelectorAll('button')
      const carousel = new Carousel(carouselEl, { ends: 'stop' })
      stubLayout(carousel, { itemWidth: 300 })
      scrollViewport(carousel, 300)
      nextControl.focus()
      carousel._scrollFrame = requestAnimationFrame(() => {})
      carousel._landing = 600

      scrollViewport(carousel, 400)
      expect(nextControl.disabled).toBeFalse()
      expect(document.activeElement).toBe(nextControl)

      carousel._scrollFrame = null
      scrollViewport(carousel, 600)
      expect(nextControl.disabled).toBeTrue()
      expect(document.activeElement).toBe(prevControl)
    })

    it('should finish the step to the last slide when autoplay starts during it', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      stubLayout(carousel, { itemWidth: 300 })
      carousel._scrollFrame = requestAnimationFrame(() => {})
      carousel._landing = 600

      carousel.cycle()

      expect(animateScrollSpy).not.toHaveBeenCalled()
      expect(carousel._playing).toBeTrue()
    })

    it('should go back a whole slide from a slide a fraction wider than the viewport', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel, { itemWidth: 301.25 })
      scrollViewport(carousel, 302.5)
      for (const item of carousel._getItems()) {
        Object.defineProperty(item, 'offsetWidth', { configurable: true, value: 301 })
      }

      carousel.prev()

      expect(scrollTarget).toEqual(0)
    })

    it('should take one step for an arrow key held down during it', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl, { ends: 'stop' })
      stubLayout(carousel, { itemWidth: 300 })
      const press = repeat => carouselEl.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight', repeat }))

      press(false)
      expect(scrollTarget).toEqual(300)

      carousel._scrollFrame = requestAnimationFrame(() => {})
      carousel._landing = 300
      press(true)
      expect(scrollTarget).toEqual(300)

      carousel._scrollFrame = null
      settleScroll()
      press(true)
      expect(scrollTarget).toEqual(600)
    })

    it('should go to the previous slide from half a pixel past the start of a slide wider than the viewport', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel, { itemWidth: 900 })
      scrollViewport(carousel, 900.5)

      carousel.prev()

      expect(scrollTarget).toEqual(0)
    })

    it('should go to the previous slide from inside a centered slide wider than the viewport', () => {
      fixtureEl.innerHTML = basicMarkup({ classes: 'carousel slide carousel-center' })

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel, { itemWidth: 900 })
      scrollViewport(carousel, 1300)

      carousel.prev()

      expect(scrollTarget).toEqual(300)
    })

    it('should go to the previous slide while a slide of a fractional width is still moving into place', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel, { itemWidth: 300.4 })
      scrollViewport(carousel, 400)

      carousel.prev()

      expect(scrollTarget).toBeCloseTo(0)
    })

    it('should step from the slide that a running step is going to', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl, { ends: 'stop' })
      stubLayout(carousel, { itemWidth: 300 })
      animateScrollSpy.and.callThrough()
      const frames = []
      spyOn(window, 'requestAnimationFrame').and.callFake(cb => frames.push(cb))
      spyOn(window, 'cancelAnimationFrame').and.callFake(() => frames.splice(0))
      const run = time => {
        for (const cb of frames.splice(0)) {
          cb(time)
        }

        carousel._viewport.dispatchEvent(new Event('scroll'))
      }

      const events = []
      EventHandler.on(carouselEl, 'slide.coreui.carousel', event => events.push(`slide ${event.from}-${event.to}`))
      EventHandler.on(carouselEl, 'slid.coreui.carousel', event => events.push(`slid ${event.from}-${event.to}`))

      carousel.next()
      run(0)
      run(60)
      expect(carousel._viewport.scrollLeft).toBeLessThan(150)
      carousel.next()
      run(100)
      run(300)
      expect(events).toEqual(['slide 0-1', 'slide 1-2'])

      run(500)
      expect(carousel._viewport.scrollLeft).toEqual(600)
      expect(events).toEqual(['slide 0-1', 'slide 1-2', 'slid 0-2'])

      carousel.prev()
      carousel.next()
      run(600)
      run(1000)
      expect(carousel._viewport.scrollLeft).toEqual(600)
      expect(events.slice(3)).toEqual(['slide 2-1', 'slide 1-2'])
    })

    it('should step from the live scroll position, not a stale active index', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      const rect = (left, width) => ({
        left, width, right: left + width, top: 0, bottom: 0, height: 0, x: left, y: 0, toJSON() {}
      })

      // Scrollable layout currently resting with item 2 (index 2) at the start.
      Object.defineProperty(carousel._viewport, 'scrollWidth', { configurable: true, get: () => 900 })
      Object.defineProperty(carousel._viewport, 'clientWidth', { configurable: true, get: () => 300 })
      spyOn(carousel._viewport, 'getBoundingClientRect').and.returnValue(rect(0, 300))
      for (const [index, item] of carousel._getItems().entries()) {
        Object.defineProperty(item, 'offsetWidth', { configurable: true, value: 100 })
        spyOn(item, 'getBoundingClientRect').and.returnValue(rect((index - 2) * 100, 100))
      }

      // The IntersectionObserver hasn't caught up, so the tracked index is stale.
      carousel._activeIndex = 0

      // Navigation must measure from the real position (item 2), not the stale 0.
      expect(carousel._navIndex()).toEqual(2)
    })
  })

  describe('several slides in view', () => {
    // Five slides, three in view: the scroll extent is reached with the third
    // slide at the start of the viewport.
    const setup = (options, scrollLeft, { clientWidth = 300, peek = 0, scrollWidth = 500 } = {}) => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel" style="--cui-carousel-items: 3">',
        '  <div class="carousel-inner">',
        ...Array.from({ length: 5 }, (_, index) => `<div class="carousel-item${index ? '' : ' active'}">${index + 1}</div>`),
        '  </div>',
        '</div>'
      ].join('')

      const carousel = new Carousel('#myCarousel', options)
      const rect = left => ({ left, right: left + 100, width: 100 })
      Object.defineProperties(carousel._viewport, {
        clientWidth: { configurable: true, value: clientWidth },
        scrollLeft: { configurable: true, value: scrollLeft },
        scrollWidth: { configurable: true, value: scrollWidth }
      })
      carousel._viewport.style.paddingInline = `${peek}px`
      spyOn(carousel._viewport, 'getBoundingClientRect').and.returnValue({ left: 0, right: clientWidth, width: clientWidth })
      for (const [index, item] of carousel._getItems().entries()) {
        Object.defineProperty(item, 'offsetWidth', { configurable: true, value: 100 })
        spyOn(item, 'getBoundingClientRect').and.returnValue(rect(peek + (index * 100) - scrollLeft))
      }

      return carousel
    }

    for (const ends of ['loop', 'wrap']) {
      it(`should go back to the first slide from the end when \`ends\` is \`${ends}\``, () => {
        const carousel = setup({ ends }, 200)

        carousel.next()

        expect(scrollTarget).toEqual(0)
      })
    }

    it('should go to the next slide before the end', () => {
      const carousel = setup({ ends: 'wrap' }, 100)

      carousel.next()

      expect(scrollTarget).toEqual(200)
    })

    it('should go back a whole slide when the end is one pixel past a slide', () => {
      const carousel = setup({ ends: 'stop' }, 201, { scrollWidth: 501 })

      carousel.prev()

      expect(scrollTarget).toEqual(100)
    })

    it('should go back one slide from the end when a slide stands in the peek', () => {
      const carousel = setup({ ends: 'stop' }, 400, { peek: 100, scrollWidth: 700 })

      carousel.prev()

      expect(scrollTarget).toEqual(300)
    })

    it('should go back a whole slide when a slide fits beside the peek at the end', () => {
      const carousel = setup({ ends: 'stop' }, 250, { peek: 50, scrollWidth: 550 })

      carousel.prev()

      expect(scrollTarget).toEqual(100)
    })

    it('should go back to the slide that stands mostly in the peek at the end', () => {
      const carousel = setup({ ends: 'stop' }, 260, { peek: 60, scrollWidth: 560 })

      carousel.prev()

      expect(scrollTarget).toEqual(200)
    })

    it('should go back a whole slide when the end cuts a few pixels off a slide', () => {
      const carousel = setup({ ends: 'stop' }, 204, { scrollWidth: 504 })

      carousel.prev()

      expect(scrollTarget).toEqual(100)
    })

    it('should go back to the slide that the end cuts by a tenth', () => {
      const carousel = setup({ ends: 'stop' }, 210, { scrollWidth: 510 })

      carousel.prev()

      expect(scrollTarget).toEqual(200)
    })

    it('should go back to the start when the track is shorter than the peek', () => {
      const carousel = setup({ ends: 'stop' }, 40, { clientWidth: 580, peek: 60, scrollWidth: 620 })

      carousel.prev()

      expect(scrollTarget).toEqual(0)
    })

    for (const [peek, index] of [[0, 3], [50, 2], [60, 3]]) {
      it(`should keep the active slide when the track moves a few pixels back from the end with a peek of ${peek}px`, () => {
        const end = 200 + (peek || 60)
        const scrollWidth = end + 300

        expect(setup({ ends: 'stop' }, end, { peek, scrollWidth })._navIndex()).toEqual(index)
        expect(setup({ ends: 'stop' }, end - 4, { peek, scrollWidth })._navIndex()).toEqual(index)
      })
    }

    it('should turn autoplay off at the end when `ends` is `stop`', () => {
      jasmine.clock().install()

      try {
        const carousel = setup({ autoplay: true, ends: 'stop', interval: 1000 }, 200)

        jasmine.clock().tick(1001)

        expect(carousel._playing).toBeFalse()
        expect(carousel._interval).toBeNull()
        expect(animateScrollSpy).not.toHaveBeenCalled()
      } finally {
        jasmine.clock().uninstall()
      }
    })

    it('should go to the last slide from the one before it when the end is closer than the peek', () => {
      const carousel = setup({ ends: 'wrap' }, 300, { clientWidth: 250, peek: 40, scrollWidth: 580 })

      carousel.next()

      expect(scrollTarget).toEqual(330)
    })

    it('should go past the last slide wider than the viewport from its start with autoplay', () => {
      const carousel = setup({ ends: 'wrap' }, 400, { clientWidth: 50 })
      spyOnProperty(document, 'visibilityState', 'get').and.returnValue('visible')

      carousel.nextWhenVisible()

      expect(scrollTarget).toEqual(0)
    })

    it('should wait with autoplay for a step that is running', () => {
      const carousel = setup({ ends: 'wrap' }, 0)
      spyOnProperty(document, 'visibilityState', 'get').and.returnValue('visible')
      carousel._scrollFrame = requestAnimationFrame(() => {})
      carousel._landing = 100

      carousel.nextWhenVisible()
      expect(animateScrollSpy).not.toHaveBeenCalled()

      carousel._scrollFrame = null
      carousel.nextWhenVisible()
      expect(scrollTarget).toEqual(100)
    })

    it('should resume at the end when `ends` is `wrap`', () => {
      const carousel = setup({ ends: 'wrap' }, 200)

      carousel.cycle()

      expect(carousel._interval).not.toBeNull()
      expect(animateScrollSpy).not.toHaveBeenCalled()
    })

    it('should time the first slide after autoplay goes back from the end', () => {
      jasmine.clock().install()

      try {
        const carousel = setup({ autoplay: true, ends: 'wrap', interval: 1000 }, 200)
        carousel._getItems()[0].setAttribute('data-coreui-interval', '400')
        spyOnProperty(document, 'visibilityState', 'get').and.returnValue('visible')

        jasmine.clock().tick(1001)

        expect(scrollTarget).toEqual(0)
        expect(carousel._element.style.getPropertyValue('--cui-carousel-interval')).toEqual('400ms')
      } finally {
        jasmine.clock().uninstall()
      }
    })

    it('should start again from the first slide when the last one is wider than the viewport', () => {
      const carousel = setup({ ends: 'stop' }, 370, { clientWidth: 100 })
      expect(carousel._navIndex()).toEqual(4)

      carousel.cycle()

      expect(scrollTarget).toEqual(0)
    })

    it('should not start again from the first slide while a scroll leaves the end', () => {
      const carousel = setup({ ends: 'stop' }, 370, { clientWidth: 100 })
      carousel._scrollFrame = requestAnimationFrame(() => {})
      carousel._landing = 0

      carousel.cycle()

      expect(carousel._interval).not.toBeNull()
      expect(animateScrollSpy).not.toHaveBeenCalled()
    })
  })

  // The real `_animateScroll` (the global spy is bypassed with `callThrough`).
  // We drive a JS-owned rAF animation instead of `scrollBy({behavior:'smooth'})`
  // because Safari mis-scales programmatic smooth scrolls under page zoom.
  describe('scroll animation (`_animateScroll`)', () => {
    // Run whatever rAF callbacks are queued, passing each a synthetic timestamp
    // (ms) so the time-based animation advances deterministically (no real wait).
    const tick = (frames, now) => {
      for (const cb of frames.splice(0)) {
        cb(now)
      }
    }

    it('should step the viewport toward the target with eased, instant scrolls and finish on it', () => {
      fixtureEl.innerHTML = basicMarkup()
      const carousel = new Carousel('#myCarousel')
      animateScrollSpy.and.callThrough()

      const frames = []
      spyOn(window, 'requestAnimationFrame').and.callFake(cb => frames.push(cb))
      const onComplete = jasmine.createSpy('onComplete')

      // SCROLL_DURATION is 300ms; the first frame seeds the start time.
      carousel._animateScroll(500, onComplete)

      tick(frames, 0) // progress 0 → eased position 0, instant scroll, not done
      expect(scrollToSpy.calls.mostRecent().args[0].behavior).toEqual('instant')
      expect(scrollToSpy.calls.mostRecent().args[0].left).toEqual(0)
      expect(onComplete).not.toHaveBeenCalled()

      tick(frames, 200) // progress ~0.67 → past the easing midpoint, partway there
      const mid = scrollToSpy.calls.mostRecent().args[0].left
      expect(mid).toBeGreaterThan(0)
      expect(mid).toBeLessThan(500)
      expect(onComplete).not.toHaveBeenCalled()

      tick(frames, 400) // progress > 1 → land exactly on target and complete
      expect(scrollToSpy.calls.mostRecent().args[0].left).toEqual(500)
      expect(onComplete).toHaveBeenCalledTimes(1)
    })

    it('should cancel an in-flight animation frame when a new scroll starts', () => {
      fixtureEl.innerHTML = basicMarkup()
      const carousel = new Carousel('#myCarousel')
      animateScrollSpy.and.callThrough()

      spyOn(window, 'requestAnimationFrame').and.returnValue(42)
      const cancelSpy = spyOn(window, 'cancelAnimationFrame').and.callThrough()

      carousel._animateScroll(100, () => {})
      carousel._animateScroll(200, () => {}) // supersedes the first

      expect(cancelSpy).toHaveBeenCalledWith(42)
    })

    it('should jump straight to the target under reduced motion', () => {
      fixtureEl.innerHTML = basicMarkup()
      spyOn(window, 'matchMedia').and.returnValue({ matches: true })
      const carousel = new Carousel('#myCarousel')
      animateScrollSpy.and.callThrough()

      const rafSpy = spyOn(window, 'requestAnimationFrame')
      const onComplete = jasmine.createSpy('onComplete')

      carousel._animateScroll(500, onComplete)

      // No animation frames scheduled; one instant scroll lands on target.
      expect(rafSpy).not.toHaveBeenCalled()
      expect(scrollToSpy).toHaveBeenCalledTimes(1)
      expect(scrollToSpy.calls.mostRecent().args[0]).toEqual({ left: 500, behavior: 'instant' })
      expect(onComplete).toHaveBeenCalledTimes(1)
    })

    it('should jump straight to the target when requestAnimationFrame is unavailable', () => {
      fixtureEl.innerHTML = basicMarkup()
      const carousel = new Carousel('#myCarousel')
      animateScrollSpy.and.callThrough()

      const original = window.requestAnimationFrame
      window.requestAnimationFrame = undefined
      const onComplete = jasmine.createSpy('onComplete')

      try {
        carousel._animateScroll(500, onComplete)
      } finally {
        window.requestAnimationFrame = original
      }

      expect(scrollToSpy.calls.mostRecent().args[0]).toEqual({ left: 500, behavior: 'instant' })
      expect(onComplete).toHaveBeenCalledTimes(1)
    })

    it('should restore snapping once the navigation animation completes', () => {
      fixtureEl.innerHTML = basicMarkup()
      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel)
      animateScrollSpy.and.callThrough()
      const original = window.requestAnimationFrame
      window.requestAnimationFrame = undefined

      try {
        carousel.next()
      } finally {
        window.requestAnimationFrame = original
      }

      // Snapping is suspended for the scroll, then restored on completion.
      expect(carousel._viewport.style.scrollSnapType).toEqual('')
    })
  })

  describe('end behavior (`ends`)', () => {
    it('should not move past either end when `ends` is `stop`', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      stubLayout(carousel)

      carousel.prev()
      expect(animateScrollSpy).not.toHaveBeenCalled()

      carousel._activeIndex = 2
      carousel._viewport.scrollLeft = 200
      carousel.next()
      expect(animateScrollSpy).not.toHaveBeenCalled()
    })

    it('should wrap around at both ends when `ends` is `wrap`', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'wrap' })
      stubLayout(carousel)

      carousel.prev()
      // wraps to the last item (item3), two item-widths (200) to the right
      expect(scrollTarget).toEqual(200)
    })
  })

  describe('seamless loop (`ends: loop`)', () => {
    it('should continue into a transient clone and teleport to the first slide when going next from the last', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl, { ends: 'loop' })
      carousel._activeIndex = 2
      stubLayout(carousel)
      const slidSpy = jasmine.createSpy('slid')
      EventHandler.on(carouselEl, 'slid.coreui.carousel', slidSpy)

      carousel.next()

      // A clone is appended for the duration of the animation
      expect(carousel._viewport.querySelector('.carousel-item-clone')).not.toBeNull()
      expect(carousel._looping).toBeTrue()

      settleScroll()

      expect(carousel._viewport.querySelector('.carousel-item-clone')).toBeNull()
      expect(carousel._activeIndex).toEqual(0)
      expect(carousel._looping).toBeFalse()
      expect(slidSpy.calls.mostRecent().args[0].to).toEqual(0)
      expect(slidSpy.calls.mostRecent().args[0].direction).toEqual('left')
    })

    it('should continue into a transient clone and teleport to the last slide when going prev from the first', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl, { ends: 'loop' })
      stubLayout(carousel)
      const slidSpy = jasmine.createSpy('slid')
      EventHandler.on(carouselEl, 'slid.coreui.carousel', slidSpy)

      carousel.prev()

      expect(carousel._viewport.querySelector('.carousel-item-clone')).not.toBeNull()

      settleScroll()

      expect(carousel._viewport.querySelector('.carousel-item-clone')).toBeNull()
      expect(carousel._activeIndex).toEqual(2)
      expect(slidSpy.calls.mostRecent().args[0].to).toEqual(2)
      expect(slidSpy.calls.mostRecent().args[0].direction).toEqual('right')
    })

    it('should report mirrored loop directions in RTL', () => {
      fixtureEl.innerHTML = basicMarkup()
      document.documentElement.dir = 'rtl'

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl, { ends: 'loop' })
      const slidSpy = jasmine.createSpy('slid')
      EventHandler.on(carouselEl, 'slid.coreui.carousel', slidSpy)

      carousel._activeIndex = 2
      stubLayout(carousel)
      carousel.next()
      settleScroll()

      expect(slidSpy.calls.mostRecent().args[0].direction).toEqual('right')
    })

    it('should not start a transition when the slide event is prevented', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl, { ends: 'loop' })
      stubLayout(carousel)
      EventHandler.on(carouselEl, 'slide.coreui.carousel', event => event.preventDefault())

      carousel.prev()

      expect(carousel._viewport.querySelector('.carousel-item-clone')).toBeNull()
      expect(carousel._looping).toBeFalse()
    })

    it('should ignore re-entrant navigation while a transition is in flight', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'loop' })
      stubLayout(carousel)
      carousel._looping = true

      carousel.to(1)

      expect(animateScrollSpy).not.toHaveBeenCalled()
    })

    it('should finish the loop when `next` follows the viewport getting narrower', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'loop' })
      stubLayout(carousel, { itemWidth: 300 })
      scrollViewport(carousel, 600)
      carousel.next()
      Object.defineProperties(carousel._viewport, {
        clientWidth: { configurable: true, value: 200 },
        scrollWidth: { configurable: true, value: 900 }
      })

      carousel.next()

      expect(animateScrollSpy).toHaveBeenCalledTimes(1)
    })

    it('should not move the active index from scrolling while looping', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'loop' })
      stubLayout(carousel)
      carousel._activeIndex = 0
      carousel.prev()
      carousel._scrollFrame = requestAnimationFrame(() => {})

      scrollViewport(carousel, 200)

      expect(carousel._activeIndex).toEqual(0)
    })

    it('should fall back to a plain wrap for multi-item layouts', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      carouselEl.style.setProperty('--cui-carousel-items', '2')
      const carousel = new Carousel(carouselEl, { ends: 'loop' })
      stubLayout(carousel)

      carousel.prev()

      expect(carousel._viewport.querySelector('.carousel-item-clone')).toBeNull()
      expect(scrollTarget).toEqual(200)
    })

    it('should fall back to a plain wrap for centered layouts', () => {
      fixtureEl.innerHTML = basicMarkup({ classes: 'carousel slide carousel-center' })

      const carousel = new Carousel('#myCarousel', { ends: 'loop' })
      stubLayout(carousel)

      carousel.prev()

      expect(carousel._viewport.querySelector('.carousel-item-clone')).toBeNull()
      expect(animateScrollSpy).toHaveBeenCalled()
    })

    it('should fall back to a plain wrap with fewer than two slides', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner">',
        '    <div id="item1" class="carousel-item active">item 1</div>',
        '  </div>',
        '</div>'
      ].join('')

      const carousel = new Carousel('#myCarousel', { ends: 'loop' })
      stubLayout(carousel)

      carousel.prev()

      expect(carousel._viewport.querySelector('.carousel-item-clone')).toBeNull()
    })

    it('should fall back to a plain wrap under reduced motion', () => {
      fixtureEl.innerHTML = basicMarkup()
      spyOn(window, 'matchMedia').and.returnValue({ matches: true })

      const carousel = new Carousel('#myCarousel', { ends: 'loop' })
      stubLayout(carousel)

      carousel.prev()

      expect(carousel._viewport.querySelector('.carousel-item-clone')).toBeNull()
      expect(scrollTarget).toEqual(200)
    })

    it('should fall back to a plain wrap when a peek is configured', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'loop' })
      stubLayout(carousel, { peek: 16 })

      carousel.prev()

      expect(carousel._viewport.querySelector('.carousel-item-clone')).toBeNull()
    })

    it('should fall back to a plain wrap for variable-width (`.carousel-auto`) layouts', () => {
      fixtureEl.innerHTML = basicMarkup({ classes: 'carousel slide carousel-auto' })

      const carousel = new Carousel('#myCarousel', { ends: 'loop' })
      stubLayout(carousel)

      carousel.prev()

      expect(carousel._viewport.querySelector('.carousel-item-clone')).toBeNull()
    })
  })

  describe('disable end controls', () => {
    const controlsMarkup = ({ slides = 3 } = {}) => {
      const items = Array.from({ length: slides }, (_, index) =>
        `    <div id="item${index + 1}" class="carousel-item${index === 0 ? ' active' : ''}">item ${index + 1}</div>`
      ).join('')

      return [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner">',
        items,
        '  </div>',
        '  <button id="prev" class="btn-icon btn-sm" type="button" data-coreui-target="#myCarousel" data-coreui-slide="prev"></button>',
        '  <button id="next" class="btn-icon btn-sm" type="button" data-coreui-target="#myCarousel" data-coreui-slide="next"></button>',
        '</div>'
      ].join('')
    }

    it('should disable the prev control on the first slide when `ends` is `stop`', () => {
      fixtureEl.innerHTML = controlsMarkup()

      new Carousel('#myCarousel', { ends: 'stop' }) // eslint-disable-line no-new

      expect(fixtureEl.querySelector('#prev').disabled).toBeTrue()
      expect(fixtureEl.querySelector('#next').disabled).toBeFalse()
    })

    it('should disable the next control on the last slide when `ends` is `stop`', () => {
      fixtureEl.innerHTML = controlsMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      carousel._activeIndex = 2
      carousel._refreshActiveState()

      expect(fixtureEl.querySelector('#next').disabled).toBeTrue()
      expect(fixtureEl.querySelector('#prev').disabled).toBeFalse()
    })

    it('should not disable any control when `ends` is `wrap`', () => {
      fixtureEl.innerHTML = controlsMarkup()

      new Carousel('#myCarousel', { ends: 'wrap' }) // eslint-disable-line no-new

      expect(fixtureEl.querySelector('#prev').disabled).toBeFalse()
      expect(fixtureEl.querySelector('#next').disabled).toBeFalse()
    })

    it('should not disable any control when `ends` is `loop`', () => {
      fixtureEl.innerHTML = controlsMarkup()

      new Carousel('#myCarousel', { ends: 'loop' }) // eslint-disable-line no-new

      expect(fixtureEl.querySelector('#prev').disabled).toBeFalse()
      expect(fixtureEl.querySelector('#next').disabled).toBeFalse()
    })

    it('should disable both controls on a single-slide carousel', () => {
      fixtureEl.innerHTML = controlsMarkup({ slides: 1 })

      new Carousel('#myCarousel', { ends: 'stop' }) // eslint-disable-line no-new

      expect(fixtureEl.querySelector('#prev').disabled).toBeTrue()
      expect(fixtureEl.querySelector('#next').disabled).toBeTrue()
    })

    it('should move focus off a control that becomes disabled', () => {
      fixtureEl.innerHTML = controlsMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      const prev = fixtureEl.querySelector('#prev')
      const next = fixtureEl.querySelector('#next')

      // Land on a middle slide so prev is enabled, then focus it
      carousel._activeIndex = 1
      carousel._refreshActiveState()
      prev.focus()
      expect(document.activeElement).toEqual(prev)

      // Back to the first slide: prev becomes disabled, focus shifts to next
      carousel._activeIndex = 0
      carousel._refreshActiveState()

      expect(prev.disabled).toBeTrue()
      expect(document.activeElement).toEqual(next)
    })

    it('should move focus to the prev control when the focused next control becomes disabled', () => {
      fixtureEl.innerHTML = controlsMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      const prev = fixtureEl.querySelector('#prev')
      const next = fixtureEl.querySelector('#next')

      // Land on a middle slide so next is enabled, then focus it
      carousel._activeIndex = 1
      carousel._refreshActiveState()
      next.focus()
      expect(document.activeElement).toEqual(next)

      // Advance to the last slide: next becomes disabled, focus shifts to prev
      carousel._activeIndex = 2
      carousel._refreshActiveState()

      expect(next.disabled).toBeTrue()
      expect(document.activeElement).toEqual(prev)
    })

    it('should move focus to the prev control when the focused next control becomes disabled inside a shadow root', () => {
      fixtureEl.innerHTML = '<div></div>'
      const root = fixtureEl.querySelector('div').attachShadow({ mode: 'open' })
      root.innerHTML = controlsMarkup()

      const carousel = new Carousel(root.querySelector('#myCarousel'), { ends: 'stop' })
      const prev = root.querySelector('#prev')
      const next = root.querySelector('#next')

      carousel._activeIndex = 1
      carousel._refreshActiveState()
      next.focus()
      carousel._activeIndex = 2
      carousel._refreshActiveState()

      expect(next.disabled).toBeTrue()
      expect(root.activeElement).toEqual(prev)
    })

    it('should not leave focus on the disabled control when the viewport is not focusable', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner">',
        '    <div class="carousel-item active">item 1</div>',
        '    <div class="carousel-item">item 2</div>',
        '  </div>',
        '  <button id="prev" class="btn-icon btn-sm" type="button" data-coreui-target="#myCarousel" data-coreui-slide="prev"></button>',
        '</div>'
      ].join('')

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      const prev = fixtureEl.querySelector('#prev')

      carousel._activeIndex = 1
      carousel._refreshActiveState()
      prev.focus()
      expect(document.activeElement).toEqual(prev)
      const blur = spyOn(prev, 'blur').and.callThrough()

      // Back to the first slide with no next control: focus leaves the now-disabled prev
      carousel._activeIndex = 0
      carousel._refreshActiveState()

      expect(prev.disabled).toBeTrue()
      expect(blur).toHaveBeenCalled()
      expect(document.activeElement).toBe(document.body)
    })

    it('should move focus to the next control when the focused prev control becomes disabled in a two-slide carousel', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner">',
        '    <div class="carousel-item active">item 1</div>',
        '    <div class="carousel-item">item 2</div>',
        '  </div>',
        '  <button id="prev" class="btn-icon btn-sm" type="button" data-coreui-target="#myCarousel" data-coreui-slide="prev"></button>',
        '  <button id="next" class="btn-icon btn-sm" type="button" data-coreui-target="#myCarousel" data-coreui-slide="next"></button>',
        '</div>'
      ].join('')

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      const prev = fixtureEl.querySelector('#prev')
      const next = fixtureEl.querySelector('#next')

      carousel._activeIndex = 1
      carousel._refreshActiveState()
      prev.focus()

      carousel._activeIndex = 0
      carousel._refreshActiveState()

      expect(prev.disabled).toBeTrue()
      expect(document.activeElement).toEqual(next)
    })

    it('should fall back to a focusable viewport when there is no opposite control', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner" tabindex="-1">',
        '    <div class="carousel-item active">item 1</div>',
        '    <div class="carousel-item">item 2</div>',
        '  </div>',
        '  <button id="prev" class="btn-icon btn-sm" type="button" data-coreui-target="#myCarousel" data-coreui-slide="prev"></button>',
        '</div>'
      ].join('')

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      const prev = fixtureEl.querySelector('#prev')

      carousel._activeIndex = 1
      carousel._refreshActiveState()
      prev.focus()

      carousel._activeIndex = 0
      carousel._refreshActiveState()

      expect(document.activeElement).toEqual(fixtureEl.querySelector('.carousel-inner'))
    })

    it('should move focus to a visible opposite control when the first one is hidden', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner" tabindex="-1">',
        '    <div class="carousel-item active">item 1</div>',
        '    <div class="carousel-item">item 2</div>',
        '    <div class="carousel-item">item 3</div>',
        '  </div>',
        '  <button id="hiddenPrev" type="button" style="display: none" data-coreui-target="#myCarousel" data-coreui-slide="prev"></button>',
        '  <button id="hiddenNext" type="button" style="display: none" data-coreui-target="#myCarousel" data-coreui-slide="next"></button>',
        '  <button id="prev" type="button" data-coreui-target="#myCarousel" data-coreui-slide="prev"></button>',
        '  <button id="next" type="button" data-coreui-target="#myCarousel" data-coreui-slide="next"></button>',
        '</div>'
      ].join('')

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      const next = fixtureEl.querySelector('#next')

      carousel._activeIndex = 1
      carousel._refreshActiveState()
      next.focus()
      carousel._activeIndex = 2
      carousel._refreshActiveState()

      expect(next.disabled).toBeTrue()
      expect(document.activeElement).toEqual(fixtureEl.querySelector('#prev'))
    })

    it('should mark an anchor control with `aria-disabled` at its end', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner">',
        '    <div class="carousel-item active">item 1</div>',
        '    <div class="carousel-item">item 2</div>',
        '  </div>',
        '  <a id="prev" href="#myCarousel" role="button" data-coreui-slide="prev"></a>',
        '  <a id="next" href="#myCarousel" role="button" data-coreui-slide="next"></a>',
        '</div>'
      ].join('')

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      const prev = fixtureEl.querySelector('#prev')
      const next = fixtureEl.querySelector('#next')

      expect(prev.getAttribute('aria-disabled')).toEqual('true')
      expect(next.hasAttribute('aria-disabled')).toBeFalse()

      next.focus()
      carousel._activeIndex = 1
      carousel._refreshActiveState()

      expect(prev.hasAttribute('aria-disabled')).toBeFalse()
      expect(next.getAttribute('aria-disabled')).toEqual('true')
      expect(next.hasAttribute('disabled')).toBeFalse()
      expect(document.activeElement).toEqual(prev)
    })

    it('should leave autoplay and the slide alone when an `aria-disabled` control is clicked', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner">',
        '    <div class="carousel-item active">item 1</div>',
        '    <div class="carousel-item">item 2</div>',
        '  </div>',
        '  <a id="prev" href="#myCarousel" role="button" data-coreui-slide="prev"></a>',
        '  <a id="next" href="#myCarousel" role="button" data-coreui-slide="next"></a>',
        '</div>'
      ].join('')

      const carousel = new Carousel('#myCarousel', { autoplay: true, ends: 'stop' })
      const prev = fixtureEl.querySelector('#prev')
      let slid = false
      fixtureEl.querySelector('#myCarousel').addEventListener('slide.coreui.carousel', () => {
        slid = true
      })

      expect(prev.getAttribute('aria-disabled')).toEqual('true')

      prev.click()

      expect(carousel._playing).toBeTrue()
      expect(slid).toBeFalse()
    })

    // Multi-item/peek/variable-width layouts can't bring the last slide to the
    // left edge, so the controls are driven by the real scroll extent instead.
    const stubScroll = (carousel, { scrollLeft, scrollWidth = 900, clientWidth = 300 }) => {
      Object.defineProperty(carousel._viewport, 'scrollWidth', { configurable: true, get: () => scrollWidth })
      Object.defineProperty(carousel._viewport, 'clientWidth', { configurable: true, get: () => clientWidth })
      Object.defineProperty(carousel._viewport, 'scrollLeft', { configurable: true, get: () => scrollLeft, set() {} })
    }

    it('should disable only the prev control at the start of a scrollable (multi-item) carousel', () => {
      fixtureEl.innerHTML = controlsMarkup({ slides: 6 })

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      stubScroll(carousel, { scrollLeft: 0 })
      carousel._updateEndControls()

      expect(fixtureEl.querySelector('#prev').disabled).toBeTrue()
      expect(fixtureEl.querySelector('#next').disabled).toBeFalse()
    })

    it('should disable only the next control at the end of a scrollable (multi-item) carousel', () => {
      fixtureEl.innerHTML = controlsMarkup({ slides: 6 })

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      // Active index never reaches the last slide in a multi-item layout, but
      // the scroll position is at its maximum.
      stubScroll(carousel, { scrollLeft: 600 })
      carousel._updateEndControls()

      expect(fixtureEl.querySelector('#next').disabled).toBeTrue()
      expect(fixtureEl.querySelector('#prev').disabled).toBeFalse()
    })

    it('should enable both controls in the middle of a scrollable carousel', () => {
      fixtureEl.innerHTML = controlsMarkup({ slides: 6 })

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      stubScroll(carousel, { scrollLeft: 300 })
      carousel._updateEndControls()

      expect(fixtureEl.querySelector('#prev').disabled).toBeFalse()
      expect(fixtureEl.querySelector('#next').disabled).toBeFalse()
    })

    it('should refresh the end controls once a programmatic scroll settles at the extent', () => {
      fixtureEl.innerHTML = controlsMarkup({ slides: 6 })

      const carousel = new Carousel('#myCarousel', { ends: 'stop' })
      stubLayout(carousel)
      // Rest at the scroll extent: the IntersectionObserver won't fire again, so
      // only the settle callback can disable `next`.
      stubScroll(carousel, { scrollLeft: 600 })

      expect(fixtureEl.querySelector('#next').disabled).toBeFalse()

      carousel._animateScroll(600)
      settleScroll()

      expect(fixtureEl.querySelector('#next').disabled).toBeTrue()
    })
  })

  describe('active sync', () => {
    it('should mark the slide nearest to the start active and fire `slid`', () => {
      fixtureEl.innerHTML = basicMarkup({ indicators: true })

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      stubLayout(carousel)
      const slidSpy = jasmine.createSpy('slid')
      EventHandler.on(carouselEl, 'slid.coreui.carousel', slidSpy)

      scrollViewport(carousel, 90)

      expect(fixtureEl.querySelector('#item2')).toHaveClass('active')
      expect(fixtureEl.querySelector('#item1')).not.toHaveClass('active')
      expect(carousel._activeIndex).toEqual(1)
      expect(slidSpy).toHaveBeenCalledTimes(1)
      expect(slidSpy.calls.mostRecent().args[0].to).toEqual(1)
    })

    it('should update the active indicator', () => {
      fixtureEl.innerHTML = basicMarkup({ indicators: true })

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel)
      scrollViewport(carousel, 200)
      scrollViewport(carousel, 100)

      const indicators = [...fixtureEl.querySelectorAll('.carousel-indicators button')]
      expect(indicators.map(indicator => indicator.classList.contains('active'))).toEqual([false, true, false])
      expect(indicators.map(indicator => indicator.getAttribute('aria-current'))).toEqual([null, 'true', null])
      expect([...fixtureEl.querySelectorAll('.carousel-item.active')]).toEqual([fixtureEl.querySelector('#item2')])
    })

    it('should mark the first slide in view when several are in view', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel)
      carousel._activeIndex = 2
      scrollViewport(carousel, 0)

      expect(carousel._activeIndex).toEqual(0)
    })

    it('should not fire `slid` when the active item does not change', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      stubLayout(carousel)
      const slidSpy = jasmine.createSpy('slid')
      EventHandler.on(carouselEl, 'slid.coreui.carousel', slidSpy)

      scrollViewport(carousel, 10)

      expect(slidSpy).not.toHaveBeenCalled()
    })

    it('should keep a slide active when it rests a pixel past the start', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel)
      scrollViewport(carousel, 101)

      expect(carousel._activeIndex).toEqual(1)
    })

    for (const dir of ['ltr', 'rtl']) {
      it(`should not mark a slide that stands in the peek (${dir})`, () => {
        fixtureEl.innerHTML = `<div dir="${dir}">${basicMarkup()}</div>`

        const carousel = new Carousel('#myCarousel')
        stubLayout(carousel, { peek: 100 })
        scrollViewport(carousel, dir === 'rtl' ? -100 : 100)
        expect(carousel._activeIndex).toEqual(1)

        scrollViewport(carousel, dir === 'rtl' ? -160 : 160)
        expect(carousel._activeIndex).toEqual(2)
      })

      it(`should keep a slide wider than the viewport active while it fills the view (${dir})`, () => {
        fixtureEl.innerHTML = `<div dir="${dir}">${basicMarkup()}</div>`

        const sign = dir === 'rtl' ? -1 : 1
        const carousel = new Carousel('#myCarousel')
        stubLayout(carousel, { itemWidth: 900 })

        scrollViewport(carousel, 600 * sign)
        expect(carousel._activeIndex).toEqual(0)

        scrollViewport(carousel, 800 * sign)
        expect(carousel._activeIndex).toEqual(1)
      })
    }

    it('should keep a slide wider than the space between the peeks active while it can rest there', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel, { itemWidth: 320, peek: 60 })
      Object.defineProperty(carousel._viewport, 'scrollWidth', { configurable: true, value: 440 })
      scrollViewport(carousel, 120)

      expect(carousel._activeIndex).toEqual(0)
    })

    it('should mark the slide again when the layout changes without a scroll', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      stubLayout(carousel)
      carousel._viewport.scrollLeft = 200
      carousel._observer.callback()

      expect(carousel._activeIndex).toEqual(2)
    })

    it('should mark the first slide when the active one is removed', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      carousel._activeIndex = 2
      fixtureEl.querySelector('#item3').remove()
      carousel._observer.callback()

      expect(carousel._activeIndex).toEqual(0)
    })

    it('should sync the active slide and fire `slid` after settling when there is no observer', () => {
      const original = window.IntersectionObserver
      window.IntersectionObserver = undefined

      try {
        fixtureEl.innerHTML = basicMarkup()
        const carouselEl = fixtureEl.querySelector('#myCarousel')
        const carousel = new Carousel(carouselEl)
        stubLayout(carousel)

        const slidSpy = jasmine.createSpy('slid')
        EventHandler.on(carouselEl, 'slid.coreui.carousel', slidSpy)

        carousel.to(1)
        settleScroll()

        expect(carousel._activeIndex).toEqual(1)
        expect(slidSpy).toHaveBeenCalled()
      } finally {
        window.IntersectionObserver = original
      }
    })
  })

  describe('fade mode', () => {
    it('should crossfade by toggling the active class without scrolling', () => {
      fixtureEl.innerHTML = basicMarkup({ classes: 'carousel slide carousel-fade' })

      const carousel = new Carousel('#myCarousel')
      carousel.to(1)

      expect(fixtureEl.querySelector('#item2')).toHaveClass('active')
      expect(fixtureEl.querySelector('#item1')).not.toHaveClass('active')
      expect(animateScrollSpy).not.toHaveBeenCalled()
    })

    it('should not use the View Transition API for the fade', () => {
      fixtureEl.innerHTML = basicMarkup({ classes: 'carousel slide carousel-fade' })

      if (typeof document.startViewTransition === 'function') {
        spyOn(document, 'startViewTransition').and.callThrough()
      }

      const carousel = new Carousel('#myCarousel')
      carousel.to(1)

      if (typeof document.startViewTransition === 'function') {
        expect(document.startViewTransition).not.toHaveBeenCalled()
      }

      expect(fixtureEl.querySelector('#item2')).toHaveClass('active')
    })

    it('should fire `slide` then `slid` once each', () => {
      fixtureEl.innerHTML = basicMarkup({ classes: 'carousel slide carousel-fade' })
      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)

      const slideSpy = jasmine.createSpy('slide')
      const slidSpy = jasmine.createSpy('slid')
      EventHandler.on(carouselEl, 'slide.coreui.carousel', slideSpy)
      EventHandler.on(carouselEl, 'slid.coreui.carousel', slidSpy)

      carousel.to(1)

      expect(slideSpy).toHaveBeenCalledTimes(1)
      expect(slidSpy).toHaveBeenCalledTimes(1)
    })
  })

  describe('autoplay', () => {
    it('should clear the interval on pause', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carousel = new Carousel('#myCarousel')
      expect(carousel._interval).not.toBeNull()

      carousel.pause()
      expect(carousel._interval).toBeNull()
    })

    it('should not advance when the page is not visible', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      const nextSpy = spyOn(carousel, 'next')
      spyOnProperty(document, 'visibilityState', 'get').and.returnValue('hidden')

      carousel.nextWhenVisible()
      expect(nextSpy).not.toHaveBeenCalled()
    })

    it('should respect a per-item `data-coreui-interval`', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner">',
        '    <div class="carousel-item active" data-coreui-interval="2000">item 1</div>',
        '    <div class="carousel-item" data-coreui-interval="4000">item 2</div>',
        '  </div>',
        '</div>'
      ].join('')

      const carousel = new Carousel('#myCarousel', { interval: 5000 })
      expect(carousel._itemInterval(0)).toEqual(2000)
      expect(carousel._itemInterval(1)).toEqual(4000)
    })

    it('should fall back to the configured interval when the item has none', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { interval: 4000 })
      expect(carousel._itemInterval(0)).toEqual(4000)
    })

    it('should schedule the next wait from the slide being navigated to, not the current one', () => {
      // The slide we're leaving has a long interval, the one we advance to a
      // short one. The next wait must use the upcoming slide's own interval.
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner">',
        '    <div class="carousel-item active" data-coreui-interval="10000">item 1</div>',
        '    <div class="carousel-item" data-coreui-interval="2000">item 2</div>',
        '  </div>',
        '</div>'
      ].join('')

      jasmine.clock().install()

      try {
        const carouselEl = fixtureEl.querySelector('#myCarousel')
        const carousel = new Carousel(carouselEl, { interval: 5000 })
        carousel.cycle()
        expect(carouselEl.style.getPropertyValue('--cui-carousel-interval')).toEqual('10000ms')

        jasmine.clock().tick(10001)

        expect(carouselEl.style.getPropertyValue('--cui-carousel-interval')).toEqual('2000ms')
      } finally {
        jasmine.clock().uninstall()
      }
    })

    it('should resume cycling on mouse leave only while playing', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)

      carouselEl.dispatchEvent(createEvent('mouseover'))
      expect(carousel._interval).toBeNull()
      expect(carousel._playing).toBeTrue()

      // Bootstrap's EventHandler maps `mouseleave` listeners onto `mouseout`
      carouselEl.dispatchEvent(createEvent('mouseout'))
      expect(carousel._interval).not.toBeNull()
    })

    it('should not resume cycling on mouse leave after the user paused', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      carousel.pause()

      carouselEl.dispatchEvent(createEvent('mouseover'))
      carouselEl.dispatchEvent(createEvent('mouseout'))
      expect(carousel._interval).toBeNull()
    })

    it('should pause on hover when `pause` is `hover`', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      expect(carousel._interval).not.toBeNull()

      // Bootstrap's EventHandler maps `mouseenter` listeners onto `mouseover`
      carouselEl.dispatchEvent(createEvent('mouseover'))
      expect(carousel._interval).toBeNull()
    })

    it('should not pause on hover when `pause` is `false`', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl, { pause: false })

      carouselEl.dispatchEvent(createEvent('mouseover'))
      expect(carousel._interval).not.toBeNull()
    })

    it('should stay paused while the pointer moves between slides', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const item = fixtureEl.querySelector('#item1')
      const carousel = new Carousel(carouselEl)

      // The pointer enters the carousel, then moves onto one of its slides. `mouseout`
      // fires with a `relatedTarget` inside the carousel, so cycling must not resume.
      carouselEl.dispatchEvent(createEvent('mouseover'))
      carouselEl.dispatchEvent(new MouseEvent('mouseout', {
        bubbles: true,
        relatedTarget: item
      }))

      expect(carousel._interval).toBeNull()

      carouselEl.dispatchEvent(new MouseEvent('mouseout', {
        bubbles: true,
        relatedTarget: document.body
      }))

      expect(carousel._interval).not.toBeNull()
    })

    it('should not pause again while the pointer moves between slides', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const item = fixtureEl.querySelector('#item1')
      const carousel = new Carousel(carouselEl)
      const interval = carousel._interval

      item.dispatchEvent(new MouseEvent('mouseover', {
        bubbles: true,
        relatedTarget: carouselEl
      }))

      expect(carousel._interval).toEqual(interval)
    })

    it('should toggle the playing class and expose the interval while cycling', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl, { interval: 3000 })

      expect(carouselEl).toHaveClass('carousel-playing')
      expect(carouselEl.style.getPropertyValue('--cui-carousel-interval')).toEqual('3000ms')

      carousel.pause()
      expect(carouselEl).not.toHaveClass('carousel-playing')
    })

    it('should stop cycling at the last slide when `ends` is `stop`', () => {
      jasmine.clock().install()

      try {
        fixtureEl.innerHTML = basicMarkup({ autoplay: true })

        const carousel = new Carousel('#myCarousel', { ends: 'stop', interval: 1000 })
        carousel._activeIndex = 1
        carousel.cycle()

        jasmine.clock().tick(1001)

        expect(carousel._activeIndex).toEqual(2)
        expect(carousel._interval).not.toBeNull()

        jasmine.clock().tick(1001)

        expect(carousel._activeIndex).toEqual(2)
        expect(carousel._interval).toBeNull()
      } finally {
        jasmine.clock().uninstall()
      }
    })

    it('should stay paused when a `slide` listener pauses cycling', () => {
      jasmine.clock().install()

      try {
        fixtureEl.innerHTML = basicMarkup({ autoplay: true })

        const carouselEl = fixtureEl.querySelector('#myCarousel')
        const carousel = new Carousel(carouselEl, { interval: 1000 })
        const slideSpy = jasmine.createSpy('slide').and.callFake(() => carousel.pause())
        EventHandler.on(carouselEl, 'slide.coreui.carousel', slideSpy)

        jasmine.clock().tick(1001)

        expect(slideSpy).toHaveBeenCalled()
        expect(carousel._interval).toBeNull()
      } finally {
        jasmine.clock().uninstall()
      }
    })

    it('should keep one timer, for the incoming slide, when a `slide` listener restarts cycling', () => {
      jasmine.clock().install()

      try {
        fixtureEl.innerHTML = basicMarkup({ autoplay: true })

        const carouselEl = fixtureEl.querySelector('#myCarousel')
        carouselEl.querySelectorAll('.carousel-item')[1].setAttribute('data-coreui-interval', '400')
        const carousel = new Carousel(carouselEl, { interval: 1000 })
        const slideSpy = jasmine.createSpy('slide').and.callFake(() => carousel.cycle())
        EventHandler.on(carouselEl, 'slide.coreui.carousel', slideSpy)
        const nextSpy = spyOn(carousel, 'nextWhenVisible').and.callThrough()

        jasmine.clock().tick(1001)

        expect(slideSpy).toHaveBeenCalledTimes(1)
        expect(carouselEl.style.getPropertyValue('--cui-carousel-interval')).toEqual('400ms')

        nextSpy.and.callFake(() => {})
        jasmine.clock().tick(400)

        expect(nextSpy).toHaveBeenCalledTimes(2)

        carousel.pause()
        jasmine.clock().tick(5000)

        expect(nextSpy).toHaveBeenCalledTimes(2)
      } finally {
        jasmine.clock().uninstall()
      }
    })

    describe('focus', () => {
      const focusMarkup = [
        '<div id="myCarousel" class="carousel slide" data-coreui-autoplay="true">',
        '  <div class="carousel-inner">',
        '    <div class="carousel-item active"><a href="#" id="link1">1</a></div>',
        '    <div class="carousel-item"><a href="#" id="link2">2</a></div>',
        '  </div>',
        '  <button type="button" id="playPause" class="carousel-control-play-pause" data-coreui-target="#myCarousel"></button>',
        '</div>',
        '<a href="#" id="outside">outside</a>'
      ].join('')

      const focus = id => fixtureEl.querySelector(id).focus({ preventScroll: true })
      const nextFrame = () => new Promise(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      })

      it('should wait while the focus is inside and resume when it leaves', () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')

        focus('#link1')
        expect(carousel._interval).toBeNull()

        focus('#link2')
        expect(carousel._interval).toBeNull()

        focus('#outside')
        expect(carousel._interval).not.toBeNull()
        expect(carousel._playing).toBeTrue()
      })

      it('should not wait for the focus on the play/pause control', () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')

        focus('#playPause')
        expect(carousel._interval).not.toBeNull()

        focus('#link1')
        expect(carousel._interval).toBeNull()

        focus('#playPause')
        expect(carousel._interval).not.toBeNull()
      })

      it('should not wait for the focus when `pause` is `false`', () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel', { pause: false })

        focus('#link1')
        expect(carousel._interval).not.toBeNull()
      })

      it('should not resume when the pointer leaves and the focus is still inside', () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')

        focus('#link1')
        carousel._element.dispatchEvent(createEvent('mouseout'))
        expect(carousel._interval).toBeNull()
      })

      it('should not resume when the focus leaves and the pointer is still over the carousel', () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')

        focus('#link1')
        spyOn(carousel._element, 'matches').and.callFake(selector => selector === ':hover')
        focus('#outside')
        expect(carousel._interval).toBeNull()
      })

      it('should not resume when the focus leaves after the user paused', () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')

        focus('#link1')
        carousel.pause()
        focus('#outside')
        expect(carousel._interval).toBeNull()
      })

      it('should go back to the slide with the focus when it is out of view', async () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')
        stubLayout(carousel, { viewportWidth: 100 })
        const toSpy = spyOn(carousel, 'to')

        focus('#link1')
        await nextFrame()
        expect(toSpy).not.toHaveBeenCalled()

        focus('#link2')
        await nextFrame()
        expect(toSpy.calls.allArgs()).toEqual([[1]])
      })

      it('should go back to a slide on the other side of the viewport', async () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')
        stubLayout(carousel, { viewportWidth: 100 })
        scrollViewport(carousel, 100)
        const toSpy = spyOn(carousel, 'to')

        focus('#link1')
        await nextFrame()
        expect(toSpy.calls.allArgs()).toEqual([[0]])
      })

      it('should keep a slide wider than the viewport in place when its far part takes the focus', async () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')
        stubLayout(carousel, { itemWidth: 900 })
        scrollViewport(carousel, 600)

        focus('#link1')
        await nextFrame()
        expect(animateScrollSpy).not.toHaveBeenCalled()
      })

      it('should go back to the slide that takes the focus while it fades out', async () => {
        fixtureEl.innerHTML = focusMarkup.replace('carousel slide', 'carousel carousel-fade')
        const carousel = new Carousel('#myCarousel')

        carousel.to(1)
        focus('#link1')
        await nextFrame()
        expect(carousel._activeIndex).toEqual(0)
      })

      it('should not start while the focus is already inside', () => {
        fixtureEl.innerHTML = focusMarkup
        focus('#link1')
        const carousel = new Carousel('#myCarousel')
        expect(carousel._interval).toBeNull()

        focus('#outside')
        expect(carousel._interval).not.toBeNull()
      })

      it('should start with the focus inside when `pause` is `false`', () => {
        fixtureEl.innerHTML = focusMarkup
        focus('#link1')
        const carousel = new Carousel('#myCarousel', { pause: false })
        expect(carousel._interval).not.toBeNull()
      })

      it('should go back to the slide that takes the focus during a transition', async () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')
        stubLayout(carousel, { viewportWidth: 100 })
        scrollViewport(carousel, 100)
        const toSpy = spyOn(carousel, 'to')
        animateScrollSpy.and.callThrough()

        await new Promise(resolve => {
          carousel._animateScroll(0, () => {
            expect(toSpy).not.toHaveBeenCalled()
            resolve()
          })
          focus('#link2')
        })
        await nextFrame()

        expect(toSpy.calls.allArgs()).toEqual([[1]])
      })

      it('should not go back to the slide with the focus after the user moved the carousel', async () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')
        stubLayout(carousel, { viewportWidth: 100 })
        const toSpy = spyOn(carousel, 'to')

        focus('#link2')
        carousel.pause()
        await nextFrame()
        expect(toSpy).not.toHaveBeenCalled()
      })

      it('should let a button in a slide move the carousel and keep the focus', async () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')
        stubLayout(carousel, { viewportWidth: 100 })
        animateScrollSpy.and.callThrough()

        focus('#link1')
        await nextFrame()
        const toSpy = spyOn(carousel, 'to')
        await new Promise(resolve => {
          carousel._animateScroll(100, resolve)
        })
        scrollViewport(carousel, 100)
        await nextFrame()

        expect(toSpy).not.toHaveBeenCalled()
      })

      it('should not look for the slide with the focus after `dispose`', async () => {
        fixtureEl.innerHTML = focusMarkup
        const carousel = new Carousel('#myCarousel')
        const itemsSpy = spyOn(Carousel.prototype, '_getItems').and.callThrough()

        focus('#link1')
        carousel.dispose()
        itemsSpy.calls.reset()
        await nextFrame()

        expect(itemsSpy).not.toHaveBeenCalled()
      })
    })
  })

  describe('stop on interaction (WCAG 2.2.2)', () => {
    it('should stop autoplay when navigating with the keyboard', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      expect(carousel._playing).toBeTrue()

      const keydown = createEvent('keydown')
      keydown.key = 'ArrowRight'
      carouselEl.dispatchEvent(keydown)

      expect(carousel._playing).toBeFalse()
      expect(carousel._interval).toBeNull()
    })

    it('should stop autoplay when the track is dragged/tapped (pointerdown)', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carousel = new Carousel('#myCarousel')
      expect(carousel._playing).toBeTrue()

      carousel._viewport.dispatchEvent(createEvent('pointerdown'))

      expect(carousel._playing).toBeFalse()
      expect(carousel._interval).toBeNull()
    })
  })

  describe('keyboard', () => {
    for (const [direction, nextKey, prevKey] of [
      ['ltr', 'ArrowRight', 'ArrowLeft'],
      ['rtl', 'ArrowLeft', 'ArrowRight']
    ]) {
      it(`should move to the next and previous slides with the arrow keys in ${direction}`, () => {
        fixtureEl.innerHTML = basicMarkup()
        document.documentElement.dir = direction

        const carouselEl = fixtureEl.querySelector('#myCarousel')
        const carousel = new Carousel(carouselEl)
        const nextSpy = spyOn(carousel, 'next')
        const prevSpy = spyOn(carousel, 'prev')

        const next = createEvent('keydown')
        next.key = nextKey
        carouselEl.dispatchEvent(next)

        expect(nextSpy).toHaveBeenCalledTimes(1)
        expect(prevSpy).not.toHaveBeenCalled()

        const prev = createEvent('keydown')
        prev.key = prevKey
        carouselEl.dispatchEvent(prev)

        expect(prevSpy).toHaveBeenCalledTimes(1)
        expect(nextSpy).toHaveBeenCalledTimes(1)
      })
    }

    it('should move to the next slide with the left arrow inside an RTL subtree of an LTR page', () => {
      fixtureEl.innerHTML = `<div dir="rtl">${basicMarkup()}</div>`

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      const nextSpy = spyOn(carousel, 'next')
      const prevSpy = spyOn(carousel, 'prev')

      const left = createEvent('keydown')
      left.key = 'ArrowLeft'
      carouselEl.dispatchEvent(left)

      expect(nextSpy).toHaveBeenCalledTimes(1)
      expect(prevSpy).not.toHaveBeenCalled()
    })

    it('should ignore keystrokes from inputs and textareas', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide">',
        '  <div class="carousel-inner"><div class="carousel-item active"><input type="text"></div></div>',
        '</div>'
      ].join('')

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl)
      const nextSpy = spyOn(carousel, 'next')

      const keydown = createEvent('keydown', { bubbles: true })
      keydown.key = 'ArrowRight'
      carouselEl.querySelector('input').dispatchEvent(keydown)

      expect(nextSpy).not.toHaveBeenCalled()
    })

    it('should not react to keyboard when `keyboard` is `false`', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carouselEl = fixtureEl.querySelector('#myCarousel')
      const carousel = new Carousel(carouselEl, { keyboard: false })
      const nextSpy = spyOn(carousel, 'next')

      const keydown = createEvent('keydown')
      keydown.key = 'ArrowRight'
      carouselEl.dispatchEvent(keydown)

      expect(nextSpy).not.toHaveBeenCalled()
    })
  })

  describe('play/pause control', () => {
    const playPauseMarkup = ({ autoplay = true } = {}) => [
      `<div id="myCarousel" class="carousel slide"${autoplay ? ' data-coreui-autoplay="true"' : ''}>`,
      '  <div class="carousel-inner">',
      '    <div class="carousel-item active">item 1</div>',
      '    <div class="carousel-item">item 2</div>',
      '  </div>',
      '  <button class="carousel-control-play-pause" type="button" data-coreui-target="#myCarousel" data-coreui-pause-label="Pause" data-coreui-play-label="Play">',
      '    <span class="carousel-icon-pause"></span>',
      '    <span class="carousel-icon-play"></span>',
      '  </button>',
      '</div>'
    ].join('')

    it('should reflect the playing state on init', () => {
      fixtureEl.innerHTML = playPauseMarkup({ autoplay: true })
      new Carousel('#myCarousel') // eslint-disable-line no-new

      expect(fixtureEl.querySelector('.carousel-control-play-pause')).not.toHaveClass('paused')
    })

    it('should reflect the paused state for a static carousel', () => {
      fixtureEl.innerHTML = playPauseMarkup({ autoplay: false })
      new Carousel('#myCarousel') // eslint-disable-line no-new

      expect(fixtureEl.querySelector('.carousel-control-play-pause')).toHaveClass('paused')
    })

    it('should toggle autoplay, the class and the label when clicked', () => {
      fixtureEl.innerHTML = playPauseMarkup({ autoplay: true })

      const carousel = new Carousel('#myCarousel')
      const control = fixtureEl.querySelector('.carousel-control-play-pause')

      expect(carousel._interval).not.toBeNull()

      control.click()
      expect(carousel._interval).toBeNull()
      expect(carousel._playing).toBeFalse()
      expect(control).toHaveClass('paused')
      expect(control.getAttribute('aria-label')).toEqual('Play')

      control.click()
      expect(carousel._interval).not.toBeNull()
      expect(carousel._playing).toBeTrue()
      expect(control).not.toHaveClass('paused')
      expect(control.getAttribute('aria-label')).toEqual('Pause')
    })

    it('should follow `pause` and `cycle` called from code', () => {
      fixtureEl.innerHTML = playPauseMarkup({ autoplay: true })

      const carousel = new Carousel('#myCarousel')
      const control = fixtureEl.querySelector('.carousel-control-play-pause')

      carousel.pause()
      expect(control).toHaveClass('paused')
      expect(control.getAttribute('aria-label')).toEqual('Play')

      carousel.cycle()
      expect(carousel._interval).not.toBeNull()
      expect(control).not.toHaveClass('paused')
      expect(control.getAttribute('aria-label')).toEqual('Pause')
    })

    it('should keep the name while the pointer pauses the carousel', () => {
      fixtureEl.innerHTML = playPauseMarkup({ autoplay: true })

      const carousel = new Carousel('#myCarousel')
      const control = fixtureEl.querySelector('.carousel-control-play-pause')

      fixtureEl.querySelector('#myCarousel').dispatchEvent(createEvent('mouseover'))
      expect(carousel._interval).toBeNull()
      expect(control.getAttribute('aria-label')).toEqual('Pause')
    })

    describe('at the end when `ends` is `stop`', () => {
      const names = ['slide', 'slid']
      let events

      const setup = (options = {}) => {
        fixtureEl.innerHTML = playPauseMarkup({ autoplay: true })
        const carouselEl = fixtureEl.querySelector('#myCarousel')
        const [first, last] = carouselEl.querySelectorAll('.carousel-item')
        first.setAttribute('data-coreui-interval', '400')
        first.classList.remove('active')
        last.classList.add('active')
        carouselEl.classList.add('carousel-fade')
        events = []
        for (const name of names) {
          EventHandler.on(carouselEl, `${name}.coreui.carousel`, event => events.push(`${name} ${event.to}`))
        }

        return {
          carousel: new Carousel(carouselEl, { ends: 'stop', interval: 1000, ...options }),
          carouselEl,
          control: fixtureEl.querySelector('.carousel-control-play-pause')
        }
      }

      beforeEach(() => {
        jasmine.clock().install()
      })

      afterEach(() => {
        jasmine.clock().uninstall()
      })

      it('should turn autoplay off without a `slide` event', () => {
        const { carousel, control } = setup()
        expect(control).not.toHaveClass('paused')
        expect(carousel._activeIndex).toEqual(1)

        jasmine.clock().tick(1001)

        expect(carousel._playing).toBeFalse()
        expect(control).toHaveClass('paused')
        expect(control.getAttribute('aria-label')).toEqual('Play')
        expect(events).toEqual([])
      })

      for (const source of ['the control', '`cycle`']) {
        it(`should start again from the first slide with ${source}`, () => {
          const { carousel, carouselEl, control } = setup()
          jasmine.clock().tick(1001)

          if (source === '`cycle`') {
            carousel.cycle()
          } else {
            control.click()
          }

          expect(carousel._activeIndex).toEqual(0)
          expect(control.getAttribute('aria-label')).toEqual('Pause')
          expect(carouselEl.style.getPropertyValue('--cui-carousel-interval')).toEqual('400ms')

          jasmine.clock().tick(401)

          expect(carousel._activeIndex).toEqual(1)
          expect(carousel._playing).toBeTrue()
        })
      }

      it('should not leave the last slide when the pointer leaves', () => {
        const { carousel, carouselEl } = setup()

        carouselEl.dispatchEvent(createEvent('mouseover'))
        carouselEl.dispatchEvent(createEvent('mouseout'))

        expect(carousel._interval).not.toBeNull()
        expect(carousel._activeIndex).toEqual(1)
      })

      it('should stay paused when a `slide` listener pauses the return to the first slide', () => {
        const { carousel, carouselEl, control } = setup()
        jasmine.clock().tick(1001)
        EventHandler.on(carouselEl, 'slide.coreui.carousel', () => carousel.pause())

        control.click()

        expect(carousel._activeIndex).toEqual(0)
        expect(carousel._interval).toBeNull()
        expect(control.getAttribute('aria-label')).toEqual('Play')
      })
    })

    it('should let the control start autoplay on an otherwise static carousel', () => {
      fixtureEl.innerHTML = playPauseMarkup({ autoplay: false })

      const carousel = new Carousel('#myCarousel')
      const control = fixtureEl.querySelector('.carousel-control-play-pause')
      expect(carousel._interval).toBeNull()

      control.click()
      expect(carousel._interval).not.toBeNull()
      expect(carousel._playing).toBeTrue()
    })
  })

  describe('data-api', () => {
    it('should navigate and stop autoplay when clicking a control', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide" data-coreui-autoplay="true">',
        '  <div class="carousel-inner">',
        '    <div class="carousel-item active">item 1</div>',
        '    <div class="carousel-item">item 2</div>',
        '  </div>',
        '  <button id="next" class="btn-icon btn-sm" type="button" data-coreui-target="#myCarousel" data-coreui-slide="next"></button>',
        '</div>'
      ].join('')

      const carousel = Carousel.getOrCreateInstance('#myCarousel')
      stubLayout(carousel)

      fixtureEl.querySelector('#next').click()

      expect(carousel._playing).toBeFalse()
      expect(carousel._interval).toBeNull()
      expect(animateScrollSpy).toHaveBeenCalled()
    })

    it('should go to the previous item with data-coreui-slide="prev"', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide" data-coreui-ends="wrap">',
        '  <div class="carousel-inner">',
        '    <div id="item1" class="carousel-item active">item 1</div>',
        '    <div id="item2" class="carousel-item">item 2</div>',
        '  </div>',
        '  <button id="prev" class="btn-icon btn-sm" type="button" data-coreui-target="#myCarousel" data-coreui-slide="prev"></button>',
        '</div>'
      ].join('')

      const carousel = Carousel.getOrCreateInstance('#myCarousel')
      stubLayout(carousel)

      fixtureEl.querySelector('#prev').click()
      // wraps to the last item (item2), one item-width (100) to the right
      expect(scrollTarget).toEqual(100)
    })

    it('should go to a given index with data-coreui-slide-to', () => {
      fixtureEl.innerHTML = basicMarkup({ indicators: true })

      const carousel = Carousel.getOrCreateInstance('#myCarousel')
      stubLayout(carousel)

      fixtureEl.querySelector('[data-coreui-slide-to="2"]').click()

      // item3 is two item-widths (200) to the right — a full multi-slide jump
      expect(scrollTarget).toEqual(200)
    })

    it('should toggle play/pause via the data-api', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="carousel slide" data-coreui-autoplay="true">',
        '  <div class="carousel-inner"><div class="carousel-item active">item 1</div></div>',
        '  <button id="pp" class="carousel-control-play-pause" type="button" data-coreui-target="#myCarousel"></button>',
        '</div>'
      ].join('')

      const carousel = new Carousel('#myCarousel')
      expect(carousel._playing).toBeTrue()

      fixtureEl.querySelector('#pp').click()
      expect(carousel._playing).toBeFalse()
    })

    it('should init carousels with data-coreui-autoplay="true" on load', () => {
      fixtureEl.innerHTML = '<div id="myCarousel" data-coreui-autoplay="true"><div class="carousel-inner"><div class="carousel-item active">item 1</div></div></div>'

      const loadEvent = createEvent('load')
      window.dispatchEvent(loadEvent)

      const carousel = Carousel.getInstance('#myCarousel')
      expect(carousel).not.toBeNull()
      expect(carousel._interval).not.toBeNull()
    })

    it('should do nothing if the target is not a carousel', () => {
      fixtureEl.innerHTML = [
        '<div id="myCarousel" class="slide">',
        '  <div class="carousel-inner"><div class="carousel-item active">item 1</div></div>',
        '  <button id="next" class="btn-icon btn-sm" type="button" data-coreui-target="#myCarousel" data-coreui-slide="next"></button>',
        '</div>'
      ].join('')

      fixtureEl.querySelector('#next').click()
      expect().nothing()
    })
  })

  describe('dispose', () => {
    it('should disconnect the observer', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel')
      const disconnectSpy = spyOn(carousel._observer, 'disconnect')

      carousel.dispose()
      expect(disconnectSpy).toHaveBeenCalled()
    })

    it('should dispose cleanly in fade mode without an observer', () => {
      fixtureEl.innerHTML = basicMarkup({ classes: 'carousel slide carousel-fade' })

      const carousel = new Carousel('#myCarousel')
      expect(carousel._observer).toBeNull()
      expect(() => carousel.dispose()).not.toThrow()
    })

    it('should stop autoplay so no timer fires after dispose', () => {
      jasmine.clock().install()

      try {
        fixtureEl.innerHTML = basicMarkup({ autoplay: true })

        const carousel = new Carousel('#myCarousel')
        const advanceSpy = spyOn(carousel, 'nextWhenVisible').and.callThrough()
        expect(carousel._interval).not.toBeNull()

        carousel.dispose()
        // Without clearing the timer, the pending callback would fire here and
        // throw on the now-null `_element`.
        expect(() => jasmine.clock().tick(10000)).not.toThrow()
        expect(advanceSpy).not.toHaveBeenCalled()
      } finally {
        jasmine.clock().uninstall()
      }
    })

    it('should remove the viewport listeners on dispose', () => {
      fixtureEl.innerHTML = basicMarkup({ autoplay: true })

      const carousel = new Carousel('#myCarousel')
      const { _viewport: viewport } = carousel

      carousel.dispose()
      // A late interaction on the detached viewport must not resurrect autoplay
      expect(() => viewport.dispatchEvent(createEvent('pointerdown'))).not.toThrow()
      expect(() => viewport.dispatchEvent(createEvent('scroll'))).not.toThrow()
    })

    it('should remove the clone and cancel the pending frame when disposed mid-loop', () => {
      fixtureEl.innerHTML = basicMarkup()

      const carousel = new Carousel('#myCarousel', { ends: 'loop' })
      carousel._activeIndex = 2
      stubLayout(carousel)

      carousel.next()
      const { _viewport: viewport } = carousel
      expect(viewport.querySelector('.carousel-item-clone')).not.toBeNull()

      expect(() => carousel.dispose()).not.toThrow()
      expect(viewport.querySelector('.carousel-item-clone')).toBeNull()
    })
  })

  describe('jQueryInterface', () => {
    it('should create a carousel', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      jQueryMock.fn.carousel = Carousel.jQueryInterface
      jQueryMock.elements = [div]

      jQueryMock.fn.carousel.call(jQueryMock)

      expect(Carousel.getInstance(div)).not.toBeNull()
    })

    it('should pass the arguments to the method', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')

      jQueryMock.fn.carousel = Carousel.jQueryInterface
      jQueryMock.elements = [div]

      const instance = Carousel.getOrCreateInstance(div)
      const spy = spyOn(instance, 'to')

      jQueryMock.fn.carousel.call(jQueryMock, 'to', 1)

      expect(spy).toHaveBeenCalledWith(1)
      instance.dispose()
    })

    it('should not re create a carousel', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const carousel = new Carousel(div)

      jQueryMock.fn.carousel = Carousel.jQueryInterface
      jQueryMock.elements = [div]

      jQueryMock.fn.carousel.call(jQueryMock)

      expect(Carousel.getInstance(div)).toEqual(carousel)
    })

    it('should call to if the config is a number', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const carousel = new Carousel(div)
      const slideTo = 2

      const spy = spyOn(carousel, 'to')

      jQueryMock.fn.carousel = Carousel.jQueryInterface
      jQueryMock.elements = [div]

      jQueryMock.fn.carousel.call(jQueryMock, slideTo)

      expect(spy).toHaveBeenCalledWith(slideTo)
    })

    it('should throw error on undefined method', () => {
      fixtureEl.innerHTML = '<div></div>'

      const div = fixtureEl.querySelector('div')
      const action = 'undefinedMethod'

      jQueryMock.fn.carousel = Carousel.jQueryInterface
      jQueryMock.elements = [div]

      expect(() => {
        jQueryMock.fn.carousel.call(jQueryMock, action)
      }).toThrowError(TypeError, `No method named "${action}"`)
    })
  })
})
