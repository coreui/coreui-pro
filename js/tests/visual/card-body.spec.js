/*!
 * Headings and paragraphs fill the card body without a class of their own, and
 * everything else keeps its natural width. Only a real browser with the
 * stylesheet can tell, which is why this lives in the visual suite.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container

const mount = (html, classes = '') => {
  container = document.createElement('div')
  container.style.cssText = 'width: 360px;'
  container.innerHTML = `<div class="card"><div class="card-body ${classes}">${html}</div></div>`
  document.body.append(container)
  const body = container.querySelector('.card-body')
  const { paddingLeft, paddingRight } = getComputedStyle(body)
  const width = body.clientWidth - Number.parseFloat(paddingLeft) - Number.parseFloat(paddingRight)
  return { body, child: body.firstElementChild, width }
}

const textBox = element => {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect()
}

const center = rect => rect.left + (rect.width / 2)

afterEach(() => container?.remove())

describe('card body', () => {
  for (const tag of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p']) {
    it(`should center the text of a <${tag}> with .text-center`, () => {
      const { body, child, width } = mount(`<${tag} class="text-center">a</${tag}>`)

      expect(child.getBoundingClientRect().width).toBeCloseTo(width, 0)
      expect(center(textBox(child))).toBeCloseTo(center(body.getBoundingClientRect()), 0)
    })
  }

  it('should center headings, subtitles and paragraphs with .align-items-center on the body', () => {
    const { body, width } = mount('<h5>a</h5><h6 class="card-subtitle">b</h6><p>c</p>', 'align-items-center')

    for (const child of body.children) {
      expect(child.getBoundingClientRect().width).toBeLessThan(width)
      expect(center(child.getBoundingClientRect())).toBeCloseTo(center(body.getBoundingClientRect()), 0)
    }
  })

  it('should center headings and paragraphs along the row with .hstack on the body', () => {
    const { body } = mount('<h5>a</h5><p>b</p><div style="height: 80px"></div>', 'hstack')

    for (const child of [...body.children].slice(0, 2)) {
      const { top, height } = textBox(child)
      const row = body.lastElementChild.getBoundingClientRect()
      expect(Math.abs(top + (height / 2) - row.top - (row.height / 2))).toBeLessThan(3)
    }
  })

  it('should leave a heading inside another element of the body alone', () => {
    const { child } = mount('<div class="d-flex" style="height: 80px; align-items: center"><h5>a</h5></div>')

    expect(child.firstElementChild.getBoundingClientRect().height).toBeLessThan(40)
  })

  it('should let .align-self-* place a heading', () => {
    const { body, child } = mount('<h5 class="align-self-end">a</h5>')

    expect(child.getBoundingClientRect().right).toBeCloseTo(body.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(body).paddingRight), 0)
  })

  it('should keep the natural width of other children', () => {
    const { body, width } = mount('<a href="#">a</a><button type="button" class="btn-solid">b</button><img width="40" height="20" alt=""><div>c</div>')

    for (const child of body.children) {
      expect(child.getBoundingClientRect().width).toBeLessThan(width / 2)
    }
  })

  it('should fill the body with a subtitle on any element', () => {
    const { child, width } = mount('<div class="card-subtitle">a</div>')

    expect(child.getBoundingClientRect().width).toBeCloseTo(width, 0)
  })

  it('should clear the block margins of headings and paragraphs', () => {
    const { body } = mount('<h5>a</h5><p>b</p>')

    for (const child of body.children) {
      expect(getComputedStyle(child).marginBlock).toBe('0px')
    }
  })
})
