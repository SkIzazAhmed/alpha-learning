// Writes the digest file the book-passage guard checks content against.
// Run it on your own copy of the book, which stays outside the repo:
//   node scripts/book-digests.mjs <book.pdf> <first page> <last page> <out.json> [label]
// For example, for World 1:
//   node scripts/book-digests.mjs ~/books/finding-alphas.pdf 21 36 src/content/book/world1.json "World 1"
// It needs pdftotext (poppler-utils). Only truncated SHA-256 digests of normalised 8-word runs
// are written: never the book's text.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { bookWords, runsOf, RUN, DIGEST_HEX } from '../src/content/bookGuard.js'

const [pdf, first, last, out, label = ''] = process.argv.slice(2)
if (!pdf || !/^\d+$/.test(first ?? '') || !/^\d+$/.test(last ?? '') || !out) {
  console.error('usage: node scripts/book-digests.mjs <book.pdf> <first page> <last page> <out.json> [label]')
  process.exit(1)
}

const text = execFileSync('pdftotext', ['-q', '-enc', 'UTF-8', '-f', first, '-l', last, pdf, '-'], {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
})
// A word broken across lines ("infor-\nmation") is read both joined and as two words.
const joined = text.replace(/(\p{L})-[ \t]*\r?\n\s*(\p{L})/gu, '$1$2')
const digests = new Set()
for (const version of [text, joined]) for (const [, digest] of runsOf(bookWords(version))) digests.add(digest)

const file = {
  about: `Book-passage guard${label ? ` for ${label}` : ''}: truncated SHA-256 (${DIGEST_HEX} hex) of every normalised ${RUN}-word run of the book, pages ${first} to ${last}. Made by scripts/book-digests.mjs.`,
  pages: [Number(first), Number(last)],
  digests: [...digests].sort(),
}
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, `${JSON.stringify(file, null, 2)}\n`)
console.log(`${out}: ${digests.size} digests from pages ${first} to ${last}`)
