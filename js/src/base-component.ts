/**
 * --------------------------------------------------------------------------
 * CoreUI base-component.ts
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 *
 * This component is a modified version of the Bootstrap's base-component.ts
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 * --------------------------------------------------------------------------
 */

import Data from './dom/data.js'
import EventHandler from './dom/event-handler.js'
import Config, { type ComponentConfig } from './util/config.js'
import { executeAfterTransition, getElement, noop } from './util/index.js'

/**
 * Constants
 */

const VERSION = '6.0.0-alpha.0'

/**
 * Class definition
 */

class BaseComponent extends Config {
  declare ['constructor']: typeof BaseComponent
  declare static jQueryInterface: (this: any, config?: any, ...args: any[]) => any
  protected declare _element: HTMLElement
  protected declare _config: ComponentConfig
  protected declare _waits: Map<Element, { settle: () => void, stop: () => void }> | undefined

  constructor(element?: string | Element | null, config?: ComponentConfig | null) {
    super()

    element = getElement(element)
    if (!element) {
      return
    }

    this._element = element as HTMLElement
    this._config = this._getConfig(config)

    // Dispose any existing instance bound to this element before registering the new one,
    // so its event listeners and timers are cleaned up instead of leaking
    const existingInstance = Data.get(this._element, this.constructor.DATA_KEY)
    if (existingInstance) {
      existingInstance.dispose()
    }

    Data.set(this._element, this.constructor.DATA_KEY, this)
  }

  // Public
  dispose(): void {
    Data.remove(this._element, this.constructor.DATA_KEY)
    EventHandler.off(this._element, this.constructor.EVENT_KEY)

    for (const wait of this._waits?.values() ?? []) {
      wait.stop()
      wait.settle()
    }

    for (const propertyName of Object.getOwnPropertyNames(this)) {
      (this as Record<string, any>)[propertyName] = null
    }
  }

  // Private

  _queueCallback(callback: () => void, element: Element, isAnimated = true, transitionProperty?: string): Promise<void> {
    const superseded = this._waits?.get(element)
    superseded?.stop()

    return new Promise(resolve => {
      const wait = {
        settle() {
          resolve()
          superseded?.settle()
        },
        stop: noop
      }

      this._waits ??= new Map()
      this._waits.set(element, wait)
      wait.stop = executeAfterTransition(() => {
        this._waits?.delete(element)
        // Don't run the completion callback if the instance was disposed mid-transition.
        // Still settle the promise, so an awaiting caller resumes instead of hanging.
        if (this._element) {
          callback()
        }

        wait.settle()
      }, element, isAnimated, transitionProperty)
    })
  }

  override _getConfig(config?: ComponentConfig | null): ComponentConfig {
    config = this._mergeConfigObj(config, this._element)
    config = this._configAfterMerge(config)
    this._typeCheckConfig(config)
    return config
  }

  // Static
  static getInstance<T extends typeof BaseComponent>(this: T, element?: string | Element | null): InstanceType<T> | null {
    return Data.get(getElement(element), this.DATA_KEY)
  }

  static getOrCreateInstance<T extends typeof BaseComponent>(this: T, element?: string | Element | null, config: ([ConstructorParameters<T>[1]] extends [undefined] ? ComponentConfig : NonNullable<ConstructorParameters<T>[1]>) | null = {}): InstanceType<T> {
    return this.getInstance(element) || (new this(element, typeof config === 'object' ? config : null) as InstanceType<T>)
  }

  static get VERSION(): string {
    return VERSION
  }

  static get DATA_KEY(): string {
    return `coreui.${this.NAME}`
  }

  static get EVENT_KEY(): string {
    return `.${this.DATA_KEY}`
  }

  static eventName(name: string): string {
    return `${name}${this.EVENT_KEY}`
  }
}

export default BaseComponent
