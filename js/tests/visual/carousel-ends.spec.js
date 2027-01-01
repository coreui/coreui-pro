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
  events = []
  for (const type of ['slide', 'slid']) {
    container.firstElementChild.addEventListener(`${type}.coreui.carousel`, ({ to }) => events.push(`${type} ${to + 1}`))
  }

  carousel = new Carousel(container.firstElementChild, options)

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
  for (const dir of ['ltr', 'rtl']) {
    it(`should stop at the start and at the end of the slide in ${dir}`, async () => {
      container.style.width = '375px'
      container.dir = dir
      const { nextControl, viewport } = setup({ ends: 'stop' }, {
        attributes: 'class="carousel carousel-auto"',
        widths: [320, 200, 420]
      })
      const stops = []
      for (const method of ['next', 'next', 'next', 'prev', 'prev']) {
        carousel[method]()
        // eslint-disable-next-line no-await-in-loop
        await settle()
        stops.push([Math.round(Math.abs(viewport.scrollLeft)), activeSlide(), nextControl.disabled])
      }

      expect(viewport.scrollWidth - viewport.clientWidth).toBe(565)
      expect(stops).toEqual([[320, 2, false], [520, 3, false], [565, 3, true], [520, 3, false], [320, 2, false]])
      expect(events).toEqual(['slide 2', 'slid 2', 'slide 3', 'slid 3', 'slide 2', 'slid 2'])
    })
  }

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

  it('should mark the second slide and go back to the start when the track is shorter than the peek', async () => {
    container.style.width = '1020px'
    const { viewport } = setup({ ends: 'wrap' }, { attributes: 'class="carousel carousel-auto" style="--cui-carousel-items-peek: 48px"', widths: [320, 200, 436] })
    carousel.next()
    await settle()
    expect(viewport.scrollLeft).toBe(32)
    expect(activeSlide()).toBe(2)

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
})

describe('carousel with a peek as wide as a slide', () => {
  for (const dir of ['ltr', 'rtl']) {
    it(`should mark the slide past the peek and go back one slide from the end in ${dir}`, async () => {
      container.dir = dir
      const { viewport } = setup({ ends: 'stop' }, {
        attributes: 'class="carousel" style="--cui-carousel-items: 3; --cui-carousel-items-peek: 20%"',
        widths: Array.from({ length: 8 })
      })

      scrollTo(viewport, dir === 'rtl' ? -120 : 120)
      await expect.poll(activeSlide).toBe(2)

      carousel.to(7)
      await settle()
      expect(activeSlide()).toBe(6)

      carousel.prev()
      await settle()
      expect(activeSlide()).toBe(5)
    })
  }
})

describe('carousel with a first slide wider than the viewport', () => {
  for (const ends of ['stop', 'wrap']) {
    it(`should go back to the start of the slide when \`ends\` is \`${ends}\``, async () => {
      const { viewport } = setup({ ends }, { attributes: 'class="carousel carousel-auto"', widths: [1500, 320, 320] })
      scrollTo(viewport, 500)
      await settle()
      expect(activeSlide()).toBe(1)

      carousel.prev()
      await settle()

      expect(viewport.scrollLeft).toBe(0)
      expect(activeSlide()).toBe(1)
      expect(events).toEqual([])
    })
  }
})

describe('centered carousel with several slides in view', () => {
  const layout = { attributes: 'class="carousel carousel-center" style="--cui-carousel-items: 3"', widths: Array.from({ length: 7 }) }

  for (const dir of ['ltr', 'rtl']) {
    it(`should mark the slide in the middle in ${dir}`, async () => {
      container.dir = dir
      const { viewport } = setup({ ends: 'stop' }, layout)
      expect(activeSlide()).toBe(2)
      await settle()
      expect(events).toEqual([])

      carousel.next()
      await settle()
      expect(activeSlide()).toBe(3)

      scrollTo(viewport, dir === 'rtl' ? -400 : 400)
      await expect.poll(activeSlide).toBe(4)

      carousel.to(6)
      await settle()
      expect(activeSlide()).toBe(6)

      events = []
      carousel.prev()
      await settle()
      expect(activeSlide()).toBe(5)
      expect(events).toEqual(['slide 5', 'slid 5'])
    })

    it(`should go to the end from the start when \`ends\` is \`wrap\` in ${dir}`, async () => {
      container.dir = dir
      setup({ ends: 'wrap' }, layout)
      await settle()

      carousel.prev()
      await settle()
      expect(activeSlide()).toBe(6)

      carousel.next()
      await settle()
      expect(activeSlide()).toBe(2)
    })
  }

  it('should ignore a request for a slide before the one in the middle at the start', async () => {
    setup({ ends: 'wrap' }, layout)
    await settle()

    carousel.to(0)
    await settle()

    expect(events).toEqual([])
    expect(activeSlide()).toBe(2)
  })

  it('should mark the slide in the middle when a hidden carousel is shown', async () => {
    container.style.display = 'none'
    setup({ ends: 'wrap' }, layout)
    await settle()
    expect(activeSlide()).toBe(1)

    container.style.display = ''
    await expect.poll(activeSlide).toBe(2)
    expect(events).toEqual(['slid 2'])
  })

  it('should fire `slid` once for a step', async () => {
    setup({ ends: 'wrap' }, layout)

    carousel.next()
    await settle()

    expect(events).toEqual(['slide 3', 'slid 3'])
  })

  it('should mark the first of two slides equally far from the middle', async () => {
    container.style.width = '416.67px'
    setup({ ends: 'stop' }, { attributes: 'class="carousel carousel-center" style="--cui-carousel-items: 2"' })
    expect(activeSlide()).toBe(1)

    carousel.to(4)
    await settle()

    expect(activeSlide()).toBe(4)
  })

  it('should mark the first slide when the active one is removed', async () => {
    const { viewport } = setup({ ends: 'stop' }, layout)
    carousel.to(4)
    await settle()

    viewport.replaceChildren(...[...viewport.children].slice(0, 2))

    await expect.poll(activeSlide).toBe(1)
  })
})

describe('carousel with autoplay and a slide with its own interval', () => {
  const waits = [800, 600, 700, 500, 550]

  for (const [name, className, ends, items] of [['', 'carousel', 'wrap', 3], ['centered ', 'carousel carousel-center', 'wrap', 3], ['looping ', 'carousel', 'loop', 1]]) {
    it(`should time each slide of a ${name}carousel by its own interval from the moment it becomes active`, async () => {
      setup({ ends }, { attributes: `class="${className}" style="--cui-carousel-items: ${items}"` })
      const element = container.firstElementChild
      for (const [index, item] of element.querySelectorAll('.carousel-item').entries()) {
        item.dataset.coreuiInterval = waits[index]
      }

      let active = null
      const steps = []
      element.addEventListener('slide.coreui.carousel', () => {
        if (active) {
          steps.push({ ...active, elapsed: performance.now() - active.since })
        }
      })
      element.addEventListener('slid.coreui.carousel', ({ to }) => {
        active = { index: to, since: performance.now(), wait: element.style.getPropertyValue('--cui-carousel-interval') }
      })

      carousel.cycle()

      await expect.poll(() => steps.length, { timeout: 10000 }).toBeGreaterThanOrEqual(5)
      for (const { elapsed, index, wait } of steps) {
        expect(wait).toBe(`${waits[index]}ms`)
        expect(elapsed).toBeGreaterThanOrEqual(waits[index] - 20)
      }
    })
  }
})

describe('carousel with a peek relative to its width', () => {
  for (const dir of ['ltr', 'rtl']) {
    for (const [peek, items, step] of [['20%', 1, 360], ['20%', 3, 120], ['calc(5% + 18px)', 1, 504], ['clamp(1rem, 10%, 4rem)', 3, 160]]) {
      it(`should move by one slide and stop there with ${items} in view and a peek of ${peek} in ${dir}`, async () => {
        container.dir = dir
        const { viewport } = setup({ ends: 'wrap' }, { attributes: `class="carousel" style="--cui-carousel-items: ${items}; --cui-carousel-items-peek: ${peek}"` })
        await settle()
        const positions = []
        viewport.addEventListener('scroll', () => positions.push(Math.abs(viewport.scrollLeft)))

        carousel.next()
        await settle()

        expect(Math.abs(viewport.scrollLeft)).toBeCloseTo(step, 0)
        expect(Math.max(...positions)).toBeLessThan(step + 1)
        expect(activeSlide()).toBe(2)
      })
    }
  }

  it('should go back to the start without a clone when `ends` is `loop`', async () => {
    const { viewport } = setup({ ends: 'loop' }, { attributes: 'class="carousel" style="--cui-carousel-items-peek: calc(5% + 1rem)"' })
    scrollTo(viewport, viewport.scrollWidth)
    await expect.poll(activeSlide).toBe(5)

    carousel.next()
    expect(viewport.querySelector('.carousel-item-clone')).toBeNull()
    await settle()

    expect(activeSlide()).toBe(1)
  })
})

describe('looping carousel', () => {
  it('should fire `slid` from the slide in view when the first step follows a swipe to the last slide', async () => {
    container.innerHTML = `
      <div class="carousel">
        <div class="carousel-inner">${[1, 2, 3].map(slide => `<div class="carousel-item${slide === 1 ? ' active' : ''}">${slide}</div>`).join('')}</div>
      </div>`
    const element = container.firstElementChild
    const steps = []
    for (const type of ['slide', 'slid']) {
      element.addEventListener(`${type}.coreui.carousel`, ({ from, to }) => steps.push(`${type} ${from + 1} ${to + 1}`))
    }

    scrollTo(element.firstElementChild, 1200)

    carousel = Carousel.getOrCreateInstance(element)
    carousel.next()
    await settle()

    expect(steps).toEqual(['slide 3 1', 'slid 3 1'])
    expect(activeSlide()).toBe(1)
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

describe('carousel with quick steps', () => {
  for (const ends of ['loop', 'stop']) {
    it(`should move by two slides for two quick steps when \`ends\` is \`${ends}\``, async () => {
      const { viewport } = setup({ ends }, { attributes: 'class="carousel"' })

      carousel.next()
      await new Promise(resolve => {
        setTimeout(resolve, 60)
      })
      expect(viewport.scrollLeft).toBeLessThan(300)
      carousel.next()
      await settle()

      expect(activeSlide()).toBe(3)
      expect(events).toEqual(['slide 2', 'slide 3', 'slid 3'])
    })
  }

  it('should fire `slid` when a loop interrupts the step to the last slide', async () => {
    setup({ ends: 'loop' }, { attributes: 'class="carousel"', widths: Array.from({ length: 2 }) })

    carousel.next()
    await new Promise(resolve => {
      setTimeout(resolve, 60)
    })
    carousel.next()
    await settle()

    expect(activeSlide()).toBe(1)
    expect(events).toEqual(['slide 2', 'slide 1', 'slid 1'])
  })

  it('should mark only the slide an indicator asks for', async () => {
    setup({ ends: 'stop' }, { attributes: 'class="carousel"' })

    carousel.to(4)
    await settle()

    expect(events).toEqual(['slide 5', 'slid 5'])
  })

  it('should continue from the slide in view when a step back from the first slide interrupts another one', async () => {
    const { viewport } = setup({ ends: 'loop' }, { attributes: 'class="carousel"' })
    carousel.to(1)
    await settle()
    events = []

    carousel.prev()
    await new Promise(resolve => {
      setTimeout(resolve, 60)
    })
    const item = container.querySelector('.carousel-item')
    const before = item.getBoundingClientRect().left
    expect(Math.abs(before - viewport.getBoundingClientRect().left)).toBeGreaterThan(100)
    carousel.prev()
    expect(item.getBoundingClientRect().left).toBeCloseTo(before, 0)
    await settle()

    expect(activeSlide()).toBe(5)
    expect(events).toEqual(['slide 1', 'slide 5', 'slid 5'])
  })
})
