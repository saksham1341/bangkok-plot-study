import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-sans-thai/400.css'
import '@fontsource/ibm-plex-sans-thai/500.css'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { Broken } from './app/Broken'
import './app/style.css'

createRoot(document.getElementById('root')!).render(<Broken><App /></Broken>)
