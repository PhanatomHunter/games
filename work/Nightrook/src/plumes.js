export function grainMap(width,height,angle){
 const c=document.createElement('canvas')
 c.width=width;c.height=height
 const ctx=c.getContext('2d'),im=ctx.createImageData(width,height)
 let seed=813
 for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++){
  const u=x*Math.cos(angle)+y*Math.sin(angle),v=y*Math.cos(angle)-x*Math.sin(angle)
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const f=v+3*Math.sin(u*.021+v*.032)+.00006*u*u
  const g=39+6*Math.cos(f*2.14)+4*Math.sin(f*.44)+6*Math.cos(f*.092)+8*(seed/4294967296-.5)
  im.data[i++]=g;im.data[i++]=g;im.data[i++]=g;im.data[i++]=255
 }
 ctx.putImageData(im,0,0)
 return c.toDataURL()
}
