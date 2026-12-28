import { cdp } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Carousel from '../../src/carousel.js'

let container
let carousel

const setup = (options, { attributes = 'class="carousel" style="--cui-carousel-items: 3"', widths = Array.from({ length: 5 }) } = {}) => {
  container.innerHTML = `
    <div ${attributes}>
      <div class="carousel-inner">
        ${widths.map((width, index) => `<div class="carousel-item${index ? '' : ' active'}"${width ? ` style="width: ${width}px"` : ''}>${index + 1}</div>`).join('')}
      </div>
      <button type="button" class="carousel-control-play-pause" data-coreui-pause-label="Pause" data-coreui-play-label="Play"></button>
    </div>`
  carousel = new Carousel(container.firstElementChild, options)
  return {
    control: container.querySelector('button'),
    viewport: container.querySelector('.carousel-inner')
  }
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
