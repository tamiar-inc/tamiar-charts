import { createApp } from 'vue'
import '../../src/styles.css'
import '../demo.css'
import '../devtools.ts'
import '../shell.ts'
import Gallery from './gallery.vue'

createApp(Gallery).mount('#root')
