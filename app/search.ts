// Search shared by recipes and bottles. Pure: no I/O. Checked by scripts/search-check.cjs.
//
// Each step runs only when the one before found nothing, so a good match is never diluted by loose ones:
// 1 the words as typed, from the start of a word; 2 anywhere, ignoring spaces ("oldmonk"); 3 every word somewhere; 4 small typos.

// Spellings and everyday names for the same thing.
const SAME: Record<string, string> = {
  whiskey: 'whisky', whiskeys: 'whisky', whiskies: 'whisky', smoky: 'smoke', smokey: 'smoke', oaky: 'oak', spicy: 'spice', spiced: 'spice',
  nimbu: 'lime', pudina: 'mint', adrak: 'ginger', imli: 'tamarind', santra: 'orange', narangi: 'orange', aam: 'mango', nariyal: 'coconut',
}
// Short words that are also the start of another ingredient: "gin" must not find ginger.
const WHOLE = new Set(['gin', 'rum'])

const wordsOf = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[\p{M}'’]/gu, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(word => SAME[word] ?? word)

// Edits to turn a into b, counting two swapped letters as one.
function distance(a: string, b: string): number {
  let before: number[] = [], last = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1)
    }
    before = last; last = row
  }
  return last[b.length]
}
const nearly = (typed: string, word: string) => typed.length >= 4 && typed[0] === word[0] && distance(typed, word) <= (typed.length >= 8 ? 2 : 1)

// `close` is true when only typo matches were found, so the page can say so.
export function search<T>(items: readonly T[], query: string, fieldsOf: (item: T) => readonly (string | null)[]): { items: T[]; close: boolean } {
  const typed = wordsOf(query)
  if (!typed.length) return { items: query.trim() ? [] : [...items], close: false }
  const phrase = typed.join(' '), joined = typed.join('')
  const list = items.map(item => ({ item, fields: fieldsOf(item).filter(field => field !== null).map(wordsOf) }))
  const starts = (word: string, part: string) => WHOLE.has(part) ? word === part : word.startsWith(part)
  const steps: ((fields: string[][]) => boolean)[] = [
    fields => fields.some(words => (' ' + words.join(' ') + (WHOLE.has(typed.at(-1)!) ? ' ' : '')).includes(' ' + phrase + (WHOLE.has(typed.at(-1)!) ? ' ' : ''))),
    fields => !WHOLE.has(joined) && fields.some(words => words.join('').includes(joined)),
    fields => typed.every(part => fields.some(words => words.some(word => starts(word, part)))),
    fields => typed.every(part => fields.some(words => words.some(word => starts(word, part) || nearly(part, word)))),
  ]
  for (const [index, matches] of steps.entries()) {
    const found = list.filter(({ fields }) => matches(fields))
    if (found.length) return { items: found.map(({ item }) => item), close: index === steps.length - 1 }
  }
  return { items: [], close: false }
}
