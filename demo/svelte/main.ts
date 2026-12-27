import { mount } from 'svelte'
import '../../src/styles.css'
import '../demo.css'
import '../devtools.ts'
import '../shell.ts'
import Gallery from './gallery.svelte'

mount(Gallery, { target: document.querySelector('#root')! })
