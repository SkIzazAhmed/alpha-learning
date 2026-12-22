import look from './index.js'
import Shell from './Shell.jsx'
import tokensCss from './tokens.css?raw'
import { describeLook } from '../lookSpec.jsx'

describeLook('Signal scope look', 'scope', { look, Shell, tokensCss })

import { describe, it, expect } from 'vitest'
import { expectScopedCss } from '../testUtils.js'

describe('expectScopedCss', () => {
  it('catches an unscoped rule', () => {
    expect(() => expectScopedCss('.nb-play { color: red }', 'scope')).toThrow()
  })
})
