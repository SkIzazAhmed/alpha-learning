// The book-passage guard: content is checked against digests of the book's 8-word runs,
// so the repo never holds the book's text. scripts/book-digests.mjs makes the digest files.
import { createHash } from 'node:crypto'

export const RUN = 8
export const DIGEST_HEX = 12

// Lowercase words of a text: accents and ligatures folded, apostrophes dropped, split on
// anything that is not a letter or digit.
export function bookWords(text) {
  const folded = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['\u2018\u2019\u02bc]/g, '')
  return folded.match(/[a-z0-9]+/g) ?? []
}

export const runDigest = (words) => createHash('sha256').update(words.join(' ')).digest('hex').slice(0, DIGEST_HEX)

// Every RUN-word run of words, in order, as [run, digest].
export function runsOf(words) {
  const out = []
  for (let i = 0; i + RUN <= words.length; i++) {
    const run = words.slice(i, i + RUN)
    out.push([run.join(' '), runDigest(run)])
  }
  return out
}

// The runs of text whose digest is in digests (a Set).
export function bookRunsIn(text, digests) {
  return runsOf(bookWords(text))
    .filter(([, digest]) => digests.has(digest))
    .map(([run]) => run)
}
