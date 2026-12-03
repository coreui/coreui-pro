// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import { page } from 'vitest/browser'
import Stepper from '../../src/stepper.js'

describe('Stepper layout with the stylesheet', () => {
  let container
  let stepper

  afterEach(() => {
    stepper?.dispose()
    stepper = null
    container.remove()
  })

  const mount = (html, width = 700) => {
    container = document.createElement('div')
    container.style.width = `${width}px`
    container.innerHTML = html
    document.body.append(container)
  }

  const plugin = (listClass, { buttons = true, current = 2 } = {}) => [
    `<div class="stepper"><ol class="stepper-steps ${listClass}">`,
    ...[1, 2, 3].map(number => {
      const marker = number === current ? ' aria-current="step"' : ''
      return buttons ?
        `<li class="stepper-item"><button type="button" class="stepper-button"${marker}>Step ${number}</button></li>` :
        `<li class="stepper-item"${marker}>Step ${number}</li>`
    }),
    '</ol></div>'
  ].join('')

  const circle = item => {
    const rect = item.getBoundingClientRect()
    const style = getComputedStyle(item, '::before')
    const size = Number.parseFloat(style.width)
    return { rect, size }
  }

  const lineBox = item => {
    const style = getComputedStyle(item, '::after')
    return {
      display: style.display,
      left: Number.parseFloat(style.left),
      top: Number.parseFloat(style.top),
      width: Number.parseFloat(style.width),
      height: Number.parseFloat(style.height)
    }
  }

  const linePixels = async item => {
    const list = item.parentElement
    list.style.setProperty('--cui-stepper-transition', 'none')
    list.style.setProperty('--cui-stepper-bg', 'rgb(255, 0, 0)')
    const image = new Image()
    image.src = `data:image/png;base64,${await page.screenshot({ element: list, save: false })}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, image.width, image.height)
    const listRect = list.getBoundingClientRect()
    const scale = image.width / listRect.width
    const columns = new Set()
    const rows = new Set()
    for (let index = 0; index < data.length; index += 4) {
      if (data[index] > 200 && data[index + 1] < 60 && data[index + 2] < 60) {
        columns.add((index / 4) % image.width)
        rows.add(Math.floor((index / 4) / image.width))
      }
    }

    const itemRect = item.getBoundingClientRect()
    const offset = itemRect.left - listRect.left
    const left = Math.min(...columns)
    let right = left
    while (columns.has(right + 1)) {
      right++
    }

    return {
      left: (left / scale) - offset,
      right: ((right + 1) / scale) - offset,
      top: (Math.min(...rows) / scale) - (itemRect.top - listRect.top),
      bottom: ((Math.max(...rows) + 1) / scale) - (itemRect.top - listRect.top)
    }
  }

  it('should put the label under the circle with .stepper-stacked and start the line after the circle', async () => {
    mount(plugin('stepper-stacked', { current: 1 }))
    stepper = new Stepper(container.querySelector('.stepper'))
    const [first, second] = container.querySelectorAll('.stepper-item')
    const { rect, size } = circle(first)
    const line = lineBox(first)
    const nextLeft = second.getBoundingClientRect().left + ((second.getBoundingClientRect().width - size) / 2)

    const trackGap = Number.parseFloat(getComputedStyle(first).getPropertyValue('--cui-stepper-track-gap')) * 16

    const range = document.createRange()
    range.selectNodeContents(first.querySelector('.stepper-button'))

    expect(range.getBoundingClientRect().top).toBeGreaterThanOrEqual(rect.top + size)
    expect(line.top).toBeCloseTo((size - line.height) / 2, 0)
    const pixels = await linePixels(first)

    expect(trackGap).toBeGreaterThan(0)
    expect(pixels.left).toBeCloseTo(((rect.width + size) / 2) + trackGap, 0)
    expect(rect.left + line.left + line.width).toBeCloseTo(nextLeft - trackGap, 0)
  })

  it('should not draw a line over the next circle in .stepper-stacked when the labels are narrower than the circles', () => {
    mount('<ol class="stepper stepper-stacked"><li class="stepper-item">A</li><li class="stepper-item">B</li><li class="stepper-item">C</li></ol>')

    expect(lineBox(container.querySelector('.stepper-item')).width).toBeCloseTo(0, 0)
  })

  it('should put the steps in a row by default and in a column with .stepper-vertical', () => {
    mount(`${plugin('')}${plugin('stepper-vertical')}`)
    const [row, column] = container.querySelectorAll('.stepper-steps')
    const [first, second] = row.querySelectorAll('.stepper-item')
    const [top, below] = column.querySelectorAll('.stepper-item')

    expect(second.getBoundingClientRect().left).toBeGreaterThan(first.getBoundingClientRect().right)
    expect(below.getBoundingClientRect().top).toBeGreaterThan(top.getBoundingClientRect().bottom)
    const range = document.createRange()
    range.selectNodeContents(top.querySelector('.stepper-button'))
    const textGap = Number.parseFloat(getComputedStyle(top).columnGap)

    expect(range.getBoundingClientRect().left).toBeCloseTo(top.getBoundingClientRect().left + circle(top).size + textGap, 0)
  })

  it('should draw a vertical line as wide as the track in the middle of the circle, also beside an open step content', async () => {
    mount([
      '<div class="stepper"><ol class="stepper-steps stepper-vertical">',
      '<li class="stepper-item"><button type="button" class="stepper-button" aria-current="step">One</button><div class="stepper-step-content"><p>Body</p><p>Body</p></div></li>',
      '<li class="stepper-item"><button type="button" class="stepper-button">Two</button></li>',
      '</ol></div>'
    ].join(''))
    stepper = new Stepper(container.querySelector('.stepper'))
    const [first] = container.querySelectorAll('.stepper-item')
    const { size } = circle(first)
    const track = Number.parseFloat(getComputedStyle(first).getPropertyValue('--cui-stepper-track-size')) * 16
    const line = await linePixels(first)

    expect(first.querySelector('.stepper-step-content')).toHaveClass('show')
    expect(track).toBeGreaterThan(0)
    expect(line.left).toBeCloseTo((size - track) / 2, 0)
    expect(line.right - line.left).toBeCloseTo(track, 0)
  })

  it('should start a vertical line under the circle, also with align-items-start', () => {
    mount('<ol class="stepper stepper-vertical"><li class="stepper-item align-items-start active"><div>Create<br>account</div></li><li class="stepper-item">Two</li></ol>')
    const [first] = container.querySelectorAll('.stepper-item')
    const { size } = circle(first)

    expect(lineBox(first).top).toBeCloseTo(size + (Number.parseFloat(getComputedStyle(first).getPropertyValue('--cui-stepper-track-gap')) * 16), 0)
  })

  it('should keep a vertical line between one-line steps and after a collapsed step content', () => {
    mount([
      '<div class="stepper"><ol class="stepper-steps stepper-vertical">',
      '<li class="stepper-item"><button type="button" class="stepper-button" aria-current="step">One</button><div class="stepper-step-content">Body</div></li>',
      '<li class="stepper-item"><button type="button" class="stepper-button">Two</button><div class="stepper-step-content">Body</div></li>',
      '<li class="stepper-item"><button type="button" class="stepper-button">Three</button><div class="stepper-step-content">Body</div></li>',
      '</ol></div>',
      '<ol class="stepper stepper-vertical" id="plain"><li class="stepper-item">One</li><li class="stepper-item">Two</li><li class="stepper-item">Three</li></ol>'
    ].join(''))
    stepper = new Stepper(container.querySelector('.stepper'))
    const [first] = container.querySelectorAll('#plain .stepper-item')
    const style = getComputedStyle(first)
    const rem = name => Number.parseFloat(style.getPropertyValue(name)) * 16
    const shortest = rem('--cui-stepper-size') - (rem('--cui-stepper-track-gap') * 2)
    const collapsed = container.querySelectorAll('.stepper-steps .stepper-item')[1]

    expect(shortest).toBeGreaterThan(0)
    expect(lineBox(first).height).toBeCloseTo(shortest, 0)
    expect(lineBox(collapsed).height).toBeCloseTo(shortest, 0)
  })

  it('should put the check mark of a complete step with content on its circle, also under a two-line label', () => {
    mount([
      '<div class="stepper" style="width: 120px"><ol class="stepper-steps stepper-vertical">',
      '<li class="stepper-item"><button type="button" class="stepper-button">Create your account</button><div class="stepper-step-content">Body</div></li>',
      '<li class="stepper-item"><button type="button" class="stepper-button" aria-current="step">Two</button><div class="stepper-step-content">Body</div></li>',
      '</ol></div>'
    ].join(''))
    stepper = new Stepper(container.querySelector('.stepper'))
    const [first] = container.querySelectorAll('.stepper-item')
    const button = first.querySelector('.stepper-button')

    expect(first).toHaveClass('complete')
    expect(button.getBoundingClientRect().height).toBeGreaterThan(circle(first).size * 1.5)
    expect(Number.parseFloat(getComputedStyle(button, '::before').top)).toBeCloseTo(0, 0)
  })

  it('should size each step to its label and give the extra room to the lines', () => {
    mount('<ol class="stepper"><li class="stepper-item">A</li><li class="stepper-item">Confirm your email address</li><li class="stepper-item">B</li></ol>', 520)
    const [first, second] = container.querySelectorAll('.stepper-item')
    const range = document.createRange()
    range.selectNodeContents(second)
    const line = item => Number.parseFloat(getComputedStyle(item, '::after').width)

    expect(range.getClientRects()).toHaveSize(1)
    expect(line(first)).toBeCloseTo(line(second), 0)
  })

  it('should not stretch a step to make room for a vertical line', () => {
    mount(plugin(''))
    stepper = new Stepper(container.querySelector('.stepper'))
    const [first] = container.querySelectorAll('.stepper-item')

    expect(first.getBoundingClientRect().height).toBeCloseTo(circle(first).size, 0)
  })

  it('should put the label beside the circle and the line after the label by default', async () => {
    mount(plugin('', { current: 1 }))
    stepper = new Stepper(container.querySelector('.stepper'))
    const [first] = container.querySelectorAll('.stepper-item')
    const button = first.querySelector('.stepper-button')
    const range = document.createRange()
    range.selectNodeContents(button)
    const text = range.getBoundingClientRect()
    const { rect, size } = circle(first)

    expect(text.left).toBeGreaterThanOrEqual(rect.left + size)
    expect(Math.abs((text.top + (text.height / 2)) - (rect.top + (size / 2)))).toBeLessThan(4)
    const style = getComputedStyle(first)
    const rem = name => Number.parseFloat(style.getPropertyValue(name)) * 16
    const line = await linePixels(first)

    expect(line.left).toBeCloseTo(text.right - rect.left + Number.parseFloat(style.columnGap) + rem('--cui-stepper-track-gap'), 0)
    expect((line.top + line.bottom) / 2).toBeCloseTo(size / 2, 0)
    expect(line.bottom - line.top).toBeCloseTo(rem('--cui-stepper-track-size'), 0)
  })

  it('should center the label of a step without a button on its circle', () => {
    mount(plugin('', { buttons: false }))
    stepper = new Stepper(container.querySelector('.stepper'))
    const [first] = container.querySelectorAll('.stepper-item')
    const range = document.createRange()
    range.selectNodeContents(first.querySelector('.stepper-label'))
    const text = range.getClientRects()[0]
    const { rect, size } = circle(first)

    expect(Math.abs(text.top + (text.height / 2) - rect.top - (size / 2))).toBeLessThanOrEqual(1)
  })

  it('should keep the line at least as long as the stepper gap and end the last step at the end of the row', () => {
    mount('<ol class="stepper"><li class="stepper-item">Create account</li><li class="stepper-item">Confirm email</li><li class="stepper-item">Finish</li></ol>', 360)
    const list = container.querySelector('.stepper')
    const items = [...list.querySelectorAll('.stepper-item')]
    const gap = Number.parseFloat(getComputedStyle(items[0]).getPropertyValue('--cui-stepper-gap')) * 16

    expect(Number.parseFloat(getComputedStyle(items[0], '::after').width)).toBeGreaterThanOrEqual(gap - 0.5)
    container.style.width = '900px'
    const range = document.createRange()
    range.selectNodeContents(items.at(-1))

    expect(list.getBoundingClientRect().right - range.getBoundingClientRect().right).toBeLessThanOrEqual(Number.parseFloat(getComputedStyle(items.at(-1)).columnGap) + 0.5)
  })

  it('should move the steps that do not fit to the next row and wrap only a label wider than the row', () => {
    mount('<ol class="stepper"><li class="stepper-item">Billing</li><li class="stepper-item">Shipping</li><li class="stepper-item">Confirm your email address before you pay</li></ol>', 288)
    const list = container.querySelector('.stepper')
    const items = [...list.querySelectorAll('.stepper-item')]
    const lines = item => {
      const range = document.createRange()
      range.selectNodeContents(item)
      return range.getClientRects().length
    }

    expect(list.scrollWidth).toEqual(list.clientWidth)
    expect(items[1].getBoundingClientRect().top).toEqual(items[0].getBoundingClientRect().top)
    expect(items[2].getBoundingClientRect().top).toBeGreaterThan(items[0].getBoundingClientRect().bottom)
    expect(items.map(item => lines(item) > 1)).toEqual([false, false, true])
  })

  it('should wrap the list of a stepper with the plugin too', () => {
    mount(plugin(''), 288)
    const [first, , third] = container.querySelectorAll('.stepper-item')

    expect(third.getBoundingClientRect().top).toBeGreaterThan(first.getBoundingClientRect().bottom)
  })

  it('should give the steps equal widths with the flex utilities, and stack them below the breakpoint', async () => {
    const { innerHeight, innerWidth } = window
    mount('<ol class="stepper flex-md-nowrap"><li class="stepper-item w-100">A</li><li class="stepper-item w-100">Shipping address</li><li class="stepper-item w-100">Payment</li><li class="stepper-item flex-md-shrink-0">Review and pay</li></ol>', 900)
    const items = [...container.querySelectorAll('.stepper-item')]
    const tops = () => new Set(items.map(item => item.getBoundingClientRect().top)).size

    try {
      await page.viewport(1000, innerHeight)
      const [first, second, third] = items.map(item => item.getBoundingClientRect().width)
      const range = document.createRange()
      range.selectNodeContents(items[3])

      expect(tops()).toEqual(1)
      expect(second).toBeCloseTo(first, 0)
      expect(third).toBeCloseTo(first, 0)
      expect(range.getClientRects()).toHaveSize(1)

      await page.viewport(600, innerHeight)
      expect(tops()).toEqual(4)
    } finally {
      await page.viewport(innerWidth, innerHeight)
    }
  })

  it('should keep steps of equal width in one row in .stepper-overflow', () => {
    mount('<div class="stepper-overflow"><ol class="stepper"><li class="stepper-item w-100">Create account</li><li class="stepper-item w-100">Verify email address</li><li class="stepper-item">Finish</li></ol></div>', 320)
    const tops = [...container.querySelectorAll('.stepper-item')].map(item => item.getBoundingClientRect().top)

    expect(new Set(tops)).toHaveSize(1)
  })

  it('should scroll a stepper in .stepper-overflow instead of wrapping its labels', () => {
    mount('<div class="stepper-overflow"><ol class="stepper"><li class="stepper-item">Create account</li><li class="stepper-item">Verify email address</li><li class="stepper-item">Complete profile setup</li></ol></div>', 320)
    const overflow = container.querySelector('.stepper-overflow')

    expect(overflow.scrollWidth).toBeGreaterThan(overflow.clientWidth)
    for (const item of overflow.querySelectorAll('.stepper-item')) {
      const range = document.createRange()
      range.selectNodeContents(item)

      expect(range.getClientRects()).toHaveSize(1)
    }
  })

  it('should fill reached upstream steps and color the line only between consecutive .active steps', () => {
    mount('<ol class="stepper"><li class="stepper-item active">One</li><li class="stepper-item active">Two</li><li class="stepper-item">Three</li></ol>')
    const [one, two, three] = container.querySelectorAll('.stepper-item')
    const fill = item => getComputedStyle(item, '::before').backgroundColor
    const line = item => getComputedStyle(item, '::after').backgroundColor

    expect(fill(one)).toBe(fill(two))
    expect(fill(one)).not.toBe(fill(three))
    expect(line(one)).toBe(fill(one))
    expect(line(two)).not.toBe(fill(two))
  })

  it('should fill the current and the complete steps and draw the check mark instead of the number', () => {
    mount(plugin(''))
    stepper = new Stepper(container.querySelector('.stepper'))
    const [one, two, three] = container.querySelectorAll('.stepper-item')
    const before = item => getComputedStyle(item, '::before')
    const token = name => {
      const probe = document.createElement('span')
      probe.style.backgroundColor = `var(${name})`
      container.querySelector('.stepper').append(probe)
      const color = getComputedStyle(probe).backgroundColor
      probe.remove()
      return color
    }

    const mark = item => getComputedStyle(item.querySelector('.stepper-button'), '::before')

    expect(mark(one).maskImage).toContain('svg')
    expect(Number(mark(one).zIndex)).toBeGreaterThan(Number(before(one).zIndex))
    expect(mark(one).backgroundColor).toBe(token('--cui-stepper-active-color'))
    expect(before(one).backgroundColor).toBe(token('--cui-stepper-active-bg'))
    expect(before(one).content).not.toContain('counter')
    expect(getComputedStyle(one, '::after').backgroundColor).toBe(token('--cui-stepper-active-bg'))
    expect(mark(two).content).toBe('none')
    expect(before(two).backgroundColor).toBe(token('--cui-stepper-active-bg'))
    expect(before(two).color).toBe(token('--cui-stepper-active-color'))
    expect(before(three).backgroundColor).toBe('rgba(0, 0, 0, 0)')
  })

  it('should fill a .complete step without .active and color the line after it', () => {
    mount('<ol class="stepper"><li class="stepper-item complete">One</li><li class="stepper-item active">Two</li><li class="stepper-item">Three</li></ol>')
    const [one, two] = container.querySelectorAll('.stepper-item')
    const fill = getComputedStyle(two, '::before').backgroundColor

    expect(fill).not.toBe('rgba(0, 0, 0, 0)')
    expect(getComputedStyle(one, '::before').backgroundColor).toBe(fill)
    expect(getComputedStyle(one, '::after').backgroundColor).toBe(fill)
  })

  it('should keep the step number of a step after a custom indicator', () => {
    mount('<ol class="stepper"><li class="stepper-item"><span class="stepper-indicator">A</span>One</li><li class="stepper-item">Two</li></ol>')
    const two = container.querySelectorAll('.stepper-item')[1]

    expect(getComputedStyle(two, '::before').content).toContain('counter(stepper)')
    expect(getComputedStyle(container.querySelector('.stepper-item'), '::before').content).not.toContain('counter')
  })

  it('should read aria-orientation of the tab list from its layout', () => {
    const panes = '<div class="stepper-content"><div class="stepper-pane">One</div><div class="stepper-pane">Two</div><div class="stepper-pane">Three</div></div></div>'
    mount(['', 'stepper-vertical', 'stepper-stacked'].map(listClass => plugin(listClass).replace('</ol></div>', `</ol>${panes}`)).join(''))
    const steppers = [...container.querySelectorAll('.stepper')].map(element => new Stepper(element))
    const orientation = [...container.querySelectorAll('.stepper-steps')].map(list => list.getAttribute('aria-orientation'))

    for (const instance of steppers) {
      instance.dispose()
    }

    expect(orientation).toEqual(['horizontal', 'vertical', 'horizontal'])
  })

  it('should leave the stepper gap between a list in .stepper-overflow and the content after it', () => {
    mount(plugin('').replace('<ol class="stepper-steps ">', '<div class="stepper-overflow"><ol class="stepper-steps">').replace('</ol></div>', '</ol></div><div class="stepper-content"><div class="stepper-pane">One</div><div class="stepper-pane">Two</div><div class="stepper-pane">Three</div></div></div>'))
    stepper = new Stepper(container.querySelector('.stepper'))
    const overflow = container.querySelector('.stepper-overflow').getBoundingClientRect()
    const content = container.querySelector('.stepper-content').getBoundingClientRect()
    const gap = Number.parseFloat(getComputedStyle(container.querySelector('.stepper')).getPropertyValue('--cui-stepper-gap')) * 16

    expect(getComputedStyle(container.querySelector('.stepper')).display).toBe('block')
    expect(content.top - overflow.bottom).toBeCloseTo(gap, 0)
  })

  it('should leave the stepper gap between the steps and the content after them', () => {
    mount(plugin('').replace('</ol></div>', '</ol><div class="stepper-content"><div class="stepper-pane">One</div><div class="stepper-pane">Two</div><div class="stepper-pane">Three</div></div></div>'))
    stepper = new Stepper(container.querySelector('.stepper'))
    const list = container.querySelector('.stepper-steps').getBoundingClientRect()
    const content = container.querySelector('.stepper-content').getBoundingClientRect()
    const gap = Number.parseFloat(getComputedStyle(container.querySelector('.stepper')).getPropertyValue('--cui-stepper-gap')) * 16

    expect(content.top - list.bottom).toBeCloseTo(gap, 0)
  })

  it('should hide the current-step text visually on a step without a button', () => {
    mount(plugin('', { buttons: false }))
    stepper = new Stepper(container.querySelector('.stepper'))
    const suffix = container.querySelector('.stepper-label .visually-hidden')

    expect(suffix.getBoundingClientRect().width).toBeLessThanOrEqual(1)
  })
})
