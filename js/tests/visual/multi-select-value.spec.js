/*!
 * The combobox of a Multi Select without search sits after the chips and takes no room among them.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import MultiSelect from '../../src/multi-select.js'

const LABELS = ['Angular', 'Bootstrap', 'React.js', 'Vue.js', 'Django', 'Laravel', 'Node.js']

let container
let instance

describe('Multi Select value without search', () => {
  afterEach(() => {
    instance?.dispose()
    instance = null
    container?.remove()
  })

  it('should not add a row to the chips at any width', () => {
    container = document.createElement('div')
    container.innerHTML = '<select multiple></select>'
    document.body.append(container)
    instance = new MultiSelect(container.querySelector('select'), {
      options: LABELS.map((text, index) => ({ value: String(index), text, selected: index < 4 })),
      search: false
    })

    const selection = container.querySelector('.multi-select-selection')
    const field = container.querySelector('.multi-select-value')
    const grown = []

    for (let width = 160; width <= 420; width += 2) {
      container.style.width = `${width}px`
      const { height } = selection.getBoundingClientRect()
      field.style.display = 'none'
      const without = selection.getBoundingClientRect().height
      field.style.display = ''

      if (height !== without) {
        grown.push(width)
      }
    }

    expect(selection).toHaveClass('multi-select-selection-chips')
    expect(grown).toEqual([])
  })
})
