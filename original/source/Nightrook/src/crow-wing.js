import {roll} from './engine/district.js'
const {sin,cos,PI,hypot,max,min,abs,sqrt,pow}=Math
const lerp=(a,b,t)=>a+(b-a)*t
const saturate=x=>max(0,min(1,x))
// Half-span, elevation and sweep of each primary. The emarginated fingers
// turn up and separate on the outside of the hand, broadening at the wrist.
const fingers=[
 [1.011,.092,-.233],[1.161,.107,-.163],[1.23,.115,-.057],[1.244,.111,.041],
 [1.203,.096,.14],[1.142,.084,.226],[1.062,.067,.287],[.97,.061,.317],
 [.89,.048,.327],[.813,.045,.339],[.737,.039,.352]
]
// Folded tips in the same profile as the trunk. Surface depth is maximum
// over the carpal joint, then drops into the long train above the tail.
const contour=[
 [393,294,321,116],[451,280,416,148],[530,251,515,164],
 [633,231,591,162],[754,254,653,149],[870,331,698,128],
 [1004,453,737,111],[1169,592,775,95],[1356,746,822,77],[1500,855,858,56]
]
function depth(x,y){
 let i=1
 while(i<contour.length-1&&contour[i][0]<x)i++
 const a=contour[i-1],b=contour[i],f=saturate((x-a[0])/(b[0]-a[0]))
 const top=lerp(a[1],b[1],f),bottom=lerp(a[2],b[2],f)
 const cross=saturate((y-top)/(bottom-top))
 return lerp(a[3],b[3],f)-(.5+.5*saturate((1100-x)/400))*(cross-.48)**2*124
}
function perch(out,s,x,y,lift){
 out.set(s*(depth(x,y)+lift)/1300,(610-y)/1300,(x-589)/1300)
}
function halfWidth(t,f,kind,r){
 const w=(.76+.31*sin(t*PI*.98))*(1+.14*f)
 // The first primaries have a pinched leading vane, rounded and worn
 // instead of a pointed leaf. A few notches are part of the geometry.
 const base=w*sqrt(max(.018,1-t**(kind===3?7:11)))*(.22+.78*saturate(t*5.3))
 const nick=t>.78?.174*max(0,sin(27*f+7*r))*saturate((t-.78)*10):0
 return base*(1-nick)
}
export function remiges(grid,hero){
 for(const s of [-1,1]){
  // Sweep through the wrist follows a muscular cambered leading edge.
  const hand=t=>-.129-.128*sin(2.08*t)+.014*sin(6.4*t)
  const arch=t=>.063+.046*sin(2.72*t)
  grid(hero?24:8,hero?37:9,14,s,(u,t,p,q)=>{
   const a=u*2*PI,x=.04+.606*t
   const w=sin(PI*t)**.39
   p.set(s*x,arch(t)-.008+.032*w*sin(a),hand(t)+.074*w*(1+cos(a))+.013)
   const px=456+437*t,y=341+100*t+w*(83-22*t)*cos(a)
   perch(q,s,px,y,-28+18*w*sin(a))
  })
  function plume(kind,root,tip,width,rise,bow,fold,slit=0,under=false){
   const [x,y,z]=root,[X,Y,Z]=tip,[a,b,c,d,e,h]=fold
   const len=hypot(X-x,Z-z),len2=hypot(c-a,d-b)
   const tx=(X-x)/len,tz=(Z-z)/len,fx=(c-a)/len2,fy=(d-b)/len2
   const cover=kind===3
   grid(hero?(cover?8:14):3,hero?(cover?12:25):(cover?3:7),kind,s,(u,t,p,q,r)=>{
    const f=u*2-1
    t=1-pow(1-t,1.56)
    const w=halfWidth(t,f,kind,r),wave=sin(t*PI)
    const twist=.53+.5*sin(r*28.3)
    const notch=slit*saturate((t-.407)/.332)
    const strip=w*f*(1-notch*(f>0?.49:.64))
    // Distinct worn tips, a slightly convex vane and a raised rachis.
    const tipWear=max(0,cos(16*f+31*r))*(.003+.01*r)+.005*max(0,sin(27*f-9*r))
    const tangent=t-(tipWear+(cover?.026:.013)*f*f)*(t**8)
    const ridge=.063*(1-f*f)+.039*max(0,1-4.8*abs(f))
    const side=width*strip+bow*wave*(1-.67*slit)
    const yy=lerp(y,Y,tangent)+wave*rise+width*w*(.085*(1-abs(f))-.123*f-.061*f*f+ridge)
    p.set(s*(lerp(x,X,tangent)+tz*side),yy+slit*(t**6-t)*.044+twist*.003*sin(7*t),
      lerp(z,Z,tangent)-tx*side)
    if(kind===1){
     p.y+=.011*sin(5*t+3*r)+slit*(.035*t**4-.017*wave)
     p.z+=.011*sin(3.2*t+2*r)*t-.012*slit*t**3
    }
    if(cover){
     // Cap the shoulder with cambered, overlapping rows. The underside
     // mirrors the exposed arm, with a thinner lining towards the wrist.
     const span=saturate((abs(p.x)-.04)/.606)
     const v=saturate((p.z-hand(span))/.39)
     const level=arch(span)-.028-.053*v*v+.052*sin(pow(v,.63)*PI)
     const raised=(h-21)*.00132+width*w*(.082-.093*f-.245*abs(f)+ridge)+.004*r
       +.009*wave-.009*(1-t)**3+.004*t**6
     p.y=under?arch(span)-.029-.072*v*v-.027*sin(v*PI)-raised:level+raised+.006
    }
    const cross=e*strip+(cover?8:15)*wave
    const lift=h+6*wave+e*w*(ridge-.124*f-.225*abs(f))+(r-.5)*4.6-(cover?76:29)*pow(1-t,3)
    perch(q,s,lerp(a,c,tangent)-fy*cross,lerp(b,d,tangent)+fx*cross,under?-36+wave*3:lift)
   })
  }
  for(let i=0;i<fingers.length;i++){
   const r=i/(fingers.length-1),k=roll(i,78,s,8)
   const fold=[635-78*r,303+85*r,1465-356*r+43*sin(4.5*r)+23*k,830-191*r+59*sin(r*PI)-36*r**3+13*(k-.5),37+26*r,4+13*r]
   plume(1,[.535-.12*r,.104-.05*r,-.214+.182*r],fingers[i],
     .079+.02*r,.012+.013*r,-.032+.017*r,fold,saturate(1.10-i*.135))
  }
  // Two thumb feathers break the leading edge just inside the hand.
  for(let i=0;i<2;i++){
   plume(2,[.451,.114,-.223],[.657-.034*i,.116-.021*i,-.243+.037*i],
    .032,.01,-.009,[514,306,689+58*i,304+36*i,24,36])
  }
  // The shorter, rounder secondaries step back in an arc over the elbow.
  for(let i=0;i<15;i++){
   const t=i/14,k=roll(i,45,s,91)
   const end=.184+.155*sin(t*2.34)+.029*sin(t*3.29)+.03*k
   const fold=[474+137*t,348-44*t,651+t*465,587+141*t+14*k,43+9*t,19-5*t]
   plume(2,[.083+.369*t,.054+.027*t,-.072-.076*t],
    [.119+.575*t,.002+.043*t-.018*sin(t*PI)+.011*k,end],.053+.011*k+.011*t,.029,-.032,fold)
  }
  // Tertials over the shoulder. They conceal the axillary gap as the arm rises.
  for(let i=0;i<8;i++){
   const t=i/7
   plume(2,[.044+.079*t,.084,-.063],[.086+.228*t,.012+.011*t,.259+.054*t],.05,.017,-.024,
    [447+97*t,315,555+216*t,495+99*t,36,20])
  }
  for(let row=0;row<(hero?5:2);row++){
   const count=[14,15,17,20,24][row]
   for(let i=0;i<count;i++){
    const k=roll(i,s,row,76),r=roll(i,s,row,99),t=(i+.47*(row%2)+.32*(k-.5))/(count-1)
    const a=row/4,bt=t*t
    const x=.054+.56*t-.019*a,y=arch(t),z=hand(t)
    const X=x+.023+t*(.11+.125*t)*(1-.68*a)+.017*(r-.5)
    const Z=z+(.287+.097*sin(t*2.87)-.128*bt*bt)*(1-.846*a)+.034*(k-.5)
    const Y=y+.006+(.063*a-.072)*(1.17-.41*t)+.013*k
    // Greater coverts run in a low arc. The two innermost rows fold
    // across the shoulder, rather than terminating at a vertical seam.
    const startX=433+282*t+14*r,startY=320+48*t-61*sin(PI*t)-31*a
    const endX=501+422*t+75*t*t+42*sin(t*PI)-179*a*t+24*(r-.5)
    const endY=433+172*t+22*sin(t*3.9)-(114+116*t)*a+23*(k-.5)
    plume(3,[x,y+.019*a,z+.002-.012*k],[X,Y,Z],.05+.009*r-.019*a,
      .039-.022*a,-.013-.014*t,[startX,startY,endX,endY,46-20*a+5*k,32+8.7*row-12*t])
    if(hero&&row<3){
     const stretch=.93-.077*row
     plume(3,[x,y,z+.022],[X+.022*k,Y,lerp(z,Z,stretch)],.047-.005*row,
      -.018,-.013,[startX,startY,endX,endY,28,24+5*row-4*t],0,true)
    }
   }
  }
 }
 // Six pairs of rectrices, independently arched. Folded, they lie one
 // above the other under the far end of the primaries.
 for(let i=0;i<12;i++){
  const s=(i-5.5)/5.5,k=abs(s),r=roll(i,44,7,11)
  grid(hero?14:4,hero?24:7,1,0,(u,t,p,q)=>{
   t=1-pow(1-t,1.69)
   const f=u*2-1,w=f*halfWidth(t,f,2,r)
   const dx=.306*s*t+.062*w
   const z=.172+t*(.48-.137*k*k+.023*r)-.031*w*s-.007*t**9*max(0,sin(f*14.+r*7.))
   p.set(dx,-.003-.021*k-.019*t+.024*sin(t*PI)-.009*abs(w)+.014*(r-.5)*t+.004*(1-w*w),z)
   q.set(.049*s+.035*w,.01-t*(.193-.038*k)-.017*k-.014*abs(w)+.012*(r-.5)*t,.168+t*(.488-.061*k+.018*r))
  })
 }
}
