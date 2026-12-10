/*!
 * Tab from an open autocomplete leaves the field and closes the list.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import { userEvent } from 'vitest/browser'
import Autocomplete from '../../src/autocomplete.js'

describe('Autocomplete Tab', () => {
  let autocomplete
  let container

  afterEach(() => {
    autocomplete?.dispose()
    container?.remove()
  })

  it('should move past a scrolling list instead of into it', async () => {
    container = document.createElement('div')
    container.innerHTML = '<div class="autocomplete"></div><button id="after" type="button">After</button>'
    document.body.append(container)

    autocomplete = new Autocomplete(container.querySelector('.autocomplete'), {
      options: Array.from({ length: 30 }, (_, index) => `Option ${index + 1}`),
      pickerIcon: true
    })

    autocomplete._inputElement.focus()
    await userEvent.keyboard('{ArrowDown}')

    expect(autocomplete._optionsElement.scrollHeight).toBeGreaterThan(autocomplete._optionsElement.clientHeight)

    await userEvent.keyboard('{Tab}')

    expect(document.activeElement).toBe(container.querySelector('#after'))
    expect(autocomplete._isShown()).toBeFalse()
  })
})
