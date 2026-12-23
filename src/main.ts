import { createApp } from 'vue'

import '@fontsource-variable/tektur/index.css'
// Latin subsets only: the full packages also ship Thai and Cyrillic the show never uses.
import '@fontsource/chakra-petch/latin-500.css'
import '@fontsource/chakra-petch/latin-600.css'
import '@fontsource/chakra-petch/latin-700.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import './styles/theme.css'

import App from './App.vue'
import { vFit } from './utils/fit'

createApp(App).directive('fit', vFit).mount('#app')
