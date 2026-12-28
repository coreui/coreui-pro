// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container

const touchAction = (name, className) => {
  container.innerHTML = `<dialog class="${name} ${className}" open><div class="${name}-header">Title</div></dialog>`
  return getComputedStyle(container.querySelector(`.${name}-header`)).touchAction
}

beforeEach(() => {
  container = document.createElement('div')
  document.body.append(container)
})

afterEach(() => {
  container.remove()
})

describe('drawer header', () => {
  for (const name of ['drawer', 'offcanvas']) {
    it(`should leave the browser only the scroll across the swipe that closes the ${name}`, () => {
      expect(touchAction(name, `${name}-start`)).toBe('pan-y pinch-zoom')
      expect(touchAction(name, `${name}-end`)).toBe('pan-y pinch-zoom')
      expect(touchAction(name, `${name}-top`)).toBe('pan-x pinch-zoom')
      expect(touchAction(name, `${name}-bottom`)).toBe('pan-x pinch-zoom')
    })
  }

  for (const dir of ['ltr', 'rtl']) {
    it(`should slide a fullscreen drawer in from the bottom whatever its placement in ${dir}`, () => {
      container.dir = dir

      for (const placement of ['start', 'end', 'top', 'bottom']) {
        container.innerHTML = `<dialog class="drawer drawer-${placement} drawer-fullscreen" style="display: block"></dialog>`
        const { m41, m42 } = new DOMMatrix(getComputedStyle(container.firstElementChild).transform)
        expect(m41).toBe(0)
        expect(m42).toBeGreaterThan(0)
      }
    })
  }

  it('should leave the browser only the horizontal scroll on a fullscreen drawer', () => {
    expect(touchAction('drawer', 'drawer-fullscreen')).toBe('pan-x pinch-zoom')
  })
})
