import look from './index.js'
import Shell from './Shell.jsx'
import tokensCss from './tokens.css?raw'
import { describeLook } from '../lookSpec.jsx'

describeLook('Lab notebook look', 'notebook', { look, Shell, tokensCss })
