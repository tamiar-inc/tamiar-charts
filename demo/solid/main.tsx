/** @jsxImportSource @solidjs/web */
import { render } from '@solidjs/web'
import '../../src/styles.css'
import '../demo.css'
import '../devtools.ts'
import '../shell.ts'
import { Gallery } from './gallery.tsx'

render(() => <Gallery />, document.querySelector('#root')!)
