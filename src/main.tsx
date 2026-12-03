import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Root from './Root.tsx'
import { setLinkBase } from './logic/messages'

// links in customer messages open this app's customer page
setLinkBase(`${location.origin}${location.pathname}#/asiakas/`)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
