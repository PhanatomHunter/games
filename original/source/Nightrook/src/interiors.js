import * as T from 'three'
import {dressing} from './window-dressing.js'

// Each face of this cubemap holds the corresponding wall of 16 rooms.
// CubeTexture reads rows from top to bottom. The order is +X,-X,+Y,-Y,+Z,-Z.
// Local axes point to the right, upwards and from the street into the room.
export function makeInteriors(rooms,plaster){
 const size=256,tw=rooms.width/4,th=rooms.height/4
 const faces=Array.from({length:6},(_,face)=>{
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=size*4
  const g=sheet.getContext('2d',{alpha:face===5})
  g.imageSmoothingQuality='high'
  for(let i=0;i<16;i++){
   const x=i%4,y=i>>2
   g.save()
   g.translate(x*size,y*size)
   g.beginPath();g.rect(0,0,size,size);g.clip()
   if(face===5){dressing(g,i)}else if(face===2||face===3){
    // The rear wall meets the bottom of +Y and the top of -Y.
    const floor=face===3
    g.drawImage(plaster,x*192,y*192,256,256,0,0,size,size)
    g.globalCompositeOperation='multiply'
    g.fillStyle=floor?'#96613e':'#bc9265';g.fillRect(0,0,size,size)
    g.globalCompositeOperation='source-over'
    if(floor){
     for(let j=0;j<=size;j+=16){
      g.fillStyle='#150b068f';g.fillRect(0,j,size,1.3)
      g.fillRect((j*7+i*41)%size,j,1,16)
      g.fillStyle='#ffcb961c';g.fillRect(0,j+1,size,1.6)
     }
    }else{
     g.fillStyle='#1f100bbb'
     for(const j of [16,230])g.fillRect(0,j,size,10)
     g.fillRect(121,0,3,129);g.fillRect(85,114,78,14)
     g.shadowColor='#ffad56';g.shadowBlur=22
     g.fillStyle='#ffe8b7';g.fillRect(89,117,70,6)
    }
    const glow=g.createRadialGradient(128,124,8,128,124,170)
    glow.addColorStop(0,'#ffb34c55');glow.addColorStop(1,'#140806b8')
    g.fillStyle=glow;g.fillRect(0,0,size,size)
   }else{
    // Crop out the original black window bars. A narrower section of the
    // furnishing atlas supplies each side return in the same light.
    const side=face<=1,k=side?(i+(face?5:11))%16:i
    const sx=(k%4+(side?(face?.03:.38):.025))*tw
    g.drawImage(rooms,sx,((k>>2)+.038)*th,tw*(side?.59:.95),th*.924,0,0,size,size)
    if(side){
     const grad=g.createLinearGradient(face?0:size,0,face?size:0,0)
     grad.addColorStop(0,'#160c089e');grad.addColorStop(.65,'#190e0936');grad.addColorStop(1,'#12090882')
     g.fillStyle=grad;g.fillRect(0,0,size,size)
    }
    g.fillStyle='#0d070697';g.fillRect(0,0,size,5);g.fillRect(0,size-8,size,8)
   }
   g.restore()
  }
  return sheet
 })
 const map=new T.CubeTexture(faces)
 map.colorSpace=T.SRGBColorSpace
 map.generateMipmaps=true
 map.minFilter=T.LinearMipMapLinearFilter
 map.needsUpdate=true
 return map
}

