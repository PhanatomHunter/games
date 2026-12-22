import {skyGLSL} from '../storm.js'
import {probes} from '../radiance.js'
export const vs=`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`
const aerial=`
${probes}
uniform sampler2D farShade;
uniform mat4 farVP;
uniform sampler2D frame,zBuffer;
uniform sampler3D cloud,marketLight;
uniform vec2 px;
uniform vec3 eye,shift,sunDir;
uniform vec2 daylight;
uniform vec4 lamps[12];
uniform mat4 projection,invProj,invView;
uniform vec3 heatMin;
uniform float time,quarter,steps,farLimit;
varying vec2 v;
float rand(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
vec3 at(vec2 u){
 float d=texture2D(zBuffer,u).x;
 vec4 q=invProj*vec4(u*2.-1.,2.*d-1.,1.);
 return q.xyz/q.w;
}
float sat(float x){return clamp(x,0.,1.);}
`
export const mist=aerial+skyGLSL+`
void main(){
 vec3 P=at(v);float d=length(P);vec3 dir=mat3(invView)*normalize(P);
 float grain=rand(gl_FragCoord.xy);
 // Front-to-back single scattering. Both the solar shadow atlas and
 // the street's light field participate in the ray integral. A very
 // distant cell is fully extinguished before streaming discards it.
 float end=min(d,farLimit);

 float dt=end/steps;
 float trans=1.;
 vec3 fog=vec3(0.);
 float upper=smoothstep(-.33,.44,dir.y);
 float horizonGlow=exp(-5.*abs(dir.y-.13));
 vec3 air=mix(vec3(.025,.055,.072),vec3(.073,.211,.357),upper);
 air*=mix(vec3(.86,1.14,1.09),vec3(1.035,.91,1.099),.5+.5*quarter);
 vec3 shaftColor=vec3(.217,.522,.744)*(.48+.99*upper);
 float solar=daylight.x+daylight.y;
 float forwardLight=sunGlow*pow(sat(dot(dir,sunDir)),6.);
 float openSky=smoothstep(.47,1.,dir.y)*.32+horizon;
 openSky=min(1.,openSky);
 shaftColor*=1.+.44*storm+2.1*strike;
 air+=vec3(.087,.178,.352)*strike;

 vec3 skyAir=daylight.x*vec3(.255,.396,.557)+daylight.y*vec3(.274,.127,.155);
 vec3 hazeSun=daylight.x*vec3(.91,.84,.71)+daylight.y*vec3(1.4,.357,.075);
 skyAir+=hazeSun*forwardLight*.49;
 air=air*(1.-solar)+skyAir*(.59+.41*upper);
 shaftColor=shaftColor*(1.-solar)+hazeSun*sunGlow*(.58+1.76*forwardLight);
 vec3 last=air;
 for(float i=0.;i<32.;i++){
  if(i>=steps)break;
  float dist=(i+.336+.324*fract(grain+i*.618034))*dt;
  vec3 p=eye+dir*dist;
  vec3 w=p+shift;
  vec3 uv=w*vec3(.0078125,.014375,.0078125)+vec3(.00081,-.00054,.00037)*time;
  float f=texture(cloud,uv).r;
  float curl=texture(cloud,w*vec3(.0284375,.03625,.0284375)+vec3(.0022,-.0021,.0004)*time).r;
  float column=texture(cloud,vec3((w.x+.375*w.y)*.0125,(w.z+.25*w.y)*.0125,.017+time*.00024)).r;
  float density=.201+.918*f+.58*curl+.203*column;
  vec3 suv=(farVP*vec4(p,1.)).xyz*.5+.5;
  float sun=step(suv.z-.00036,texture2D(farShade,suv.xy).r);
  float mask=1.-smoothstep(.406,.497,max(abs(suv.x-.5),abs(suv.y-.5)));
  float beam=mix(.28,sun,mask)*smoothstep(.064,.88,column);
  float bank=smoothstep(.31,.839,f*.72+curl*.28);
  float energy=textureLod(marketLight,(p-heatMin)/224.,0.).r;
  float amber=energy*mix(.33,1.22,bank)*(1.-.92*daylight.x-.48*daylight.y);
  float high=smoothstep(19.,58.,w.y);
  beam*=1.+storm*1.36*smoothstep(.5,.8,column)*(1.-high);
  vec3 blue=air*(.153+1.18*bank)+shaftColor*beam*(.11+1.33*curl);
  blue+=vec3(.046,.109,.148)*horizonGlow*bank;
  vec3 source=blue*(1.-.69*amber)+vec3(1.15,.231,.036)*amber*(.42+.98*curl);
  source=mix(source,blue*(.29+.25*solar)+vec3(.008,.025,.044)+vec3(.27,.083,.016)*amber+skyAir*.19,high);
  vec4 grid=lightAt(p);
  source*=1.-.34*grid.a;
  float depth=dt*(.00036+.000295*dist+.0034*bank+.0095*amber)*density;
  depth*=(1.-.82*high)*(1.-.36*daylight.x-.165*daylight.y);
  float alpha=1.-exp(-depth);
  fog+=trans*(alpha*source+practical(grid.rg)*dt*(.0032+.023*bank)*(1.-.95*grid.b));
  trans*=1.-alpha;
  last=source;
 }

 // Encode extinction in alpha, so near-surface edges remain in the full-res pass.
 float fade=smoothstep(farLimit*.74,farLimit*.965,d);
 if(fade>.001){
   float deep=1.-smoothstep(-44.,3.,(eye+shift).y+dir.y*farLimit);
   float extension=max(0.,d-farLimit);
   float distant=1.-exp(-.0081*extension);
   float sky=step(.999998,texture2D(zBuffer,v).r);
   vec3 beyond=vec3(.024,.065,.101)+vec3(.023,.057,.074)*horizonGlow+strike*vec3(.184,.235,.426);
   beyond=beyond*(1.-solar)+skyAir;
   if(sky>.5&&openSky>.0)beyond=mix(beyond,rainSky(dir),smoothstep(-.031-.14*solar,.14-.126*solar,dir.y));
   else if(d>169.)beyond*=.729+.41*texture(cloud,dir*vec3(1.72,2.26,1.72)+vec3(time*.002)).r;
   float f=openSky*(1.-deep);
   fog+=trans*fade*mix(last,beyond*max(sky,distant),f);
   trans*=1.-fade*(1.-f*(1.-max(sky,distant)));
 }
 gl_FragColor=vec4(fog,trans);
}`
export const resolve=aerial+`
uniform sampler2D airBuffer;
uniform vec2 fogSize;
uniform int mirrorSteps,taps,lampCount;
uniform bool contact,indirect,focus;
vec3 bounce(vec3 P,vec3 ray,vec3 n){
 vec3 R=reflect(ray,n);vec3 hit=vec3(0.);
 float lengthStep=(mirrorSteps>15?.157:.326)+rand(gl_FragCoord.xy)*.047;
 vec3 p=P+.087*n;
 for(int i=0;i<22;i++){
  if(i>=mirrorSteps)break;
  p+=lengthStep*R;lengthStep*=1.195;
  vec4 q=projection*vec4(p,1.);
  vec2 uv=q.xy/q.w*.5+.5;
  if(q.w<.05||min(uv.x,uv.y)<.005||max(uv.x,uv.y)>.995)break;
  float z=at(uv).z-p.z;
  if(z>.015&&z<lengthStep*.8){
   vec2 edge=smoothstep(vec2(.0),vec2(.13),min(uv,1.-uv));
   // Refine the depth crossing, then average a small reflection cone.
   vec3 hi=p,lo=p-R*(lengthStep/1.195);
   for(int j=0;j<3;j++){
    vec3 mid=.5*(hi+lo);
    vec4 clip=projection*vec4(mid,1.);
    vec2 point=clip.xy/clip.w*.5+.5;
    if(at(point).z>mid.z)hi=mid;else lo=mid;
   }
   vec4 clip=projection*vec4(hi,1.);
   vec2 point=clip.xy/clip.w*.5+.5;
   vec2 h=px*(1.56+1.05*lengthStep);
   vec3 soft=(texture2D(frame,point+h).rgb+texture2D(frame,point-h).rgb+
     texture2D(frame,point+vec2(h.x,-h.y)).rgb+texture2D(frame,point+vec2(-h.x,h.y)).rgb)*.25;
   float reject=smoothstep(.033,.43,abs(at(point).z-hi.z));
   hit=min(soft,vec3(1.93))*edge.x*edge.y*(1.-reject);
   break;
  }
 }
 return hit;
}

// Depth-guided reconstruction at railings and wing silhouettes. Samples
// use the same pixel centres as the low-resolution single scattering pass.
vec4 airAt(float depth){
 vec2 p=v*fogSize-.5,base=(floor(p)+.5)/fogSize,t=fract(p);
 vec4 sum=vec4(0.);float total=0.;
 for(int y=0;y<2;y++)for(int x=0;x<2;x++){
  vec2 d=vec2(float(x),float(y));
  vec2 uv=base+d/fogSize;
  vec2 weight=mix(1.-t,t,d);
  float diff=abs(at(uv).z-depth);
  float w=weight.x*weight.y/(.017+diff/max(.5,abs(depth)));
  sum+=texture2D(airBuffer,uv)*w;total+=w;
 }
 return sum/max(total,.000001);
}
float shortShadow(vec3 p,vec3 normal){
 vec3 key=sunDir*mat3(invView);
 float light=max(0.,dot(normal,key));
 if(light<.05)return 0.;
 float block=0.;
 for(int k=1;k<=7;k++){
  float t=float(k)/7.;
  vec3 q=p+normal*.037+key*(.077+1.25*t*t);
  vec4 clip=projection*vec4(q,1.);
  vec2 uv=clip.xy/clip.w*.5+.5;
  if(min(uv.x,uv.y)<.003||max(uv.x,uv.y)>.997)break;
  float dz=at(uv).z-q.z;
  block=max(block,smoothstep(.012,.073,dz)*(1.-smoothstep(.134,.52,dz))*(1.-t*t));
 }
 return block*light;
}
void main(){
 vec4 raw=texture2D(frame,v);
 vec3 P=at(v);float d=length(P);
 vec3 ray=normalize(P),dir=mat3(invView)*ray;
 vec3 nx=dFdx(P),ny=dFdy(P);
 vec3 n=normalize(cross(nx,ny)+vec3(0.,0.,.00000001));
 vec3 col=raw.rgb;
 float grain=rand(gl_FragCoord.xy);
 if(taps>0&&d<46.&&d>1.37){
  // Pick the shorter derivative at a discontinuity to avoid a halo.
  vec3 right=at(v+vec2(px.x,0.))-P,left=P-at(v-vec2(px.x,0.));
  vec3 top=at(v+vec2(0.,px.y))-P,bot=P-at(v-vec2(0.,px.y));
  nx=abs(right.z)<abs(left.z)?right:left;
  ny=abs(top.z)<abs(bot.z)?top:bot;
  n=normalize(cross(nx,ny)+vec3(0.,0.,1e-10));
  float occ=0.;vec3 gi=vec3(0.);
  vec2 range=projection[1][1]*vec2(px.x/px.y,1.)*.62/max(-P.z,1.);
  float a=grain*3.14159265;
  vec2 axis=vec2(cos(a),sin(a));
  // Paired horizons, two radii per direction. Integrate the maximum
  // occlusion once along a spoke instead of counting one wall twice.
  for(int i=0;i<8;i++){
   if(i*2>=taps)break;
   float horizon=0.;
   for(int j=0;j<2;j++){
    if(i*2+j>=taps)break;
    vec2 uv=v+axis*range*(j==0?.138+grain*.086:.503+.337*grain);
    vec3 delta=at(uv)-P;float r=dot(delta,delta)+.00001;
    float falloff=max(0.,1.-r*.49);
    float cosine=max(0.,(dot(delta,n)-.016)*inversesqrt(r)-.078);
    horizon=max(horizon,cosine*falloff);
    if(indirect){
     vec3 bright=min(texture2D(frame,uv).rgb,vec3(3.2));
     gi+=max(vec3(0.),bright-.12)*falloff*cosine;
    }
   }
   occ+=horizon;
   axis=mat2(-.737,.675,-.675,-.737)*axis;
  }
  float fade=1.-smoothstep(22.,46.,d);
  float amount=min(.59,occ*3.57/float(taps));
  if(contact&&d<19.)amount+=.234*shortShadow(P,n)*(1.-smoothstep(12.,19.,d));
  col*=1.-fade*amount*.856;
  col+=gi*(.481/float(taps))*fade*(1.-amount)*(.31+raw.a);
  if(raw.a>.21&&mirrorSteps>0&&d<31.){
   float grazing=pow(1.-max(0.,dot(-ray,n)),3.);
   col+=bounce(P,ray,n)*raw.a*(.068+.265*grazing+.23*smoothstep(.892,.981,raw.a))*(1.-smoothstep(22.,31.,d));
  }
 }
 if(focus && (d<1.3||d>51.)){
   float coc=smoothstep(51.,94.,d)*1.46+(1.-smoothstep(.42,1.3,d))*1.87;
   vec2 h=px*coc;
   vec3 lens=texture2D(frame,v+h).rgb+texture2D(frame,v-h).rgb+texture2D(frame,v+vec2(h.x,-h.y)).rgb+texture2D(frame,v+vec2(-h.x,h.y)).rgb;
   col=mix(col,lens*.25,min(.51,coc*.38));
 }

 vec4 air=airAt(P.z);
 col=col*air.a+air.rgb;
 // Radiance from a nearby lamp scattered along the visible part of the ray.
 // Closest approach is bounded by scene depth, including the wing silhouette.
 if(lampCount>0){
  for(int i=0;i<12;i++){
   if(i>=lampCount)break;vec4 l=lamps[i];
   vec3 q=l.xyz-eye;float atRay=dot(q,dir);
   float delta=clamp(atRay,.0,d);
   vec3 path=q-delta*dir;
   float r2=dot(path,path);
   float amount=(1.-.91*daylight.x-.36*daylight.y)*max(0.,abs(l.w)-.81)*max(0.,1.-r2*.65)*smoothstep(.0,1.45,delta);
   col+=(l.w<0.?vec3(.061,.004,.001):vec3(.061,.025,.005))*amount/(.21+r2*3.);
  }
 }


 gl_FragColor=vec4(col,1.);
}`
export const filter=`
varying vec2 v;uniform sampler2D tex;uniform vec2 off;uniform float cutoff;
void main(){
 vec3 sum=vec3(0.);
 for(int i=-3;i<=3;i++){
  vec3 c=texture2D(tex,v+off*float(i)).rgb;
  if(cutoff>.1){float y=max(c.r,max(c.g,c.b));c*=smoothstep(.19,1.28,y)*(.61+.39*smoothstep(.65,2.8,y));}
  sum+=min(c,vec3(5.))*exp(-float(i*i)*.24);
 }
 gl_FragColor=vec4(sum*.28,1.);
}`
export const grade=`
uniform sampler2D src,bloom1,bloom2,bloom3,zBuffer;
uniform mat4 previous;
uniform int bloomLevels;
uniform bool shutter;
uniform vec2 px;
uniform vec2 daylight;
uniform float time,rush,flash;
varying vec2 v;
vec3 film(vec3 x){
 // ACES fitted shoulder with a restrained night toe and highlight desaturation.
 vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
 float br=max(a.r,max(a.g,a.b));
 return clamp(mix(a,vec3(br),.128*smoothstep(.86,1.04,br)),0.,1.);
}
float luma(vec3 x){return dot(x,vec3(.299,.587,.114));}
void main(){
 vec3 main=texture2D(src,v).rgb;
 vec3 n=texture2D(src,v+vec2(0.,px.y)).rgb;
 vec3 s=texture2D(src,v-vec2(0.,px.y)).rgb;
 vec3 e=texture2D(src,v+vec2(px.x,0.)).rgb;
 vec3 w=texture2D(src,v-vec2(px.x,0.)).rgb;
 vec3 avg=(n+s+e+w)*.25;
 vec2 edge=vec2(luma(n)-luma(s),luma(w)-luma(e));
 float k=length(edge);
 vec2 delta=px*edge/(k+.0001);
 vec3 aa=.5*(texture2D(src,v+delta*.53).rgb+texture2D(src,v-delta*.53).rgb);
 // Keep a quiet toe in the mist and preserve acutance on railings.
 float contrast=abs(luma(main)-luma(avg));
 vec3 core=mix(mix(main,avg,.44),max(vec3(0.),main+.11*(main-avg)),smoothstep(.002,.018,contrast));
 vec3 c=mix(core,aa,.48*smoothstep(.041,.32,k));
 vec2 uv=v-.5;
 float rad=dot(uv,uv);
 if(shutter){
  float depth=texture2D(zBuffer,v).x;
  vec4 prior=previous*vec4(v*2.-1.,depth*2.-1.,1.);
  vec2 delta=(prior.xy/max(prior.w,.001)*.5+.5-v);
  vec2 span=delta*min(1.,.015/max(.00001,length(delta)))*(.115+.25*rush);
  // A short centred shutter. Reject samples across the crow and cables.
  float strength=smoothstep(.001,.005,length(delta))*(.18+.56*rush);
  if(strength>.005){
   vec3 trail=vec3(0.);float count=0.;
   for(int i=-2;i<=2;i++){
    vec2 at=v+span*float(i)*.5;
    float weight=1.-smoothstep(.00035,.0022,abs(texture2D(zBuffer,at).x-depth));
    trail+=texture2D(src,at).rgb*weight;count+=weight;
   }
   c=mix(c,trail/max(1.,count),strength);
  }
 }
 float bloomGain=1.-.79*daylight.x-.21*daylight.y;
 if(bloomLevels>0)c+=bloomGain*.176*texture2D(bloom1,v).rgb;
 if(bloomLevels>1)c+=bloomGain*.245*texture2D(bloom2,v).rgb;
 if(bloomLevels>2)c+=bloomGain*vec3(.187,.142,.116)*texture2D(bloom3,v).rgb;
 c+=vec3(.094,.052,.011)*flash*(.07+rad);
 c*=1.-(.77-.44*daylight.x-.21*daylight.y)*smoothstep(.052,.59,rad);
 // Lower exposure by ~0.37 EV before tone mapping. The HUD is separate.
 // Cool the shadow toe. Keep warmer highlights on the shoulder and
 // preserve the small, high-intensity cores of practical lights.
 vec3 grade=mix(vec3(.743,.925,1.038),vec3(1.076,1.013,.926),smoothstep(.023,.317,luma(c)));
 c*=mix(grade,vec3(1.02,1.,.992),daylight.x);
 c*=mix(vec3(1.),vec3(1.11,.971,.975),daylight.y);
 c=film(max(vec3(0.),c-.0014)*.835);
 c=pow(c,vec3(.475,.474,.464));
 float lum=luma(c);
 c=mix(vec3(lum),c,1.033);
 c+=vec3(.011,.023,.034)*(1.-lum);
 vec3 seed=fract(vec3(gl_FragCoord.xyx)*vec3(.1031,.11369,.13787)+floor(time*20.)*.0189);
 seed+=dot(seed,seed.yzx+19.19);
 float grain=fract((seed.x+seed.y)*seed.z);
 gl_FragColor=vec4(c+(grain-.5)*.012,1.);
}`

