import * as T from 'three'
import {roll} from './engine/district.js'
import {remiges} from './crow-wing.js'
const V=T.Vector3
const {abs,min,max,sin,cos,PI,pow,sqrt,round}=Math
const tau=2*PI
const lerp=(a,b,t)=>a+(b-a)*t
const ramp=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)

// Registration of the lateral study. Distances in this file are in bird space,
// where the soles are at -.306 and the tip of the bill points down -Z.
const anatomical=(x,y,z)=>new V(z/1300,(610-y)/1300,(x-589)/1300)
function section(rows,u){
 const v=T.MathUtils.clamp(u,0,rows.length-1.000001),i=v|0,t=v-i
 const a=rows[max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[min(i+2,rows.length-1)]
 return b.map((x,j)=>x+.5*t*((c[j]-a[j])+t*(2*a[j]-5*x+4*c[j]-d[j]+t*(3*(x-c[j])+d[j]-a[j]))))
}
// Paired ventral and dorsal contours and the transverse radius. Rings change
// their inclination over the sternum and converge behind the folded wing.
const trunk=[
 [361,15,361,15,0],[322,22,404,21,42],[275,44,453,44,75],
 [234,77,491,82,96],[220,113,516,117,103],[236,161,542,157,101],
 [251,207,568,190,101],[238,261,607,218,116],[231,328,656,249,137],
 [237,392,705,273,150],[254,460,764,306,160],[287,522,819,341,162],
 [332,583,866,379,154],[397,641,922,419,140],[481,683,966,460,123],
 [579,700,1006,501,106],[694,707,1054,550,85],[796,696,1098,598,64],
 [963,678,1081,633,38],[1058,661,1058,661,0]
]
// Keep the eye, bill and skull registered to the same head frame. Below
// the jaw, a second set of station curves describes the stretched neck,
// keel and rump. Interpolating by ring keeps the nape out of the throat.
function skull(out,q){
 return out.set(q.x,.868*q.y-.266,q.z-.222)
}
const flying=trunk.slice(0,5).map(([a,b,c,d])=>{
 const l=skull(new V(),anatomical(a,b,0)),r=skull(new V(),anatomical(c,d,0))
 return [l.z,l.y,r.z,r.y]
}).concat([
 [-.491,.033,-.245,.101],[-.464,.008,-.201,.09],
 [-.418,-.016,-.154,.083],[-.358,-.037,-.112,.082],
 [-.30,-.055,-.066,.081],[-.242,-.076,-.02,.08],
 [-.188,-.093,.039,.075],[-.129,-.108,.093,.067],
 [-.062,-.124,.136,.059],[.009,-.132,.18,.047],
 [.074,-.131,.218,.039],[.137,-.118,.264,.026],
 [.201,-.102,.307,.009],[.284,-.077,.332,-.018],[.363,-.045,.363,-.045]
])
function skin(angle,row,lift=0){
 const [a,b,c,d,r]=section(trunk,row),w=.5-.5*cos(angle)
 const puff=lift*(.85+.15*cos(angle*4.))
 const v=anatomical(lerp(a,c,w)-puff*cos(angle),lerp(b,d,w)-puff*cos(.196*row),
  (r+puff)*sin(angle))
 const [z0,y0,z1,y1]=section(flying,row),f=puff/1300
 v.air=new V(v.x*(1-.052*ramp(6,12,row)),lerp(y0,y1,w)+
   f*lerp(.868,-cos(angle),ramp(3,8,row)),lerp(z0,z1,w)-f*cos(angle)*.89)
 return v
}
export function buildCrow(hero=true,billOnly=false){
 const pos=[],closed=[],uv=[],custom=[],tri=[],p=new V(),q=new V()
 let serial=0
 // Each batch has independent UVs. Matching ring order is retained in both
 // poses, including the feather edges, so the GPU can blend during touchdown.
 function grid(nx,ny,kind,side,make){
  const k=pos.length/3,seed=roll(3,29,serial++,102)
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const a=i/nx,b=j/ny
   make(a,b,p,q,seed)
   pos.push(p.x,p.y,p.z);closed.push(q.x,q.y,q.z)
   uv.push(a,b);custom.push(kind,side,seed)
   if(i*j){
    const f=k+j*(nx+1)+i
    tri.push(f-nx-2,f-1,f,f-nx-2,f,f-nx-1)
   }
  }
 }
 function surface(nx,ny,kind,make){
  grid(nx,ny,kind,0,(u,t,p,q,r)=>{const v=make(u,t,r);q.copy(v);if(v.air)p.copy(v.air);else skull(p,q)})
 }
 function tube(points,radii,kind,leg=0,segs=9){
  const last=points.length-1
  const frames=points.map((p,i)=>{
   const along=points[min(last,i+1)].clone().sub(points[max(0,i-1)]).normalize()
   const axis=new V(1,0,0).cross(along).normalize()
   return [axis,along.clone().cross(axis)]
  })
  grid(segs,last,kind,leg,(u,t,p,q)=>{
   const i=round(t*last),[a,b]=frames[i]
   q.copy(points[i]).addScaledVector(a,cos(u*tau)*radii[i]).addScaledVector(b,sin(u*tau)*radii[i])
   if(leg)p.copy(q)
   else if(points[i].air)p.copy(q).sub(points[i]).add(points[i].air)
   else skull(p,q)
  })
 }
 function silk(a,b,c,r,leg=0){
  tube([a,b,c],[r,r*.68,r*.019],6,leg,3)
 }
 function coat(){
  surface(hero?92:21,hero?84:20,0,(u,t)=>skin(tau*u,19*t))
  if(!hero)return
  // Uneven staggered tracts. Short crown feathers sweep back, the throat
  // feathers point down, and longer hackles flare over the scapulars.
  for(let j=0;j<46;j++){
   const row=.18+j*.38
   const count=round(16+37*ramp(0,3,row)-19*ramp(14,18,row))
   for(let i=0;i<count;i++){
    const r=roll(i,j,5,67),d=roll(i,j,8,22),m=roll(i,j,91,17)
    const theta=tau*(i+.5*(j%2)+.6*(r-.5))/count,k=row+.36*d
    const center=skin(theta,k),head=k<6
    const whisker=k>4&&cos(theta)>.57
    const throat=ramp(3.8,6,k)*(1-ramp(8,11,k))*ramp(.16,.7,cos(theta))
    if(head&&Math.hypot(center.z+.205,center.y-.390)<.032)continue
    const width=tau/count*(.46+.39*r)
    const length=(.64+.48*d)*(head?.89:whisker?1.46:1.17)+.39*throat
    const sweep=(m-.5)*.174+sin(theta)*(head?.37:.118)+.11*throat*sin(theta*3)
    const h=((head?3.65:whisker?12.4:8.9)+4.2*throat)*(.57+.87*m)
    surface(3,4,10,(u,t)=>{
     const f=2*u-1,w=pow(max(0,1-t**3),.59)*(.68+.33*sin(t*PI))
     return skin(theta+f*w*width+sweep*t,k+length*t,
       h*(t*(1.73-.69*t)-.24*f*f+.063*(1-abs(f)))-1.6)
    })
    if(d<.45&&cos(theta)<-.3&&k>7)continue
    // Detached barbules break up the silhouette under the jaw and belly.
    const strands=head?1:whisker?4:2
    for(let b=0;b<strands;b++){
     const l=length*(.79+.53*roll(i,j,b,2)),a=theta+width*(b/strands-.46)
     const tip=skin(a+sweep*.93,k+l,h*(1+roll(i,j,b,41)*.61))
     silk(skin(a,k,-1),skin(a+sweep*.61,k+.56*l,h*.98),tip,head?.00059:.00093)
    }
   }
  }
 }
 function mantle(){
  if(!hero)return
  // The spinal tract overlaps both shoulders and the bases of the tail.
  // It continues around the neck and masks the changing angle of the
  // thoracic rings as the animal raises its head for landing.
  for(let j=0;j<15;j++){
   const row=3.45+j*.908
   const count=j<4?12:10
   for(let i=0;i<count;i++){
    const k=roll(i,j,4,32),r=roll(i,j,82,8)
    const a=((i+.18+.32*(j%2)+.4*k)/count-.5)*2.44
    const h=(.39+.61*ramp(3,8,row))*(17.6+8.8*r)
    const station=row+r*.36
    const len=(1.87+.85*k)*(1-.147*abs(a))
    grid(6,7,3,0,(u,t,p,q)=>{
     const f=u*2-1,b=1-(1-t)**1.4
     const span=f*(.234+.104*k)*sqrt(max(.002,1-b**6))*(.34+.76*sin(2.44*b))
     const theta=PI+a*(1+.16*b)+span
     const l=h*(b*(1.6-.76*b)-.244*f*f+.075*(1-abs(f)))-4
     const v=skin(theta,min(18.9,station+len*b),l)
     q.copy(v)
     q.y+=.00077*l
     q.z+=.054*ramp(13,17,station)*b
     p.copy(v.air)
     p.y+=.00057*l+.006*b
     p.z+=.087*ramp(13,17,station)*b
    })
   }
  }
 }
 function face(){
  for(const side of [-1,1]){
   const orb=(x,y,z)=>anatomical(323+x,103+y,side*z)
   // Tear line and orbital ring have separate contours and a small brow.
   surface(hero?52:14,hero?14:6,5,(u,t)=>{
    const a=u*tau,r=18.9*sin(PI*t)
    return orb(r*cos(a),r*.977*sin(a),96+12.6*cos(PI*t)-.33*r*sin(a)*-1)
   })
   if(!hero)continue
   surface(56,13,11,(u,t)=>{
    const a=u*tau,b=t*tau,r=19.8+2.65*cos(b)
    return orb(r*cos(a),r*.97*sin(a),96+2.35*sin(b)+5.5*sin(a))
   })
   for(let i=0;i<134;i++){
    const a=i/134*tau,m=roll(i,side,67,17),k=roll(i,6,3,12)
    const dx=cos(a),dy=sin(a),r=22+4*m,l=9+k*22
    const h=95+dy*5.5
    silk(orb(r*dx,r*dy,h-.5),orb(dx*(r+5)+l*.32,(r+5)*dy,h+4),
      orb(dx*(r+l*.65)+l*.58,dy*(r+l*.66)+l*.25,h+6*m),.00089)
   }
  }
 }
 function bill(){
  // Transverse rings of the culmen and lower jaw. The overshooting
  // hooked tip and dark gap between the tomia remain separate at all LODs.
  const rings=[[296,103,140,162,64],[262,82,140,170,66],[231,84,139,173,57],
    [196,94,141,176,47],[158,106,146,177,35],[125,124,154,176,23],
    [101,144,164,174,12],[85,163,172,175,5],[79,177,177,177,0]]
  for(const upper of [true,false]){
   surface(hero?44:14,hero?48:12,upper?4:8,(u,t)=>{
    const a=u*tau,s=sin(a),[x,top,line,base,w]=section(rings,t*(upper?8:7.12))
    const lip=upper?line-.94:line+1.13
    return anatomical(x,lip+(upper?-1:1)*(s>0?s*(upper?lip-top:base-lip):s*.86),cos(a)*w*(upper?1:.932))
   })
  }
  surface(3,30,9,(u,t)=>{
   const [x,,line,,w]=section(rings,t*7.18)
   return anatomical(x,line,(2*u-1)*.95*w)
  })
  if(!hero)return
  for(const s of [-1,1]){
   surface(18,12,9,(u,t)=>anatomical(210+13*cos(u*tau)*sin(t*PI),111+4.9*sin(u*tau)*sin(t*PI),s*(42.5+2.9*cos(t*PI))))
   for(let i=0;i<253;i++){
    const m=roll(i,s,7,34),r=roll(i,s,52,19),b=roll(i,1,s,21),a=PI*.5*r
    const L=32+52*m+8*cos(a*4)-12*sin(a)**6
    const x=265+b*16,y=140-59*sin(a),z=s*68*cos(a)
    silk(anatomical(x,y,z),anatomical(x-L*.52,y-4-m*3,z*.93+s*4),
     anatomical(x-L,y+r*12-6*b,z*.79+s*5*m),.00053+m*.00058)
   }
   // A short fan of rictal bristles sweeps diagonally over the nares.
   for(let i=0;i<88;i++){
    const k=roll(s,i,14,7),r=roll(s,51,i,18)
    silk(anatomical(263+k*32,88+42*r,s*(53+9*r)),anatomical(220+k*24,82+43*r,s*(42+15*r)),
     anatomical(178+k*27,92+41*r,s*(29+19*r)),.0007)
   }
   for(let i=0;i<58;i++){
    const m=roll(i,s,32,18),x=236+49*m,y=159+12*roll(s,i,33,1),z=s*58*roll(i,s,1,86)
    silk(anatomical(x+11,y,z),anatomical(x-6,y+10,z+s*7),anatomical(x-22-m*25,y+7+12*m,z+s*6),.00077)
   }
  }
 }
 function foot(s){
  const at=(x,y,z)=>new V((.071+x)*s,y,z),leg=2*s
  const shape=[[-.023,.031,.009,.014],[-.018,-.033,.033,.031],[-.013,-.065,.057,.030],
   [.001,-.106,.069,.024],[.001,-.13,.07,.014],[.001,-.144,.067,.008]]
  const thigh=(a,t,r=0)=>{
   const [x,y,z,w]=section(shape,t*5)
   return at(x+(w+r)*sin(a),y,z+(w+r)*1.19*cos(a))
  }
  grid(25,15,0,leg,(u,t,p,q)=>{p.copy(thigh(u*tau,t));q.copy(p)})
  for(let i=0;i<250;i++){
   const a=tau*i/250,k=roll(i,1,s,78),b=.172+.446*k
   const w=roll(i,s,3,4)
   silk(thigh(a,b),thigh(a+.05,b+.17,.006),thigh(a+.12,b+.296+.089*w,.003+.008*w),.00113,leg)
   if(i%2===0)grid(3,4,10,leg,(u,t,p,q)=>{
    q.copy(thigh(a+(2*u-1)*.22*(1-t*t)+.16*t,b+(.31+.092*w)*t,.006*t+.004*w))
    p.copy(q)
   })
  }
  const hock=at(.001,-.129,.070),ankle=at(.007,-.283,-.011)
  const joint=(t)=>hock.clone().lerp(ankle,t)
  tube([hock,joint(.11),joint(.44),joint(.82),ankle,at(.008,-.294,-.011)],
   [.013,.012,.0103,.0108,.0147,.011],7,leg,14)
  // The overlapping transverse scutes change pitch over the ankle joint.
  for(let i=0;i<13;i++){
   const d=i/13+.004*sin(i*2.4),r=.011+.0021*(1-sin(d*PI))
   tube([joint(d),joint(d+.045),joint(d+.072)],[r-.0007,r+.00051,r+.00009],7,leg,13)
  }
  for(const [dx,dz,l] of [[-.042,-.078,1],[.004,-.104,1.13],[.055,-.073,.94],[-.019,.064,1]]){
   const extent=Math.hypot(dx,dz),x=dx/extent,z=dz/extent
   function toe(a){
    const flex=sin(PI*a)
    return at(.007+dx*a+.006*flex,-.296+.011*(1-a)**6+.0017*cos(a*PI*5),-.014+dz*a)
   }
   const last=toe(1),digit=3*s
   tube(Array.from({length:16},(_,k)=>toe(k/15)),Array.from({length:16},(_,k)=>l*(.0082-.002*k/15+.0013*cos(k/15*5*PI))),7,digit,11)
   for(let k=0;k<10;k++){
    const t=.045+.092*k,r=l*(.0097-.002*t+.00105*cos(t*PI*5))
    tube([toe(t-.034),toe(t),toe(t+.038)],[r-.0017,r,r-.0013],7,digit,8)
   }
   const claw=(d,h)=>new V(last.x+s*x*d,h,last.z+z*d)
   tube([toe(.92),claw(0,-.294),claw(.007,-.291),claw(.015,-.293),claw(.021,-.298),claw(.025,-.306)],
    [.0052,.0055,.0048,.0034,.0021,.00016],12,digit,11)
  }
 }
 if(!billOnly){
  coat();mantle();face()
  remiges(grid,hero)
  if(hero){foot(-1);foot(1)}
 }
 bill()
 const g=new T.BufferGeometry()
 g.setIndex(tri)
 g.setAttribute('position',new T.Float32BufferAttribute(closed,3))
 g.computeVertexNormals()
 g.setAttribute('nFold',g.attributes.normal.clone())
 g.setAttribute('pFold',g.attributes.position)
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('plume',new T.Float32BufferAttribute(custom,3))
 g.computeVertexNormals()
 return g
}
