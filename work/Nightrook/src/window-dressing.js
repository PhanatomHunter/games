// The street-facing (-Z) face of the cubemap is never sampled by
// interior box rays. Store a transparent, independently projected
// depth plane in that face, without increasing the sampler count.
export function dressing(g,id){
 let state=(id+57)*1009
 const rand=()=>{state=Math.imul(1664525,state)+1013904223|0;return (state>>>0)/4294967296}
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 const line=(x,y,u,v,color,w=1)=>{
  g.lineWidth=w;g.strokeStyle=color;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
 }
 const oval=(x,y,w,h,a,color)=>{
  g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,a,0,Math.PI*2);g.fill()
 }
 if(id%3!==1){
  // Fine, backlit fabric, tied back at the sides or left loose.
  for(let side=0;side<2;side++){
   g.save()
   if(side){g.translate(256,0);g.scale(-1,1)}
   let width=22+rand()*49,drape=rand()*27
   const crimson=id%4===0
   for(let x=-2;x<width;x+=.83){
    const fold=Math.sin(x*.429+.38)*.5+.5
    const v=(crimson?71:119)*(.44+.51*fold)
    g.strokeStyle='rgba('+v+','+v*(crimson?.24:.672)+','+v*.31+','+(.69+.19*rand())+')'
    g.lineWidth=1.29;g.beginPath();g.moveTo(x,0)
    g.bezierCurveTo(x+1,82,x-drape,102,x-drape*.88,155)
    g.bezierCurveTo(x-drape*.84,176,x+3,225,x+2,247+4*fold);g.stroke()
   }
   g.restore()
  }
  rect(0,0,256,5,'#22170e')
 }
 if(id%3===1||id%5===0){
  const n=5+Math.floor(rand()*8)
  for(let i=0;i<n;i++){
   rect(0,i*5,256,2.9,'rgba(35,22,15,.85)')
   rect(0,i*5+3,256,.9,'rgba(211,162,106,.62)')
  }
  for(let x of [42,188])line(x,0,x,n*5+7,'#291b12',1.1)
 }
 if(id%2===0||id===3){
  let x=rand()<.5?55+rand()*38:166+rand()*23
  rect(0,214,256,9,'#311b12')
  rect(0,214,256,1.8,'#b2824d')
  for(let i=0;i<17;i++){
   let u=x+rand()*54-27,y=164+35*rand()
   line(x,208,u,y,'#251f0f',1.38)
   for(let j=0;j<3;j++)oval(u+rand()*13-6,y+rand()*11,2+rand()*2,5+rand()*4,rand()*3,rand()<.4?'#1b2110':'#2c2a14')
  }
  rect(x-11,197,22,17,'#522a13');rect(x-13,196,26,4,'#2b170d')
  rect(x-9,201,3,12,'#794320')
  for(let i=0;i<5;i++){
   let x2=(x<100?129:62)+i*14+3*rand(),h=10+28*rand()
   const glass=rand()<.41?'#1f241bda':'#361710e6'
   rect(x2,214-h,11,h,glass);rect(x2+3,207-h,5,10,glass)
   rect(x2+2,216-h,1,h-4,'#dfad6f7f')
   if(rand()<.53)rect(x2,202,11,7,'#ac6d3e')
  }
 }
 if(id%4===1||id===8){
  const x=65+rand()*123,h=35+rand()*29
  line(x,0,x,h,'#1a1813',1.46)
  const glow=g.createRadialGradient(x,h+6,0,x,h+5,27)
  glow.addColorStop(0,'#ffffdd');glow.addColorStop(.32,'#ffb43e8a');glow.addColorStop(1,'#ff913100')
  rect(x-28,h-23,56,56,glow)
  oval(x,h+6,5,6,0,'#fffadd')
  g.fillStyle='#412015';g.beginPath();g.moveTo(x-6,h-6);g.lineTo(x+6,h-6)
  g.lineTo(x+17,h+5);g.lineTo(x-17,h+5);g.closePath();g.fill()
  rect(x-17,h+5,34,1.8,'#f7af61')
 }
}
