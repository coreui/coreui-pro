/**
 * --------------------------------------------------------------------------
 * CoreUI list-box.ts
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import BaseComponent from './base-component.js'
import EventHandler from './dom/event-handler.js'
import SelectorEngine from './dom/selector-engine.js'
import { announce, announceLater } from './util/announce.js'
import { onDocumentReady } from './util/component-functions.js'
import { containsFocus } from './util/focus.js'
import { isComposingKey } from './util/layers.js'
import {
  createTypeaheadBuffer, endsEntryWait, type EntryRequest, findOpeningItem, isEntryWaiting, isShortcutPress, isTypingKey, keepsFocus, rangeBetween,
  scrollIntoContainer, type TypeaheadBuffer
} from './util/list-navigation.js'
import { getOptionValue, hasSameValues, normalizeSearchText } from './util/option-tree.js'
import { DefaultAllowlist, sanitizeByConfig, type SanitizerAllowList } from './util/sanitizer.js'
import {
  type CountLabel,
  createSelectionStore,
  fillSelection,
  getAriaPressed,
  getScopeSelectionState,
  getSelectionLimit,
  getSelectionState,
  isSelectionLimitReached,
  resolveCountLabel,
  type SelectionMode,
  type SelectionState,
  type SelectionStore,
  toSelectionValues
} from './util/selection-state.js'
import {
  defineJQueryPlugin, getElement, getNextActiveElement, getUID, writeAttribute
} from './util/index.js'

/**
 * Constants
 */

const NAME = 'list-box'
const DATA_KEY = 'coreui.list-box'
const EVENT_KEY = `.${DATA_KEY}`
const DATA_API_KEY = '.data-api'

const ARROW_UP_KEY = 'ArrowUp'
const ARROW_DOWN_KEY = 'ArrowDown'
const HOME_KEY = 'Home'
const END_KEY = 'End'
const ENTER_KEY = 'Enter'
const SPACE_KEY = ' '
const A_KEY = 'a'

const EVENT_ACTION = 'action'
const EVENT_ACTIVATE = 'activate'
const EVENT_CHANGE = 'change'
const EVENT_DESELECT = 'deselect'
const EVENT_DESELECTED = 'deselected'
const EVENT_SEARCH = 'search'
const EVENT_SELECT = 'select'
const EVENT_SELECTED = 'selected'
const EVENT_SELECTION_LIMIT = 'selectionLimit'

const EVENT_CLICK = 'click'
const EVENT_FOCUSIN = 'focusin'
const EVENT_FOCUSOUT = 'focusout'
const EVENT_INPUT = 'input'
const EVENT_KEYDOWN = 'keydown'
const EVENT_MOUSEDOWN = 'mousedown'
const EVENT_POINTERDOWN = 'pointerdown'

const CLASS_NAME_ACTIVE = 'active'
const CLASS_NAME_CHECK = 'check'
const CLASS_NAME_DISABLED = 'disabled'
const CLASS_NAME_FORM_CONTROL = 'form-control'
const CLASS_NAME_HEADER = 'list-box-header'
const CLASS_NAME_INDETERMINATE = 'indeterminate'
const CLASS_NAME_EMPTY = 'list-box-empty'
const CLASS_NAME_LOADING = 'loading'
const CLASS_NAME_LOADING_REGION = 'list-box-loading'
const CLASS_NAME_OPTION = 'list-box-option'
const CLASS_NAME_OPTION_DESCRIPTION = 'list-box-option-description'
const CLASS_NAME_OPTION_INDICATOR = 'list-box-option-indicator'
const CLASS_NAME_OPTION_LABEL = 'list-box-option-label'
const CLASS_NAME_OPTIONS = 'list-box-options'
const CLASS_NAME_SEARCH = 'list-box-search'
const CLASS_NAME_SECTION = 'list-box-section'
const CLASS_NAME_SECTION_LABEL = 'list-box-section-label'
const CLASS_NAME_SUBTITLE = 'list-box-subtitle'
const CLASS_NAME_SELECTED = 'selected'

const SELECTOR_DATA_LIST_BOX = '[data-coreui-list-box]'
const SELECTOR_COUNTER = '[data-coreui-list-box-counter]'
const SELECTOR_HEADER = '.list-box-header'
const SELECTOR_OPTION = '.list-box-option'
const SELECTOR_OPTION_INDICATOR = '.list-box-option-indicator'
const SELECTOR_OPTION_LABEL = '.list-box-option-label'
const SELECTOR_OPTIONS = '.list-box-options'
const SELECTOR_POPUP = '.popup'
const SELECTOR_SEARCH = '[data-coreui-list-box-search]'
const SELECTOR_SECTION = '.list-box-section'
const SELECTOR_SECTION_LABEL = '.list-box-section-label'
const SELECTOR_SECTION_TOGGLE = '[data-coreui-section-toggle]'
const SELECTOR_SELECT_ALL = '[data-coreui-select-all]'
const SELECTOR_TEXT_ENTRY = 'input, select, textarea, [contenteditable=""], [contenteditable="true"]'

const ATTRIBUTE_INDICATOR = 'data-coreui-indicator'
const ATTRIBUTE_SECTION_TOGGLE = 'data-coreui-section-toggle'

const INDICATOR_CHECKBOX = 'checkbox'

const SEARCH_EXTERNAL = 'external'

const SELECTION_MODE_MULTIPLE = 'multiple'
const SELECTION_MODE_NONE = 'none'
const SELECTION_MODE_SINGLE = 'single'

type ListBoxOption = {
  value: string
  label?: string
  description?: string
  disabled?: boolean
  selected?: boolean
}

type ListBoxGroup = {
  label: string
  options: ListBoxOption[]
  disabled?: boolean
}

type ListBoxEntry = ListBoxOption | ListBoxGroup

type ListBoxConfig = {
  activeDescendant: string | Element | null
  allowList: SanitizerAllowList
  ariaSearchLabel: string
  counter: boolean
  disabled: boolean
  emptyLabel: string
  html: boolean
  indicator: string
  loading: boolean
  loadingLabel: string
  options: ListBoxEntry[] | null
  sanitize: boolean
  sanitizeFn: ((unsafeHtml: string) => string) | null
  search: boolean | string
  searchNormalize: boolean
  searchPlaceholder: string
  sectionsSelectable: boolean
  selected: string | string[] | null
  selectedLabel: CountLabel
  selectionLimit: number | null
  selectionMode: string
  total: number | null
  typeahead: boolean
}

const Default: ListBoxConfig = {
  activeDescendant: null,
  allowList: DefaultAllowlist,
  ariaSearchLabel: 'Search options',
  counter: false,
  disabled: false,
  emptyLabel: 'No results found',
  html: false,
  indicator: 'none',
  loading: false,
  loadingLabel: 'Loading…',
  options: null,
  sanitize: true,
  sanitizeFn: null,
  search: false,
  searchNormalize: false,
  searchPlaceholder: 'Search',
  sectionsSelectable: false,
  selected: null,
  selectedLabel: (count: number, total: number) => `${count}/${total} selected`,
  selectionLimit: null,
  selectionMode: SELECTION_MODE_SINGLE,
  total: null,
  typeahead: true
}

const DefaultType: Record<string, string> = {
  activeDescendant: '(string|element|null)',
  allowList: 'object',
  ariaSearchLabel: 'string',
  counter: 'boolean',
  disabled: 'boolean',
  emptyLabel: 'string',
  html: 'boolean',
  indicator: 'string',
  loading: 'boolean',
  loadingLabel: 'string',
  options: '(array|null)',
  sanitize: 'boolean',
  sanitizeFn: '(null|function)',
  search: '(boolean|string)',
  searchNormalize: 'boolean',
  searchPlaceholder: 'string',
  sectionsSelectable: 'boolean',
  selected: '(string|array|null)',
  selectedLabel: '(string|function)',
  selectionLimit: '(null|number)',
  selectionMode: 'string',
  total: '(number|null)',
  typeahead: 'boolean'
}

/**
 * Class definition
 */

class ListBox extends BaseComponent {
  protected declare _active: string | null
  protected declare _anchor: string | null
  protected declare _range: Set<string>
  protected declare _rangeEnd: string | null
  protected declare _rangeSelection: Set<string>
  protected declare _cancelMessage: (() => void) | null
  protected declare _counter: HTMLElement | null
  protected declare _createdNodes: HTMLElement[]
  protected declare _disabledSections: WeakSet<HTMLElement>
  protected declare _empty: HTMLElement | null
  protected declare _entry: EntryRequest | null
  protected declare _entryQueued: boolean
  protected declare _entryWaited: boolean
  protected declare _field: HTMLElement | null
  protected declare _entries: ListBoxEntry[] | null
  protected declare _focused: boolean
  protected declare _inPanel: boolean
  protected declare _limited: string | null
  protected declare _hostListNodes: ChildNode[] | null
  protected declare _list: HTMLElement
  protected declare _loadingRegion: HTMLElement
  protected declare _message: string
  protected declare _query: string | null
  protected declare _searchField: HTMLInputElement | null
  protected declare _selectAll: HTMLButtonElement | null
  protected declare _store: SelectionStore
  protected declare _typeaheadBuffer: TypeaheadBuffer

  constructor(element?: string | Element | null, config?: Partial<ListBoxConfig> | null, store?: SelectionStore) {
    super(element, config)

    this._active = null
    this._setAnchor(null)
    this._cancelMessage = null
    this._createdNodes = []
    this._disabledSections = new WeakSet()
    this._entry = null
    this._entryQueued = false
    this._entryWaited = false
    this._field = getElement(this._config.activeDescendant)
    this._entries = this._config.options === null ? null : this._normalizeOptions(this._config.options)
    this._focused = false
    this._inPanel = Boolean(store)
    this._limited = null
    this._hostListNodes = null
    this._list = this._resolveList()
    this._message = ''
    this._counter = this._resolveCounter()
    this._loadingRegion = this._createLoadingRegion()
    this._empty = this._createEmpty()
    this._query = null
    this._searchField = this._resolveSearch()
    this._selectAll = SelectorEngine.findOne(SELECTOR_SELECT_ALL, this._element) as HTMLButtonElement | null
    this._store = store ?? createSelectionStore(next => this._fit(next))
    this._typeaheadBuffer = createTypeaheadBuffer()

    this._render()

    this._store.commit([...this._store.values(), ...this._initialSelection()])

    this._addEventListeners()
    this.update()
  }

  // Getters
  static override get Default(): typeof Default {
    return Default
  }

  static override get DefaultType(): typeof DefaultType {
    return DefaultType
  }

  static override get NAME(): string {
    return NAME
  }

  // Public
  select(value: string): void {
    this._limited = null

    if (this._selectValue(value) && this._element) {
      this._setAnchor(value)
      this._triggerChange()
    }

    this._reportLimit()
  }

  deselect(value: string): void {
    if (this._deselectValue(value) && this._element) {
      this._triggerChange()
    }
  }

  toggle(value: string): void {
    if (this._store.has(value)) {
      this.deselect(value)
      return
    }

    this.select(value)
  }

  selectAll(values?: string[]): void {
    if (!this._isMultiple()) {
      return
    }

    this._setAnchor(this._active)
    this._changeValues(values ?? this._optionValues(this._navigableOptions()))
  }

  clear(): void {
    this._changeValues([], this.getSelectedValues())
  }

  getSelectedValues(): string[] {
    return this._store.values()
  }

  setOptions(items: ListBoxEntry[]): void {
    this._typeCheckConfig({ options: items }, { options: DefaultType.options })

    const previous = this.getSelectedValues()

    this._entries = this._normalizeOptions(items)
    this._render()

    const marked = this._flatOptions().filter(item => item.selected).map(item => item.value)
    const { refused, values: filled } = fillSelection(previous, marked, this._selectionLimit())

    this._setAnchor(null)

    this._store.commit(filled)
    this.update()

    if (!hasSameValues(new Set(previous), new Set(this._store.values()))) {
      this._triggerChange()
    }

    if (!this._config) {
      return
    }

    this._limited = refused
    this._reportLimit()
  }

  getOptions(): ListBoxEntry[] {
    return this._entries ?? []
  }

  setTotal(total: number | null): void {
    this._typeCheckConfig({ total }, { total: DefaultType.total })
    this._config.total = total
    this._updateCounter()
  }

  setLoading(loading: boolean): void {
    this._config.loading = loading
    this.update()
  }

  filter(query: string | null): void {
    const previous = this._query ?? ''

    this._query = query === null ? null : normalizeSearchText(query, this._config.searchNormalize)

    if (this._query === null) {
      for (const element of [...this._allOptions(), ...SelectorEngine.find(SELECTOR_SECTION, this._list)]) {
        element.removeAttribute('hidden')
      }
    }

    this.update()

    if (!this._inPanel && (this._query ?? '') !== previous) {
      this._list.scrollTop = 0

      if (this._field || this._focused) {
        this._revealActive()
      }
    }
  }

  setActive(value: string | null): void {
    this._setActive(value, false)
    this._setAnchor(null)
  }

  getActive(): string | null {
    return this._active
  }

  next(): void {
    this._move(true)
  }

  prev(): void {
    this._move(false)
  }

  first(): void {
    this._moveToEdge(0)
  }

  last(): void {
    this._moveToEdge(-1)
  }

  focusActive(): void {
    const option = this._rovingStop()

    if (option) {
      this._setActive(this._optionValue(option), false)
      option.focus({ preventScroll: !this._isPlaced() })
    }
  }

  update(): void {
    this._list.setAttribute('role', 'listbox')

    this._decorateSearch()
    this._filter()
    this._updateListAttributes()

    for (const section of SelectorEngine.find(SELECTOR_SECTION, this._list)) {
      section.setAttribute('role', 'group')

      this._decorateSection(section)
    }

    if (!this._activeOption()) {
      this._active = null
    }

    this._updateOptions()
    this._syncAnnouncement()
    this._updateSections()
    this._updateSelectAll()
    this._updateCounter()
    this._updateActiveDescendant()

    if (this._entry && !this._entryQueued) {
      this._entryQueued = true
      queueMicrotask(() => {
        this._entryQueued = false
        this._enterWhenListed()
      })
    }
  }

  override dispose(): void {
    this._typeaheadBuffer.clear()

    for (const label of SelectorEngine.find(SELECTOR_SECTION_TOGGLE, this._list)) {
      if (this._disabledSections.has(label)) {
        label.removeAttribute('aria-disabled')
      }
    }

    this._element.removeAttribute(ATTRIBUTE_INDICATOR)
    this._element.classList.remove(CLASS_NAME_LOADING)
    this._cancelMessage?.()

    if (this._hostListNodes) {
      this._list.replaceChildren(...this._hostListNodes)
    }

    for (const node of this._createdNodes) {
      node.remove()
    }

    if (this._config.indicator === INDICATOR_CHECKBOX) {
      for (const indicator of SelectorEngine.find(SELECTOR_OPTION_INDICATOR, this._element)) {
        indicator.remove()
      }
    }

    EventHandler.off(this._list, EVENT_KEY)

    if (this._field) {
      EventHandler.off(this._field, EVENT_KEY)
      this._field.removeAttribute('aria-activedescendant')
      this._field.removeAttribute('aria-controls')
    }

    super.dispose()
  }

  // Private
  _updateListAttributes(): void {
    if (this._config.indicator === INDICATOR_CHECKBOX) {
      this._element.setAttribute(ATTRIBUTE_INDICATOR, INDICATOR_CHECKBOX)
    }

    writeAttribute(this._list, 'aria-multiselectable', this._isMultiple() ? 'true' : null)
    writeAttribute(this._list, 'aria-disabled', this._config.disabled ? 'true' : null)
    writeAttribute(this._list, 'aria-busy', this._config.loading ? 'true' : null)

    if (this._field && this._field !== this._list) {
      this._list.tabIndex = -1
    }

    this._element.classList.toggle(CLASS_NAME_LOADING, this._config.loading)

    this._loadingRegion.hidden = !this._config.loading
  }

  _syncAnnouncement(): void {
    const { loading, loadingLabel } = this._config
    const announces = this._element.isConnected && (loading || (this._inPanel && !this._element.closest('[inert]')))
    const text = loading ? loadingLabel : this._emptyText()
    const message = announces ? text : ''

    if (message === this._message) {
      return
    }

    this._cancelMessage?.()
    this._message = message
    this._cancelMessage = message ? (loading ? announce : announceLater)(message, { context: this._element }) : null
  }

  _emptyText(): string {
    return this._config.loading || this._navigableOptions().length > 0 ? '' : this._config.emptyLabel
  }

  _createEmpty(): HTMLElement | null {
    if (!this._config.emptyLabel) {
      return null
    }

    const empty = document.createElement('div')
    empty.className = CLASS_NAME_EMPTY

    if (!this._inPanel) {
      empty.setAttribute('role', 'status')
    }

    this._loadingRegion.after(empty)
    this._createdNodes.push(empty)

    return empty
  }

  _createLoadingRegion(): HTMLElement {
    const region = document.createElement('div')
    const spinner = document.createElement('span')

    region.className = CLASS_NAME_LOADING_REGION
    spinner.className = 'spinner-border spinner-sm'
    spinner.setAttribute('aria-hidden', 'true')
    region.append(spinner, this._config.loadingLabel)

    if (this._list !== this._element) {
      this._list.after(region)
    }

    this._createdNodes.push(region)

    return region
  }

  _updateOptions(): void {
    const roving = this._rovingStop()

    for (const option of this._allOptions()) {
      option.setAttribute('role', 'option')

      if (this._field && !option.id) {
        option.id = getUID(`${NAME}-option-`)
      }

      const selected = this._store.has(this._optionValue(option))

      this._decorateOption(option)

      writeAttribute(option, 'aria-selected', this._config.selectionMode === SELECTION_MODE_NONE ? null : String(selected))

      option.classList.toggle(CLASS_NAME_SELECTED, selected)
      this._markPosition(option, roving)
    }

    const emptyText = this._emptyText()

    if (this._empty && this._empty.textContent !== emptyText) {
      this._empty.textContent = emptyText
    }
  }

  _resolveCounter(): HTMLElement | null {
    const existing = SelectorEngine.findOne(SELECTOR_COUNTER, this._element) as HTMLElement | null

    if (existing || !this._config.counter) {
      return existing
    }

    const counter = document.createElement('div')

    counter.classList.add(CLASS_NAME_SUBTITLE)
    counter.setAttribute('data-coreui-list-box-counter', '')
    this._resolveHeader().append(counter)
    this._createdNodes.push(counter)

    return counter
  }

  _resolveHeader(): HTMLElement {
    const existing = SelectorEngine.findOne(SELECTOR_HEADER, this._element) as HTMLElement | null

    if (existing) {
      return existing
    }

    const header = document.createElement('div')

    header.classList.add(CLASS_NAME_HEADER)
    this._element.prepend(header)
    this._createdNodes.push(header)

    return header
  }

  _updateCounter(): void {
    if (!this._counter) {
      return
    }

    const navigable = this._navigableOptions()
    const count = navigable.filter(option => this._store.has(this._optionValue(option))).length

    this._counter.textContent = resolveCountLabel(this._config.selectedLabel, count, this._config.total ?? navigable.length)
  }

  _resolveSearch(): HTMLInputElement | null {
    const existing = SelectorEngine.findOne(SELECTOR_SEARCH, this._element) as HTMLInputElement | null

    if (existing || !this._config.search) {
      return existing
    }

    const search = document.createElement('input')

    search.type = 'search'
    search.className = `${CLASS_NAME_FORM_CONTROL} ${CLASS_NAME_SEARCH}`
    search.setAttribute('data-coreui-list-box-search', '')
    this._list.before(search)
    this._createdNodes.push(search)

    return search
  }

  _decorateSearch(): void {
    if (!this._searchField) {
      return
    }

    this._list.id ||= getUID(`${NAME}-options-`)

    if (!this._searchField.placeholder) {
      this._searchField.placeholder = this._config.searchPlaceholder
    }

    if (!this._searchField.hasAttribute('aria-label')) {
      this._searchField.setAttribute('aria-label', this._config.ariaSearchLabel)
    }

    this._searchField.setAttribute('aria-controls', this._list.id)
    this._searchField.disabled = this._config.disabled
  }

  _filter(): void {
    if (this._query === null && (!this._searchField || this._config.search === SEARCH_EXTERNAL)) {
      return
    }

    const query = this._query ?? normalizeSearchText(this._searchField!.value, this._config.searchNormalize)

    for (const option of this._allOptions()) {
      option.toggleAttribute('hidden', query !== '' && !normalizeSearchText(this._optionText(option), this._config.searchNormalize).includes(query))
    }

    for (const section of SelectorEngine.find(SELECTOR_SECTION, this._list)) {
      section.toggleAttribute('hidden', SelectorEngine.find(SELECTOR_OPTION, section).every(option => option.hasAttribute('hidden')))
    }
  }

  override _configAfterMerge(config: any): any {
    config.selected = toSelectionValues(config.selected, SELECTION_MODE_MULTIPLE).map(String)

    return super._configAfterMerge(config)
  }

  _initialSelection(): string[] {
    const marked = this._flatOptions().filter(item => item.selected).map(item => item.value)

    return [...this._config.selected, ...marked]
  }

  _normalizeOptions(items: ListBoxEntry[]): ListBoxEntry[] {
    return (items ?? []).map(entry => (Array.isArray((entry as ListBoxGroup).options) ? this._normalizeGroup(entry as ListBoxGroup) : this._normalizeOption(entry as ListBoxOption)))
  }

  _normalizeGroup(group: ListBoxGroup): ListBoxGroup {
    return {
      label: String(group.label ?? ''),
      options: group.options.map(item => this._normalizeOption(item)),
      ...(group.disabled && { disabled: true })
    }
  }

  _normalizeOption(item: ListBoxOption): ListBoxOption {
    const value = getOptionValue(item)
    const normalized: ListBoxOption = { value, label: String(item.label ?? value) }

    if (item.description !== undefined) {
      normalized.description = String(item.description)
    }

    if (item.disabled) {
      normalized.disabled = true
    }

    if (item.selected) {
      normalized.selected = true
    }

    return normalized
  }

  _flatOptions(): ListBoxOption[] {
    return (this._entries ?? []).flatMap(entry => (Array.isArray((entry as ListBoxGroup).options) ? (entry as ListBoxGroup).options : [entry as ListBoxOption]))
  }

  _resolveList(): HTMLElement {
    const list = SelectorEngine.findOne(SELECTOR_OPTIONS, this._element) as HTMLElement | null

    if (list) {
      return list
    }

    if (this._entries === null) {
      return this._element
    }

    const created = document.createElement('div')
    created.classList.add(CLASS_NAME_OPTIONS)
    this._element.append(created)
    this._createdNodes.push(created)

    return created
  }

  _render(): void {
    if (this._entries === null) {
      return
    }

    if (this._hostListNodes === null && !this._createdNodes.includes(this._list)) {
      this._hostListNodes = [...this._list.childNodes]
    }

    this._list.replaceChildren(...this._entries.map(entry => (Array.isArray((entry as ListBoxGroup).options) ? this._renderSection(entry as ListBoxGroup) : this._renderOption(entry as ListBoxOption))))
  }

  _renderSection(group: ListBoxGroup): HTMLElement {
    const section = document.createElement('div')
    const label = document.createElement('div')

    label.classList.add(CLASS_NAME_SECTION_LABEL)
    label.id = getUID(`${NAME}-section-`)
    this._setContent(label, group.label)

    section.classList.add(CLASS_NAME_SECTION)
    section.setAttribute('role', 'group')
    section.setAttribute('aria-labelledby', label.id)
    section.append(label, ...group.options.map(item => this._renderOption(group.disabled ? { ...item, disabled: true } : item)))

    return section
  }

  _renderOption(item: ListBoxOption): HTMLElement {
    const option = document.createElement('div')

    option.classList.add(CLASS_NAME_OPTION)
    option.dataset.coreuiValue = item.value

    if (item.disabled) {
      option.classList.add(CLASS_NAME_DISABLED)
      option.setAttribute('aria-disabled', 'true')
    }

    if (item.description === undefined) {
      this._setContent(option, item.label!)
      return option
    }

    const label = document.createElement('span')
    const description = document.createElement('span')

    label.classList.add(CLASS_NAME_OPTION_LABEL)
    this._setContent(label, item.label!)

    description.classList.add(CLASS_NAME_OPTION_DESCRIPTION)
    this._setContent(description, item.description)

    option.append(label, description)

    return option
  }

  _setContent(target: HTMLElement, content: string): void {
    if (this._config.html) {
      target.innerHTML = sanitizeByConfig(content, this._config)
      return
    }

    target.textContent = content
  }

  _allOptions(): HTMLElement[] {
    return SelectorEngine.find(SELECTOR_OPTION, this._list)
  }

  _rovingStop(): HTMLElement | null {
    const items = this._navigable()

    return this._field ? null : (this._activeOption() ?? this._firstSelected(items) ?? items[0] ?? null)
  }

  _setAnchor(value: string | null): void {
    this._anchor = value
    this._range = new Set()
    this._rangeEnd = value
    this._rangeSelection = new Set()
  }

  _navigableOptions(root: HTMLElement = this._list): HTMLElement[] {
    return SelectorEngine.find(SELECTOR_OPTION, root).filter(option => !this._isHidden(option) && !this._isDisabled(option))
  }

  _requestEntry(request: EntryRequest | null): void {
    this._entry = request
    this._entryWaited = false
    this._enterWhenListed()
  }

  _restart(active: string | null = null): void {
    this._requestEntry(null)
    this._setActive(active, false)
    this._list.scrollTop = 0
  }

  _isEntryPending(): boolean {
    return this._entry !== null
  }

  _enterWhenListed(): void {
    const request = this._entry

    if (!request) {
      return
    }

    const items = this._navigable()
    const listed = this._store.size() === 0 || items.some(item => this._store.has(this._optionValue(item)))

    if (isEntryWaiting(request, items.length, this._config.loading, listed)) {
      this._entryWaited = true
      return
    }

    const option = this._findEntryTarget(request) ?? (this._field ? undefined : items[0])
    const focus = !this._entryWaited || !keepsFocus(this._list)

    this._entry = null
    this._entryWaited = false

    if (option) {
      this._setActive(this._optionValue(option), focus)
    }
  }

  _findEntryTarget({ key, last, preferSelected }: EntryRequest): HTMLElement | undefined {
    const items = this._navigable()

    const selected = this._firstSelected(items)

    if (key) {
      return findOpeningItem(items, items.indexOf(selected!), key, item => this._isSectionToggle(item) ? '' : this._optionText(item))
    }

    return this._activeOption() ?? (last ? items.at(-1) : (preferSelected ? selected : undefined))
  }

  _firstSelected(items: HTMLElement[]): HTMLElement | undefined {
    return items.find(item => this._store.has(this._optionValue(item)))
  }

  _navigable(): HTMLElement[] {
    if (!this._sectionsSelectable()) {
      return this._navigableOptions()
    }

    return SelectorEngine.find(`${SELECTOR_OPTION}, ${SELECTOR_SECTION_TOGGLE}`, this._list)
      .filter(element => !this._isHidden(element) && !this._isDisabled(element))
  }

  _isMultiple(): boolean {
    return this._config.selectionMode === SELECTION_MODE_MULTIPLE
  }

  _sectionsSelectable(): boolean {
    return this._config.sectionsSelectable && this._isMultiple()
  }

  _isSectionToggle(element: HTMLElement): boolean {
    return element.hasAttribute(ATTRIBUTE_SECTION_TOGGLE)
  }

  _decorateSection(section: HTMLElement): void {
    const label = SelectorEngine.findOne(SELECTOR_SECTION_LABEL, section) as HTMLElement | null

    if (!label || !this._sectionsSelectable()) {
      return
    }

    label.id ||= getUID(`${NAME}-section-`)

    label.setAttribute(ATTRIBUTE_SECTION_TOGGLE, '')
    label.setAttribute('role', 'button')
    label.dataset.coreuiValue = label.id
    this._decorateOption(label)

    if (this._navigableOptions(section).length > 0) {
      if (this._disabledSections.delete(label)) {
        label.removeAttribute('aria-disabled')
      }
    } else if (!label.hasAttribute('aria-disabled')) {
      label.setAttribute('aria-disabled', 'true')
      this._disabledSections.add(label)
    }
  }

  _updateSections(): void {
    if (!this._sectionsSelectable()) {
      return
    }

    const roving = this._rovingStop()

    for (const label of SelectorEngine.find(SELECTOR_SECTION_TOGGLE, this._list)) {
      const section = label.closest(SELECTOR_SECTION) as HTMLElement
      const options = this._navigableOptions(section)
      const shown = SelectorEngine.find(SELECTOR_OPTION, section).filter(option => !this._isHidden(option))
      const state = options.length > 0 ?
        this._scopeState(options) :
        getSelectionState(shown.filter(option => this._store.has(this._optionValue(option))).length, shown.length)

      this._showSelectionState(label, state)
      this._markPosition(label, roving)
    }
  }

  _markPosition(item: HTMLElement, roving: HTMLElement | null): void {
    const active = this._optionValue(item) === this._active
    const paired = Boolean(this._field)

    item.classList.toggle(CLASS_NAME_ACTIVE, active && (paired || this._focused))

    if (paired && !item.matches('a[href]')) {
      item.removeAttribute('tabindex')
      return
    }

    item.setAttribute('tabindex', item === roving ? '0' : '-1')
  }

  _toggleSection(label: HTMLElement): void {
    if (this._sectionsSelectable()) {
      this._toggleScope(this._navigableOptions(label.closest(SELECTOR_SECTION) as HTMLElement))
    }
  }

  _isHidden(option: HTMLElement): boolean {
    return option.closest('[hidden]') !== null
  }

  _isDisabled(option: HTMLElement): boolean {
    return option.classList.contains(CLASS_NAME_DISABLED) || option.getAttribute('aria-disabled') === 'true'
  }

  _isLink(option: HTMLElement): boolean {
    return option.tagName === 'A' && option.hasAttribute('href')
  }

  _fieldTakesText(): boolean {
    return this._field instanceof HTMLInputElement || this._field instanceof HTMLTextAreaElement ||
      Boolean(this._field?.isContentEditable)
  }

  _pressKeepsField(event: MouseEvent): boolean {
    const target = event.target as Element

    return Boolean(this._field) && !this._field!.contains(target) && !target.closest(SELECTOR_TEXT_ENTRY)
  }

  _optionValue(option: HTMLElement): string {
    return option.dataset.coreuiValue ?? option.textContent?.trim() ?? ''
  }

  _optionValues(options: HTMLElement[]): string[] {
    return options.map(option => this._optionValue(option))
  }

  _optionText(option: HTMLElement): string {
    const label = SelectorEngine.findOne(SELECTOR_OPTION_LABEL, option)
    return (label ?? option).textContent?.trim().toLowerCase() ?? ''
  }

  _findOption(value: string): HTMLElement | undefined {
    return this._allOptions().find(option => this._optionValue(option) === value)
  }

  _revealActive(): void {
    scrollIntoContainer(this._list, this._activeOption())
  }

  _isPlaced(): boolean {
    return this._list.closest<HTMLElement>(SELECTOR_POPUP)?.style.top !== ''
  }

  _activeOption(): HTMLElement | null {
    return this._active === null ? null : (this._navigable().find(element => this._optionValue(element) === this._active) ?? null)
  }

  _decorateOption(option: HTMLElement): void {
    if (this._config.indicator !== INDICATOR_CHECKBOX) {
      return
    }

    if (SelectorEngine.findOne(SELECTOR_OPTION_INDICATOR, option)) {
      return
    }

    const indicator = document.createElement('span')
    indicator.classList.add(CLASS_NAME_CHECK, CLASS_NAME_OPTION_INDICATOR)
    indicator.setAttribute('aria-hidden', 'true')
    option.prepend(indicator)
  }

  _reportLimit(): void {
    if (this._limited === null) {
      return
    }

    const value = this._limited
    this._limited = null

    EventHandler.trigger(this._element, this.constructor.eventName(EVENT_SELECTION_LIMIT), {
      limit: this._config.selectionLimit,
      value
    })
  }

  _fit(next: string[]): string[] {
    return toSelectionValues(next, this._config.selectionMode as SelectionMode)
  }

  _selectionLimit(): number | null {
    return getSelectionLimit(this._isMultiple(), this._config.selectionLimit)
  }

  _scopeState(options: HTMLElement[]): SelectionState {
    const selected = options.filter(option => this._store.has(this._optionValue(option))).length

    return getScopeSelectionState(selected, options.length, this._store.size(), this._selectionLimit())
  }

  _showSelectionState(element: HTMLElement, state: SelectionState): void {
    element.setAttribute('aria-pressed', getAriaPressed(state))
    element.classList.toggle(CLASS_NAME_SELECTED, state === 'all')
    element.classList.toggle(CLASS_NAME_INDETERMINATE, state === 'some')
  }

  _updateSelectAll(): void {
    if (!this._selectAll) {
      return
    }

    this._list.id ||= getUID(`${NAME}-options-`)

    this._selectAll.setAttribute('aria-controls', this._list.id)
    this._selectAll.disabled = this._config.disabled || !this._isMultiple()

    this._decorateOption(this._selectAll)
    this._showSelectionState(this._selectAll, this._scopeState(this._navigableOptions()))
  }

  _toggleScope(options: HTMLElement[]): void {
    const values = this._optionValues(options)

    if (this._scopeState(options) !== 'all') {
      this.selectAll(values)
      return
    }

    this._changeValues([], values)
  }

  _changeValues(selected: string[], deselected: string[] = []): void {
    this._limited = null

    const changed = [
      ...deselected.filter(value => this._element && this._deselectValue(value, false)),
      ...selected.filter(value => this._element && this._selectValue(value, false))
    ]

    if (this._element && changed.length > 0) {
      this.update()
      this._triggerChange()
    }

    this._reportLimit()
  }

  _selectValue(value: string, update = true): boolean {
    if (this._config.disabled || this._config.selectionMode === SELECTION_MODE_NONE) {
      return false
    }

    const option = this._findOption(value)

    if (!option || this._isDisabled(option) || this._store.has(value)) {
      return false
    }

    if (isSelectionLimitReached(this._store.size(), this._selectionLimit())) {
      this._limited ??= value
      return false
    }

    if (EventHandler.trigger(this._element, this.constructor.eventName(EVENT_SELECT), { value }).defaultPrevented || !this._element) {
      return false
    }

    if (this._config.selectionMode === SELECTION_MODE_SINGLE) {
      const previous = this.getSelectedValues()

      for (const selected of previous) {
        this._removeSelection(selected)
      }

      if (!this._element) {
        return false
      }
    }

    this._commitSelection([...this._store.values(), value], update)

    if (!this._store.has(value)) {
      return false
    }

    EventHandler.trigger(this._element, this.constructor.eventName(EVENT_SELECTED), { value })

    return true
  }

  _deselectValue(value: string, update = true): boolean {
    if (this._config.disabled || !this._store.has(value)) {
      return false
    }

    if (EventHandler.trigger(this._element, this.constructor.eventName(EVENT_DESELECT), { value }).defaultPrevented || !this._element) {
      return false
    }

    this._removeSelection(value, update)

    return true
  }

  _removeSelection(value: string, update = true): void {
    this._commitSelection(this._store.values().filter(selected => selected !== value), update)
    EventHandler.trigger(this._element, this.constructor.eventName(EVENT_DESELECTED), { value })
  }

  _extendSelection(value: string, step = false): void {
    const values = this._optionValues(this._navigable())

    if (!values.includes(this._anchor!)) {
      this._setAnchor(value)
    }

    if (!hasSameValues(this._rangeSelection, new Set(this._store.values()))) {
      this._range = new Set()
    }

    const range = rangeBetween(values, values.indexOf(this._anchor!), values.indexOf(value))
    const left = values.filter(entry => this._range.has(entry) && !range.includes(entry))

    this._range = new Set([...this._range, ...range])
    this._rangeEnd = value
    this._changeValues(step ? [value] : range, left)
    this._rangeSelection = new Set(this._store?.values())
  }

  _triggerChange(): void {
    EventHandler.trigger(this._element, this.constructor.eventName(EVENT_CHANGE), { value: this.getSelectedValues() })
  }

  _setActive(value: string | null, focus: boolean): void {
    if (value === this._active) {
      this._updateActiveDescendant()
      return
    }

    this._active = value
    this.update()

    const option = this._activeOption()

    if (option) {
      if (this._isPlaced()) {
        option.scrollIntoView({ block: 'nearest' })
      }

      if (focus && !this._field) {
        option.focus({ preventScroll: true })
      }

      EventHandler.trigger(this._element, this.constructor.eventName(EVENT_ACTIVATE), { value })
    }
  }

  _updateActiveDescendant(): void {
    if (!this._field) {
      return
    }

    this._list.id ||= getUID(`${NAME}-options-`)

    const listed = this._list.isConnected

    writeAttribute(this._field, 'aria-controls', listed ? this._list.id : null)
    writeAttribute(this._field, 'aria-activedescendant', (listed && this._activeOption()?.id) || null)
  }

  _move(forward: boolean): void {
    const current = this._activeOption()

    if (!current) {
      this._moveToEdge(forward ? 0 : -1)
      return
    }

    this._setActive(this._optionValue(getNextActiveElement(this._navigable(), current, forward, false)), true)
  }

  _moveToEdge(index: number): void {
    const option = this._navigable().at(index)

    if (option) {
      this._setActive(this._optionValue(option), true)
    }
  }

  _activate(option: HTMLElement): void {
    const value = this._optionValue(option)

    if (this._isSectionToggle(option)) {
      this._toggleSection(option)
      return
    }

    EventHandler.trigger(this._element, this.constructor.eventName(EVENT_ACTION), { value, relatedTarget: option })

    if (!this._element) {
      return
    }

    if (this._isMultiple()) {
      this.toggle(value)
    } else if (this._config.selectionMode === SELECTION_MODE_SINGLE) {
      this.select(value)
    }
  }

  _commitSelection(values: string[], update = true): void {
    this._store.commit(values)

    if (update) {
      this.update()
    }
  }

  _seedTypeahead(key: string): void {
    this._typeaheadBuffer.seed(key)
  }

  _typeahead(key: string): boolean {
    if (!this._config.typeahead) {
      return false
    }

    const items = this._navigable()
    const current = items.findIndex(item => this._optionValue(item) === this._active)
    const match = this._typeaheadBuffer.search(key, items, current, item => this._isSectionToggle(item) ? '' : this._optionText(item))

    if (match) {
      this._setAnchor(this._optionValue(match))
      this._setActive(this._anchor, true)
    }

    return Boolean(match)
  }

  _addEventListeners(): void {
    EventHandler.on(this._element, this.constructor.eventName(EVENT_CLICK), SELECTOR_OPTION, (event: any) => this._handleClick(event))
    EventHandler.on(this._element, this.constructor.eventName(EVENT_CLICK), SELECTOR_SELECT_ALL, () => {
      if (!this._config.disabled) {
        this._toggleScope(this._navigableOptions())
      }
    })
    EventHandler.on(this._element, this.constructor.eventName(EVENT_MOUSEDOWN), (event: any) => {
      if (this._pressKeepsField(event)) {
        event.preventDefault()
      }
    })
    EventHandler.on(this._element, this.constructor.eventName(EVENT_POINTERDOWN), (event: any) => {
      if (event.button === 0 && event.pointerType === 'mouse' && this._pressKeepsField(event) && !containsFocus(this._field)) {
        this._field!.focus({ preventScroll: true })
      }
    })
    EventHandler.on(this._list, this.constructor.eventName(EVENT_FOCUSIN), () => {
      this._focused = true
      this.update()
    })
    EventHandler.on(this._list, this.constructor.eventName(EVENT_FOCUSOUT), (event: any) => {
      if (!this._list.contains(event.relatedTarget as Node)) {
        this._focused = false
        this.update()
      }
    })
    EventHandler.on(this._element, this.constructor.eventName(EVENT_INPUT), SELECTOR_SEARCH, (event: any) => {
      this._restart(this._field ? null : this._active)
      this.update()

      if (this._config.search === SEARCH_EXTERNAL) {
        EventHandler.trigger(this._element, this.constructor.eventName(EVENT_SEARCH), {
          query: (event.target as HTMLInputElement).value
        })
      }
    })
    EventHandler.on(this._element, this.constructor.eventName(EVENT_KEYDOWN), SELECTOR_SEARCH, (event: any) => {
      if (event.key === ENTER_KEY) {
        event.preventDefault()
      }
    })
    EventHandler.on(this._element, this.constructor.eventName(EVENT_CLICK), SELECTOR_SECTION_TOGGLE, (event: any) => {
      if (!this._config.disabled) {
        this._setActive(this._optionValue(event.delegateTarget), !this._field)
        this._toggleSection(event.delegateTarget)
      }
    })
    EventHandler.on(this._element, this.constructor.eventName(EVENT_FOCUSIN), `${SELECTOR_OPTION}, ${SELECTOR_SECTION_TOGGLE}`, (event: any) => {
      if (!this._config.disabled && !this._field) {
        this._setActive(this._optionValue(event.delegateTarget), false)
      }
    })

    const target = this._field ?? this._list
    EventHandler.on(target, this.constructor.eventName(EVENT_KEYDOWN), (event: any) => this._handleKeydown(event))

    if (this._field) {
      EventHandler.on(this._field, this.constructor.eventName(EVENT_FOCUSIN), () => this._updateActiveDescendant())
    }
  }

  _handleClick(event: any): void {
    const option = event.delegateTarget as HTMLElement

    this._requestEntry(null)

    if (this._config.disabled) {
      return
    }

    if (this._isDisabled(option)) {
      event.preventDefault()
      return
    }

    const value = this._optionValue(option)

    this._setActive(value, !this._field)

    if (event.shiftKey && this._isMultiple()) {
      event.preventDefault()
      this._extendSelection(value)
      return
    }

    this._setAnchor(value)

    if ((event.ctrlKey || event.metaKey) && this._isMultiple()) {
      this.toggle(value)
      return
    }

    this._activate(option)
  }

  _handleKeydown(event: any): void {
    if (this._config.disabled || isComposingKey(event) || (this._field && (!this._list.isConnected || this._list.closest('[inert]')))) {
      return
    }

    if (endsEntryWait(event, this._fieldTakesText(), this._navigable().length)) {
      this._requestEntry(null)
    }

    const { key } = event

    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === A_KEY) {
      if (this._isMultiple() && !this._fieldTakesText()) {
        event.preventDefault()
        this.selectAll()
      }

      return
    }

    if (key === ARROW_UP_KEY || key === ARROW_DOWN_KEY) {
      event.preventDefault()
      this._typeaheadBuffer.clear()
      this._navigate(() => this._move(key === ARROW_DOWN_KEY), event.shiftKey, true)
      return
    }

    if (key === HOME_KEY || key === END_KEY) {
      if (this._fieldTakesText()) {
        return
      }

      event.preventDefault()
      this._typeaheadBuffer.clear()
      this._navigate(() => this._moveToEdge(key === HOME_KEY ? 0 : -1), event.shiftKey)
      return
    }

    if (key === SPACE_KEY || key === ENTER_KEY) {
      if (key === SPACE_KEY && this._fieldTakesText()) {
        return
      }

      if (key === SPACE_KEY && !isShortcutPress(event) && this._typeahead(key)) {
        event.preventDefault()
        return
      }

      this._handleActivationKey(event, key === ENTER_KEY)
      return
    }

    if (!this._fieldTakesText() && isTypingKey(event)) {
      this._typeahead(key)
    }
  }

  _navigate(move: () => void, extend: boolean, step = false): void {
    if (this._active !== this._rangeEnd) {
      this._setAnchor(this._active)
    }

    move()

    if (extend && this._isMultiple() && this._active !== null) {
      this._extendSelection(this._active, step)
      return
    }

    this._setAnchor(this._active)
  }

  _handleActivationKey(event: any, isEnter: boolean): void {
    const option = this._activeOption()

    if (!option) {
      return
    }

    if (isEnter && this._isLink(option)) {
      if (this._field) {
        option.click()
      }

      return
    }

    event.preventDefault()

    if (!isEnter && this._config.selectionMode === SELECTION_MODE_NONE) {
      return
    }

    this._setAnchor(this._active)
    this._activate(option)
  }
}

/**
 * Data API implementation
 */

onDocumentReady(document, `DOMContentLoaded${EVENT_KEY}${DATA_API_KEY}`, () => {
  for (const element of SelectorEngine.find(SELECTOR_DATA_LIST_BOX)) {
    ListBox.getOrCreateInstance(element)
  }
})

/**
 * jQuery
 */

defineJQueryPlugin(ListBox)

export default ListBox
export type {
  ListBoxConfig,
  ListBoxEntry,
  ListBoxGroup,
  ListBoxOption
}
