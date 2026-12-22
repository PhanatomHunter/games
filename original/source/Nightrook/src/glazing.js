import * as T from 'three'

// Pane layout in the native 1536 x 1024 coordinate system of facade atlas 17.
// The mask describes physical openings, independent of the colours of the
// lamps, curtains or furnishings in that atlas. R = glass, G = metal bars.
// Extents, head rail, sash uprights and exterior fixtures for each bay.
const bays=[
 [40,30,370,187,70,[109,207,302],[[39,138,65,49]]],
 [423,27,759,188,79,[471,519,568,618,687],[[548,143,66,45]]],
 [807,31,1139,189,69,[834,920,1017,1099]],
 [1201,28,1522,169,67,[1252,1349,1442],[[1450,77,74,61],[1213,155,218,17]]],
 [27,286,385,441,322,[71,126,207,294,348]],
 [420,287,754,441,340,[463,506,588,637,679],[[685,290,69,50],[441,402,201,42]]],
 [799,283,1138,440,319,[839,890,975,1070,1101]],
 [1187,284,1523,441,324,[1240,1296,1352,1400,1450]],
 [29,542,368,704,552,[46,206,343],[[30,550,120,68]]],
 [422,541,752,700,592,[508,599,684],[[432,545,63,46]]],
 [803,540,1138,699,581,[881,928,975,1022,1069],[[934,645,69,52]]],
 [1199,537,1520,697,577,[1244,1287,1365,1443,1466],[[1466,538,54,51]]],
 [32,799,371,960,836,[108,147,192,234,281,330],[[29,795,76,54],[31,841,76,120]]],
 [421,798,752,960,838,[480,524,581,685,729]],
 [804,797,1141,962,836,[878,968,1062,1097]],
 [1199,798,1518,955,843,[1266,1321,1377,1451],[[1194,794,68,54],[1198,908,95,51]]]
]

export function makeGlazing(anisotropy){
 const mask=document.createElement('canvas')
 mask.width=1536;mask.height=1024
 const g=mask.getContext('2d',{alpha:false})
 g.fillStyle='black';g.fillRect(0,0,mask.width,mask.height)
 bays.forEach(([x,y,right,sill,rail,posts,fixtures=[]],tile)=>{
  const w=right-x,h=sill-y
  g.save()
  g.beginPath();g.rect(x,y,w,h);g.clip()
  g.fillStyle='#f00';g.fillRect(x,y,w,h)
  g.fillStyle='#0f0'
  g.fillRect(x,rail-3,w,6)
  for(const u of posts)g.fillRect(u-3,y,6,h)
  // Fine grilles and vent lights are anchored to the frame, never the room.
  if(rail-y>22){
   g.fillRect(x,Math.floor((rail+y)/2),w,2)
   for(let u=x+32;u<right;u+=32)g.fillRect(u,y,2,rail-y)
  }
  if([0,2,4,9,11,14].includes(tile)){
   for(let u=x+18;u<right;u+=46)g.fillRect(u,rail,1.6,sill-rail)
   g.fillRect(x,sill-22,w,1.8)
  }
  if([1,3,5,7,10,15].includes(tile)){
   const end=tile===3?1349:right
   for(let v=rail+7;v<sill;v+=7)g.fillRect(x,v,end-x,2)
  }
  g.fillStyle='black'
  for(const r of fixtures)g.fillRect(...r)
  g.restore()
 })
 const t=new T.CanvasTexture(mask)
 t.anisotropy=anisotropy
 return t
}

