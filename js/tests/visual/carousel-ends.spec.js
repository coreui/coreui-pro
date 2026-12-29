import { cdp } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Carousel from '../../src/carousel.js'

let container
let carousel
let events

const setup = (options, { attributes = 'class="carousel" style="--cui-carousel-items: 3"', content, widths = Array.from({ length: 5 }) } = {}) => {
  container.innerHTML = `
    <div ${attributes}>
      <div class="carousel-inner">
        ${widths.map((width, index) => `<div class="carousel-item${index ? '' : ' active'}"${width ? ` style="width: ${width}px"` : ''}>${content ?? (index + 1)}</div>`).join('')}
      </div>
      <button type="button" class="carousel-control-play-pause" data-coreui-pause-label="Pause" data-coreui-play-label="Play"></button>
      <button type="button" class="carousel-control-prev" data-coreui-slide="prev"></button>
      <button type="button" class="carousel-control-next" data-coreui-slide="next"></button>
    </div>`
  carousel = new Carousel(container.firstElementChild, options)
  events = []
  for (const type of ['slide', 'slid']) {
    container.firstElementChild.addEventListener(`${type}.coreui.carousel`, ({ to }) => events.push(`${type} ${to + 1}`))
  }

  return {
    control: container.querySelector('button'),
    nextControl: container.querySelector('.carousel-control-next'),
    prevControl: container.querySelector('.carousel-control-prev'),
    viewport: container.querySelector('.carousel-inner')
  }
}

const activeSlide = () => [...container.querySelectorAll('.carousel-item:not(.carousel-item-clone)')].findIndex(item => item.classList.contains('active')) + 1

const settle = async () => {
  await expect.poll(() => carousel._scrollFrame === null && !carousel._looping).toBe(true)
  await new Promise(resolve => {
    setTimeout(resolve, 100)
  })
}

const scrollTo = (viewport, left) => {
  viewport.scrollTo({ left, behavior: 'instant' })
}

beforeEach(async () => {
  const frame = window.frameElement.getBoundingClientRect()
  await cdp().send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: frame.right - 1, y: frame.bottom - 1 })
  container = document.createElement('div')
  container.style.width = '600px'
  document.body.append(container)
})

afterEach(() => {
  carousel.dispose()
  container.remove()
})

describe('carousel with several slides in view', () => {
  for (const dir of ['ltr', 'rtl']) {
    for (const ends of ['loop', 'wrap']) {
      it(`should go back to the start from the end when \`ends\` is \`${ends}\` in ${dir}`, async () => {
        container.dir = dir
        const { viewport } = setup({ ends })
        scrollTo(viewport, dir === 'rtl' ? -viewport.scrollWidth : viewport.scrollWidth)
        expect(Math.abs(viewport.scrollLeft)).toBeGreaterThan(0)

        carousel.next()

        await expect.poll(() => viewport.scrollLeft).toBeCloseTo(0)
      })
    }
  }

  it('should turn autoplay off at the end when `ends` is `stop` and start again from the first slide', async () => {
    const { control, viewport } = setup({ autoplay: true, ends: 'stop', interval: 500 })
    scrollTo(viewport, viewport.scrollWidth)

    await expect.poll(() => control.getAttribute('aria-label'), { timeout: 3000 }).toBe('Play')
    expect(viewport.scrollLeft).toBe(viewport.scrollWidth - viewport.clientWidth)

    carousel.cycle()
    expect(control.getAttribute('aria-label')).toBe('Pause')

    await expect.poll(() => viewport.scrollLeft, { interval: 20 }).toBe(0)
  })
})

describe('carousel with a last slide wider than the viewport', () => {
  it('should start again from the first slide', async () => {
    container.style.width = '336px'
    const { control, viewport } = setup({ autoplay: true, ends: 'stop', interval: 500 }, {
      attributes: 'class="carousel carousel-auto"',
      widths: [320, 200, 420]
    })

    await expect.poll(() => control.getAttribute('aria-label'), { timeout: 5000 }).toBe('Play')
    expect(viewport.scrollLeft).toBeGreaterThan(0)
    expect(viewport.scrollLeft).toBeLessThan(viewport.scrollWidth - viewport.clientWidth - 1)

    carousel.cycle()

    await expect.poll(() => viewport.scrollLeft, { interval: 20 }).toBe(0)
  })
})

describe('carousel with slides that never reach the start of the viewport', () => {
  for (const dir of ['ltr', 'rtl']) {
    it(`should mark the first slide in view for an indicator past the end in ${dir}`, async () => {
      container.dir = dir
      setup({ ends: 'wrap' })

      carousel.to(4)
      await settle()
      expect(activeSlide()).toBe(3)

      events = []
      carousel.to(4)
      carousel.to(3)
      await settle()
      expect(events).toEqual([])
      expect(activeSlide()).toBe(3)
    })

    it(`should mark the previous slide after a step back from the end in ${dir}`, async () => {
      container.dir = dir
      setup({ ends: 'stop' })
      carousel.to(4)
      await settle()

      carousel.prev()
      await settle()

      expect(activeSlide()).toBe(2)
    })
  }

  it('should go back to the first slide with slides of different widths', async () => {
    container.style.width = '860px'
    const { viewport } = setup({ ends: 'loop' }, { attributes: 'class="carousel carousel-auto"', widths: [320, 200, 420] })

    carousel.next()
    await settle()
    expect(viewport.scrollLeft).toBe(viewport.scrollWidth - viewport.clientWidth)
    expect(activeSlide()).toBe(2)

    carousel.next()
    await settle()
    expect(viewport.scrollLeft).toBe(0)
    expect(activeSlide()).toBe(1)
  })

  it('should step back a whole slide when the end is one pixel past a slide', async () => {
    const { viewport } = setup({ ends: 'stop' }, { attributes: 'class="carousel carousel-auto"', widths: [300, 300, 301] })
    carousel.to(2)
    await settle()
    expect(viewport.scrollLeft).toBe(301)

    carousel.prev()
    await settle()

    expect(viewport.scrollLeft).toBe(0)
    expect(activeSlide()).toBe(1)
  })

  it('should step back a whole slide when a slide fits beside the peek at the end', async () => {
    container.style.width = '700px'
    const { viewport } = setup({ ends: 'stop' }, { attributes: 'class="carousel carousel-auto" style="--cui-carousel-items-peek: 48px"', widths: [320, 200, 420] })
    scrollTo(viewport, viewport.scrollWidth)
    await expect.poll(activeSlide).toBe(2)

    carousel.prev()
    await settle()

    expect(viewport.scrollLeft).toBe(0)
    expect(activeSlide()).toBe(1)
  })

  it('should go back to the start when the first slide still fits in the peek at the end', async () => {
    container.style.width = '414px'
    const { viewport } = setup({ ends: 'stop' }, { attributes: 'class="carousel carousel-auto" style="--cui-carousel-items-peek: 48px"', widths: [80, 144, 144] })
    scrollTo(viewport, viewport.scrollWidth)
    expect(viewport.scrollLeft).toBe(50)

    carousel.prev()
    await settle()

    expect(viewport.scrollLeft).toBe(0)
  })

  it('should step back from the slide in the middle at the end of a centered carousel', async () => {
    setup({ ends: 'stop' }, { attributes: 'class="carousel carousel-center" style="--cui-carousel-items: 3"', widths: Array.from({ length: 7 }) })
    carousel.to(6)
    await settle()

    carousel.prev()

    expect(events.at(-1)).toBe('slide 5')
  })

  it('should fire `slid` once for a step in a centered carousel', async () => {
    setup({ ends: 'wrap' }, { attributes: 'class="carousel carousel-center" style="--cui-carousel-items: 3"', widths: Array.from({ length: 7 }) })

    carousel.next()
    await settle()

    expect(events.filter(event => event.startsWith('slid '))).toHaveLength(1)
  })
})

describe('carousel with every slide in view', () => {
  const layout = { widths: Array.from({ length: 3 }) }

  it('should step through the slides', async () => {
    setup({ ends: 'wrap' }, layout)

    for (const slide of [2, 3, 1]) {
      carousel.next()
      expect(activeSlide()).toBe(slide)
    }

    expect(events).toEqual(['slide 2', 'slid 2', 'slide 3', 'slid 3', 'slide 1', 'slid 1'])
  })

  it('should keep a step taken before the slides are reported in view', async () => {
    setup({ ends: 'wrap' }, layout)

    carousel.next()
    await settle()

    expect(activeSlide()).toBe(2)
    expect(events).toEqual(['slide 2', 'slid 2'])
  })

  it('should mark the first slide when the active one is removed', async () => {
    const { nextControl, viewport } = setup({ ends: 'stop' }, { widths: Array.from({ length: 7 }) })
    carousel.to(4)
    await settle()
    expect(activeSlide()).toBe(5)

    viewport.replaceChildren(...[...viewport.children].slice(0, 2))

    await expect.poll(activeSlide).toBe(1)
    expect(nextControl.disabled).toBe(false)
  })

  it('should turn autoplay off on the last slide when `ends` is `stop`', async () => {
    const { control, nextControl, prevControl } = setup({ autoplay: true, ends: 'stop', interval: 100 }, layout)

    await expect.poll(() => control.getAttribute('aria-label')).toBe('Play')

    expect(activeSlide()).toBe(3)
    expect(nextControl.disabled).toBe(true)
    expect(prevControl.disabled).toBe(false)
  })
})

describe('carousel with a crossfade', () => {
  it('should disable the controls by the active slide when the content is wider than the viewport', () => {
    const { nextControl, prevControl, viewport } = setup({ ends: 'stop' }, {
      attributes: 'class="carousel carousel-fade"',
      content: '<div style="width: 900px">Slide</div>',
      widths: Array.from({ length: 3 })
    })
    expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth)

    carousel.next()
    expect([prevControl.disabled, nextControl.disabled]).toEqual([false, false])

    carousel.next()
    expect([prevControl.disabled, nextControl.disabled]).toEqual([false, true])

    carousel.prev()
    expect(activeSlide()).toBe(2)
  })
})

describe('carousel with a loop and a gap', () => {
  it('should keep the last slide marked after a step back from the first', async () => {
    setup({ ends: 'loop' }, { attributes: 'class="carousel" style="--cui-carousel-items-gap: 2rem"', widths: Array.from({ length: 3 }) })
    await settle()

    carousel.prev()
    await settle()

    expect(activeSlide()).toBe(3)
    expect(events).toEqual(['slide 3', 'slid 3'])
  })
})
