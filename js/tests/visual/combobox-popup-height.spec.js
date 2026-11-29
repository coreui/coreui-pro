/*!
 * The height of a combobox panel: capped at the space on its side, with the options scrolling under a fixed header.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Combobox from '../../src/combobox.js'
import MultiSelect from '../../src/multi-select.js'

let container
let instance

const open = async (count, config = {}) => {
  container = document.createElement('div')
  const options = Array.from({ length: count }, (_, index) => `<option value="${index}">Option ${index}</option>`).join('')
  container.innerHTML = `<div style="position: fixed; top: ${window.innerHeight / 2}px; width: 300px"><select multiple id="host">${options}</select></div>`
  document.body.append(container)
  instance = new MultiSelect(container.querySelector('#host'), config)
  instance.show()
  await instance._anchoredPosition.ready
  return instance._menu
}

const close = () => {
  instance?.dispose()
  instance = null
  container?.remove()
  container = null
}

describe('Combobox panel height', () => {
  afterEach(close)

  it('should stay on screen with a list taller than the space on either side of its field', async () => {
    const panel = await open(60)
    const rect = panel.getBoundingClientRect()

    expect(rect.top).toBeGreaterThanOrEqual(0)
    expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight)
  })

  it('should scroll the options, not the panel, and keep the header in place', async () => {
    const panel = await open(60, { selectAll: true })
    const options = panel.querySelector('.list-box-options')
    const header = panel.querySelector('.list-box-header')

    expect(options.scrollHeight).toBeGreaterThan(options.clientHeight)
    expect(panel.scrollHeight).toBeLessThanOrEqual(panel.clientHeight)

    options.scrollTop = options.scrollHeight

    expect(header.getBoundingClientRect().top).toBeGreaterThanOrEqual(panel.getBoundingClientRect().top)
  })

  it('should keep the search field of a combobox in place while its options scroll', async () => {
    container = document.createElement('div')
    const options = Array.from({ length: 60 }, (_, index) => `<div class="list-box-option" data-coreui-value="${index}">Option ${index}</div>`).join('')
    container.innerHTML = `<div style="position: fixed; top: ${window.innerHeight / 2}px; width: 300px"><button class="form-control combobox-toggle" type="button" aria-label="Item" id="host"></button><div class="popup combobox-popup"><div class="list-box"><div class="list-box-options" role="listbox" aria-label="Item">${options}</div></div></div></div>`
    document.body.append(container)
    instance = new Combobox(container.querySelector('#host'), { search: true })
    instance.show()
    await instance._anchoredPosition.ready
    const panel = instance._menu
    const list = panel.querySelector('.list-box-options')
    const search = panel.querySelector('.list-box-search')

    list.scrollTop = list.scrollHeight

    expect(list.scrollTop).toBeGreaterThan(0)
    expect(panel.scrollHeight).toBeLessThanOrEqual(panel.clientHeight)
    expect(search.getBoundingClientRect().top).toBeGreaterThanOrEqual(panel.getBoundingClientRect().top)
    expect(search.getBoundingClientRect().bottom).toBeLessThanOrEqual(list.getBoundingClientRect().top + 1)
  })

  it('should keep the scroll position of the options when the panel is placed again', async () => {
    const panel = await open(60)
    const options = panel.querySelector('.list-box-options')
    options.scrollTop = 300

    await instance._anchoredPosition.update()

    expect(options.scrollTop).toBe(300)
  })

  it('should keep the height of a short list', async () => {
    const panel = await open(2)
    const options = panel.querySelector('.list-box-options')

    expect(options.scrollHeight).toBeLessThanOrEqual(options.clientHeight)
    expect(panel.getBoundingClientRect().height).toBeLessThan(window.innerHeight / 2)
  })
})
