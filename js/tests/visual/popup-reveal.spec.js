/*!
 * Where the focused entry of a popup ends up on screen. Focus moves into the
 * panel before Floating UI has placed it, so the panel reveals the entry
 * itself once it is positioned — the roll column, the viewport, or the page
 * when the mobile branch never positions at all. Only a real layout with the
 * stylesheet can measure any of it.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

import { page } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Combobox from '../../src/combobox.js'
import DatePicker from '../../src/date-picker.js'
import ListBox from '../../src/list-box.js'
import MultiSelect from '../../src/multi-select.js'
import TimePicker from '../../src/time-picker.js'
import Popup from '../../src/util/popup.js'

let container

const mount = html => {
  container = document.createElement('div')
  container.style.cssText = 'padding: 1rem; width: 480px;'
  container.innerHTML = html || '<div id="host"></div>'
  document.body.append(container)
  return container.querySelector('#host')
}

const settle = () => new Promise(resolve => {
  requestAnimationFrame(() => requestAnimationFrame(resolve))
})

const inViewport = element => {
  const rect = element.getBoundingClientRect()
  return rect.top >= 0 && rect.bottom <= window.innerHeight
}

const inList = option => {
  const box = option.closest('.list-box-options').getBoundingClientRect()
  const rect = option.getBoundingClientRect()
  return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1
}

const mountOnLongPage = (tag, selected) => {
  const options = Array.from({ length: 40 }, (_, index) => `<option value="${index}"${index === selected ? ' selected' : ''}>Option ${index}</option>`)
  const host = mount(`<div id="above" style="height: 1100px"></div>${tag === 'select' ? `<select id="host" multiple>${options.join('')}</select>` : '<button id="host" type="button"></button>'}<div style="height: 2500px"></div>`)
  window.scrollTo(0, 700)
  return host
}

const clickOn = async element => {
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  element.click()
  await settle()
}

const pressOn = async (element, key) => {
  element.focus({ preventScroll: true })
  element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
  await settle()
}

const inColumn = cell => {
  const column = cell.parentElement
  return cell.offsetTop >= column.scrollTop && cell.offsetTop + cell.offsetHeight <= column.scrollTop + column.clientHeight
}

beforeAll(async () => {
  await page.viewport(640, 760)

  const style = document.createElement('style')
  style.id = 'visual-freeze'
  style.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; }'
  document.head.append(style)
})

afterEach(() => {
  container?.remove()
  container = null
  window.scrollTo(0, 0)
})

describe('popup reveal', () => {
  it('should keep the selected time cell visible in its column when the picker reopens', async () => {
    const tp = new TimePicker(mount(), { locale: 'en-GB', time: '14:30:00' })

    tp.show()
    await settle()
    tp.hide()
    await settle()
    tp.show()
    await settle()

    const cell = document.activeElement
    expect(cell.dataset.coreuiHours).toEqual('14')
    expect(inColumn(cell)).toBeTrue()
    tp.dispose()
  })

  it('should bring the entry into view when the picker opens below the fold', async () => {
    const host = mount('<div style="height: 300vh"></div><div id="host"></div>')
    const dp = new DatePicker(host, { date: '2026-03-10', locale: 'en-US' })
    window.scrollTo(0, 0)

    dp.show()
    await settle()

    expect(container.contains(document.activeElement)).toBeTrue()
    expect(inViewport(document.activeElement)).toBeTrue()
    dp.dispose()
  })

  it('should bring the entry into view when the mobile branch mounts the panel away from the anchor', async () => {
    mount('<div id="host"><button id="toggle" type="button">open</button></div><div style="height: 300vh"></div><div id="panel"><button id="entry" type="button">entry</button></div>')
    const popup = new Popup({
      anchor: container.querySelector('#host'),
      container: document.body,
      content: container.querySelector('#panel'),
      focusTrap: false,
      mobileBreakpoint: 100_000
    })
    window.scrollTo(0, 0)

    popup.show()
    await settle()

    expect(document.activeElement.id).toEqual('entry')
    expect(inViewport(document.activeElement)).toBeTrue()
    popup.dispose()
  })

  it('should keep the selected option visible when the panel narrows to its field after opening', async () => {
    const label = index => `Option ${index} with a label long enough to wrap in a narrow panel`
    const host = mount([
      '<div style="margin-inline-start: 200px">',
      '<select id="host" multiple>',
      ...Array.from({ length: 30 }, (_, index) => `<option value="${index}"${index === 27 ? ' selected' : ''}>${label(index)}</option>`),
      '</select>',
      '</div>'
    ].join(''))
    const multiSelect = new MultiSelect(host, { optionsMaxHeight: 120 })

    multiSelect.show()
    await settle()

    const list = multiSelect._menu.querySelector('.list-box-options')
    const selected = [...list.querySelectorAll('.list-box-option')].find(option => option.textContent.includes(label(27)))
    const box = list.getBoundingClientRect()
    const rect = selected.getBoundingClientRect()
    expect(rect.top).toBeGreaterThanOrEqual(box.top)
    expect(rect.bottom).toBeLessThanOrEqual(box.bottom)
    multiSelect.dispose()
  })
  for (const { container: panelContainer, key, search, selected } of [
    { container: 'body', key: 'ArrowDown', search: false },
    { container: 'body', key: 'ArrowDown', search: true },
    { container: false, key: 'ArrowDown', search: false, selected: 30 },
    { container: false, key: 'ArrowUp', search: false }
  ]) {
    it(`should keep the page where it is when a multi select opens (container: ${panelContainer}, key: ${key}, search: ${search}, selected: ${selected})`, async () => {
      const multiSelect = new MultiSelect(mountOnLongPage('select', selected), { container: panelContainer, search })

      await pressOn(container.querySelector('[role="combobox"]'), key)

      expect(window.scrollY).toEqual(700)
      expect(document.activeElement.role).toEqual('option')
      expect(inList(document.activeElement)).toBeTrue()
      expect(inViewport(document.activeElement)).toBeTrue()
      multiSelect.dispose()
    })
  }

  it('should keep the page where it is when a click opens a multi select on a selected option far down its list', async () => {
    const multiSelect = new MultiSelect(mountOnLongPage('select', 30), { container: 'body', search: false })

    await clickOn(container.querySelector('[role="combobox"]'))

    expect(window.scrollY).toEqual(700)
    expect(document.activeElement.textContent).toContain('Option 30')
    expect(inList(document.activeElement)).toBeTrue()
    multiSelect.dispose()
  })

  it('should keep the page where it is when an empty multi select opens in the body', async () => {
    const host = mountOnLongPage('select')
    host.replaceChildren()
    const multiSelect = new MultiSelect(host, { container: 'body', search: false })

    await pressOn(container.querySelector('[role="combobox"]'), 'ArrowDown')

    expect(multiSelect._menu.contains(document.activeElement)).toBeTrue()
    expect(window.scrollY).toEqual(700)
    multiSelect.dispose()
  })

  it('should keep the page where it is when a combobox with a search field opens in the body', async () => {
    const options = Array.from({ length: 40 }, (_, index) => ({ label: `Option ${index}`, value: `${index}` }))
    const combobox = new Combobox(mountOnLongPage('button'), { container: 'body', options, search: true })

    await pressOn(container.querySelector('#host'), 'ArrowDown')

    expect(document.activeElement.type).toEqual('search')
    expect(window.scrollY).toEqual(700)
    combobox.dispose()
  })

  it('should keep the arrowed option visible in the list, in a panel and outside of one', async () => {
    const multiSelect = new MultiSelect(mountOnLongPage('select'), { container: 'body', optionsMaxHeight: 120, search: false })
    await pressOn(container.querySelector('[role="combobox"]'), 'ArrowDown')

    for (let index = 0; index < 12; index++) {
      await pressOn(document.activeElement, 'ArrowDown') // eslint-disable-line no-await-in-loop
    }

    expect(document.activeElement.textContent).toContain('Option 12')
    expect(inList(document.activeElement)).toBeTrue()
    multiSelect.dispose()
    container.remove()

    const options = Array.from({ length: 40 }, (_, index) => `<div class="list-box-option" data-coreui-value="${index}">Option ${index}</div>`)
    const host = mount(`<div class="list-box" id="host"><div class="list-box-options" style="max-height: 120px; overflow: auto">${options.join('')}</div></div>`)
    const listBox = new ListBox(host)
    listBox.focusActive()

    for (let index = 0; index < 12; index++) {
      await pressOn(document.activeElement, 'ArrowDown') // eslint-disable-line no-await-in-loop
    }

    expect(document.activeElement.textContent).toContain('Option 12')
    expect(inList(document.activeElement)).toBeTrue()

    document.activeElement.blur()
    host.querySelector('.list-box-options').scrollTop = 0
    listBox.focusActive()

    expect(document.activeElement.textContent).toContain('Option 12')
    expect(inList(document.activeElement)).toBeTrue()
    listBox.dispose()
  })

  it('should bring the option into view when a key opens a multi select whose field was scrolled away', async () => {
    const multiSelect = new MultiSelect(mountOnLongPage('select'), { container: 'body', search: false })
    const field = container.querySelector('[role="combobox"]')
    field.focus({ preventScroll: true })
    window.scrollTo(0, 2000)

    await pressOn(field, 'ArrowDown')

    expect(document.activeElement.role).toEqual('option')
    expect(inViewport(document.activeElement)).toBeTrue()
    multiSelect.dispose()
  })

  it('should bring the search field into view when a key opens a combobox whose button was scrolled away', async () => {
    const combobox = new Combobox(mountOnLongPage('button'), { options: [{ label: 'One', value: '1' }], search: true })
    const button = container.querySelector('#host')
    button.focus({ preventScroll: true })
    window.scrollTo(0, 2000)

    await pressOn(button, 'ArrowDown')

    expect(document.activeElement.type).toEqual('search')
    expect(inViewport(document.activeElement)).toBeTrue()
    combobox.dispose()
  })

  it('should keep the page where it is when a multi select opens again after its field moved', async () => {
    const multiSelect = new MultiSelect(mountOnLongPage('select'), { container: 'body', search: false })
    const field = container.querySelector('[role="combobox"]')

    await pressOn(field, 'ArrowDown')
    multiSelect.hide()
    await settle()
    container.querySelector('#above').style.height = '3100px'
    window.scrollTo(0, 2700)
    await pressOn(field, 'ArrowDown')

    expect(document.activeElement.role).toEqual('option')
    expect(window.scrollY).toEqual(2700)
    multiSelect.dispose()
  })
})
