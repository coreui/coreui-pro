// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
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

  it('should start a horizontal line after the circle and end it before the next one', () => {
    mount(plugin(''))
    stepper = new Stepper(container.querySelector('.stepper'))
    const [first, second] = container.querySelectorAll('.stepper-item')
    const { rect, size } = circle(first)
    const line = lineBox(first)
    const nextLeft = second.getBoundingClientRect().left + ((second.getBoundingClientRect().width - size) / 2)

    const trackGap = Number.parseFloat(getComputedStyle(first).getPropertyValue('--cui-stepper-track-gap')) * 16

    expect(trackGap).toBeGreaterThan(0)
    expect(rect.left + line.left).toBeCloseTo(rect.left + ((rect.width + size) / 2) + trackGap, 0)
    expect(rect.left + line.left + line.width).toBeCloseTo(nextLeft - trackGap, 0)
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

  it('should not stretch a step of .stepper-inline to make room for a vertical line', () => {
    mount(plugin('stepper-inline'))
    stepper = new Stepper(container.querySelector('.stepper'))
    const [first] = container.querySelectorAll('.stepper-item')

    expect(first.getBoundingClientRect().height).toBeCloseTo(circle(first).size, 0)
  })

  it('should put the label beside the circle and the line after the label in .stepper-inline', () => {
    mount(plugin('stepper-inline'))
    stepper = new Stepper(container.querySelector('.stepper'))
    const [first] = container.querySelectorAll('.stepper-item')
    const button = first.querySelector('.stepper-button')
    const range = document.createRange()
    range.selectNodeContents(button)
    const text = range.getBoundingClientRect()
    const { rect, size } = circle(first)

    expect(text.left).toBeGreaterThanOrEqual(rect.left + size)
    expect(Math.abs((text.top + (text.height / 2)) - (rect.top + (size / 2)))).toBeLessThan(4)
    const itemStyle = getComputedStyle(first)
    const [, labelColumn] = itemStyle.gridTemplateColumns.split(' ').map(Number.parseFloat)
    const columnGap = Number.parseFloat(itemStyle.columnGap)
    const lineStart = rect.left + size + columnGap + labelColumn + columnGap + Number.parseFloat(getComputedStyle(first, '::after').marginInlineStart)

    expect(getComputedStyle(first, '::after').gridColumnStart).toBe('3')
    expect(lineStart).toBeGreaterThan(text.right)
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
    mount(['', 'stepper-vertical', 'stepper-inline'].map(listClass => plugin(listClass).replace('</ol></div>', `</ol>${panes}`)).join(''))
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
