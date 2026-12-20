// Material-only Veloce refinement; full authored geometry is unchanged.
export function finishMaterial(kind,m,alternate=false){
 let color=m.color,rough=m.rough,metal=m.metal
 if(alternate&&m.paint)color=kind==='supercar'?[.96,.70,.14]:[.77,.29,.09]
 if(kind==='supercar'){
  if(m.paint){if(!alternate)color=[.89,.075,.10];rough=.23;metal=.38}
  else if(m.name==='Carbon_Fiber'){color=[.07,.078,.087];rough=.34;metal=.3}
  else if(m.name==='metal_gray'){color=[.46,.49,.53];rough=.26;metal=.82}
  else if(m.name==='metal_chrome'){rough=.14;metal=.95}
  else if(m.name==='Tires'){color=[.028,.031,.035];rough=.86;metal=.02}
  else if(m.name==='plastic_gray'){color=[.19,.20,.22];rough=.62;metal=.06}
  else if(m.name==='Interior_dark'){color=[.15,.155,.16];rough=.77;metal=.02}
 }
 return {color,rough,metal}
}
