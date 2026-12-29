import { vi } from 'vitest'
import {
  closeLayersIn, followTopModal, getLayerAnchorFor, getLayerFocusTargetFor, handleEscape, isComposingKey, isDialogEscape, isInDescendant, isInDescendantParts,
  onLayersChange, reanchorLayer, registerLayer, rememberFocusOrigin, returnFocus, settleClick, unregisterLayer
} from '../../../src/util/layers.js'
import { trackPress } from '../../../src/util/press.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

describe('layers', () => {
  let fixtureEl
  let calls

  const state = () => globalThis[Symbol.for('coreui.layers')]

  const getParentLayer = entry => state().stack.find(record => record.entry === entry)?.parent?.entry ?? null

  const layer = (name, { anchor, kind = 'popup', parts, refuses = [], tip = false } = {}) => {
    const entry = {
      open: true,
      anchor: () => anchor,
      escapeAnywhere: () => tip,
      closesOn: reason => !refuses.includes(reason) && !(tip && (reason === 'outside' || reason === 'sibling')),
      dismiss(reason) {
        calls.push({ name, reason })
        entry.open = false
        unregisterLayer(entry, reason)
      },
      isOpen: () => entry.open,
      kind,
      parts: () => parts
    }
    return entry
  }

  const el = selector => fixtureEl.querySelector(selector)

  const escape = (target, init = {}) => {
    const event = new KeyboardEvent('keydown', {
      bubbles: true, cancelable: true, composed: true, key: 'Escape', ...init
    })
    target.dispatchEvent(event)
    return event
  }

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  beforeEach(() => {
    calls = []
  })

  afterEach(() => {
    state()?.stack.splice(0)
    state()?.requested.clear()
    state()?.closed.splice(0)
    clearFixture()
  })

  it('should give a layer the deepest open layer holding its anchor as parent, and adopt children registered first', () => {
    fixtureEl.innerHTML = [
      '<div id="m"><button id="d-toggle"></button><div id="d-panel"><input id="l-field"></div></div>',
      '<div id="l-panel"></div>'
    ].join('')

    const l = layer('l', { anchor: el('#l-field'), parts: [el('#l-field'), el('#l-panel')] })
    const d = layer('d', { anchor: el('#d-toggle'), parts: [el('#d-toggle'), el('#d-panel')] })
    const m = layer('m', { kind: 'dialog', parts: [el('#m')] })
    registerLayer(l)
    registerLayer(d)
    registerLayer(m)

    expect(getParentLayer(l)).toBe(d)
    expect(getParentLayer(d)).toBe(m)
    expect(getParentLayer(m)).toBeNull()

    for (const entry of [l, d, m]) {
      unregisterLayer(entry)
    }

    registerLayer(m)
    registerLayer(d)
    registerLayer(l)

    expect(getParentLayer(l)).toBe(d)
    expect(calls).toEqual([])
  })

  it('should find the parent again and stack the layer above it when its anchor changes', () => {
    fixtureEl.innerHTML = '<button id="p-toggle"></button><div id="p-panel"><button id="inner"></button></div><button id="outer"></button><div id="tip"></div>'

    let anchor = el('#outer')
    const tip = layer('tip', { anchor: null, parts: [el('#tip')], tip: true })
    tip.anchor = () => anchor
    const popover = layer('p', { anchor: el('#p-toggle'), parts: [el('#p-toggle'), el('#p-panel')] })
    registerLayer(tip)
    registerLayer(popover)

    expect(getParentLayer(tip)).toBeNull()

    anchor = el('#inner')
    reanchorLayer(tip)

    expect(getParentLayer(tip)).toBe(popover)
    expect(state().stack.map(record => record.entry)).toEqual([popover, tip])

    anchor = el('#outer')
    reanchorLayer(tip)

    expect(getParentLayer(tip)).toBeNull()
  })

  it('should change nothing for a layer that is not open', () => {
    const tip = layer('tip', { anchor: null, parts: [] })

    reanchorLayer(tip)

    expect(state()?.stack ?? []).toEqual([])
  })

  it('should cross shadow roots when it looks for the parent', () => {
    fixtureEl.innerHTML = '<button id="d-toggle"></button><div id="d-panel"><div id="host"></div></div>'

    const shadow = el('#host').attachShadow({ mode: 'open' })
    shadow.innerHTML = '<input id="field">'
    const d = layer('d', { anchor: el('#d-toggle'), parts: [el('#d-toggle'), el('#d-panel')] })
    const l = layer('l', { anchor: shadow.querySelector('#field'), parts: [shadow.querySelector('#field')] })
    registerLayer(d)
    registerLayer(l)

    expect(getParentLayer(l)).toBe(d)
    expect(calls).toEqual([])
  })

  it('should ask open siblings to close when a layer opens, but not its ancestors, nor a layer that refuses', () => {
    fixtureEl.innerHTML = [
      '<button id="a"></button><div id="a-panel"><button id="c"></button></div>',
      '<button id="b"></button><div id="b-panel"></div>',
      '<button id="k"></button><div id="k-panel"></div>'
    ].join('')

    const a = layer('a', { anchor: el('#a'), parts: [el('#a'), el('#a-panel')] })
    const k = layer('k', { anchor: el('#k'), parts: [el('#k'), el('#k-panel')], refuses: ['sibling'] })
    const c = layer('c', { anchor: el('#c'), parts: [el('#c')] })
    const b = layer('b', { anchor: el('#b'), parts: [el('#b'), el('#b-panel')] })
    registerLayer(k)
    registerLayer(a)
    registerLayer(c)

    expect(calls).toEqual([])

    registerLayer(b)

    expect(calls.map(call => [call.name, call.reason])).toEqual([
      ['a', 'sibling'],
      ['c', 'parent']
    ])
    expect(k.open).toBeTrue()
  })

  it('should change nothing when a layer registers twice', () => {
    fixtureEl.innerHTML = '<button id="a"></button><button id="b"></button>'

    const a = layer('a', { anchor: el('#a'), parts: [el('#a')], refuses: ['sibling'] })
    const b = layer('b', { anchor: el('#b'), parts: [el('#b')] })
    registerLayer(a)
    registerLayer(b)
    registerLayer(a)

    expect(state().stack.map(record => record.entry)).toEqual([a, b])
    expect(calls).toEqual([])
  })

  it('should close the descendants first, deepest first and without the focus, and hand the focus back from a descendant', () => {
    fixtureEl.innerHTML = [
      '<button id="d"></button><div id="d-panel"><input id="l"></div>',
      '<div id="l-panel"><button id="p"></button></div>',
      '<div id="p-panel"><button id="day">1</button></div>'
    ].join('')

    const d = layer('d', { anchor: el('#d'), parts: [el('#d'), el('#d-panel')] })
    const l = layer('l', { anchor: el('#l'), parts: [el('#l'), el('#l-panel')] })
    const p = layer('p', { anchor: el('#p'), parts: [el('#p-panel')] })
    registerLayer(d)
    registerLayer(l)
    registerLayer(p)
    el('#day').focus()

    const result = unregisterLayer(d)

    expect(calls.map(call => [call.name, call.reason])).toEqual([
      ['p', 'parent'],
      ['l', 'parent']
    ])
    expect(result.returnFocus).toBeTrue()
    expect(state().stack).toEqual([])
  })

  it('should hand the focus back for a sibling only from inside, never for an outside click or a parent, nor when the focus is elsewhere', () => {
    fixtureEl.innerHTML = '<button id="d"></button><div id="d-panel"><button id="item"></button></div><input id="elsewhere">'

    const open = () => {
      const d = layer('d', { anchor: el('#d'), parts: [el('#d'), el('#d-panel')] })
      registerLayer(d)
      return d
    }

    el('#item').focus()

    for (const reason of ['outside', 'parent']) {
      expect(unregisterLayer(open(), reason).returnFocus).toBeFalse()
    }

    expect(unregisterLayer(open(), 'sibling').returnFocus).toBeTrue()
    expect(unregisterLayer(open(), 'escape').returnFocus).toBeTrue()

    el('#elsewhere').focus()

    expect(unregisterLayer(open()).returnFocus).toBeFalse()

    el('#elsewhere').blur()

    expect(unregisterLayer(open()).returnFocus).toBeTrue()
    expect(unregisterLayer(open(), 'sibling').returnFocus).toBeFalse()
  })

  it('should hand the focus back from a descendant that closed earlier in the same task, but not in a later one', async () => {
    fixtureEl.innerHTML = [
      '<button id="d"></button><div id="d-panel"><input id="l"></div>',
      '<div id="l-panel"><button id="day">1</button></div>'
    ].join('')

    const open = () => {
      const d = layer('d', { anchor: el('#d'), parts: [el('#d'), el('#d-panel')] })
      const l = layer('l', { anchor: el('#l'), parts: [el('#l'), el('#l-panel')] })
      registerLayer(d)
      registerLayer(l)
      el('#day').focus()
      expect(unregisterLayer(l, 'outside').returnFocus).toBeFalse()
      return d
    }

    expect(unregisterLayer(open()).returnFocus).toBeTrue()

    const d = open()
    await new Promise(resolve => {
      setTimeout(resolve)
    })

    expect(unregisterLayer(d).returnFocus).toBeFalse()
  })

  it('should take the reason of a close request from this task when the layer leaves without one, and not from an earlier task', async () => {
    fixtureEl.innerHTML = '<div id="d-panel"><button id="item"></button></div><button id="outside"></button>'

    const open = () => {
      const d = layer('d', { parts: [el('#d-panel')] })
      d.dismiss = () => {}
      registerLayer(d)
      return d
    }

    el('#item').focus()
    let d = open()
    el('#outside').click()

    expect(unregisterLayer(d).returnFocus).toBeFalse()

    d = open()
    el('#outside').click()
    await new Promise(resolve => {
      setTimeout(resolve)
    })

    expect(unregisterLayer(d).returnFocus).toBeTrue()
  })

  it('should move a descendant that stays open to the parent of the closing layer', () => {
    fixtureEl.innerHTML = '<div id="m"><button id="d"></button><div id="d-panel"><input id="l"></div></div>'

    const m = layer('m', { kind: 'dialog', parts: [el('#m')] })
    const d = layer('d', { anchor: el('#d'), parts: [el('#d'), el('#d-panel')] })
    const l = layer('l', { anchor: el('#l'), parts: [el('#l')], refuses: ['parent'] })
    registerLayer(m)
    registerLayer(d)
    registerLayer(l)
    unregisterLayer(d)

    expect(l.open).toBeTrue()
    expect(getParentLayer(l)).toBe(m)
  })

  it('should decide a click at once for a component that stops it, and leave alone a click the page stops before the document', () => {
    fixtureEl.innerHTML = '<div id="d-panel"></div><button id="own"></button><button id="page"></button>'

    const d = layer('d', { parts: [el('#d-panel')] })
    registerLayer(d)
    el('#page').addEventListener('click', event => event.stopPropagation())
    el('#page').click()

    expect(d.open).toBeTrue()

    el('#own').addEventListener('click', event => {
      settleClick(event)
      event.stopPropagation()
    })
    el('#own').click()

    expect(calls.map(call => [call.name, call.reason])).toEqual([['d', 'outside']])
  })

  it('should keep the layers open on a click the page stops on the document', () => {
    fixtureEl.innerHTML = '<div id="d-panel"></div><button id="outside"></button>'

    const stop = event => event.stopPropagation()
    const d = layer('d', { parts: [el('#d-panel')] })
    registerLayer(d)
    document.addEventListener('click', stop)
    el('#outside').click()
    document.removeEventListener('click', stop)

    expect(d.open).toBeTrue()
  })

  it('should leave a layer that opened during the press of the click, and close one open before the press', () => {
    fixtureEl.innerHTML = '<div id="a-panel"></div><div id="b-panel"></div><button id="opener"></button>'

    const a = layer('a', { parts: [el('#a-panel')], refuses: ['sibling'] })
    const b = layer('b', { parts: [el('#b-panel')] })
    registerLayer(a)
    el('#opener').addEventListener('pointerdown', () => registerLayer(b))
    el('#opener').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
    el('#opener').click()

    expect(calls.map(call => [call.name, call.reason])).toEqual([['a', 'outside']])
    expect(b.open).toBeTrue()
  })

  it('should leave the first layer of the page that opens during the press of the click', () => {
    fixtureEl.innerHTML = '<div id="d-panel"></div><button id="opener"></button>'

    const d = layer('d', { parts: [el('#d-panel')] })
    const opener = el('#opener')
    registerLayer(d)
    unregisterLayer(d)
    opener.addEventListener('pointerdown', () => {
      Object.assign(state(), { listening: false, pressed: null })
      registerLayer(d)
    })
    opener.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
    opener.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

    expect(d.open).toBeTrue()
  })

  it('should give the focus target of the deepest open layer holding an element, or its anchor', () => {
    fixtureEl.innerHTML = '<button id="d"></button><div id="d-panel"><input id="l"><input id="l-field"></div><div id="l-panel"><span id="in-l"></span></div>'

    const d = layer('d', { anchor: el('#d'), parts: [el('#d'), el('#d-panel')] })
    const l = layer('l', { anchor: el('#l'), parts: [el('#l'), el('#l-panel')] })
    l.focusTarget = () => el('#l-field')
    registerLayer(d)
    registerLayer(l)

    expect(getLayerFocusTargetFor(el('#in-l'))).toEqual(el('#l-field'))
    expect(getLayerFocusTargetFor(el('#d-panel'))).toEqual(el('#d'))
    expect(getLayerFocusTargetFor(document.body)).toBeNull()
  })

  it('should take off the stack a layer whose parts left the document', () => {
    fixtureEl.innerHTML = '<div id="d-panel"></div>'

    const d = layer('d', { parts: [el('#d-panel')] })
    registerLayer(d)
    el('#d-panel').remove()
    document.activeElement.blur()
    const event = escape(document.body)

    expect(event.defaultPrevented).toBeFalse()
    expect(calls).toEqual([])
    expect(state().stack).toEqual([])
  })

  it('should keep a layer whose parts are not rendered, and move the children of a dropped layer to its parent', () => {
    fixtureEl.innerHTML = [
      '<div id="g"><button id="p-anchor"></button></div>',
      '<div id="p-panel"><button id="c-anchor"></button></div>',
      '<div id="c-panel"></div><div id="e-panel"></div>'
    ].join('')

    const unrendered = layer('u', { parts: [null] })
    const g = layer('g', { parts: [el('#g')] })
    const p = layer('p', { anchor: el('#p-anchor'), parts: [el('#p-panel')] })
    const c = layer('c', { anchor: el('#c-anchor'), parts: [el('#c-panel')] })
    const e = layer('e', { parts: [el('#e-panel')] })
    e.closesSiblings = () => false
    unrendered.closesOn = () => false
    registerLayer(unrendered)
    registerLayer(g)
    registerLayer(p)
    registerLayer(c)
    el('#p-panel').remove()
    registerLayer(e)

    expect(state().stack.map(record => record.entry)).toEqual([unrendered, g, c, e])
    expect(getParentLayer(c)).toBe(g)
  })

  it('should drop a layer whose parts left the document when another one opens', () => {
    fixtureEl.innerHTML = '<div id="d-panel"></div><div id="e-panel"></div>'

    const d = layer('d', { parts: [el('#d-panel')] })
    const e = layer('e', { parts: [el('#e-panel')] })
    d.closesOn = () => false
    registerLayer(d)
    el('#d-panel').remove()
    registerLayer(e)

    expect(state().stack.map(record => record.entry)).toEqual([e])
  })

  it('should leave the open layers alone when a layer that does not close its siblings opens', () => {
    fixtureEl.innerHTML = '<div id="a-panel"></div><div id="b-panel"></div><div id="c-panel"></div>'

    const a = layer('a', { parts: [el('#a-panel')] })
    const b = layer('b', { parts: [el('#b-panel')] })
    b.closesSiblings = () => false
    registerLayer(a)
    registerLayer(b)

    expect(a.open).toBeTrue()

    registerLayer(layer('c', { parts: [el('#c-panel')] }))

    expect(calls.map(call => [call.name, call.reason])).toEqual([['a', 'sibling'], ['b', 'sibling']])
  })

  it('should close every layer a click lands outside of, from the top, and leave the ones it touched', () => {
    fixtureEl.innerHTML = [
      '<button id="d"></button><div id="d-panel"><input id="l"><span id="in-d"></span></div>',
      '<div id="l-panel"><button id="option"></button></div>',
      '<button id="outside"></button>'
    ].join('')

    const open = () => {
      const d = layer('d', { anchor: el('#d'), parts: [el('#d'), el('#d-panel')] })
      const l = layer('l', { anchor: el('#l'), parts: [el('#l'), el('#l-panel')] })
      registerLayer(d)
      registerLayer(l)
      calls = []
      return { d, l }
    }

    const layers = open()
    el('#option').click()

    expect(calls).toEqual([])

    el('#in-d').click()

    expect(calls.map(call => [call.name, call.reason])).toEqual([['l', 'outside']])
    expect(layers.d.open).toBeTrue()

    unregisterLayer(layers.d)
    open()
    el('#outside').click()

    expect(calls.map(call => [call.name, call.reason])).toEqual([['l', 'outside'], ['d', 'outside']])
  })

  it('should count a click in a child that closes during the click as a click inside the parent', () => {
    fixtureEl.innerHTML = '<button id="d"></button><div id="d-panel"><input id="l"></div><div id="l-panel"><button id="option"></button></div>'

    const d = layer('d', { anchor: el('#d'), parts: [el('#d'), el('#d-panel')] })
    const l = layer('l', { anchor: el('#l'), parts: [el('#l'), el('#l-panel')] })
    registerLayer(d)
    registerLayer(l)
    const option = el('#option')
    option.addEventListener('click', () => {
      l.open = false
      unregisterLayer(l)
      el('#l-panel').remove()
    })
    option.click()

    expect(d.open).toBeTrue()
    expect(calls).toEqual([])
  })

  it('should leave a layer that the click itself opened', () => {
    fixtureEl.innerHTML = '<button id="opener"></button><div id="panel"></div>'

    const opened = layer('opened', { anchor: el('#panel'), parts: [el('#panel')] })
    const opener = el('#opener')
    opener.addEventListener('click', () => registerLayer(opened))
    opener.click()

    expect(opened.open).toBeTrue()
    expect(calls).toEqual([])
  })

  it('should decide a click after the page control it landed on, so a control that toggles a layer closes it', () => {
    fixtureEl.innerHTML = '<button id="anchor"></button><div id="panel"></div><button id="toggle"></button>'

    const popup = layer('popup', { anchor: el('#anchor'), parts: [el('#anchor'), el('#panel')] })
    registerLayer(popup)
    el('#toggle').addEventListener('click', () => {
      if (popup.open) {
        popup.dismiss('page')
        return
      }

      popup.open = true
      registerLayer(popup)
    })
    el('#toggle').click()

    expect(popup.open).toBeFalse()
    expect(calls.map(call => [call.name, call.reason])).toEqual([['popup', 'page']])
  })

  it('should tell whether a click landed in a descendant', () => {
    fixtureEl.innerHTML = '<button id="d"></button><div id="d-panel"><input id="l"><span id="in-d"></span></div><div id="l-panel"></div>'

    const d = layer('d', { anchor: el('#d'), parts: [el('#d'), el('#d-panel')], refuses: ['outside'] })
    const l = layer('l', { anchor: el('#l'), parts: [el('#l'), el('#l-panel')], refuses: ['outside'] })
    registerLayer(d)
    registerLayer(l)
    const answers = []
    fixtureEl.addEventListener('click', event => answers.push(isInDescendantParts(event, d)))
    el('#l-panel').click()
    el('#in-d').click()

    expect(answers).toEqual([true, false])

    const keyup = new KeyboardEvent('keyup', { bubbles: true, key: 'Tab' })
    let answer = null
    el('#l-panel').addEventListener('keyup', event => {
      answer = isInDescendantParts(event, d)
    })
    el('#l-panel').dispatchEvent(keyup)

    expect(answer).toBeTrue()
  })

  it('should tell whether a node lies in an open descendant, however deep, and not in the layer itself', () => {
    fixtureEl.innerHTML = '<div id="d-panel"><input id="l"><span id="in-d"></span></div><div id="l-panel"><button id="s"></button></div><div id="s-panel"></div><button id="page"></button>'

    const d = layer('d', { parts: [el('#d-panel')] })
    const l = layer('l', { anchor: el('#l'), parts: [el('#l'), el('#l-panel')] })
    const s = layer('s', { anchor: el('#s'), parts: [el('#s'), el('#s-panel')] })

    expect(isInDescendant(el('#l-panel'), d)).toBeFalse()

    registerLayer(d)
    registerLayer(l)
    registerLayer(s)

    expect(isInDescendant(el('#l-panel'), d)).toBeTrue()
    expect(isInDescendant(el('#s-panel'), d)).toBeTrue()
    expect(isInDescendant(el('#in-d'), d)).toBeFalse()
    expect(isInDescendant(el('#page'), d)).toBeFalse()
    expect(isInDescendant(el('#d-panel'), l)).toBeFalse()
    expect(isInDescendant(null, d)).toBeFalse()

    unregisterLayer(s)

    expect(isInDescendant(el('#s-panel'), d)).toBeFalse()
  })

  it('should close the layer an Escape comes from and stop it, also when the layer refuses', () => {
    fixtureEl.innerHTML = '<div id="d-panel"><button id="item"></button></div><div id="k-panel"><button id="k-item"></button></div>'

    const d = layer('d', { parts: [el('#d-panel')] })
    const k = layer('k', { parts: [el('#k-panel')], refuses: ['escape', 'sibling'] })
    registerLayer(k)
    registerLayer(d)
    el('#d-panel').addEventListener('keydown', event => handleEscape(event, d))
    el('#k-panel').addEventListener('keydown', event => handleEscape(event, k))
    const reached = jasmine.createSpy('reached')
    fixtureEl.addEventListener('keydown', reached)

    const refused = escape(el('#k-item'))

    expect(refused.defaultPrevented).toBeTrue()
    expect(handleEscape(new KeyboardEvent('keydown', { key: 'Escape' }), k)).toBeTrue()
    expect(handleEscape(new KeyboardEvent('keydown', { key: 'Enter' }), k)).toBeFalse()
    expect(k.open).toBeTrue()

    const accepted = escape(el('#item'))

    expect(accepted.defaultPrevented).toBeTrue()
    expect(calls.map(call => [call.name, call.reason])).toEqual([['d', 'escape']])
    expect(reached).not.toHaveBeenCalled()
  })

  it('should let a handled Escape pass, and stop a repeated or composing one without closing', () => {
    fixtureEl.innerHTML = '<div id="d-panel"><input id="field"></div>'

    const d = layer('d', { parts: [el('#d-panel')] })
    registerLayer(d)
    el('#d-panel').addEventListener('keydown', event => handleEscape(event, d))
    const reached = jasmine.createSpy('reached')
    fixtureEl.addEventListener('keydown', reached)
    el('#field').addEventListener('keydown', event => {
      if (event.ctrlKey) {
        event.preventDefault()
      }
    })

    escape(el('#field'), { ctrlKey: true })

    expect(reached).toHaveBeenCalledTimes(1)

    const repeated = escape(el('#field'), { repeat: true })
    const composing = escape(el('#field'), { isComposing: true })

    expect(repeated.defaultPrevented).toBeTrue()
    expect(composing.defaultPrevented).toBeFalse()
    expect(reached).toHaveBeenCalledTimes(1)
    expect(d.open).toBeTrue()
  })

  it('should let an Escape from an open dialog the layer does not sit in pass to the dialog, and handle one from a dialog it sits in', () => {
    fixtureEl.innerHTML = '<div id="d-panel"><dialog id="m"><input id="field"></dialog></div><dialog id="n"><div id="e-panel"><input id="inner"></div></dialog>'

    const d = layer('d', { parts: [el('#d-panel')] })
    registerLayer(d)
    el('#m').showModal()
    el('#d-panel').addEventListener('keydown', event => handleEscape(event, d))
    el('#field').focus()
    const event = escape(el('#field'))

    expect(event.defaultPrevented).toBeFalse()
    expect(d.open).toBeTrue()

    el('#m').close()
    el('#n').show()
    const e = layer('e', { parts: [el('#e-panel')], refuses: ['sibling'] })
    registerLayer(e)
    el('#e-panel').addEventListener('keydown', event => handleEscape(event, e))
    el('#inner').focus()

    expect(escape(el('#inner')).defaultPrevented).toBeTrue()
    expect(e.open).toBeFalse()

    const anchored = layer('anchored', { anchor: el('#inner'), parts: [el('#d-panel')], refuses: ['sibling'] })
    registerLayer(anchored)
    el('#inner').addEventListener('keydown', event => handleEscape(event, anchored))

    expect(escape(el('#inner')).defaultPrevented).toBeTrue()
    expect(anchored.open).toBeFalse()
    el('#n').close()
  })

  it('should send an Escape with the focus on no element to the top layer, but not to a dialog, and not from a page field', () => {
    fixtureEl.innerHTML = '<div id="d-panel"></div><div id="m"></div><input id="search">'

    const d = layer('d', { parts: [el('#d-panel')], refuses: ['sibling'] })
    registerLayer(d)
    el('#search').focus()
    escape(el('#search'))

    expect(d.open).toBeTrue()

    el('#search').blur()
    const m = layer('m', { kind: 'dialog', parts: [el('#m')], refuses: ['sibling'] })
    registerLayer(m)
    escape(document.body)

    expect(d.open).toBeTrue()
    expect(m.open).toBeTrue()

    unregisterLayer(m)
    const event = escape(document.body)

    expect(event.defaultPrevented).toBeTrue()
    expect(d.open).toBeFalse()
  })

  it('should close the layers anchored inside an element that hides', () => {
    fixtureEl.innerHTML = '<div id="submenu"><input id="field"></div><button id="other"></button>'

    const inside = layer('inside', { anchor: el('#field'), parts: [el('#field')], refuses: ['sibling'] })
    const outside = layer('outside', { anchor: el('#other'), parts: [el('#other')], refuses: ['sibling'] })
    registerLayer(inside)
    registerLayer(outside)
    closeLayersIn(el('#submenu'))

    expect(calls.map(call => [call.name, call.reason])).toEqual([['inside', 'parent']])
    expect(outside.open).toBeTrue()
  })

  it('should give the anchor of the deepest open layer holding an element', () => {
    fixtureEl.innerHTML = '<button id="d"></button><div id="d-panel"><button id="item"></button><input id="l"></div><div id="l-panel"><button id="option"></button></div><button id="free"></button>'

    registerLayer(layer('d', { anchor: el('#d'), parts: [el('#d'), el('#d-panel')] }))
    registerLayer(layer('l', { anchor: el('#l'), parts: [el('#l'), el('#l-panel')] }))

    expect(getLayerAnchorFor(el('#item'))).toBe(el('#d'))
    expect(getLayerAnchorFor(el('#option'))).toBe(el('#l'))
    expect(getLayerAnchorFor(el('#free'))).toBeNull()
  })

  it('should ask a layer once per task even when several rules reach it', () => {
    fixtureEl.innerHTML = '<button id="a"></button><button id="b"></button><button id="outside"></button>'

    const a = layer('a', { anchor: el('#a'), parts: [el('#a')], refuses: ['sibling'] })
    a.dismiss = reason => {
      calls.push({ name: 'a', reason })
    }

    const b = layer('b', { anchor: el('#b'), parts: [el('#b')] })
    registerLayer(a)
    el('#outside').addEventListener('click', () => registerLayer(b))
    a.closesOn = () => true
    el('#outside').click()

    expect(calls.map(call => call.reason)).toEqual(['sibling'])
  })

  describe('tips', () => {
    it('should not make a layer the parent of a layer that shares its anchor', () => {
      fixtureEl.innerHTML = '<button id="toggle"></button><div id="panel"></div><div id="tip"></div>'

      const d = layer('d', { anchor: el('#toggle'), parts: [el('#toggle'), el('#panel')] })
      const t = layer('t', { anchor: el('#toggle'), parts: [el('#tip')], tip: true })
      registerLayer(d)
      registerLayer(t)

      expect(getParentLayer(t)).toBeNull()
      expect(getParentLayer(d)).toBeNull()
    })

    it('should not adopt a tip that shares its anchor when the tip opens first', () => {
      fixtureEl.innerHTML = '<button id="toggle"></button><div id="panel"></div><div id="tip"></div>'

      const t = layer('t', { anchor: el('#toggle'), parts: [el('#tip')], tip: true })
      const d = layer('d', { anchor: el('#toggle'), parts: [el('#toggle'), el('#panel')] })
      registerLayer(t)
      registerLayer(d)

      expect(getParentLayer(t)).toBeNull()

      unregisterLayer(d)

      expect(calls).toEqual([])
    })

    it('should not let two layers anchored in each other become each other\'s parent', () => {
      fixtureEl.innerHTML = [
        '<div id="a-panel"><button id="b-anchor"></button></div>',
        '<div id="b-panel"><button id="a-anchor"></button></div>'
      ].join('')

      const a = layer('a', { anchor: el('#a-anchor'), parts: [el('#a-anchor'), el('#a-panel')] })
      const b = layer('b', { anchor: el('#b-anchor'), parts: [el('#b-anchor'), el('#b-panel')] })
      registerLayer(a)
      registerLayer(b)

      expect(getParentLayer(b)).toBe(a)
      expect(getParentLayer(a)).toBeNull()
    })

    it('should report a focus inside the layer apart from a focus on no element', () => {
      fixtureEl.innerHTML = '<div id="panel"><input id="field"></div>'

      const p = layer('p', { anchor: null, parts: [el('#panel')] })
      registerLayer(p)
      el('#field').focus()

      expect(unregisterLayer(p)).toEqual({ focusInside: true, returnFocus: true })

      registerLayer(p)
      el('#field').blur()

      expect(unregisterLayer(p)).toEqual({ focusInside: false, returnFocus: true })
    })

    it('should send an Escape to a tip above the layer that holds the focus, and close nothing else', () => {
      fixtureEl.innerHTML = '<div id="m"><input id="field"><button id="trigger"></button></div><div id="tip"></div>'

      const m = layer('m', { kind: 'dialog', parts: [el('#m')] })
      const t = layer('t', { anchor: el('#trigger'), parts: [el('#tip')], tip: true })
      registerLayer(m)
      registerLayer(t)
      el('#field').focus()

      const event = escape(el('#field'))

      expect(calls).toEqual([{ name: 't', reason: 'escape' }])
      expect(event.defaultPrevented).toBeTrue()
    })

    it('should leave an Escape inside the tip to the tip\'s own listener', () => {
      fixtureEl.innerHTML = '<button id="trigger"></button><div id="tip"><button id="inside"></button></div>'

      const t = layer('t', { anchor: el('#trigger'), parts: [el('#tip')], tip: true })
      registerLayer(t)
      el('#inside').focus()

      const event = escape(el('#inside'))

      expect(calls).toEqual([])
      expect(event.defaultPrevented).toBeFalse()
    })

    it('should send an Escape with the focus on no element to the top layer when it is not the tip', () => {
      fixtureEl.innerHTML = '<button id="trigger"></button><div id="tip"></div><div id="panel"></div>'

      const t = layer('t', { anchor: el('#trigger'), parts: [el('#tip')], tip: true })
      const p = layer('p', { anchor: null, parts: [el('#panel')] })
      registerLayer(t)
      registerLayer(p)
      document.activeElement.blur()

      escape(document.body)

      expect(calls).toEqual([{ name: 'p', reason: 'escape' }])
    })

    it('should not send a repeated or composing Escape to a tip', () => {
      fixtureEl.innerHTML = '<input id="field"><button id="trigger"></button><div id="tip"></div>'

      const t = layer('t', { anchor: el('#trigger'), parts: [el('#tip')], tip: true })
      registerLayer(t)
      el('#field').focus()

      escape(el('#field'), { repeat: true })
      escape(el('#field'), { isComposing: true })
      escape(el('#field'), { keyCode: 229 })

      expect(calls).toEqual([])
    })

    it('should not send an Escape something already handled to a tip', () => {
      fixtureEl.innerHTML = '<input id="field"><button id="trigger"></button><div id="tip"></div>'

      const t = layer('t', { anchor: el('#trigger'), parts: [el('#tip')], tip: true })
      registerLayer(t)
      el('#field').focus()
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' })
      event.preventDefault()

      el('#field').dispatchEvent(event)

      expect(calls).toEqual([])
    })

    it('should send an Escape from a dialog that leaves the page interactive to a tip outside it', () => {
      fixtureEl.innerHTML = '<button id="trigger"></button><div id="tip"></div><dialog id="panel"><input id="field"></dialog>'

      const t = layer('t', { anchor: el('#trigger'), parts: [el('#tip')], tip: true })
      registerLayer(t)
      el('#panel').show()
      el('#field').focus()

      escape(el('#field'))
      el('#panel').close()

      expect(calls).toEqual([{ name: 't', reason: 'escape' }])
    })

    it('should leave an Escape from an open modal dialog the tip is not in to that dialog', () => {
      fixtureEl.innerHTML = '<button id="trigger"></button><div id="tip"></div><dialog id="modal"><input id="field"></dialog>'

      const t = layer('t', { anchor: el('#trigger'), parts: [el('#tip')], tip: true })
      registerLayer(t)
      el('#modal').showModal()
      el('#field').focus()

      escape(el('#field'))
      el('#modal').close()

      expect(calls).toEqual([])
    })

    it('should send an Escape from an open modal dialog to the tip in it when a tip outside opened later', () => {
      fixtureEl.innerHTML = '<dialog id="modal"><input id="field"><div id="inner-tip"></div></dialog><button id="trigger"></button><div id="tip"></div>'

      const inner = layer('inner', { anchor: el('#field'), parts: [el('#inner-tip')], tip: true })
      const outer = layer('outer', { anchor: el('#trigger'), parts: [el('#tip')], tip: true })
      el('#modal').showModal()
      registerLayer(inner)
      registerLayer(outer)
      el('#field').focus()

      escape(el('#field'))
      el('#modal').close()

      expect(calls).toEqual([{ name: 'inner', reason: 'escape' }])
    })

    it('should ask the layers anchored in a dialog that is not a layer to close when it closes', async () => {
      fixtureEl.innerHTML = '<dialog id="page"><button id="trigger"></button></dialog><div id="tip"></div>'

      const t = layer('t', { anchor: el('#trigger'), parts: [el('#tip')], tip: true })
      el('#page').showModal()
      registerLayer(t)
      const closed = new Promise(resolve => {
        el('#page').addEventListener('close', resolve, { once: true })
      })

      el('#page').close()
      await closed

      expect(calls).toEqual([{ name: 't', reason: 'parent' }])
    })

    it('should leave the layers alone when a dialog that is not a layer opens again before its close arrives', async () => {
      fixtureEl.innerHTML = '<dialog id="page"><button id="trigger"></button></dialog><div id="tip"></div>'

      const t = layer('t', { anchor: el('#trigger'), parts: [el('#tip')], tip: true })
      el('#page').showModal()
      const closed = new Promise(resolve => {
        el('#page').addEventListener('close', resolve, { once: true })
      })

      el('#page').close()
      el('#page').showModal()
      registerLayer(t)
      await closed
      el('#page').close()

      expect(calls).toEqual([])
    })

    it('should leave the layers in a dialog layer to that layer when its dialog closes', async () => {
      fixtureEl.innerHTML = '<dialog id="page"><button id="trigger"></button></dialog><div id="tip"></div>'

      const m = layer('m', { kind: 'dialog', parts: [el('#page')] })
      const t = {
        ...layer('t', { anchor: el('#trigger'), parts: [el('#tip')], tip: true }),
        dismiss(reason) {
          calls.push({ name: 't', reason })
        }
      }
      el('#page').showModal()
      registerLayer(m)
      registerLayer(t)
      const closed = new Promise(resolve => {
        el('#page').addEventListener('close', resolve, { once: true })
      })

      unregisterLayer(m)
      await new Promise(resolve => {
        setTimeout(resolve)
      })
      el('#page').close()
      await closed

      expect(calls).toEqual([{ name: 't', reason: 'parent' }])
    })

    it('should give an element in a tip the focus target of the layer the tip opens from', () => {
      fixtureEl.innerHTML = '<button id="toggle"></button><div id="panel"><button id="trigger"></button></div><div id="tip"><button id="inside"></button></div>'

      const d = layer('d', { anchor: el('#toggle'), parts: [el('#toggle'), el('#panel')] })
      const t = layer('t', { anchor: el('#trigger'), parts: [el('#tip')], tip: true })
      registerLayer(d)
      registerLayer(t)

      expect(getParentLayer(t)).toBe(d)
      expect(getLayerFocusTargetFor(el('#inside'))).toBe(el('#toggle'))
      expect(getLayerAnchorFor(el('#inside'))).toBe(el('#toggle'))
    })
  })

  describe('rememberFocusOrigin and returnFocus', () => {
    const mount = () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="open">Open</button>',
        '<input id="field">',
        '<dialog id="first"><button type="button" id="next">Next</button></dialog>',
        '<dialog id="second"><button type="button" id="done">Done</button></dialog>'
      ].join('')
      return ['#open', '#field', '#first', '#next', '#second'].map(selector => fixtureEl.querySelector(selector))
    }

    it('should give the focus back to where a chain of dialogs started', () => {
      const [open, , first, next, second] = mount()

      rememberFocusOrigin(first, open)
      first.show()
      rememberFocusOrigin(second, next)
      first.close()
      second.show()
      second.close()

      expect(returnFocus(second, true)).toBe(open)
      expect(document.activeElement).toBe(open)
    })

    it('should give the focus back inside a dialog that stays open under the one that closed', () => {
      const [open, , first, next, second] = mount()

      rememberFocusOrigin(first, open)
      first.showModal()
      rememberFocusOrigin(second, next)
      second.showModal()
      document.body.focus()
      second.close()
      document.activeElement.blur()

      expect(returnFocus(second, true)).toBe(next)
      first.close()
    })

    it('should leave the focus that moved out of the dialog where it is', () => {
      const [open, field, first] = mount()

      rememberFocusOrigin(first, open)
      first.show()
      field.focus()
      first.close()

      expect(returnFocus(first, true)).toBeUndefined()
      expect(document.activeElement).toBe(field)
    })

    it('should not give the focus back for a dialog the focus was not in when it started to close', () => {
      const [open, , first] = mount()

      rememberFocusOrigin(first, open)
      first.show()
      document.activeElement.blur()
      first.close()

      expect(returnFocus(first, false)).toBeUndefined()
      expect(document.activeElement).toBe(document.body)
    })

    it('should give the focus back for a non-modal dialog the last press started in', () => {
      const [open, , first] = mount()
      trackPress()

      rememberFocusOrigin(first, open)
      first.show()
      first.querySelector('button').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
      document.activeElement.blur()
      first.close()

      expect(returnFocus(first, false)).toBe(open)

      open.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
      first.show()
      document.activeElement.blur()
      first.close()

      expect(returnFocus(first, false)).toBeUndefined()
    })

    it('should take the element last pressed when the origin is the body', () => {
      const [open, , first] = mount()
      trackPress()

      open.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
      rememberFocusOrigin(first, document.body)
      first.show()
      first.close()

      expect(returnFocus(first, true)).toBe(open)
    })
  })

  describe('onLayersChange', () => {
    it('should call a listener at once when a layer comes off the stack and after the microtasks when one goes on', async () => {
      const listener = vi.fn()
      const stop = onLayersChange(listener)
      const entry = layer('a', { parts: [] })

      registerLayer(entry)
      expect(listener).not.toHaveBeenCalled()
      await Promise.resolve()
      expect(listener).toHaveBeenCalledTimes(1)

      unregisterLayer(entry)
      expect(listener).toHaveBeenCalledTimes(2)
      stop()
    })

    it('should stop calling a listener once it is removed', async () => {
      const listener = vi.fn()
      onLayersChange(listener)()

      registerLayer(layer('a', { parts: [] }))
      await Promise.resolve()

      expect(listener).not.toHaveBeenCalled()
    })

    it('should report a listener that throws and still call the others', () => {
      const error = new Error('listener')
      const reported = vi.fn(event => event.preventDefault())
      const listener = vi.fn()
      const stops = [onLayersChange(() => {
        throw error
      }), onLayersChange(listener)]
      window.addEventListener('error', reported)
      const entry = layer('a', { parts: [] })
      registerLayer(entry)

      expect(() => unregisterLayer(entry)).not.toThrow()
      expect(listener).toHaveBeenCalled()
      expect(reported.mock.calls[0][0].error).toBe(error)
      window.removeEventListener('error', reported)
      for (const stop of stops) {
        stop()
      }
    })
  })

  describe('followTopModal', () => {
    const modalLayer = dialog => layer('dialog', { kind: 'dialog', parts: [dialog] })

    afterEach(() => {
      for (const dialog of document.querySelectorAll('dialog[open]')) {
        dialog.close()
      }
    })

    it('should keep the element in its base as an open popover while no modal dialog is open', () => {
      fixtureEl.innerHTML = '<div id="base"><div id="mover" popover="manual"></div></div>'
      followTopModal(el('#mover'), el('#mover'), el('#base'))

      expect(el('#mover').parentNode).toBe(el('#base'))
      expect(el('#mover').matches(':popover-open')).toBeTrue()
      expect(el('#mover').hasAttribute('data-coreui-moving')).toBeFalse()
    })

    it('should move the element into the topmost open modal dialog and open the popover inside it again', () => {
      fixtureEl.innerHTML = '<div id="base"><div id="mover"><div id="popover" popover="manual"></div></div></div><dialog id="a"></dialog><dialog id="b"></dialog>'
      followTopModal(el('#mover'), el('#popover'), el('#base'))
      for (const id of ['#a', '#b']) {
        el(id).showModal()
        registerLayer(modalLayer(el(id)))
      }

      followTopModal(el('#mover'), el('#popover'), el('#base'))

      expect(el('#mover').parentNode).toBe(el('#b'))
      expect(el('#b').lastElementChild).toBe(el('#mover'))
      expect(el('#popover').matches(':popover-open')).toBeTrue()
    })

    it('should leave a dialog that is not modal out', () => {
      fixtureEl.innerHTML = '<div id="base"><div id="mover" popover="manual"></div></div><dialog id="a"></dialog>'
      el('#a').show()
      registerLayer(modalLayer(el('#a')))

      followTopModal(el('#mover'), el('#mover'), el('#base'))

      expect(el('#mover').parentNode).toBe(el('#base'))
    })

    it('should give the element the direction and theme of its base in a dialog and drop them at the base', () => {
      fixtureEl.innerHTML = '<div id="base" dir="rtl" data-coreui-theme="dark"><div id="mover" popover="manual"></div></div><dialog id="a" dir="ltr" data-coreui-theme="light"></dialog>'
      const entry = modalLayer(el('#a'))
      el('#a').showModal()
      registerLayer(entry)

      followTopModal(el('#mover'), el('#mover'), el('#base'))
      expect(el('#mover').getAttribute('dir')).toBe('rtl')
      expect(el('#mover').getAttribute('data-coreui-theme')).toBe('dark')

      el('#a').close()
      unregisterLayer(entry)
      followTopModal(el('#mover'), el('#mover'), el('#base'))
      expect(el('#mover').hasAttribute('dir')).toBeFalse()
      expect(el('#mover').hasAttribute('data-coreui-theme')).toBeFalse()
    })

    it('should give the element the light theme in a dialog when its base sets none and its color scheme is light', () => {
      fixtureEl.innerHTML = '<div id="base"><div id="mover" popover="manual"></div></div><dialog id="a" data-coreui-theme="dark"></dialog>'
      el('#a').showModal()
      registerLayer(modalLayer(el('#a')))

      followTopModal(el('#mover'), el('#mover'), el('#base'))

      expect(el('#mover').getAttribute('data-coreui-theme')).toBe(document.documentElement.getAttribute('data-coreui-theme') ?? 'light')
    })

    it('should take the dark theme in a dialog when the base sets none and its color scheme is dark', () => {
      fixtureEl.innerHTML = '<div id="base" style="color-scheme: dark"><div id="mover" popover="manual"></div></div><dialog id="a"></dialog>'
      el('#a').showModal()
      registerLayer(modalLayer(el('#a')))

      followTopModal(el('#mover'), el('#mover'), el('#base'))

      expect(el('#mover').getAttribute('data-coreui-theme')).toBe('dark')
    })

    it('should follow the system preference for a base whose color scheme is light dark', () => {
      fixtureEl.innerHTML = '<div id="base" style="color-scheme: light dark"><div id="mover" popover="manual"></div></div><dialog id="a"></dialog>'
      const entry = modalLayer(el('#a'))
      el('#a').showModal()
      registerLayer(entry)
      const preference = vi.spyOn(window, 'matchMedia')

      for (const dark of [true, false]) {
        preference.mockReturnValue({ matches: dark })
        el('#base').append(el('#mover'))
        followTopModal(el('#mover'), el('#mover'), el('#base'))

        expect(el('#mover').getAttribute('data-coreui-theme')).toBe(dark ? 'dark' : 'light')
      }

      preference.mockRestore()
    })

    it('should blur the focus inside the element before it moves', () => {
      fixtureEl.innerHTML = '<div id="base"><div id="mover" popover="manual"><button id="inside">Inside</button></div></div><dialog id="a"></dialog>'
      const entry = modalLayer(el('#a'))
      el('#a').showModal()
      registerLayer(entry)
      followTopModal(el('#mover'), el('#mover'), el('#base'))
      el('#inside').focus()
      const blurred = vi.spyOn(el('#inside'), 'blur')

      unregisterLayer(entry)
      followTopModal(el('#mover'), el('#mover'), el('#base'))

      expect(blurred).toHaveBeenCalled()
      expect(el('#mover').parentNode).toBe(el('#base'))
    })

    it('should mark a moved element for two frames', async () => {
      fixtureEl.innerHTML = '<div id="base"><div id="mover" popover="manual"></div></div><dialog id="a"></dialog>'
      el('#a').showModal()
      registerLayer(modalLayer(el('#a')))

      followTopModal(el('#mover'), el('#mover'), el('#base'))
      expect(el('#mover').hasAttribute('data-coreui-moving')).toBeTrue()
      await new Promise(resolve => {
        requestAnimationFrame(resolve)
      })
      expect(el('#mover').hasAttribute('data-coreui-moving')).toBeTrue()
      await new Promise(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      })
      expect(el('#mover').hasAttribute('data-coreui-moving')).toBeFalse()
    })

    it('should put a detached element back into its base', () => {
      fixtureEl.innerHTML = '<div id="base"></div>'
      const mover = document.createElement('div')
      mover.popover = 'manual'

      followTopModal(mover, mover, el('#base'))

      expect(mover.parentNode).toBe(el('#base'))
      expect(mover.matches(':popover-open')).toBeTrue()
    })
  })

  describe('isComposingKey', () => {
    it('should tell a press that belongs to an input method composition', () => {
      expect(isComposingKey(new KeyboardEvent('keydown', { key: 'Escape', isComposing: true }))).toBeTrue()
      expect(isComposingKey(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 229 }))).toBeTrue()
      expect(isComposingKey(new KeyboardEvent('keydown', { key: 'Escape' }))).toBeFalse()
    })
  })

  describe('isDialogEscape', () => {
    const decide = (target, dialog, init = {}, before = () => {}) => {
      let result
      const listener = event => {
        result = isDialogEscape(event, dialog)
      }

      dialog.addEventListener('keydown', listener)
      const event = new KeyboardEvent('keydown', {
        bubbles: true, cancelable: true, composed: true, key: 'Escape', ...init
      })
      before(event)
      target.dispatchEvent(event)
      dialog.removeEventListener('keydown', listener)
      return result
    }

    it('should give the dialog an Escape that nothing inside it acts on', () => {
      fixtureEl.innerHTML = '<dialog open><button type="button">Inside</button><input type="search"></dialog>'
      const dialog = fixtureEl.querySelector('dialog')

      expect(decide(dialog.querySelector('button'), dialog)).toBeTrue()
      expect(decide(dialog.querySelector('input'), dialog)).toBeTrue()
    })

    it('should leave another key, a handled Escape and one that ends a composition', () => {
      fixtureEl.innerHTML = '<dialog open><button type="button">Inside</button></dialog>'
      const dialog = fixtureEl.querySelector('dialog')
      const button = dialog.querySelector('button')

      expect(decide(button, dialog, { key: 'Enter' })).toBeFalse()
      expect(decide(button, dialog, {}, event => event.preventDefault())).toBeFalse()
      expect(decide(button, dialog, { isComposing: true })).toBeFalse()
    })

    it('should leave an Escape from another dialog inside, also across a shadow root', () => {
      fixtureEl.innerHTML = '<dialog open><dialog open><button type="button">Inner</button></dialog><div></div></dialog>'
      const dialog = fixtureEl.querySelector('dialog')
      const host = dialog.querySelector('div')
      host.attachShadow({ mode: 'open' }).innerHTML = '<dialog open><button type="button">Shadow</button></dialog>'

      expect(decide(dialog.querySelector('dialog button'), dialog)).toBeFalse()
      expect(decide(host.shadowRoot.querySelector('button'), dialog)).toBeFalse()
    })

    it('should give the dialog an Escape from outside every dialog that a framework hands to it', () => {
      fixtureEl.innerHTML = '<dialog open></dialog><div><button type="button">Portal</button></div>'
      const dialog = fixtureEl.querySelector('dialog')
      let result
      const listener = event => {
        result = isDialogEscape(event, dialog)
      }

      document.addEventListener('keydown', listener)
      fixtureEl.querySelector('div button').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }))
      document.removeEventListener('keydown', listener)

      expect(result).toBeTrue()
    })

    it('should leave an Escape that clears a search field or closes a popover inside', () => {
      fixtureEl.innerHTML = [
        '<dialog open><input type="search" value="abc">',
        '<div popover="manual" id="manual">Manual</div><div popover id="auto"><button type="button">In</button></div></dialog>'
      ].join('')
      const dialog = fixtureEl.querySelector('dialog')

      expect(decide(dialog.querySelector('input'), dialog)).toBeFalse()

      dialog.querySelector('#manual').showPopover()
      expect(decide(dialog, dialog)).toBeTrue()

      dialog.querySelector('#auto').showPopover()
      expect(decide(dialog.querySelector('#auto button'), dialog)).toBeFalse()
    })
  })
})
