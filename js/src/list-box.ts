/**
 * --------------------------------------------------------------------------
 * CoreUI list-box.ts
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import BaseComponent from './base-component.js'
import EventHandler from './dom/event-handler.js'
import SelectorEngine from './dom/selector-engine.js'
import { announce } from './util/announce.js'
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
  defineJQueryPlugin, getElement, getNextActiveElement, getUID, jQueryDispatch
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
  resetSelectionOnOptionsChange: boolean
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
  resetSelectionOnOptionsChange: false,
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
  resetSelectionOnOptionsChange: 'boolean',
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
  protected declare _limited: string | null
  protected declare _hostListNodes: ChildNode[] | null
  protected declare _list: HTMLElement
  protected declare _loadingAnnouncement: (() => void) | null
  protected declare _loadingRegion: HTMLElement
  protected declare _query: string | null
  protected declare _searchField: HTMLInputElement | null
  protected declare _selectAll: HTMLButtonElement | null
  protected declare _store: SelectionStore
  protected declare _typeaheadBuffer: TypeaheadBuffer

  constructor(element?: string | Element | null, config?: Partial<ListBoxConfig> | null, store?: SelectionStore) {
    super(element, config)

    this._active = null
    this._anchor = null
    this._createdNodes = []
    this._disabledSections = new WeakSet()
    this._entry = null
    this._entryQueued = false
    this._entryWaited = false
    this._field = getElement(this._config.activeDescendant)
    this._entries = this._config.options === null ? null : this._normalizeOptions(this._config.options)
    this._focused = false
    this._limited = null
    this._hostListNodes = null
    this._list = this._resolveList()
    this._loadingAnnouncement = null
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
      this._anchor = value
      this._triggerChange()
    }

    this._reportLimit()
  }

  deselect(value: string): void {
    if (this._deselectValue(value)) {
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
    if (this._config.selectionMode !== SELECTION_MODE_MULTIPLE) {
      return
    }

    const scope = values ?? this._navigableOptions().map(option => this._optionValue(option))
    let changed = false

    this._limited = null

    for (const value of scope) {
      changed = this._selectValue(value) || changed
    }

    if (changed) {
      this._triggerChange()
    }

    this._reportLimit()
  }

  clear(): void {
    const values = this.getSelectedValues()
    let changed = false

    for (const value of values) {
      changed = this._deselectValue(value) || changed
    }

    if (changed) {
      this._triggerChange()
    }
  }

  getSelectedValues(): string[] {
    return this._store.values()
  }

  setOptions(items: ListBoxEntry[]): void {
    this._typeCheckConfig({ options: items }, { options: DefaultType.options })

    const previous = this.getSelectedValues()
    const previousValues = new Set(this._allOptions().map(option => this._optionValue(option)))

    this._entries = this._normalizeOptions(items)
    this._render()

    const values = new Set(this._allOptions().map(option => this._optionValue(option)))
    const reset = this._config.resetSelectionOnOptionsChange && !hasSameValues(values, previousValues)
    const marked = this._flatOptions().filter(item => item.selected).map(item => item.value)
    const { refused, values: filled } = fillSelection(reset ? [] : previous, marked, this._selectionLimit())

    this._anchor = null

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
    this._query = query === null ? null : normalizeSearchText(query, this._config.searchNormalize)

    if (this._query === null) {
      for (const element of [...this._allOptions(), ...SelectorEngine.find(SELECTOR_SECTION, this._list)]) {
        element.removeAttribute('hidden')
      }
    }

    this.update()
  }

  setActive(value: string | null): void {
    this._setActive(value, false)
    this._anchor = null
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
    if (this._field) {
      return
    }

    const option = this._activeOption() ?? this._navigable()[0]

    if (option) {
      this._setActive(this._optionValue(option), false)
      option.focus()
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

    if (this._active !== null && !this._navigable().some(element => this._optionValue(element) === this._active)) {
      this._active = null
    }

    this._updateOptions()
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
    this._loadingAnnouncement?.()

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

    if (this._config.selectionMode === SELECTION_MODE_MULTIPLE) {
      this._list.setAttribute('aria-multiselectable', 'true')
    } else {
      this._list.removeAttribute('aria-multiselectable')
    }

    if (this._config.disabled) {
      this._list.setAttribute('aria-disabled', 'true')
    } else {
      this._list.removeAttribute('aria-disabled')
    }

    if (this._field && this._field !== this._list) {
      this._list.tabIndex = -1
    }

    this._element.classList.toggle(CLASS_NAME_LOADING, this._config.loading)

    if (this._config.loading) {
      this._list.setAttribute('aria-busy', 'true')
    } else {
      this._list.removeAttribute('aria-busy')
    }

    this._loadingRegion.hidden = !this._config.loading
    this._syncLoadingAnnouncement()
  }

  _syncLoadingAnnouncement(): void {
    const loading = this._config.loading && this._element.isConnected

    if (loading === Boolean(this._loadingAnnouncement)) {
      return
    }

    this._loadingAnnouncement?.()
    this._loadingAnnouncement = loading ? announce(this._config.loadingLabel, { context: this._element }) : null
  }

  _createEmpty(): HTMLElement | null {
    if (!this._config.emptyLabel) {
      return null
    }

    const empty = document.createElement('div')
    empty.className = CLASS_NAME_EMPTY
    empty.setAttribute('role', 'status')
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

      const value = this._optionValue(option)

      this._decorateOption(option)

      if (this._config.selectionMode === SELECTION_MODE_NONE) {
        option.removeAttribute('aria-selected')
      } else {
        option.setAttribute('aria-selected', String(this._store.has(value)))
      }

      option.classList.toggle(CLASS_NAME_SELECTED, this._store.has(value))
      option.classList.toggle(CLASS_NAME_ACTIVE, value === this._active && (this._focused || Boolean(this._field)))

      if (this._field) {
        option.removeAttribute('tabindex')
        continue
      }

      option.setAttribute('tabindex', value === this._active || option === roving ? '0' : '-1')
    }

    const emptyText = this._config.loading || this._navigableOptions().length > 0 ? '' : this._config.emptyLabel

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

    if (!this._list.id) {
      this._list.id = getUID(`${NAME}-options-`)
    }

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

  _initialSelection(): string[] {
    const { selected } = this._config
    const configured = toSelectionValues(selected, SELECTION_MODE_MULTIPLE)
    const marked = this._flatOptions().filter(item => item.selected).map(item => item.value)

    return toSelectionValues([...new Set([...configured, ...marked])], this._config.selectionMode as SelectionMode)
  }

  _normalizeOptions(items: ListBoxEntry[]): ListBoxEntry[] {
    return (Array.isArray(items) ? items : [])
      .filter(entry => entry !== null && typeof entry === 'object')
      .map(entry => (Array.isArray((entry as ListBoxGroup).options) ? this._normalizeGroup(entry as ListBoxGroup) : this._normalizeOption(entry as ListBoxOption)))
  }

  _normalizeGroup(group: ListBoxGroup): ListBoxGroup {
    return {
      label: String(group.label ?? ''),
      options: group.options.filter(item => item !== null && typeof item === 'object').map(item => this._normalizeOption(item)),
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
      this._setContent(option, item.label ?? item.value)
      return option
    }

    const label = document.createElement('span')
    const description = document.createElement('span')

    label.classList.add(CLASS_NAME_OPTION_LABEL)
    this._setContent(label, item.label ?? item.value)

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
    return this._active === null && !this._field ? (this._navigable()[0] ?? null) : null
  }

  _navigableOptions(): HTMLElement[] {
    return this._allOptions().filter(option => !this._isHidden(option) && !this._isDisabled(option))
  }

  _requestEntry(request: EntryRequest | null): void {
    this._entry = request
    this._entryWaited = false
    this._enterWhenListed()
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

    if (key) {
      const current = items.findIndex(item => this._store.has(this._optionValue(item)))

      return findOpeningItem(items, current, key, item => this._isSectionToggle(item) ? '' : this._optionText(item))
    }

    const selected = preferSelected ? this._navigableOptions().find(option => this._store.has(this._optionValue(option))) : undefined

    return this._activeOption() ?? (last ? items.at(-1) : selected)
  }

  _navigable(): HTMLElement[] {
    if (!this._sectionsSelectable()) {
      return this._navigableOptions()
    }

    return SelectorEngine.find(`${SELECTOR_OPTION}, ${SELECTOR_SECTION_TOGGLE}`, this._list)
      .filter(element => !this._isHidden(element) && !this._isDisabled(element))
  }

  _sectionsSelectable(): boolean {
    return this._config.sectionsSelectable && this._config.selectionMode === SELECTION_MODE_MULTIPLE
  }

  _isSectionToggle(element: HTMLElement): boolean {
    return element.hasAttribute(ATTRIBUTE_SECTION_TOGGLE)
  }

  _sectionOptions(section: HTMLElement): HTMLElement[] {
    return SelectorEngine.find(SELECTOR_OPTION, section).filter(option => !this._isHidden(option) && !this._isDisabled(option))
  }

  _decorateSection(section: HTMLElement): void {
    const label = SelectorEngine.findOne(SELECTOR_SECTION_LABEL, section) as HTMLElement | null

    if (!label || !this._sectionsSelectable()) {
      return
    }

    if (!label.id) {
      label.id = getUID(`${NAME}-section-`)
    }

    label.setAttribute(ATTRIBUTE_SECTION_TOGGLE, '')
    label.setAttribute('role', 'button')
    label.dataset.coreuiValue = label.id
    this._decorateOption(label)

    if (this._sectionOptions(section).length > 0) {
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
      const options = this._sectionOptions(section)
      const shown = SelectorEngine.find(SELECTOR_OPTION, section).filter(option => !this._isHidden(option))
      const state = options.length > 0 ?
        this._scopeState(options) :
        getSelectionState(shown.filter(option => this._store.has(this._optionValue(option))).length, shown.length)

      this._showSelectionState(label, state)
      label.classList.toggle(CLASS_NAME_ACTIVE, this._optionValue(label) === this._active && (this._focused || Boolean(this._field)))

      if (this._field) {
        label.removeAttribute('tabindex')
        continue
      }

      label.setAttribute('tabindex', this._optionValue(label) === this._active || label === roving ? '0' : '-1')
    }
  }

  _toggleSection(section: HTMLElement | null): void {
    if (!section || !this._sectionsSelectable()) {
      return
    }

    const options = this._sectionOptions(section)
    const values = options.map(option => this._optionValue(option))
    const all = this._scopeState(options) === 'all'
    let changed = false

    this._limited = null

    for (const value of values) {
      changed = (all ? this._deselectValue(value) : this._selectValue(value)) || changed
    }

    if (changed) {
      this._triggerChange()
    }

    this._reportLimit()
  }

  _isHidden(option: HTMLElement): boolean {
    return option.hasAttribute('hidden') || option.closest('[hidden]') !== null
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

  _optionText(option: HTMLElement): string {
    const label = SelectorEngine.findOne(SELECTOR_OPTION_LABEL, option)
    return (label ?? option).textContent?.trim().toLowerCase() ?? ''
  }

  _findOption(value: string): HTMLElement | undefined {
    return this._allOptions().find(option => this._optionValue(option) === value)
  }

  _findNavigable(value: string): HTMLElement | undefined {
    return this._navigable().find(element => this._optionValue(element) === value)
  }

  _revealActive(): void {
    scrollIntoContainer(this._list, this._activeOption())
  }

  _activeOption(): HTMLElement | null {
    return this._active === null ? null : (this._findNavigable(this._active) ?? null)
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

  _atLimit(): boolean {
    return isSelectionLimitReached(this._store.size(), this._selectionLimit())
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
    return getSelectionLimit(this._config.selectionMode === SELECTION_MODE_MULTIPLE, this._config.selectionLimit)
  }

  _selectionState(): SelectionState {
    return this._scopeState(this._navigableOptions())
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

    if (!this._list.id) {
      this._list.id = getUID(`${NAME}-options-`)
    }

    this._selectAll.setAttribute('aria-controls', this._list.id)
    this._selectAll.disabled = this._config.disabled || this._config.selectionMode !== SELECTION_MODE_MULTIPLE

    this._decorateOption(this._selectAll)
    this._showSelectionState(this._selectAll, this._selectionState())
  }

  _toggleSelectAll(): void {
    if (this._selectionState() === 'all') {
      this._deselectAll()
      return
    }

    this.selectAll()
  }

  _deselectAll(): void {
    let changed = false

    for (const option of this._navigableOptions()) {
      changed = this._deselectValue(this._optionValue(option)) || changed
    }

    if (changed) {
      this._triggerChange()
    }
  }

  _selectValue(value: string): boolean {
    if (this._config.disabled || this._config.selectionMode === SELECTION_MODE_NONE) {
      return false
    }

    const option = this._findOption(value)

    if (!option || this._isDisabled(option) || this._store.has(value)) {
      return false
    }

    if (this._atLimit()) {
      this._limited ??= value
      return false
    }

    if (EventHandler.trigger(this._element, this.constructor.eventName(EVENT_SELECT), { value }).defaultPrevented) {
      return false
    }

    if (this._config.selectionMode === SELECTION_MODE_SINGLE) {
      const previous = this.getSelectedValues()

      for (const selected of previous) {
        this._removeSelection(selected)
      }
    }

    this._store.commit([...this._store.values(), value])
    this.update()

    if (!this._store.has(value)) {
      return false
    }

    EventHandler.trigger(this._element, this.constructor.eventName(EVENT_SELECTED), { value })

    return true
  }

  _deselectValue(value: string): boolean {
    if (this._config.disabled || !this._store.has(value)) {
      return false
    }

    if (EventHandler.trigger(this._element, this.constructor.eventName(EVENT_DESELECT), { value }).defaultPrevented) {
      return false
    }

    this._removeSelection(value)

    return true
  }

  _removeSelection(value: string): void {
    this._store.commit(this._store.values().filter(selected => selected !== value))
    this.update()

    EventHandler.trigger(this._element, this.constructor.eventName(EVENT_DESELECTED), { value })
  }

  _selectRange(from: string | null, to: string): void {
    const options = this._navigableOptions()
    const range = rangeBetween(
      options,
      options.findIndex(option => this._optionValue(option) === from),
      options.findIndex(option => this._optionValue(option) === to)
    )

    if (range.length === 0) {
      return
    }

    let changed = false

    this._limited = null

    for (const option of range) {
      changed = this._selectValue(this._optionValue(option)) || changed
    }

    if (changed) {
      this._triggerChange()
    }

    this._reportLimit()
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
      option.scrollIntoView({ block: 'nearest' })

      if (focus && !this._field) {
        option.focus()
      }

      EventHandler.trigger(this._element, this.constructor.eventName(EVENT_ACTIVATE), { value })
    }
  }

  _updateActiveDescendant(): void {
    if (!this._field) {
      return
    }

    if (!this._list.id) {
      this._list.id = getUID(`${NAME}-options-`)
    }

    if (!this._list.isConnected) {
      this._field.removeAttribute('aria-controls')
      this._field.removeAttribute('aria-activedescendant')
      return
    }

    this._field.setAttribute('aria-controls', this._list.id)

    const option = this._activeOption()

    if (option) {
      this._field.setAttribute('aria-activedescendant', option.id)
      return
    }

    this._field.removeAttribute('aria-activedescendant')
  }

  _move(forward: boolean): void {
    const options = this._navigable()

    if (options.length === 0) {
      return
    }

    const current = this._activeOption()
    const next = current ? getNextActiveElement(options, current, forward, false) : options[forward ? 0 : options.length - 1]

    this._setActive(this._optionValue(next), true)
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
      this._toggleSection(option.closest(SELECTOR_SECTION) as HTMLElement)
      return
    }

    EventHandler.trigger(this._element, this.constructor.eventName(EVENT_ACTION), { value, relatedTarget: option })

    if (this._config.selectionMode === SELECTION_MODE_MULTIPLE) {
      this.toggle(value)
    } else if (this._config.selectionMode === SELECTION_MODE_SINGLE) {
      this.select(value)
    }
  }

  _commitSelection(values: string[]): void {
    this._store.commit(values)
    this.update()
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
      this._setActive(this._optionValue(match), true)
    }

    return Boolean(match)
  }

  _addEventListeners(): void {
    EventHandler.on(this._element, this.constructor.eventName(EVENT_CLICK), SELECTOR_OPTION, (event: any) => this._handleClick(event))
    EventHandler.on(this._element, this.constructor.eventName(EVENT_CLICK), SELECTOR_SELECT_ALL, () => {
      if (!this._config.disabled) {
        this._toggleSelectAll()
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
      this._requestEntry(null)

      if (this._config.search === SEARCH_EXTERNAL) {
        EventHandler.trigger(this._element, this.constructor.eventName(EVENT_SEARCH), {
          query: (event.target as HTMLInputElement).value
        })
        return
      }

      this.update()
    })
    EventHandler.on(this._element, this.constructor.eventName(EVENT_CLICK), SELECTOR_SECTION_TOGGLE, (event: any) => {
      const label = (event.target as HTMLElement).closest(SELECTOR_SECTION_TOGGLE) as HTMLElement | null

      if (!label || this._config.disabled) {
        return
      }

      this._setActive(this._optionValue(label), !this._field)
      this._toggleSection(label.closest(SELECTOR_SECTION) as HTMLElement)
    })
    EventHandler.on(this._element, this.constructor.eventName(EVENT_FOCUSIN), `${SELECTOR_OPTION}, ${SELECTOR_SECTION_TOGGLE}`, (event: any) => {
      if (!this._config.disabled && !this._field) {
        this._setActive(this._optionValue(event.target.closest(`${SELECTOR_OPTION}, ${SELECTOR_SECTION_TOGGLE}`)), false)
      }
    })

    const target = this._field ?? this._list
    EventHandler.on(target, this.constructor.eventName(EVENT_KEYDOWN), (event: any) => this._handleKeydown(event))

    if (this._field) {
      EventHandler.on(this._field, this.constructor.eventName(EVENT_FOCUSIN), () => this._updateActiveDescendant())
    }
  }

  _handleClick(event: any): void {
    const option = (event.target as HTMLElement).closest(SELECTOR_OPTION) as HTMLElement | null

    this._requestEntry(null)

    if (!option || this._config.disabled) {
      return
    }

    if (this._isDisabled(option)) {
      event.preventDefault()
      return
    }

    const value = this._optionValue(option)

    if (event.shiftKey && this._config.selectionMode === SELECTION_MODE_MULTIPLE) {
      event.preventDefault()
      this._setActive(value, !this._field)
      this._selectRange(this._anchor, value)
      return
    }

    this._setActive(value, !this._field)

    if ((event.ctrlKey || event.metaKey) && this._config.selectionMode === SELECTION_MODE_MULTIPLE) {
      this._anchor = value
      this.toggle(value)
      return
    }

    this._anchor = value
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
      if (this._config.selectionMode === SELECTION_MODE_MULTIPLE) {
        event.preventDefault()
        this.selectAll()
      }

      return
    }

    if (key === ARROW_UP_KEY || key === ARROW_DOWN_KEY) {
      event.preventDefault()
      this._typeaheadBuffer.clear()
      this._handleArrowKey(key === ARROW_DOWN_KEY, event.shiftKey)
      return
    }

    if (key === HOME_KEY || key === END_KEY) {
      if (this._fieldTakesText()) {
        return
      }

      event.preventDefault()
      this._typeaheadBuffer.clear()
      this._handleEdgeKey(key === HOME_KEY ? 0 : -1, event.shiftKey)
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

  _handleArrowKey(forward: boolean, extend: boolean): void {
    this._move(forward)

    if (extend && this._config.selectionMode === SELECTION_MODE_MULTIPLE && this._active !== null) {
      this.select(this._active)
      return
    }

    this._anchor = this._active
  }

  _handleEdgeKey(index: number, extend: boolean): void {
    const anchor = this._anchor ?? this._active
    this._moveToEdge(index)

    if (extend && this._config.selectionMode === SELECTION_MODE_MULTIPLE && this._active !== null) {
      this._selectRange(anchor, this._active)
      return
    }

    this._anchor = this._active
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

    this._anchor = this._active
    this._activate(option)
  }

  // Static
  static jQueryInterface(this: any, config: any, ...args: any[]): any {
    return jQueryDispatch(this, ListBox, config, args)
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
