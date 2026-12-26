import { vi } from 'vitest'
import { announce, announceLater, holdAnnouncements } from '../../../src/util/announce.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

describe('announce', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] })
  })

  afterEach(async () => {
    vi.useRealTimers()

    for (const dialog of document.querySelectorAll('dialog[open]')) {
      dialog.close()
    }

    await Promise.resolve()

    for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
      announcer.remove()
    }

    clearFixture()
  })

  const announcers = () => document.querySelectorAll('[data-coreui-live-announcer]')
  const region = (host, priority = 'polite') => host.querySelector(`:scope > [data-coreui-live-announcer] > [aria-live="${priority}"]`)
  const messages = (host, priority) => [...region(host, priority).children].map(message => message.textContent)
  const spaced = text => text.replaceAll('_', '\u00A0')

  it('should create no region before the first message', () => {
    expect(announcers()).toHaveSize(0)

    announce('')

    expect(announcers()).toHaveSize(0)
  })

  it('should create a visually hidden polite and assertive log region at the start of the page', () => {
    announce('Saved')

    const announcer = document.body.firstElementChild
    expect(announcer.hasAttribute('data-coreui-live-announcer')).toBeTrue()
    expect([...announcer.children].map(child => [
      child.getAttribute('role'),
      child.getAttribute('aria-live'),
      child.getAttribute('aria-relevant')
    ])).toEqual([['log', 'assertive', 'additions'], ['log', 'polite', 'additions']])

    const style = getComputedStyle(announcer)
    expect(style.position).toEqual('absolute')
    expect(announcer.getBoundingClientRect().width).toEqual(1)
    expect(style.overflow).toEqual('hidden')
  })

  it('should hold the first message of a new region for 100 ms', () => {
    announce('Saved')

    vi.advanceTimersByTime(99)
    expect(messages(document.body)).toEqual([])

    vi.advanceTimersByTime(1)
    expect(messages(document.body)).toEqual(['Saved'])
  })

  it('should keep the order of messages sent while the region waits', () => {
    announce('First')
    vi.advanceTimersByTime(50)
    announce('Second')

    vi.advanceTimersByTime(50)
    expect(messages(document.body)).toEqual(['First', 'Second'])
  })

  it('should keep the order of a burst of messages on real timers', async () => {
    vi.useRealTimers()
    const pause = () => {
      let now = Date.now()
      const end = now + 2
      while (now < end) {
        now = Date.now()
      }
    }

    announce('First')
    pause()
    announce('Second')
    pause()
    announce('Third')
    await new Promise(resolve => {
      setTimeout(resolve, 150)
    })

    expect(messages(document.body)).toEqual(['First', 'Second', 'Third'])
  })

  it('should add a later message on the next task', () => {
    announce('First')
    vi.advanceTimersByTime(100)
    announce('Second')

    expect(messages(document.body)).toEqual(['First'])

    vi.advanceTimersByTime(0)
    expect(messages(document.body)).toEqual(['First', 'Second'])
  })

  it('should send each message to the region of its priority', () => {
    announce('Saved')
    vi.advanceTimersByTime(100)
    announce('Failed', { priority: 'high' })
    vi.advanceTimersByTime(0)
    announce('Unknown', { priority: 'assertive' })
    vi.advanceTimersByTime(0)

    expect(messages(document.body, 'polite')).toEqual(['Saved', 'Unknown'])
    expect(messages(document.body, 'assertive')).toEqual(['Failed'])
  })

  it('should send the messages added together to the assertive region when one of them is high', () => {
    announce('Saved')
    announce('Failed', { priority: 'high' })
    vi.advanceTimersByTime(100)

    expect(messages(document.body, 'polite')).toEqual([])
    expect(messages(document.body, 'assertive')).toEqual(['Failed', 'Saved'])
  })

  it('should keep the order of the calls among the high messages added together', () => {
    announce('Failed', { priority: 'high' })
    announce('Saved')
    announce('Lost', { priority: 'high' })
    vi.advanceTimersByTime(100)

    expect(messages(document.body, 'assertive')).toEqual(['Failed', 'Lost', 'Saved'])
  })

  it('should leave the messages for another modal dialog in its polite region', () => {
    fixtureEl.innerHTML = [
      '<div id="first" role="dialog" aria-modal="true"><button type="button">First</button></div>',
      '<div id="second" role="dialog" aria-modal="true"><button type="button">Second</button></div>'
    ].join('')
    const first = fixtureEl.querySelector('#first')
    const second = fixtureEl.querySelector('#second')

    announce('Picked', { context: first.querySelector('button'), priority: 'high' })
    announce('Saved', { context: second.querySelector('button') })
    vi.advanceTimersByTime(100)

    expect(messages(first, 'assertive')).toEqual(['Picked'])
    expect(messages(second, 'polite')).toEqual(['Saved'])
  })

  it('should send the messages a hold releases together to the assertive region when one of them is high', () => {
    announce('Before')
    vi.advanceTimersByTime(100)
    holdAnnouncements()
    announce('Saved')
    vi.advanceTimersByTime(200)
    announce('Failed', { priority: 'high' })
    vi.advanceTimersByTime(299)
    expect(messages(document.body, 'assertive')).toEqual([])

    vi.advanceTimersByTime(1)
    expect(messages(document.body, 'polite')).toEqual(['Before'])
    expect(messages(document.body, 'assertive')).toEqual(['Failed', 'Saved'])
  })

  it('should hold for the time it is given', () => {
    announce('Before')
    vi.advanceTimersByTime(100)
    holdAnnouncements(100)
    announce('Saved')
    vi.advanceTimersByTime(99)
    expect(messages(document.body)).toEqual(['Before'])

    vi.advanceTimersByTime(1)
    expect(messages(document.body)).toEqual(['Before', 'Saved'])
  })

  it('should not shorten a longer hold', () => {
    announce('Before')
    vi.advanceTimersByTime(100)
    holdAnnouncements()
    holdAnnouncements(100)
    announce('Saved')
    vi.advanceTimersByTime(499)
    expect(messages(document.body)).toEqual(['Before'])

    vi.advanceTimersByTime(1)
    expect(messages(document.body)).toEqual(['Before', 'Saved'])
  })

  it('should make every repeat of a text differ by one more no-break space', () => {
    for (let count = 0; count < 4; count++) {
      announce('Saved')
      vi.advanceTimersByTime(100)
    }

    expect(messages(document.body)).toEqual(['Saved', 'Saved_', 'Saved__', 'Saved___'].map(spaced))
  })

  it('should tell apart a text repeated after other ones', () => {
    for (const text of ['Added', 'Removed', 'Added', 'Removed']) {
      announce(text)
      vi.advanceTimersByTime(100)
    }

    expect(messages(document.body)).toEqual(['Added', 'Removed', 'Added_', 'Removed_'].map(spaced))
  })

  it('should tell apart the texts of a group repeated after another one', () => {
    const pages = ['January', 'February', 'March', 'April', 'May', 'June', 'July']

    for (const first of [0, 1, 0]) {
      for (const text of pages.slice(first, first + 6)) {
        announce(text)
      }

      vi.advanceTimersByTime(100)
    }

    expect(messages(document.body).slice(12)).toEqual(['January_', 'February__', 'March__', 'April__', 'May__', 'June__'].map(spaced))
  })

  it('should send a text as it is again once twelve other ones came after it', () => {
    announce('Saved')

    for (let count = 1; count <= 12; count++) {
      announce(`Step ${count}`)
    }

    announce('Saved')
    vi.advanceTimersByTime(100)

    expect(messages(document.body).at(-1)).toEqual('Saved')
  })

  it('should tell apart a text that repeats one removed since', () => {
    const remove = announce('Saved')
    vi.advanceTimersByTime(100)
    remove()
    announce('Saved')
    vi.advanceTimersByTime(0)

    expect(messages(document.body)).toEqual([spaced('Saved_')])
  })

  it('should compare a text with those sent to its own region', () => {
    announce('Saved')
    vi.advanceTimersByTime(100)

    for (let count = 0; count < 12; count++) {
      announce('Failed', { priority: 'high' })
      vi.advanceTimersByTime(0)
    }

    announce('Failed')
    announce('Saved')
    vi.advanceTimersByTime(0)

    expect(messages(document.body)).toEqual(['Saved', 'Failed', spaced('Saved_')])
  })

  it('should send a text of the page as it is to the new region of a modal dialog', () => {
    fixtureEl.innerHTML = '<dialog><button type="button">Close</button></dialog>'
    const dialog = fixtureEl.querySelector('dialog')
    announce('Saved')
    vi.advanceTimersByTime(100)
    dialog.showModal()
    announce('Saved')
    vi.advanceTimersByTime(100)

    expect(messages(dialog)).toEqual(['Saved'])
  })

  it('should not count a message cancelled before it was added', () => {
    announce('Saved')()
    announce('Saved')
    vi.advanceTimersByTime(100)

    expect(messages(document.body)).toEqual(['Saved'])
  })

  it('should drop a message seven seconds after it was added, or after its timeout', () => {
    announce('Saved')
    announce('Copied', { timeout: 50 })
    vi.advanceTimersByTime(100)

    expect(messages(document.body)).toEqual(['Saved', 'Copied'])

    vi.advanceTimersByTime(50)
    expect(messages(document.body)).toEqual(['Saved'])

    vi.advanceTimersByTime(6949)
    expect(messages(document.body)).toEqual(['Saved'])

    vi.advanceTimersByTime(1)
    expect(messages(document.body)).toEqual([])
  })

  it('should keep a message with a timeout of 0 until it is removed', () => {
    const remove = announce('Kept', { timeout: 0 })
    vi.advanceTimersByTime(60_000)

    expect(messages(document.body)).toEqual(['Kept'])

    remove()
    expect(messages(document.body)).toEqual([])
  })

  it('should cancel a waiting message and remove an added one', () => {
    const cancel = announce('Uploading')
    cancel()
    vi.advanceTimersByTime(100)

    expect(messages(document.body)).toEqual([])

    const remove = announce('Uploaded')
    vi.advanceTimersByTime(0)
    expect(messages(document.body)).toEqual(['Uploaded'])

    remove()
    expect(messages(document.body)).toEqual([])
  })

  it('should add the waiting messages once another one comes, when their timer was lost', () => {
    announce('First')
    vi.useRealTimers()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] })

    announce('Second')
    vi.advanceTimersByTime(100)

    expect(messages(document.body)).toEqual(['First', 'Second'])
  })

  it('should drop the messages waiting for page regions that were removed', () => {
    announce('Gone')
    announcers()[0].remove()

    announce('Kept')
    vi.advanceTimersByTime(100)

    expect(messages(document.body)).toEqual(['Kept'])
  })

  it('should keep counting the first 100 ms when the wall clock steps back', () => {
    announce('First')
    vi.advanceTimersByTime(100)
    vi.setSystemTime(Date.now() - 10_000)

    announce('Second')
    vi.advanceTimersByTime(0)

    expect(messages(document.body)).toEqual(['First', 'Second'])
  })

  it('should not wait on a region made ready on another clock', () => {
    announce('First')
    vi.advanceTimersByTime(100)
    vi.useRealTimers()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] })

    announce('Second')
    vi.advanceTimersByTime(0)

    expect(messages(document.body)).toEqual(['First', 'Second'])
  })

  it('should not hold after a dialog the page closes itself', () => {
    fixtureEl.innerHTML = '<dialog><button type="button">Close</button></dialog>'
    const dialog = fixtureEl.querySelector('dialog')
    announce('Before')
    vi.advanceTimersByTime(100)
    dialog.showModal()

    dialog.close()
    announce('After')
    vi.advanceTimersByTime(0)

    expect(messages(document.body)).toEqual(['Before', 'After'])
  })

  it('should hold the modal dialog that stays open when a dialog inside it closes', () => {
    fixtureEl.innerHTML = '<dialog id="outer"><button type="button">Outer</button><dialog id="inner"><button type="button">Inner</button></dialog></dialog>'
    const outer = fixtureEl.querySelector('#outer')
    const inner = fixtureEl.querySelector('#inner')
    outer.showModal()
    announce('Before')
    vi.advanceTimersByTime(100)
    inner.showModal()

    inner.close()
    holdAnnouncements()
    announce('After')
    vi.advanceTimersByTime(499)
    expect(messages(outer)).toEqual(['Before'])

    vi.advanceTimersByTime(1)
    expect(messages(outer)).toEqual(['Before', 'After'])
  })

  it('should hold a modal dialog opened after another one closed', () => {
    fixtureEl.innerHTML = '<dialog id="details"><button type="button">Next</button></dialog><dialog id="review"><button type="button">Finish</button></dialog>'
    const details = fixtureEl.querySelector('#details')
    const review = fixtureEl.querySelector('#review')
    details.showModal()
    vi.advanceTimersByTime(100)

    announce('Saved')
    details.close()
    holdAnnouncements()
    vi.advanceTimersByTime(3)
    review.showModal()
    vi.advanceTimersByTime(496)
    expect(messages(review)).toEqual([])

    vi.advanceTimersByTime(1)
    expect(messages(review)).toEqual(['Saved'])
  })

  it('should keep the hold after a close on a clock with fractions of a millisecond', async () => {
    vi.useRealTimers()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    let now = 3000.1
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    fixtureEl.innerHTML = '<dialog><button type="button">Close</button></dialog>'
    const dialog = fixtureEl.querySelector('dialog')
    announce('Before')
    now = 3100.1
    vi.advanceTimersByTime(100)
    dialog.showModal()
    await Promise.resolve()

    now = 4001.1
    dialog.close()
    holdAnnouncements()
    announce('After')
    vi.advanceTimersByTime(0)

    expect(messages(document.body)).toEqual(['Before'])
    vi.restoreAllMocks()
  })

  it('should wait 100 ms before it uses regions another copy of the util added', () => {
    document.body.insertAdjacentHTML('afterbegin', [
      '<div data-coreui-live-announcer>',
      '<div role="log" aria-live="assertive" aria-relevant="additions"></div>',
      '<div role="log" aria-live="polite" aria-relevant="additions"></div>',
      '</div>'
    ].join(''))

    announce('Saved')
    vi.advanceTimersByTime(99)
    expect(messages(document.body)).toEqual([])

    vi.advanceTimersByTime(1)
    expect(announcers()).toHaveSize(1)
    expect(messages(document.body)).toEqual(['Saved'])
  })

  it('should share the regions a page already has', () => {
    announce('First')
    vi.advanceTimersByTime(100)
    const announcer = announcers()[0]

    announce('Second')
    vi.advanceTimersByTime(0)

    expect(announcers()).toHaveSize(1)
    expect(announcers()[0]).toBe(announcer)
    expect(messages(document.body)).toEqual(['First', 'Second'])
  })

  it('should announce inside an open modal dialog, which leaves the page inert', () => {
    fixtureEl.innerHTML = '<dialog><button type="button">Close</button></dialog>'
    const dialog = fixtureEl.querySelector('dialog')
    announce('Before')
    vi.advanceTimersByTime(100)

    dialog.showModal()
    announce('Saved')
    vi.advanceTimersByTime(99)
    expect(messages(dialog)).toEqual([])

    vi.advanceTimersByTime(1)
    expect(dialog.lastElementChild.hasAttribute('data-coreui-live-announcer')).toBeTrue()
    expect(messages(dialog)).toEqual(['Saved'])
    expect(messages(document.body)).toEqual(['Before'])
  })

  it('should announce in a modal dialog that opens before the message is added', () => {
    fixtureEl.innerHTML = '<dialog><button type="button">Close</button></dialog>'
    const dialog = fixtureEl.querySelector('dialog')
    announce('Before')
    vi.advanceTimersByTime(100)

    announce('Saved')
    dialog.showModal()
    vi.advanceTimersByTime(99)
    expect(messages(document.body)).toEqual(['Before'])

    vi.advanceTimersByTime(1)
    expect(messages(dialog)).toEqual(['Saved'])
  })

  it('should keep the regions of a dialog closed and opened again in one task', async () => {
    fixtureEl.innerHTML = '<dialog><button type="button">Close</button></dialog>'
    const dialog = fixtureEl.querySelector('dialog')
    dialog.showModal()
    announce('First')
    vi.advanceTimersByTime(100)

    const closed = new Promise(resolve => {
      dialog.addEventListener('close', resolve, { once: true })
    })
    dialog.close()
    dialog.showModal()
    await closed

    announce('Second')
    vi.advanceTimersByTime(0)

    expect(messages(dialog)).toEqual(['First', 'Second'])
  })

  it('should remove the regions of a dialog when it closes and create new ones when it opens again', async () => {
    fixtureEl.innerHTML = '<dialog><button type="button">Close</button></dialog>'
    const dialog = fixtureEl.querySelector('dialog')

    dialog.showModal()
    announce('Saved')
    vi.advanceTimersByTime(100)
    const announcer = dialog.querySelector('[data-coreui-live-announcer]')

    const closed = new Promise(resolve => {
      dialog.addEventListener('close', resolve, { once: true })
    })
    dialog.close()
    await closed
    expect(announcer.isConnected).toBeFalse()

    dialog.showModal()
    announce('Saved again')
    vi.advanceTimersByTime(99)
    expect(messages(dialog)).toEqual([])

    vi.advanceTimersByTime(1)
    expect(messages(dialog)).toEqual(['Saved again'])
  })

  it('should announce in the dialog that holds focus when modal dialogs are nested', () => {
    fixtureEl.innerHTML = [
      '<dialog id="inner"><button type="button">Inner</button></dialog>',
      '<dialog id="outer"><button type="button">Outer</button></dialog>'
    ].join('')
    const outer = fixtureEl.querySelector('#outer')
    const inner = fixtureEl.querySelector('#inner')

    outer.showModal()
    inner.showModal()
    expect(inner.contains(document.activeElement)).toBeTrue()

    announce('Saved')
    vi.advanceTimersByTime(100)

    expect(messages(inner)).toEqual(['Saved'])
    expect(outer.querySelector('[data-coreui-live-announcer]')).toBeNull()
  })

  it('should fall back to the last modal dialog in the document when none holds focus', () => {
    fixtureEl.innerHTML = [
      '<dialog id="first"><p>First</p></dialog>',
      '<dialog id="second"><p>Second</p></dialog>'
    ].join('')
    const first = fixtureEl.querySelector('#first')
    const second = fixtureEl.querySelector('#second')

    first.showModal()
    second.showModal()
    document.activeElement?.blur()

    announce('Saved')
    vi.advanceTimersByTime(100)

    expect(messages(second)).toEqual(['Saved'])
    expect(first.querySelector('[data-coreui-live-announcer]')).toBeNull()
  })

  it('should announce in the modal dialog around context, which the page cannot see into', () => {
    const host = document.createElement('div')
    fixtureEl.append(host)
    const root = host.attachShadow({ mode: 'open' })
    root.innerHTML = '<dialog><button type="button">Close</button><div class="source"></div></dialog>'
    const dialog = root.querySelector('dialog')
    dialog.showModal()
    root.activeElement?.blur()

    announce('Saved', { context: root.querySelector('.source') })
    announce('Lost')
    vi.advanceTimersByTime(100)

    expect(messages(dialog)).toEqual(['Saved'])
    expect(messages(document.body)).toEqual(['Lost'])
  })

  it('should announce in the modal dialog in a shadow root that holds focus', () => {
    const host = document.createElement('div')
    fixtureEl.append(host)
    const root = host.attachShadow({ mode: 'open' })
    root.innerHTML = '<dialog><button type="button">Close</button></dialog>'
    const dialog = root.querySelector('dialog')
    dialog.showModal()
    root.querySelector('button').focus()

    announce('Saved')
    vi.advanceTimersByTime(100)

    expect(messages(dialog)).toEqual(['Saved'])
  })

  it('should hold a message while focus is in a dialog that is closing', () => {
    fixtureEl.innerHTML = '<dialog class="hiding"><button type="button">Close</button></dialog>'
    const dialog = fixtureEl.querySelector('dialog')
    dialog.show()
    dialog.querySelector('button').focus()

    announce('Saved')
    vi.advanceTimersByTime(100)

    expect(messages(document.body)).toEqual([])

    dialog.classList.remove('hiding')
    vi.advanceTimersByTime(500)

    expect(messages(document.body)).toEqual(['Saved'])
  })

  it('should hold a message while focus is in a shadow root inside a dialog that is closing', () => {
    fixtureEl.innerHTML = '<dialog class="hiding"><div></div></dialog>'
    const dialog = fixtureEl.querySelector('dialog')
    const root = dialog.querySelector('div').attachShadow({ mode: 'open' })
    root.innerHTML = '<button type="button">Inner</button>'
    dialog.show()
    root.querySelector('button').focus()

    announce('Saved')
    vi.advanceTimersByTime(100)

    expect(messages(document.body)).toEqual([])
  })

  it('should hold a message while focus is on an element slotted into a closing dialog inside a shadow root', () => {
    fixtureEl.innerHTML = '<div><button type="button">Slotted</button></div>'
    const host = fixtureEl.querySelector('div')
    const root = host.attachShadow({ mode: 'open' })
    root.innerHTML = '<dialog class="hiding"><slot></slot></dialog>'
    root.querySelector('dialog').show()
    host.querySelector('button').focus()

    announce('Saved')
    vi.advanceTimersByTime(100)

    expect(messages(document.body)).toEqual([])
  })

  it('should hold a message while focus is in a closing dialog inside a shadow root', () => {
    const host = document.createElement('div')
    fixtureEl.append(host)
    const root = host.attachShadow({ mode: 'open' })
    root.innerHTML = '<dialog class="hiding"><button type="button">Close</button></dialog>'
    const dialog = root.querySelector('dialog')
    dialog.show()
    root.querySelector('button').focus()

    announce('Saved')
    vi.advanceTimersByTime(100)

    expect(messages(document.body)).toEqual([])
  })

  it('should announce inside a shown element with aria-modal, which hides the page', () => {
    fixtureEl.innerHTML = '<div role="dialog" aria-modal="true"><button type="button">Next month</button></div>'
    const panel = fixtureEl.querySelector('[aria-modal]')

    panel.querySelector('button').focus()
    announce('September 2026')
    vi.advanceTimersByTime(100)

    expect(messages(panel)).toEqual(['September 2026'])
    expect(region(document.body)).toBeNull()
  })

  it('should announce on the page while an element with aria-modal is hidden', () => {
    fixtureEl.innerHTML = '<div role="dialog" aria-modal="true" hidden><button type="button">Next month</button></div><button type="button">Open</button>'
    const panel = fixtureEl.querySelector('[aria-modal]')

    announce('Saved', { context: panel.querySelector('button') })
    vi.advanceTimersByTime(100)

    expect(messages(document.body)).toEqual(['Saved'])
    expect(panel.querySelector('[data-coreui-live-announcer]')).toBeNull()
  })

  for (const [place, selector] of [['is', '[aria-modal]'], ['sits in an element that is', '#wrap']]) {
    it(`should announce on the page while an element with aria-modal ${place} inert, as a panel that closes`, () => {
      fixtureEl.innerHTML = '<div id="wrap"><div role="dialog" aria-modal="true"><button type="button">Next month</button></div></div>'
      fixtureEl.querySelector(selector).inert = true

      announce('Saved', { context: fixtureEl.querySelector('button') })
      vi.advanceTimersByTime(200)

      expect(messages(document.body)).toEqual(['Saved'])
    })
  }

  it('should announce on the page while a dialog is open without being modal', () => {
    fixtureEl.innerHTML = '<dialog><p>Details</p></dialog>'
    const dialog = fixtureEl.querySelector('dialog')

    dialog.show()
    announce('Saved')
    vi.advanceTimersByTime(100)

    expect(messages(document.body)).toEqual(['Saved'])
    expect(dialog.querySelector('[data-coreui-live-announcer]')).toBeNull()
  })

  it('should announce later only what still holds after 500 ms', () => {
    announceLater('No results')
    const cancelWaiting = announceLater('Not found')

    vi.advanceTimersByTime(499)
    cancelWaiting()

    expect(announcers()).toHaveSize(0)

    vi.advanceTimersByTime(101)

    expect(messages(document.body)).toEqual(['No results'])
  })

  it('should announce later in the modal dialog around context', () => {
    fixtureEl.innerHTML = '<div role="dialog" aria-modal="true"><button type="button">Pick</button></div><div role="dialog" aria-modal="true"><button type="button">Save</button></div>'
    const [first, second] = fixtureEl.querySelectorAll('[aria-modal]')

    announceLater('No results', { context: first.querySelector('button') })
    vi.advanceTimersByTime(600)

    expect(messages(first)).toEqual(['No results'])
    expect(region(second)).toBeNull()
  })

  it('should remove a message announced later when it is cancelled after it went out', () => {
    const cancel = announceLater('No results')

    vi.advanceTimersByTime(600)

    expect(messages(document.body)).toEqual(['No results'])

    cancel()

    expect(messages(document.body)).toEqual([])
  })
})
