import {
  appendChipValues, getChipAnnouncement, getChipLabel, getChipRemoveLabel, getChipValues, getNewChipPieces, removeChipText, resolveChipClassName, takeAcceptedChipText, withoutEach, splitChipText
} from '../../../src/util/chip-values.js'

describe('Chip value utilities', () => {
  describe('getChipValues', () => {
    it('should trim, drop the empty values and keep the first of each repeat', () => {
      expect(getChipValues([' apple ', '', 'banana', '  ', 'apple', 'banana '])).toEqual(['apple', 'banana'])
      expect(getChipValues([])).toEqual([])
    })

    it('should drop null and undefined, and turn other values into text', () => {
      expect(getChipValues(['apple', null, undefined, 42])).toEqual(['apple', '42'])
    })
  })

  describe('appendChipValues', () => {
    it('should add the new candidates in order, trimmed, and skip empty and known ones', () => {
      expect(appendChipValues(['apple'], [' banana', 'apple', '', 'cherry ', 'banana'])).toEqual(['apple', 'banana', 'cherry'])
    })

    it('should stop at maxChips', () => {
      expect(appendChipValues(['apple'], ['banana', 'cherry', 'date'], 3)).toEqual(['apple', 'banana', 'cherry'])
      expect(appendChipValues(['apple'], ['apple', 'banana'], 2)).toEqual(['apple', 'banana'])
      expect(appendChipValues(['apple', 'banana'], ['cherry'], null)).toEqual(['apple', 'banana', 'cherry'])
    })

    it('should add nothing when the list already holds maxChips values or more', () => {
      expect(appendChipValues(['apple', 'banana'], ['cherry'], 2)).toEqual(['apple', 'banana'])
      expect(appendChipValues(['apple', 'banana', 'cherry'], ['date', 'elder'], 1)).toEqual(['apple', 'banana', 'cherry'])
      expect(appendChipValues([], ['apple'], 0)).toEqual([])
    })

    it('should skip null and undefined candidates', () => {
      expect(appendChipValues(['apple'], [null, undefined, 'banana'])).toEqual(['apple', 'banana'])
    })

    it('should return a new list', () => {
      const values = ['apple']

      expect(appendChipValues(values, [])).not.toBe(values)
      expect(values).toEqual(['apple'])
    })
  })

  describe('splitChipText', () => {
    it('should split at every separator and keep the pieces untrimmed', () => {
      expect(splitChipText('apple, banana,', ',')).toEqual(['apple', ' banana', ''])
      expect(splitChipText('apple;banana', ';')).toEqual(['apple', 'banana'])
    })

    it('should give null when the text holds no separator or there is none', () => {
      expect(splitChipText('apple', ',')).toBeNull()
      expect(splitChipText('apple,banana', null)).toBeNull()
      expect(splitChipText('apple,banana', '')).toBeNull()
      expect(splitChipText('apple,banana')).toBeNull()
    })
  })

  describe('resolveChipClassName', () => {
    it('should give a class string as it is', () => {
      expect(resolveChipClassName('chip-primary', 'apple')).toBe('chip-primary')
    })

    it('should call a function with the value and keep only a string result', () => {
      expect(resolveChipClassName(value => `chip-${value}`, 'apple')).toBe('chip-apple')
      expect(resolveChipClassName(() => 42, 'apple')).toBe('')
      expect(resolveChipClassName(() => null, 'apple')).toBe('')
    })

    it('should give an empty string when there is no class', () => {
      expect(resolveChipClassName(null, 'apple')).toBe('')
      expect(resolveChipClassName(undefined, 'apple')).toBe('')
      expect(resolveChipClassName('', 'apple')).toBe('')
    })
  })

  describe('getChipLabel', () => {
    const labelOf = markup => {
      const template = document.createElement('template')
      template.innerHTML = markup

      return getChipLabel(document.importNode(template.content, true).firstElementChild)
    }

    it.each([
      ['the text, not the value', '<span data-coreui-chip-value="pl">Poland</span>', 'Poland'],
      ['nested text with whitespace collapsed', '<span>\n  <span>L</span>\n  <b>Leah <i>Ray</i></b>\n</span>', 'L Leah Ray'],
      ['no remove button', '<span>Poland<button class="chip-remove"><span>Remove</span></button></span>', 'Poland'],
      ['no hidden part', '<span><span aria-hidden="true">PL</span> Poland<!-- note --></span>', 'Poland'],
      ['the value of a chip without text', '<span data-coreui-chip-value="pl"><img alt=""><button class="chip-remove">x</button></span>', 'pl'],
      ['an empty string when there is neither', '<span></span>', '']
    ])('should read %s', (_, markup, expected) => {
      expect(labelOf(markup)).toBe(expected)
    })

    it('should leave the chip as it is', () => {
      const chip = document.createElement('span')
      chip.innerHTML = 'Poland<button class="chip-remove">x</button>'

      getChipLabel(chip)

      expect(chip.innerHTML).toBe('Poland<button class="chip-remove">x</button>')
    })
  })

  describe('getChipAnnouncement', () => {
    const chips = entries => new Map(Object.entries(entries))

    it('should name every added chip by its label, in the order of the set', () => {
      expect(getChipAnnouncement(chips({ pl: 'Poland' }), chips({ pl: 'Poland', de: 'Germany' }), 'added', 'removed')).toBe('Germany added')
      expect(getChipAnnouncement(chips({ pl: 'Poland' }), chips({ es: 'Spain', pl: 'Poland', de: 'Germany' }), 'added', 'removed')).toBe('Spain, Germany added')
    })

    it('should name every removed chip when none was added', () => {
      expect(getChipAnnouncement(chips({ pl: 'Poland', de: 'Germany', es: 'Spain' }), chips({ de: 'Germany' }), 'added', 'removed')).toBe('Poland, Spain removed')
    })

    it('should name only the added chips when chips were also removed', () => {
      expect(getChipAnnouncement(chips({ pl: 'Poland', de: 'Germany' }), chips({ de: 'Germany', es: 'Spain' }), 'added', 'removed')).toBe('Spain added')
    })

    it('should compare the chips by value', () => {
      expect(getChipAnnouncement(chips({ pl: 'Poland' }), chips({ pl: 'Polska' }), 'added', 'removed')).toBeNull()
      expect(getChipAnnouncement(chips({ fr: 'Paris', tx: 'Paris' }), chips({ tx: 'Paris' }), 'added', 'removed')).toBe('Paris removed')
      expect(getChipAnnouncement(chips({ fr: 'Paris' }), chips({ tx: 'Paris' }), 'added', 'removed')).toBe('Paris added')
      expect(getChipAnnouncement(new Map([[1, 'One']]), new Map([[0, 'Zero'], [1, 'One']]), 'added', 'removed')).toBe('Zero added')
    })

    it('should leave out chips without a label', () => {
      expect(getChipAnnouncement(chips({ a: 'A' }), chips({ a: 'A', b: '' }), 'added', 'removed')).toBeNull()
      expect(getChipAnnouncement(chips({ a: 'A' }), chips({ a: 'A', b: '', c: 'C' }), 'added', 'removed')).toBe('C added')
    })

    it('should hand the labels to a function and use what it returns', () => {
      const added = labels => `Dodano: ${labels.join(' i ')}`
      const removed = labels => `${labels.length} removed`

      expect(getChipAnnouncement(chips({ pl: 'Poland' }), chips({ pl: 'Poland', de: 'Germany', es: 'Spain' }), added, removed)).toBe('Dodano: Germany i Spain')
      expect(getChipAnnouncement(chips({ pl: 'Poland', de: 'Germany' }), chips({}), added, removed)).toBe('2 removed')
      expect(getChipAnnouncement(chips({}), chips({ pl: 'Poland' }), () => '', removed)).toBeNull()
    })

    it('should give null when nothing was added or removed', () => {
      expect(getChipAnnouncement(chips({ a: 'A', b: 'B' }), chips({ b: 'B', a: 'A' }), 'added', 'removed')).toBeNull()
      expect(getChipAnnouncement(chips({}), chips({}), 'added', 'removed')).toBeNull()
    })
  })

  describe('getChipRemoveLabel', () => {
    it.each([
      ['appends the label to a string without a placeholder', 'Remove', 'Remove React'],
      ['replaces every {label} in a string', 'Usuń {label} ({label})', 'Usuń React (React)'],
      ['passes the label to a function', label => `${label} entfernen`, 'React entfernen']
    ])('%s', (_, removeLabel, expected) => {
      expect(getChipRemoveLabel(removeLabel, 'React')).toBe(expected)
    })

    it('keeps replacement patterns in the label as they are', () => {
      expect(getChipRemoveLabel('Remove {label}', 'Q$&A $$')).toBe('Remove Q$&A $$')
    })

    it('trims the name when the label is empty', () => {
      expect(getChipRemoveLabel('Remove', '')).toBe('Remove')
    })
  })

  describe('removeChipText', () => {
    it('should take out the pieces that became chips with their separators', () => {
      expect(removeChipText('a,b,c', ['a', 'c'], ',')).toBe('b')
      expect(removeChipText('a,', ['a'], ',')).toBe('')
    })

    it('should take a repeated piece out once', () => {
      expect(removeChipText('a,a', ['a'], ',')).toBe('a')
    })

    it('should compare without the spaces around a piece', () => {
      expect(removeChipText(' a ,b', ['a'], ',')).toBe('b')
    })

    it('should treat the whole text as one piece without a separator', () => {
      expect(removeChipText('a,b', ['a,b'], null)).toBe('')
    })

    it('should leave nothing for blank pieces and keep the piece being typed', () => {
      expect(removeChipText(',', [], ',')).toBe('')
      expect(removeChipText('a, ,b', ['a'], ',')).toBe('b')
      expect(removeChipText('no,', [], ',')).toBe('no,')
    })
  })

  describe('withoutEach', () => {
    it('should take each value out once', () => {
      expect(withoutEach(['a', 'a', 'b'], ['a'])).toEqual(['a', 'b'])
    })

    it('should compare what read returns', () => {
      expect(withoutEach([' a ', 'b'], ['a'], piece => piece.trim())).toEqual(['b'])
    })
  })

  describe('getNewChipPieces', () => {
    it('should return the pieces a new separator completed', () => {
      expect(getNewChipPieces('a,b,', '', ',')).toEqual(['a', 'b'])
    })

    it('should skip a piece that was complete before', () => {
      expect(getNewChipPieces('no,a,', 'no,a', ',')).toEqual(['a'])
      expect(getNewChipPieces('a,a,', 'a,', ',')).toEqual(['a'])
    })

    it('should complete nothing without a new separator', () => {
      expect(getNewChipPieces('V,', 'React,', ',')).toEqual([])
      expect(getNewChipPieces('ab', 'a', ',')).toEqual([])
      expect(getNewChipPieces('a,', '', null)).toEqual([])
    })
  })

  describe('takeAcceptedChipText', () => {
    it('should take the texts found among the new values', () => {
      expect(takeAcceptedChipText(['a', 'b'], [], ['b'])).toEqual(['b'])
    })

    it('should match a value the page changed the letter case of', () => {
      expect(takeAcceptedChipText(['Foo', 'Bar'], ['x'], ['x', 'foo'])).toEqual(['Foo'])
    })

    it('should not take a request for a value from somewhere else', () => {
      expect(takeAcceptedChipText(['bad'], [], ['other'])).toEqual([])
    })

    it('should take nothing when no value is new', () => {
      expect(takeAcceptedChipText(['a'], ['x'], ['x'])).toEqual([])
      expect(takeAcceptedChipText(['x'], ['x'], ['x'])).toEqual([])
    })
  })
})
