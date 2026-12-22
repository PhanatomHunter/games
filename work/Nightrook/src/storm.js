import {windowGLSL} from './surfaces.js'
import * as T from 'three'

// A single slow discharge per storm cell. The light on feathers, roofs,
// shafts and clouds follows the same clock, including after pause or reset.
export function weather(time,u,height){
 u.horizon.value=T.MathUtils.smoothstep(height,12,53)
 const t=(time+3.2)%12.8
 u.strike.value=u.storm.value*(1-.9*u.daylight.value.x-.65*u.daylight.value.y)*T.MathUtils.smoothstep(t,0,.31)*(1-T.MathUtils.smoothstep(t,.37,2.28))
}

// Project a turbulent sky onto the ray, never onto screen coordinates.
// Thin forks use the same broken line at different scales and branch at
// points on the parent strike. A separate falloff lights the cloud interior.
export const skyGLSL=`
uniform float storm,strike,horizon,sunGlow;
float randomLine(float t,float s){
 float i=floor(t);
 return mix(rand(vec2(i,s)),rand(vec2(i+1.,s)),fract(t))-.5;
}
float arc(float t,float seed){
 return .061*randomLine(t*8.,seed)+.019*randomLine(t*31.,seed)+.007*randomLine(t*113.,seed);
}
float branch(vec2 p,float seed,float tilt,float lengthY){
 float t=p.y/lengthY;
 float d=abs(p.x-tilt*p.y-arc(t,seed)+arc(0.,seed));
 return (1.-smoothstep(.00045,.0035,d)+.21*exp(-d*78.))*smoothstep(-.02,.02,t)*(1.-smoothstep(.81,1.,t));
}
vec3 rainSky(vec3 ray){
 float light=dot(ray,normalize(vec3(-.39,.19,-1.)));
 float rim=exp(-abs(ray.y-.018)*7.1);
 vec3 tint=mix(vec3(.008,.018,.046),vec3(.062,.239,.356),rim);
 float halo=exp(5.4*(light-1.));
 vec3 drift=vec3(time*.0018,0.,time*.00054);
 vec3 q=vec3(ray.x,ray.z,ray.y*1.64)/(.71+1.7*max(.0,ray.y))*.47;
 q.z+=.154;
 float field=texture(cloud,q+drift).r;
 float shade=.45*field+.29*texture(cloud,q*2.24+drift*1.66+field*.07).r;
 shade+=.16*texture(cloud,q*4.53+drift*2.5).r+.10*texture(cloud,q*11.85+drift*4.).r;
 float veil=smoothstep(.307,.706,shade);
 float slit=(1.-smoothstep(.006,.16,abs(ray.y-.064-.071*field)))*(.3+.7*halo);
 float glow=pow(max(0.,light),28.);
 vec3 day=vec3(.086,.266,.469)+vec3(.23,.493,.512)*halo+vec3(1.51,1.24,.886)*glow;
 vec3 rain=mix(vec3(.007,.014,.035),vec3(.04,.081,.15),halo)+vec3(.076,.153,.227)*(1.-veil);
 vec3 c=mix(day,rain,veil);
 c+=vec3(.64,.22,.099)*slit*(1.26-veil)*storm;
 c+=vec3(.244,.35,.426)*rim*(1.-.74*veil);
 c*=.62+.38*smoothstep(-.2,.093,ray.y);
 c=mix(tint,c,.78+.22*storm)*vec3(.118,.208,.257);
 float solar=daylight.x+daylight.y;
 if(solar>0.){
   float sunset=daylight.y/solar;
   // Haze warms towards the horizon. Cloud cover obscures the disk,
   // but the edge of each sunlit cloud still catches forward scattering.
   float mu=dot(ray,sunDir);
   float high=smoothstep(.0,.85,ray.y);
   float scatter=sunGlow*exp(5.*(mu-1.));
   float core=exp(110.*(mu-1.));
   float disc=smoothstep(.99983,.99994,mu);
   float cloudCover=smoothstep(mix(.47,.398,sunset),.708,shade);
   float lining=4.*cloudCover*(1.-cloudCover);
   vec3 azure=mix(vec3(.485,.874,1.37),vec3(.052,.231,.633),sqrt(smoothstep(.0,.45,ray.y)));
   vec3 clouds=mix(vec3(1.13,1.26,1.4),vec3(.265,.377,.535),smoothstep(.48,.77,shade));
   vec3 noon=mix(azure,clouds,cloudCover)+vec3(1.,.95,.82)*scatter*(.38+lining);
   vec3 dusk=mix(vec3(.95,.201,.069),vec3(.096,.084,.244),smoothstep(-.035,.5,ray.y));
   dusk+=vec3(.93,.349,.067)*scatter*(1.-high);
   vec3 ember=mix(vec3(.128,.064,.118),vec3(.446,.151,.104),scatter);
   dusk=mix(dusk,ember,cloudCover)+vec3(1.,.284,.072)*lining*(.185+scatter);
   vec3 sky=mix(noon,dusk,sunset);
   vec3 fire=mix(vec3(1.,.95,.82),vec3(1.,.457,.118),sunset);
   sky+=sunGlow*fire*(1.-.81*cloudCover)*(core*1.32+disc*12.);
   c=mix(c,sky,solar);
 }
 if(strike>.001){
   float id=floor((time+3.2)/12.8);
   float yaw=.32+mod(id-1.,3.)*2.094+.17*randomLine(id,76.);
   vec2 axis=vec2(sin(yaw),-cos(yaw));
   float along=dot(ray.xz,axis);
   vec2 p=vec2(dot(ray.xz,vec2(-axis.y,axis.x)),ray.y)/max(.4,along);
   float seed=mod(id,27.)+3.5;
   float flash=exp(-5.*length((p-vec2(.03,.24))*vec2(1.,.68)))*smoothstep(.4,.79,along);
   c+=strike*vec3(.256,.49,.913)*(.12+flash*(2.3+2.*veil));
   if(abs(p.x)<.42&&along>.75){
     p.y=.47-p.y;
     vec2 root=p-vec2(arc(.46,seed)-arc(0.,seed)-.0529,.2645);
     float bolt=branch(p,seed,-.2,.575)+.52*branch(root,seed+9.,.45,.235);
     c+=strike*bolt*vec3(2.35,3.25,4.35)*smoothstep(.03,.21,p.y)*(1.-.31*veil);
   }
 }
 return mix(vec3(.023,.062,.095),c,smoothstep(-.47,-.018,ray.y));
}
`

// Beyond the simulated neighbourhood each address is drawn as an inset
// tower and two stepped rooftop volumes. Heights match the C++ roof sampler.
// Geometry moves only on a cell boundary; it is never camera-facing.
export function distantCity(scene,lib,u,seed){
 const shape=new T.BoxGeometry(),N=15
 const g=new T.InstancedBufferGeometry()
 g.index=shape.index
 for(const k of ['position','normal'])g.setAttribute(k,shape.attributes[k])
 const addresses=new T.InstancedBufferAttribute(new Float32Array(4*(N*2+1)**2*5),4).setUsage(T.DynamicDrawUsage)
 g.setAttribute('cell',addresses)
 const material=new T.ShaderMaterial({uniforms:u,
 vertexShader:`
 attribute vec4 cell;
 varying vec3 face,coord,viewRay;
 flat out float root;
 void main(){
   face=normal;
   float tier=floor(cell.w),r=fract(cell.w);
   root=r;
   vec3 size=vec3(16.+4.*r,172.,20.-4.*r);
   vec3 offset=vec3(0.,-size.y*.5,0.);
   if(tier>2.5){
    size=vec3(9.+r*3.,137.,12.+r*3.);
    offset=vec3(tier>3.5?9.:-10.,-68.83-11.*r,tier>3.5?-6.:8.);
   }else if(tier>1.5){
    size=vec3(2.1+r,4.+r*2.,2.3);
    offset=vec3(4.,size.y*.5,-4.);
   }else if(tier>.5){
    size=vec3(8.+r*2.,3.+r,8.);
    offset=vec3(-1.,size.y*.5,2.);
   }
   float grow=smoothstep(68.,123.,distance(cell.xz,cameraPosition.xz));
   coord=position*size+offset;
   coord.xz*=mix(.61,1.,grow);
   vec3 point=cell.xyz+coord;
   viewRay=cameraPosition-point;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
   if(distance(cell.xz,cameraPosition.xz)<69.)gl_Position=vec4(2.,2.,2.,1.);
 }`,
 fragmentShader:`
 varying vec3 face,coord,viewRay;
 flat in float root;
 uniform highp sampler2D lightList;
 uniform float strike;
 uniform vec2 daylight;
 uniform vec3 sunDir;
 uniform samplerCube rooms;
 ${windowGLSL}
 float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yxz+33.33);return fract((a.x+a.y)*a.z);}
 void main(){
  vec2 p=vec2(abs(face.x)>.5?coord.z:coord.x,coord.y)/vec2(2.78,3.25);
  vec2 cell=floor(p);
  vec2 s=fract(p);
  float m=hash(cell+root*79.);
  vec3 color=vec3(.009,.025,.038)*(.31+.72*root+max(0.,face.y)*1.36+.37*face.x);
  float strip=smoothstep(.12,.29,s.y)*(1.-smoothstep(.7,.94,s.y));
  float light=strip*smoothstep(.12,.25,s.x)*(1.-smoothstep(.72,.84,s.x));
  float frame=abs(fract(s.x*3.)-.5);
  float blinds=mix(1.,.51,smoothstep(.326,.48,frame)*(1.-smoothstep(.004,.12,fwidth(s.x))));
  light*=blinds*(.39+.61*smoothstep(.11,.65,s.y));
  if(abs(face.y)<.3){
   color*=.46+.51*strip+.47*hash(cell*.718+root);
   vec2 pane=clamp((s-vec2(.11,.12))/vec2(.74,.8),0.,1.);
   if(face.x>0.||face.z<0.)pane.x=1.-pane.x;
   int home=1+int(hash(cell+root*143.+face.xz*37.)*16383.);
   vec3 interior=windowLight(pane,vec2(2.08,2.42),face,normalize(viewRay),floor(16.*hash(cell+root)),root,.524,vec2(.0),home);
   color+=light*step(.756,m)*interior*(.234+1.9*(m-.756));
   color+=vec3(.019,.031,.052)*step(.964,s.y);
  }
  float incidence=max(0.,dot(face,sunDir));
  float surface=.86+.14*hash(cell+root);
  if(abs(face.y)<.3){
    float overhang=1.-smoothstep(.81,.995,s.y);
    surface*= (.64+.36*overhang)*(1.-.74*light)*(.83+.17*hash(vec2(cell.x,root)));
  }
  color+=surface*(.34+.66*root)*
   (daylight.x*(vec3(.14,.19,.26)+vec3(.41,.36,.29)*incidence)
   +daylight.y*(vec3(.054,.037,.073)+vec3(.452,.145,.04)*incidence));
  gl_FragColor=vec4(color+vec3(.048,.096,.196)*strike,0.);
 }`})
 const mesh=new T.Mesh(g,material)
 mesh.layers.enable(1);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=5
 scene.add(mesh)
 let ax,az,ay
 return (pos,origin)=>{
  mesh.visible=pos.y+origin.y>10
  if(!mesh.visible||(ax===origin.x&&az===origin.z&&ay===origin.y))return
  ax=origin.x;ay=origin.y;az=origin.z
  let n=0
  for(let j=-N;j<=N;j++)for(let i=-N;i<=N;i++){
   const x=i+ax/34,z=j+az/34
   if(Math.hypot(i+.5,j+.5)>N)continue
   const h=lib.skyline(x,z,seed)*3.25
   const r=((Math.imul(x,5987)^Math.imul(z,2353)^seed) & 1023)/1024
   for(let k=0;k<5;k++)addresses.setXYZW(n++,34*i+17,h-ay,34*j+17,k+r)
  }
  g.instanceCount=n;addresses.needsUpdate=true
 }
}
