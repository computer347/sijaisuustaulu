/** Opens a phone-sized window next to the board. Same origin, so all windows share and sync the demo state. */
export function openPhone(hash: string) {
  const url = `${location.pathname}${location.search}${hash}`
  const name = hash.startsWith('#/asiakas') ? 'sijaisuustaulu-asiakas' : 'sijaisuustaulu-siivooja'
  const w = window.open(url, name, 'popup,width=420,height=860')
  if (!w) location.hash = hash // popup blocked: open in this tab
}
