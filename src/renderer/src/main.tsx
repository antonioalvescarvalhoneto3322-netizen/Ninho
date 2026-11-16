import { createRoot } from 'react-dom/client'
import '@fontsource/nunito/400.css'
import '@fontsource/nunito/700.css'
import '@fontsource/nunito/800.css'
import '@fontsource/pixelify-sans/500.css'
import './styles.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<App />)
