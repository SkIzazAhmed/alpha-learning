import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, delimiter } from 'node:path'

const SCRIPT = resolve('scripts/book-digests.mjs')

describe('book-digests script', () => {
  it('creates the output folder when it is missing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'digests-'))
    try {
      // A stand-in for pdftotext, so no book is needed.
      const fake = join(dir, 'pdftotext')
      writeFileSync(fake, '#!/bin/sh\necho "one two three four five six seven eight nine ten"\n')
      chmodSync(fake, 0o755)
      const out = join(dir, 'not', 'yet', 'world1.json')
      execFileSync(process.execPath, [SCRIPT, 'book.pdf', '1', '2', out], {
        env: { ...process.env, PATH: `${dir}${delimiter}${process.env.PATH}` },
        stdio: 'pipe',
      })
      expect(JSON.parse(readFileSync(out, 'utf8')).digests).toHaveLength(3)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
