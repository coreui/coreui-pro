// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Modal from '../../src/modal.js'

const nextFrames = () => new Promise(resolve => {
  requestAnimationFrame(() => requestAnimationFrame(resolve))
})

describe('modal transition', () => {
  let element

  const mount = async () => {
    element = document.createElement('dialog')
    element.className = 'modal'
    element.innerHTML = '<div class="modal-body"><button type="button">Save</button></div>'
    document.body.append(element)
    await nextFrames()

    return new Modal(element)
  }

  afterEach(() => {
    Modal.getInstance(element)?.dispose()
    element?.remove()
    element = null
  })

  for (const run of [1, 2, 3, 4, 5, 6]) {
    it(`plays the exit of a modal hidden as soon as it is shown (run ${run})`, async () => {
      const modal = await mount()

      await modal.show()
      const start = performance.now()
      await modal.hide()

      expect(performance.now() - start).toBeGreaterThan(200)
    })

    it(`plays the entry of a modal shown as soon as it is hidden (run ${run})`, async () => {
      const modal = await mount()

      await modal.show()
      await modal.hide()
      const start = performance.now()
      await modal.show()

      expect(performance.now() - start).toBeGreaterThan(200)
    })
  }
})
