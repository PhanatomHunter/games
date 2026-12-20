import {detailedGeometry,detailedPalette} from './detailed-models.js'
import {mesh,texture} from './gl.js'
const C=[[.84,.15,.10],[.08,.09,.10],[.94,.88,.72],[.40,.43,.45],[1,.56,.12],[.03,.04,.05],[.22,.60,.64],[.66,.61,.48]]
const centers=[[1.06,.59,1.38],[-1.06,.59,1.38],[1.06,.59,-1.62],[-1.06,.59,-1.62]]
const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
function builder(){
 const v=[],indices=[]
 function quad(a,b,c,d,slot=0,tag=0){const n=cross(sub(b,a),sub(c,a)),length=Math.hypot(...n)||1;for(const p of [a,b,c,d])v.push({p,n:n.map(x=>x/length),slot,tag});let k=v.length-4;indices.push(k,k+1,k+2,k,k+2,k+3)}
 function box(x,y,z,w,h,l,slot=0,tag=0){let a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2,e=z-l/2,f=z+l/2;
  quad([a,c,f],[b,c,f],[b,d,f],[a,d,f],slot,tag);quad([b,c,e],[a,c,e],[a,d,e],[b,d,e],slot,tag)
  quad([b,c,f],[b,c,e],[b,d,e],[b,d,f],slot,tag);quad([a,c,e],[a,c,f],[a,d,f],[a,d,e],slot,tag)
  quad([a,d,f],[b,d,f],[b,d,e],[a,d,e],slot,tag);quad([a,c,e],[b,c,e],[b,c,f],[a,c,f],slot,tag)
 }
 function beam(a,b,r,slot=1,tag=0,sides=8){const d=sub(b,a),n=Math.hypot(...d);if(n<.001)return;const t=d.map(x=>x/n),u0=cross(t,Math.abs(t[1])>.8?[1,0,0]:[0,1,0]),ul=Math.hypot(...u0),u=u0.map(x=>x/ul),w=cross(t,u);const p=(a,theta)=>a.map((x,i)=>x+r*(Math.cos(theta)*u[i]+Math.sin(theta)*w[i]));for(let j=0;j<sides;j++){let h=j/sides*Math.PI*2,k=(j+1)/sides*Math.PI*2;quad(p(a,k),p(a,h),p(b,h),p(b,k),slot,tag)}}
 function wedge(z0,z1,y0,y1,w0,w1,bottom,slot=0,tag=0){
  const a=[-w0,bottom,z0],b=[w0,bottom,z0],c=[-w1,bottom,z1],d=[w1,bottom,z1],A=[-w0,y0,z0],B=[w0,y0,z0],E=[-w1,y1,z1],F=[w1,y1,z1];
  quad(c,d,F,E,slot,tag);quad(b,a,A,B,slot,tag);quad(a,c,E,A,slot,tag);quad(d,b,B,F,slot,tag);quad(A,E,F,B,slot,tag);quad(a,b,d,c,slot,tag)
 }
 function wheel(j,accent=4){const [x,y,z]=centers[j],tag=(j+1)*8;
  for(let i=0;i<28;i++)for(let k=0;k<8;k++){
   const p=(i,k)=>{const a=i/28*Math.PI*2,b=k/8*Math.PI*2,r=.43+.15*Math.cos(b);return [x+.15*Math.sin(b),y+r*Math.cos(a),z+r*Math.sin(a)]};quad(p(i,k),p(i+1,k),p(i+1,k+1),p(i,k+1),1,tag)
  }
  const outside=x+Math.sign(x)*.155;
  for(let i=0;i<12;i++){let a=i/12*Math.PI*2;beam([outside,y+.11*Math.cos(a),z+.11*Math.sin(a)],[outside,y+.35*Math.cos(a+.09),z+.35*Math.sin(a+.09)],.027,accent,tag,6)}
  beam([x-.17,y,z],[x+.17,y,z],.115,3,tag,12)
  // Tire tread bars are real geometry, not a photograph.
  for(let i=0;i<28;i++){const a=i/28*Math.PI*2;beam([x-.105,y+.578*Math.cos(a),z+.578*Math.sin(a)],[x+.105,y+.578*Math.cos(a+.055),z+.578*Math.sin(a+.055)],.018,5,tag,4)}
 }
 function finish(){const data=new ArrayBuffer(v.length*20),dv=new DataView(data);for(let i=0;i<v.length;i++){const q=v[i],off=i*20;for(let j=0;j<3;j++){dv.setInt16(off+j*2,Math.max(-32767,Math.min(32767,Math.round(q.p[j]*8192))),true);dv.setInt8(off+8+j,Math.round(q.n[j]*127))}dv.setInt16(off+6,q.tag,true);dv.setUint8(off+11,235);dv.setUint16(off+12,Math.round((q.slot+.5)/8*65535),true);dv.setUint16(off+14,32767,true)}return {vertices:new Uint8Array(data),indices:new Uint32Array(indices),triangles:indices.length/3}}
 return {box,beam,wedge,quad,wheel,finish}
}
export function createVehicleGeometry(kind){
 const b=builder(),{box,beam,wedge,quad}=b;
 if(kind==='supercar'){
  box(0,.65,-.05,1.65,.22,4.22,1);wedge(-2.20,-.62,1.02,1.10,.92,1.02,.72,0);wedge(-.62,.95,1.10,1.02,1.02,1.00,.73,0);wedge(.95,2.25,1.02,.81,1,.91,.68,0)
  wedge(-1.0,.62,1.22,1.50,.85,.69,1.00,5,1);wedge(.62,1.18,1.50,1.02,.69,.85,1.0,5,1)
  box(0,1.51,.13,1.39,.055,.95,1);box(0,.65,2.27,1.95,.10,.24,1)
  for(const side of [-1,1]){
   box(side*.94,.83,-.10,.10,.32,1.18,0);box(side*.99,.88,-.48,.035,.17,.48,5)
   for(let j=0;j<4;j++)box(side*1.015,.88,-.67+j*.115,.035,.19,.025,3)
   beam([side*.78,1.12,-.90],[side*.83,1.06,.85],.018,2)
   box(side*1.03,1.22,.55,.28,.10,.17,1);beam([side*.84,1.2,.55],[side*1.03,1.22,.55],.025,1)
   box(side*.68,.95,2.24,.38,.06,.04,2,4)
   for(const x of [side*.55,side*.78])beam([x,1.04,-2.20],[x,1.04,-2.26],.075,0,6,16)
   beam([side*.64,1.03,-1.94],[side*.64,1.40,-1.94],.035,1)
   box(side*.39,.73,-2.24,.29,.15,.11,3)
  }
  box(0,1.43,-1.98,2.11,.065,.37,1);for(let i=0;i<7;i++)box(-.57+i*.19,1.04,-1.45,.07,.022,.52,5)
  box(0,1.075,1.52,.14,.02,1.08,2)
 }else if(kind==='scout'){
  box(0,.91,-.03,1.83,.54,3.91,0);box(0,.61,.0,1.72,.17,4.15,1)
  box(0,1.45,-.38,1.67,.67,2.18,0);box(0,1.85,-.38,1.80,.15,2.40,1)
  box(0,1.52,.73,1.45,.53,.025,5,1);box(0,1.52,-1.49,1.45,.45,.025,5,1)
  for(const side of [-1,1]){
   box(side*.844,1.53,-.35,.025,.46,1.78,5,1);box(side*.86,1.53,-.23,.04,.52,.06,1)
   box(side*.97,.64,-.05,.20,.11,2.23,1)
   for(const z of [-.92,.46]){box(side*.94,1.11,z,.07,.07,.15,3);box(side*.94,.84,z,.07,.07,.15,3)}
   box(side*.95,1.56,.63,.21,.15,.16,1)
   for(const axle of [1.38,-1.62])box(side*.99,1.15,axle,.32,.14,1.34,1)
   beam([side*.68,1.93,-1.30],[side*.68,1.93,.61],.04,3)
   box(side*.72,.96,1.98,.39,.28,.06,2,4)
   box(side*.75,.97,-2.03,.23,.24,.05,0,6)
  }
  box(0,.71,2.05,2.05,.22,.31,1);box(0,1.13,1.40,1.70,.10,1.10,0)
  box(0,1.00,2.00,.82,.26,.03,1);for(let j=0;j<7;j++)box(-.32+j*.106,1,2.024,.04,.22,.02,3)
  for(let j=0;j<5;j++)box(0,2.0,-1.2+j*.41,1.45,.05,.06,3)
  for(const x of [-.52,-.17,.17,.52])box(x,1.98,.67,.24,.17,.08,2,4)
  beam([0,1.30,-1.99],[0,1.30,-2.22],.49,1,0,24);beam([0,1.30,-2.23],[0,1.30,-2.25],.27,3,0,12)
  box(.72,.98,-2.12,.27,.42,.22,4)
 }else{
  box(0,.71,-.08,1.52,.20,3.85,1);wedge(.49,2.02,1.00,.78,.76,.64,.64,6);wedge(-2.1,-.62,.97,1.08,.67,.83,.62,6)
  for(const side of [-1,1]){
   beam([side*.81,.80,-1.95],[side*.81,1.83,-.65],.065,4);beam([side*.81,1.83,-.65],[side*.72,1.83,.38],.065,4);beam([side*.72,1.83,.38],[side*.80,.76,1.47],.065,4)
   beam([side*.80,.76,1.47],[side*.81,.80,-1.95],.065,4);beam([side*.81,.86,-.8],[side*.76,1.50,.46],.045,4)
   box(side*.39,1.01,-.17,.50,.40,.51,1);box(side*.39,1.32,-.45,.50,.65,.16,1)
   for(const z of [-1.62,1.38])beam([side*.69,.83,z],[side*1.06,.59,z],.05,3)
   box(side*.60,.94,1.94,.26,.13,.1,2,4);box(side*.60,.94,-2.10,.22,.12,.08,0,6)
  }
  for(const z of [-.65,.38])beam([-.81,1.83,z],[.81,1.83,z],.065,4)
  beam([-.81,1.83,-.65],[.72,1.83,.38],.045,4);beam([.81,1.83,-.65],[-.72,1.83,.38],.045,4)
  for(const x of [-.52,-.18,.18,.52])box(x,1.94,.41,.23,.18,.1,2,4)
  box(0,.98,-1.55,1.2,.24,.66,3);for(let j=0;j<8;j++)box(-.46+j*.13,1.15,-1.55,.07,.11,.57,1)
 }
 for(let j=0;j<4;j++)b.wheel(j,kind==='supercar'?3:4)
 return b.finish()
}
export function palette(gl,kind,alternate=false){
 const colors=C.map(c=>c.slice());colors[0]=kind==='supercar'?(alternate?[.96,.68,.12]:[.86,.09,.065]):kind==='scout'?(alternate?[.28,.38,.27]:[.73,.49,.22]):[.10,.55,.58]
 const paint=new Uint8Array(256*256*4),rm=new Uint8Array(paint.length)
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){const k=(y*256+x)*4,slot=Math.floor(x/32);for(let j=0;j<3;j++){paint[k+j]=Math.round(colors[slot][j]*255);rm[k+j]=j===0?(slot===1?220:95):j===1?(slot===3?220:60):0}paint[k+3]=rm[k+3]=255}
 return [texture(gl,paint,gl.CLAMP_TO_EDGE,2),texture(gl,rm,gl.CLAMP_TO_EDGE,2)]
}
export function selectVehicle(renderer,kind,skin=0){
 if(!renderer.originalTruck)renderer.originalTruck=renderer.truck
 if(renderer.modelKind===kind&&renderer.modelSkin===skin)return
 if(renderer.customTruck){renderer.customTruck.dispose();renderer.customTruck=null}
 if(renderer.customMaps)for(const t of renderer.customMaps)renderer.gl.deleteTexture(t)
 renderer.customMaps=null;renderer.modelKind=kind;renderer.modelSkin=skin
 if(kind==='original'||kind==='scout'){renderer.truck=renderer.originalTruck;return}
 const {vertices,indices}=detailedGeometry(kind),gl=renderer.gl
 renderer.customTruck=mesh(gl,vertices,indices,[20,[4,gl.SHORT,0,0],[3,gl.BYTE,1,8],[1,gl.UNSIGNED_BYTE,1,11],[2,gl.UNSIGNED_SHORT,1,12],[4,gl.UNSIGNED_BYTE,1,16]])
 renderer.truck=renderer.customTruck;renderer.customMaps=detailedPalette(gl,kind,!!skin)
}
