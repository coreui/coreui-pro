// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Tab from '../../src/tab.js'

describe('Tab focus with the stylesheet', () => {
  let container

  beforeEach(() => {
    container = document.createElement('div')
    container.innerHTML = [
      '<ul class="nav nav-tabs" role="tablist">',
      '  <li class="nav-item" role="presentation"><button class="nav-link active" id="tabOne" data-coreui-toggle="tab" data-coreui-target="#paneOne" type="button" role="tab" aria-selected="true">One</button></li>',
      '  <li class="nav-item" role="presentation"><button class="nav-link" id="tabTwo" data-coreui-toggle="tab" data-coreui-target="#paneTwo" type="button" role="tab" aria-selected="false">Two</button></li>',
      '</ul>',
      '<div class="tab-content">',
      '  <div class="tab-pane active" id="paneOne" role="tabpanel" tabindex="0"><input id="fieldOne"></div>',
      '  <div class="tab-pane" id="paneTwo" role="tabpanel" tabindex="0">Two</div>',
      '</div>'
    ].join('')
    document.body.append(container)
  })

  afterEach(() => {
    container.remove()
  })

  for (const id of ['paneOne', 'fieldOne']) {
    it(`should move the focus to the shown tab when the hidden pane had it on #${id}`, async () => {
      const two = container.querySelector('#tabTwo')
      container.querySelector(`#${id}`).focus()

      await new Tab(two).show()

      expect(document.activeElement).toBe(two)
    })
  }
})
