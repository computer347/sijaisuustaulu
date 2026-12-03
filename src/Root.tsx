import { useEffect, useState } from 'react'
import App from './App'
import { CleanerView } from './views/CleanerView'
import { CustomerView } from './views/CustomerView'

function useHash() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

/** Three roles, one shared state: #/ = supervisor board, #/siivooja/:id = cleaner's phone, #/asiakas/:visitId = customer link. */
export default function Root() {
  const hash = useHash()
  const customer = hash.match(/^#\/asiakas\/([\w-]+)/)
  const cleaner = hash.match(/^#\/siivooja\/([\w-]+)/)
  if (customer) return <CustomerView key={customer[1]} visitId={customer[1]} />
  if (cleaner) return <CleanerView key={cleaner[1]} cleanerId={cleaner[1]} />
  return <App />
}
