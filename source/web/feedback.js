// Use individual translate/scale tracks to preserve each control's skew.
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const running=new WeakMap()
export function press(button){
  if(!button||button.hidden||button.disabled)return
  running.get(button)?.cancel()
  const big=button.id==='start'
  const motion=reduced.matches?[{filter:'brightness(1.32)'},{filter:'brightness(1)'}]:[
    {scale:'1',translate:'0 0',filter:'brightness(1)'},
    {scale:big?'.971':'.938',translate:'0 3px',filter:'brightness(1.43)',offset:.19},
    {scale:'1.018',translate:'0 -1px',filter:'brightness(1.09)',offset:.61},
    {scale:'1',translate:'0 0',filter:'brightness(1)'}
  ]
  running.set(button,button.animate(motion,{duration:reduced.matches?120:245,easing:'ease-out'}))
  if(reduced.matches)return
  // A short, clipped double flash following the stripe on the paint chips.
  button.querySelector('.press-streak')?.remove()
  const flash=document.createElement('span')
  flash.className='press-streak'
  flash.setAttribute('aria-hidden','true')
  button.appendChild(flash)
  const sweep=flash.animate([
    {backgroundPosition:'125% 0',opacity:1},
    {backgroundPosition:'51% 0',opacity:.92,offset:.42},
    {backgroundPosition:'-25% 0',opacity:0}
  ],{duration:big?231:315,easing:'cubic-bezier(.2,.56,.38,.98)'})
  sweep.onfinish=sweep.oncancel=()=>flash.remove()
}
