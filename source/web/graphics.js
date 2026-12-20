const icons={
  flag:'<path d="M5 21V4c4.7-4 9.3 4.2 15 0v10c-5.7 4.2-10.3-4-15 0" stroke-width="2.4"/><path d="M5.7 5.1C10 2 15 9 19 5.9v7.7C14 16.3 11 9.7 5.7 13z" stroke="none" fill="currentColor"/>',
  volume:'<path d="M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 4q8 8 0 16"/>',
  mute:'<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
  keyboard:'<rect x="1.5" y="5" width="21" height="14" rx="2"/><path d="M5 9h.2m3.4 0h.2m3.3 0h.2m3.4 0h.2m3.1 0h.2M5 12h.2m3.4 0h.2m3.3 0h.2m3.4 0h.2m3.1 0h.2M8 15.5h8"/>',
  settings:'<circle cx="12" cy="12" r="3.2"/><path d="m9.6 4.3.7-2.3h3.4l.7 2.3 1.8.8L18.4 4l2.3 2.5-1 2.1.8 1.9 2.1.7v3.1l-2.2.7-.8 1.8 1 2-2.4 2.4-2.1-1-1.9.8-.6 1.7h-3.3L9.6 21l-1.8-.8-2 1-2.4-2.4 1-2-.8-1.9-2.2-.7v-3.1l2.2-.7.8-1.8-1-2.1L5.8 4l2 1.1z" transform="translate(.3 -.4) scale(.97)"/>',
  expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  shrink:'<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>',
  paint:'<path d="M3 3h13v6H3zM16 6h4v6l-9 2v3M9 17h4v5H9z"/>',
  pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  check:'<path d="m4 12 5 5L20 6" stroke-width="3.5"/>',
  left:'<path d="m15.5 4.5-7 7.5 7 7.5" stroke-width="3"/>',
  right:'<path d="m8.5 4.5 7 7.5-7 7.5" stroke-width="3"/>',
  go:'<path d="M2 3h6l6 9-6 9H2l6-9zm9 0h6l6 9-6 9h-6l6-9z" fill="currentColor" stroke="none"/>',
  rotate:'<path d="M13 5C7 5 2 8 2 12s5 7 10 7 10-3 10-7c0-2-1-3-3-4M9 1l5 4-5 4"/>',
  camera:'<path d="M2 7h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="13" r="4"/>',
  wheel:'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.6"/><path d="M3 10l6 2M21 10l-6 2M12 15v6"/>',
  map:'<path d="M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17"/>',
  north:'<path d="m12 2 8 19-8-5-8 5Z" fill="currentColor" stroke="none"/>',
  reset:'<path d="M4 10a8 8 0 1 1 1.2 7M4 4.5v6H10M12 8v4l3 2"/>',
  pause:'<path fill="currentColor" stroke="none" d="M5 3h5v18H5zm9 0h5v18h-5z"/>',
  roll:'<path d="M3 15v-4l2-2 2-4h10l2 4 2 2v4ZM5 9h14M6 12h2m8 0h2M4 16v2m16-2v2M2 21h20"/>',
  pitch:'<path d="M2 14v-4l4-1 3-4h6l3 4 4 1v4h-2M7 14h8M6 9h12M12 5v4M1 21h22"/><circle cx="5" cy="15" r="2.5"/><circle cx="18" cy="15" r="2.5"/>',
  close:'<path d="M5 5l14 14m0-14L5 19" stroke-width="2.7"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>',
  play:'<path fill="currentColor" stroke="none" d="M5 3v18l16-9z"/>',
  home:'<path d="m2 10 10-8 10 8v11h-7v-7H9v7H2Z"/>',
  mountain:'<path d="m1 19 8-14 8 14Zm12-9 3-5 7 14h-6M6 11l3 2 2-3"/>'
}
export function icon(name){
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'+icons[name]+'</svg>'
}
export function fillIcons(root=document){
  root.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
}

function wordmark(id){
 return `<svg viewBox="0 0 646 378" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ANI DRIVE"><g transform="translate(50 20) rotate(-4 300 180)"><text x="50" y="150" font-family="Race,Impact,sans-serif" font-size="185" font-style="italic" font-weight="900" fill="#fff1d3" stroke="#1b1b1d" stroke-width="9" paint-order="stroke">ANI</text><text x="10" y="303" font-family="Race,Impact,sans-serif" font-size="175" font-style="italic" font-weight="900" fill="#ff6c28" stroke="#1b1b1d" stroke-width="10" paint-order="stroke">DRIVE</text><path d="M40 325H540" stroke="#191b1d" stroke-width="40"/><text x="290" y="334" text-anchor="middle" font-family="Gauge,sans-serif" font-size="23" letter-spacing="7" fill="#ffba4c">FRONTIER EXPANSION</text></g></svg>`
}
export function initGraphics(){
  fillIcons()
  document.querySelectorAll('.mark').forEach((el,i)=>el.innerHTML=wordmark(i))
}
