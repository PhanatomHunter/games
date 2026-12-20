import {mesh} from './gl.js'
import {mat4} from 'gl-matrix'
export function fixtures(gl){
 function build(type){const verts=[],ids=[]
  function quad(a,b,c,d,color){const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,k=verts.length;for(const p of [a,b,c,d])verts.push({p,n:n.map(x=>x/l),color});ids.push(k,k+1,k+2,k,k+2,k+3)}
  function box(x,y,z,w,h,d,col){const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
   quad([a,c,g],[b,c,g],[b,e,g],[a,e,g],col);quad([b,c,f],[a,c,f],[a,e,f],[b,e,f],col);quad([a,c,f],[a,c,g],[a,e,g],[a,e,f],col);quad([b,c,g],[b,c,f],[b,e,f],[b,e,g],col);quad([a,e,g],[b,e,g],[b,e,f],[a,e,f],col);quad([a,c,f],[b,c,f],[b,c,g],[a,c,g],col)
  }
  const gold=[255,170,41],dark=[35,36,38],cream=[248,231,190],red=[218,66,33]
  if(type==='gate'){
   for(const side of [-1,1]){box(side*9,4.6,0,.55,9.2,.65,gold);box(side*9,.15,0,2.1,.3,2.1,dark);for(let i=0;i<5;i++)box(side*9,1+i*1.7,.01,.58,.5,.68,dark)}
   box(0,9.2,0,18.6,.55,.7,gold);box(0,9.25,0,6,1.5,.73,dark)
   for(let i=0;i<6;i++)box(-2.5+i,9.25,.38,.8,.72,.05,i%2?cream:gold)
  }else if(type==='coin'){
   for(let i=0;i<16;i++){const a=i*Math.PI/8,b=(i+1)*Math.PI/8;quad([0,0,.13],[Math.cos(a)*.65,Math.sin(a)*.65,.13],[Math.cos(b)*.65,Math.sin(b)*.65,.13],[0,0,.13],gold);quad([Math.cos(a)*.65,Math.sin(a)*.65,-.13],[Math.cos(b)*.65,Math.sin(b)*.65,-.13],[Math.cos(b)*.65,Math.sin(b)*.65,.13],[Math.cos(a)*.65,Math.sin(a)*.65,.13],gold);quad([0,0,-.13],[Math.cos(b)*.65,Math.sin(b)*.65,-.13],[Math.cos(a)*.65,Math.sin(a)*.65,-.13],[0,0,-.13],gold)}box(0,0,.15,.11,.7,.06,cream);box(0,0,-.15,.11,.7,.06,cream)
  }else{
   for(const x of [-3,3])for(const z of [-3,3])box(x,5,z,.35,10,.35,dark)
   box(0,7.6,0,7.3,.35,7.3,cream);box(0,10,0,7.5,.35,7.5,red)
   for(const z of [-3.5,3.5])box(0,8.4,z,7,.12,.12,dark)
   for(const x of [-3.5,3.5])box(x,8.4,0,.12,.12,7,dark)
   for(let i=0;i<12;i++)box(-3.2,.5+i*.63,2.8,1.2,.10,.1,cream)
   for(const x of [-3.8,-2.6])box(x,3.9,2.8,.10,8,.1,dark)
   box(0,11,0,.13,2,.13,dark);box(.85,11.4,0,1.7,.85,.045,gold)
   box(8,.6,0,3.7,1.2,2.2,red);box(8,1.5,0,3.6,.65,2.1,cream)
  }
  const bytes=new ArrayBuffer(verts.length*32),dv=new DataView(bytes)
  verts.forEach((v,i)=>{const o=i*32;for(let j=0;j<3;j++){dv.setFloat32(o+j*4,v.p[j],true);dv.setInt8(o+12+j,Math.round(v.n[j]*127));dv.setUint8(o+16+j,v.color[j])}dv.setUint8(o+15,2);dv.setUint8(o+19,255)})
  return mesh(gl,new Uint8Array(bytes),new Uint16Array(ids),[32,[3,gl.FLOAT,0,0],[3,gl.BYTE,1,12],[1,gl.UNSIGNED_BYTE,0,15],[4,gl.UNSIGNED_BYTE,1,16],[2,gl.FLOAT,0,20],[1,gl.FLOAT,0,28]])
 }
 return {gate:build('gate'),coin:build('coin'),outpost:build('outpost'),matrix:mat4.create()}
}
