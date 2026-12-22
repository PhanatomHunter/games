import * as T from 'three'
import {probes} from './radiance.js'
import {buildCrow} from './crow-geometry.js'
import {grainMap} from './plumes.js'

export {buildCrow}

// Sample once per bird, never per feather. The elbow leads recovery,
// the wrist catches up at the top and the hand holds air through the drive.
// Rows: shoulder elevation, wrist flexion, sweep, twist in radians.
const beat=[
 [.18,-.77,.64,.34],[.759,-.365,.433,.26],[.957,.029,.224,.09],
 [.714,.181,.041,-.064],[.127,.301,-.032,-.155],
 [-.355,.041,.012,-.197],[-.668,-.212,.107,-.133],[-.49,-.62,.4,.107]
]
export function wingCycle(phase,out){
 const t=phase*4/Math.PI,i=Math.floor(t),u=t-i
 const a=beat[(i-1)&7],b=beat[i&7],c=beat[(i+1)&7],d=beat[(i+2)&7]
 for(let j=0;j<4;j++){
  const h=(c[j]-a[j])*.5,k=(d[j]-b[j])*.5,dist=c[j]-b[j]
  out.setComponent(j,b[j]+u*(h+u*(3*dist-2*h-k+u*(h+k-2*dist))))
 }
 return out
}

const featherVS=`
attribute vec3 plume,pFold,nFold;
varying vec2 st;
varying vec3 part,normalW,wp,rest;
uniform float stroke,fold,phase,spread,steer,pose,stepPhase,walk,time;
uniform bool billOnly,studio;
uniform vec4 soles,joint;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 part=plume;st=uv;rest=pFold;
 vec3 p=position,n=normal;
 float side=part.y,shift=sin(stepPhase)*walk;
 float stand=smoothstep(.05,.77,pose),flare=smoothstep(.06,.5,pose)*(1.-smoothstep(.54,.89,pose));
 if(billOnly){
  p=vec3(.62*rest.x,(rest.y-.396)*.51-.107,(rest.z+.207)*.92-.081);
  p.y+=.00115*sin(phase)+.003*walk*sin(stepPhase*2.);
  p.x+=.006*steer;
 }else if(abs(side)>1.5){
  float s=sign(side);
  float foot=smoothstep(.118,.272,-p.y);
  float lead=step(0.,s);
  p.z+=s*(.078-.016*foot)*(1.-walk)*smoothstep(.007,.093,-p.y);
  p.z+=foot*(.109*cos(stepPhase)*s*walk-.111*flare);
  p.y+=foot*(max(0.,shift*s)*.059+.086*flare*lead);
  // Roll the toes in on recovery. Keep the support foot flat.
  float toes=step(2.5,abs(side));
  float grip=toes*(lead*flare*.94+max(0.,shift*s)*.63);
  p.z+=grip*(.014-position.z)*.29;
  p.y-=grip*max(0.,-position.z-.019)*.37;
  p.x-=grip*(position.x-.08*s)*.32;
  p.x+=s*.034*foot*flare;
  p.z+=sin(stepPhase)*s*walk*.022*(1.-foot);
  // Fold the metatarsus and toes around two pivots. The cross section
  // is retained even when the toes point straight back in flight.
  float drop=smoothstep(.015,.48+.065*s,pose);
  float knee=-1.667*(1.-drop);
  float ankle=-1.714*(1.-drop)*toes;
  vec2 ball=vec2(-.285,-.011),hip=vec2(-.037,.039);
  vec2 limb=turn(ankle)*(position.yz-ball)+ball;
  p.yz=turn(knee)*(limb-hip)+mix(vec2(-.031,-.048),hip,drop)+(p.yz-position.yz)*drop;
  p.x=mix(position.x*(.653-.23*toes),p.x,drop);
  n.yz=turn(knee+ankle)*n.yz;
  vec2 sole=vec2(.078*s,s*(.062*(1.-walk)+.109*cos(stepPhase)*walk)-.043);
  float lift=(s<0.?soles.x:soles.y)+dot(p.xz-sole,soles.zw);
  p.y+=foot*lift*smoothstep(.36,.54,pose);
 }else{
  if(abs(side)>.1){
   float x=abs(p.x),t=smoothstep(.08,1.12,x);
   // Feather groups retain their chord. Twist about the leading edge,
   // sweep at the carpal joint, then carry the hand on the forearm.
   float flex=smoothstep(.54,1.17,x);
   float effort=stroke*(1.-.73*fold);
   if(plume.x==1.){
    float fingers=smoothstep(.48,1.063,x)*(1.-smoothstep(-.21,.14,position.z));
    float open=clamp(effort+flare+.4*spread,0.,1.);
    p.z-=fingers*(.007+.061*open);
    p.y+=.02*fingers*open;
   }
   // The wing carries a shallow gull curve in the glide. The hand
   // lifts while the wrist settles, then uncurls into the next beat.
   float load=(1.-effort)*(1.-flare)*(1.-fold);
   p.y+=load*(.135*flex-.042*smoothstep(.13,.63,x));
   n.xy=turn(side*load*(.33*sin(3.14159*flex)-.077*sin(3.14159*smoothstep(.13,.63,x))))*n.xy;
   float bank=side*steer;
   float bend=joint.x*effort+fold*.75+.014*sin(phase*.33)+.066*bank;
   float wrist=joint.y*effort-fold*.77-.074*bank;
   bend=mix(bend,.775,flare);wrist=mix(wrist,-.676,flare);
   float a=bend*smoothstep(.059,.233,x),b=wrist*smoothstep(.39,.721,x);
   float twist=(joint.w*effort*(.45+.73*t)+flare*(.841-.19*t))*smoothstep(.036,.195,x);
   p.yz=turn(twist)*(p.yz-vec2(.061,-.091))+vec2(.061,-.091);
   n.yz=turn(twist)*n.yz;
   p.x=abs(p.x);n.x*=side;
   float sweep=(joint.z*effort+.131*bank+.131*spread)*smoothstep(.3,.64,x)*(1.-flare);
   p.xz=turn(sweep)*(p.xz-vec2(.456,-.153))+vec2(.456,-.153);
   n.xz=turn(sweep)*n.xz;
   p.z+=.056*effort*cos(phase+.14)*smoothstep(.096,.4,x);
   p.xy=turn(b)*(p.xy-vec2(.515,.093))+vec2(.515,.093);
   p.xy=turn(a)*(p.xy-vec2(.078,.044))+vec2(.078,.044);
   n.xy=turn(a+b)*n.xy;
   float narrow=.96*fold*t*(1.-flare);
   p.xz=turn(narrow)*p.xz;n.xz=turn(narrow)*n.xz;
   p.x*=side;n.x*=side;
   float wave=sin(phase*.89+position.z*7.+side*.19);
   float deflect=flex*(.019*wave+.071*effort*sin(phase-2.21+position.z*2.6)+.053*bank);
   p.y+=deflect;p.z+=flex*(.009*wave+.021*abs(steer));
   n.xy=turn(side*deflect*1.93)*n.xy;
   float tuck=smoothstep(.543,.988,pose);
   p.y+=.096*stand;
   p=mix(p,pFold,tuck);
   p.z+=sin(tuck*3.14159)*t*.287;
   p.y+=sin(tuck*3.14159)*t*.104;
   n=mix(n,nFold,tuck);
  }else if(plume.x==1.){
   float t=smoothstep(.18,.63,p.z);
   float braking=clamp(spread-.33*abs(steer),0.,1.);
   float fanWidth=mix(.978-.582*stroke,1.085,braking);
   p.x*=mix(fanWidth,1.218,flare);
   p.z+=t*(1.-fanWidth)*(.038+.274*abs(position.x));
   p.y+=t*(.029*steer*position.x-.027*braking);
   p.y+=t*(.021*stroke*sin(phase-1.4)+.024*spread-.023*stroke);
   float brakeAngle=flare*.704+.097*braking;
   p.yz=turn(brakeAngle)*(p.yz-vec2(0.,.183))+vec2(0.,.183);
   n.yz=turn(brakeAngle)*n.yz;
   p.x-=t*(steer*.066+flare*.163);
   float fan=smoothstep(.59,.975,pose);
   p=mix(p,pFold,fan);n=mix(n,nFold,fan);
  }else{
   p=mix(p,pFold,stand);n=mix(n,nFold,stand);
   float skull=smoothstep(.19,.322,rest.y-.23*rest.z);
   float look=studio?0.:.144*sin(.78*time)+.245*sin(time*.487+1.1)+.232*steer;
   look+=flare*.514;
   float tilt=studio?0.:skull*(.058*sin(1.56*time)+pose*(.035+.073*sin(.672*time)));
   tilt+=skull*(.141-.101*stroke-.031*stroke*sin(phase-.64))*(1.-stand);
   vec3 pivot=mix(vec3(0.,.052,-.395),vec3(0.,.348,-.166),stand);
   p-=pivot;
   float level=skull*steer*.43*(1.-stand);
   p.xy=turn(level)*p.xy;n.xy=turn(level)*n.xy;
   p.yz=turn(tilt)*p.yz;n.yz=turn(tilt)*n.yz;
   p.xz=turn(skull*look)*p.xz;n.xz=turn(skull*look)*n.xz;
   p+=pivot;
   p.z-=skull*(walk*.024*sin(stepPhase*2.)+.084*flare);
   p.y+=skull*(.042*flare+.017*(1.-stand)*(1.-stroke));
  }
  p.y+=pose*(.003*sin(3.*time)+.014*abs(shift));
  p.x+=.013*shift;
 }
 wp=(modelMatrix*vec4(p,1.)).xyz;
 normalW=mat3(modelMatrix)*n;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 if(billOnly)gl_Position.z=.12*gl_Position.z-.68*gl_Position.w;
}`
const featherFS=`
${probes}
uniform sampler2D env,tracts,barbs;
uniform vec4 lamps[12];
uniform float shine,strike,storm,pose;
uniform vec3 studioLight,sunDir;
uniform vec2 daylight;
uniform float sunGlow;
uniform bool studio;
uniform float coverage;
varying vec2 st;
varying vec3 part,normalW,wp,rest;
float sat(float f){return clamp(f,0.,1.);}
float hash(vec2 p){vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
float pow5(float f){return f*f*f*f*f;}
// Elliptical microfacet response. The two cuticle directions have
// different spread. h, fibreAxis and N are in deformed world space.
float sheen(vec3 h,vec3 N,vec3 fibreAxis,vec2 slope){
 float nh=sat(dot(N,h)),th=dot(fibreAxis,h);
 float q=1.+slope.x*th*th+slope.y*max(0.,1.-nh*nh-th*th);
 return nh*nh/(q*q);
}
vec3 lightBox(vec3 r,float lod){
 return min(vec3(1.77),textureLod(env,vec2(atan(r.z,r.x)*.159155+.5,asin(clamp(r.y,-1.,1.))*.31831+.5),lod).rgb);
}
// Local reflectance detail. Only frequency bands are transferred from the
// studies. Both normals and the principal specular lobe come from the mesh.
float fibre(sampler2D map,vec2 p){
 float v=texture2D(map,p).g;
 float m=texture2D(map,p,2.43).g;
 float accept=1.-smoothstep(.31,.56,max(v,m));
 return clamp((v-m)*9.6+(m-.155)*2.4,-.6,1.012)*accept;
}
float grain(vec2 x){
 // Keep crown, throat and flank tracts apart. Fade the register near the
 // eye and the border, and use the ventral tract around the underside.
 vec2 neck=vec2(389.,163.)+(x-vec2(375.,159.))*vec2(.91,.95);
 vec2 breast=vec2(354.,403.)+(x-vec2(383.,432.))*vec2(.59,.64);
 breast.x=clamp(breast.x,282.,443.)+.45*max(0.,breast.y-424.);
 breast.y=min(601.,breast.y);
 vec2 pc=mix(neck,breast,smoothstep(225.,329.,x.y));
 float iris=smoothstep(20.,32.,length(pc-vec2(323.,103.)));
 return fibre(tracts,pc/vec2(1536.,1024.))*iris;
}
void main(){
 vec3 e=normalize(cameraPosition-wp),n=normalize(normalW+vec3(1.e-6));
 if(dot(n,e)<0.)n=-n;
 int kind=int(part.x+.5);
 bool vane=kind>=1&&kind<=3;
 float f=st.x*2.-1.,a=abs(f),r=part.z;
 vec3 px=dFdx(wp),py=dFdy(wp);
 vec2 dx=dFdx(st),dy=dFdy(st);
 // Recover both UV axes after flexion. The left wing and the right
 // wing have opposite UV handedness, as do the two faces of a vane.
 float hand=dx.x*dy.y<dy.x*dx.y?-1.:1.;
 vec3 tangent=normalize((dx.x*py-dy.x*px)*hand*100000.+vec3(1.e-8));
 tangent=normalize(tangent-n*dot(n,tangent)+vec3(.00001));
 vec3 across=normalize(cross(n,tangent)+vec3(.000001));
 if(dot(across,dy.y*px-dx.y*py)*hand<0.)across=-across;
 vec2 profile=vec2(589.,610.)+1300.*vec2(rest.z,-rest.y);
 // The mesh is sampled more densely at feather ends. Map the
 // longitudinal coordinate back to length before combing the barbs.
 float lengthV=1.-pow(max(0.,1.-st.y),kind==1&&part.y==0.?1.69:1.56);
 float bar=(vane?lengthV:st.y)-a*(.176-.081*lengthV)+.019*f*f+r*7.341;
 bar+=.0037*f*sin(18.*lengthV+21.*r);
 float freq=kind==1?208.:kind==2?132.:kind==10?37.:86.;
 float line=bar*freq;
 // Individual barbs at macro distance, coarser interlocked bands in
 // flight. Band-limit each octave independently as the wing turns.
 float aa=1.-smoothstep(.19,.73,fwidth(line));
 float fil=(sin(6.283*line)*.43+hash(vec2(floor(line),r))-.5)*aa;
 float band=bar*(kind==1?67.:kind==2?47.:kind==3?22.:13.)+.077*sin(38.*bar+f*4.);
 float phaseBand=fract(band);
 float bundle=mix(hash(vec2(floor(band),r)),hash(vec2(floor(band)+1.,r)),smoothstep(.1,.94,phaseBand))-.5;
 bundle*=1.-smoothstep(.37,1.12,fwidth(band));
 float serrate=hash(vec2(floor(bar*freq*.4),r));
 float pw=max(.002,fwidth(f)),dist=abs(f+.006*sin(12.*st.y+44.*r)*st.y);
 float radius=mix(.027,.004,smoothstep(.08,.94,st.y))*(kind==3?.65:1.);
 float shaft=(1.-smoothstep(max(0.,radius-.44*pw),radius+.59*pw,dist))*
             min(1.,1.82*radius/pw)*(1.-smoothstep(.77,.98,st.y));
 float factor=1.,grainV=0.,overlap=1.;
 if(vane){
  // Registered barb patches run along the rachis even when the wing folds.
  vec2 swatch=vec2(840.,246.)+vec2(412.,394.)*(.12+st.y*.79)+vec2(-48.,54.)*f;
  swatch+=vec2(201.,-46.)*r;
  if(kind==3)swatch=vec2(482.,154.)+vec2(135.,134.)*st.y+vec2(-43.,32.)*f+vec2(232.,-6.)*r;
  grainV=fibre(barbs,swatch/vec2(1774.,887.));
  float cut=pow(serrate,8.)*(kind==3?.25:.39)*smoothstep(.38,.86,st.y);
  float split=smoothstep(.74,.99,st.y)*hash(vec2(floor(f*63.),r))*.022;
  // A few longer slits remain visible beyond macro distances.
  float nick=pow(hash(vec2(floor(bar*39.),r)),12.)*smoothstep(.44,.91,lengthV);
  cut+=nick*(kind==3?.095:.144);
  float wear=(cut*smoothstep(.0,.55,aa+.075)+nick*.068)*(1.-smoothstep(.81,.985,st.y));
  if(a>1.-wear-split*1.45)discard;
  float strands=fil+.71*grainV+.56*bundle;
  float ridge=sign(f)*exp(-19.*dist)*min(1.,.055/pw);
  n=normalize(n+across*(.056*f+.098*strands-.041*sign(f)+.129*ridge)+.038*tangent*strands);
  factor=(.842+.282*r)*(1.-.33*a*a+.5*fil+1.2*grainV+.366*bundle);
  overlap=.53+.54*smoothstep(.03,.63,st.y);
  overlap*=1.-.26*smoothstep(.61,1.,a);
  if(kind==3)overlap*=.7+.37*smoothstep(.28,.82,st.y);
 }else if(kind==0||kind==10||kind==6||kind==14){
  grainV=grain(profile);
  // At the centre of the breast the lateral parameterisation is edge-on.
  // Cross-fade to a transverse feather tract instead of stretching pixels.
  vec2 ventral=vec2(383.+rest.x*1240.,416.-rest.y*613.);
  ventral.y+=8.*sin(18.*rest.x)+14.*sin(34.*rest.x+rest.y*3.);
  float tract=fibre(tracts,ventral/vec2(1536.,1024.));
  float midline=(1.-smoothstep(.015,.099,abs(rest.x)))*(1.-smoothstep(.266,.314,rest.y));
  grainV=mix(grainV,tract,midline);
  factor=1.+1.34*grainV;
  if(kind==10||kind==0)n=normalize(n+across*.095*grainV);
  if(kind==10){
   if(a>.98-pow(serrate,8.)*.43*smoothstep(.25,1.,st.y))discard;
   factor*=.87+.21*r+.22*fil+.17*bundle;
   overlap=.84+.17*st.y;
  }
  if(kind==6)factor*=.47+.47*r;
  if(kind==14)factor*=.62;
 }
 bool plumage=vane||kind==0||kind==6||kind==10||kind==14;
 // Barbs on either side slant out from the rachis. Their reflection
 // rotates with the feather, never with the screen or a world axis.
 float slant=vane?(.56-.19*lengthV)*smoothstep(-.08,.08,f)*(1.-shaft):0.;
 vec3 axis=tangent+across*slant;
 axis=normalize(axis-n*dot(axis,n)+vec3(1.e-7));
 vec2 slope=mix(vec2(32.,6.),vec2(66.,13.),r)*(vane?1.:.72);
 float solar=daylight.x+daylight.y;
 vec3 key=normalize(studio?studioLight:mix(vec3(-.44,.809,-.458),sunDir,solar));
 vec3 H=normalize(e+key),ray=reflect(-e,n);
 float view=sat(dot(e,n)),rim=pow(1.-view,3.),ndl=sat(dot(n,key));
 vec3 warm=vec3(0.),reflection=vec3(0.),local=vec3(0.),lampSheen=vec3(0.);
 if(!studio){
  vec4 field=lightAt(wp+n*.16);
  warm=practical(field.rg);warm/=1.+warm.r;
  reflection=lightBox(ray,4.8);
  for(int i=0;i<12;i++){
   vec3 L=lamps[i].xyz-wp;
   float d2=.32+dot(L,L);
   vec3 w=normalize(L),h=normalize(w+e);
   float weight=min(1.,abs(lamps[i].w)/d2)*sat(1.-d2/126.);
   vec3 color=lamps[i].w<0.?vec3(1.,.067,.016):vec3(1.,.429,.141);
   float cloth=pow(sat(dot(n,h)),29.);
   float facing=sat(dot(n,w));
   if(plumage){
    lampSheen+=color*weight*facing*sheen(h,n,axis,slope);
    local+=color*weight*(cloth*.14+rim*.29+.018)*(.14+.86*facing);
   }else{
    float hair=pow5(1.-abs(dot(h,tangent)));
    local+=color*weight*(cloth*.41+hair*.064+rim*.44+.026)*(.14+.86*facing);
   }
  }
  lampSheen/=(1.+.95*lampSheen.r);
  float lampsOn=1.-.87*daylight.x-.37*daylight.y;
  lampSheen*=lampsOn;local*=lampsOn;warm*=lampsOn;
  local*=.43/(1.+2.88*local.r);
 }else{
  reflection=mix(vec3(.04),vec3(.53,.57,.67),sat(ray.y));
 }
 float luster=sat(dot(n,H)),bias=dot(H,tangent),sky=sat(.32+.64*n.y);
 float irid=.5+.5*sin(4.9*view+1.28*r+.83*abs(dot(across,key)));
 vec3 steel=mix(vec3(.074,.072,.091),vec3(.053,.069,.096),irid);
 float satin=exp(-27.*bias*bias)*(.16+.84*ndl);
 float cold=1.+.14*storm+strike*2.4;
 vec3 c=vec3(.0083,.0084,.009)*(.78+.7*ndl);
 c+=vec3(.008,.009,.012)*sky;
 c+=steel*(.235*pow(luster,13.)+.23*satin+.161*pow(luster,48.))*cold;
 c+=vec3(.026,.041,.059)*rim*(.199+.71*ndl)*cold;
 c+=reflection*(.006+.029*rim+.013*pow(luster,16.));
 c+=vec3(.045,.032,.029)*pow(sat(dot(n,normalize(vec3(1.,.12,-.48)))),3.5)*(.166+rim);
 if(vane){
  // Thin, translucent feather tips and narrow polished shafts.
  vec3 bank=normalize(vec3(-.59,.59,.55));
  float fieldLight=sat(dot(n,bank));
  float sidelight=sat(dot(normalize(vec3(-.57,.76,-.29)+e),n));
  float gloss=pow(fieldLight,4.)*.009+pow(sidelight,5.)*.021*pose;
  float polished=.27+smoothstep(.2,.9,st.y)*.73;
  c+=vec3(.82,.93,1.26)*gloss*polished;
  float flare=smoothstep(.06,.5,pose)*(1.-smoothstep(.54,.89,pose));
  float fill=.12+.8*sat(dot(n,normalize(vec3(.3,-.29,-.87))));
  c+=vec3(.023,.021,.019)*fill*(flare+(studio?.31:.10));
  c+=vec3(.014,.012,.011)*pow(1.-view,1.8)*smoothstep(.32,.98,st.y);
  c+=vec3(.034,.03,.027)*smoothstep(.77,1.,st.y)*(.26+rim+.38*abs(f));
  c*=1.-.29*pow(a,4.)-.14*exp(-17.*a)*smoothstep(.25,.75,st.y);
  c+=vec3(.084,.086,.09)*shaft*(.27+ndl+.16*fil);
 }
 if(kind==0||kind==10||kind==6){
   float throat=1.-smoothstep(-.225,.052,rest.z);
   float leg=step(1.5,abs(part.y));
   c+=vec3(.009,.009,.011)*sat(.33-.57*n.z)*(.28+throat);
   c*=1.-.25*leg;
 }
 // Cool skylight grazes the barbs while the forearm turns away from
 // the key. Leave the grounded plumage and inspection lighting intact.
 if(!studio && vane){
  float skyEdge=pow(sat(.5+.5*n.y),2.)*(.43+.57*rim);
  float silvery=pow(sat(dot(n,normalize(e+vec3(.54,.61,.59)))),6.);
  c+=vec3(.014,.022,.028)*(1.-pose)*(.43+.57*st.y)*
     (skyEdge+silvery+.27*satin)*cold;
 }
 c+=local+warm*(.018+.046*rim);
 // Dark, nearly neutral plumage. Keep the sharp reflections on the
 // feather edges and shafts as the wing turns through the light.
 if(plumage){
  float lightness=dot(c,vec3(.2126,.7152,.0722));
  float glint=smoothstep(.046,.17,lightness);
  c=mix(vec3(lightness),c,.51+.38*glint)*(.36+.34*glint+.14*rim);
  // Preserve the dark base. Only the narrow specular term carries
  // the colour of a window, lantern or the cool sky.
  float lacquer=vane?mix(.66,1.,smoothstep(.18,.84,st.y))+.52*shaft:kind==10?.47:.23;
  float polish=clamp(1.+grainV+.26*fil+.39*bundle,.33,1.6)*lacquer;
  float streak=sheen(H,n,axis,slope)*ndl;
  vec3 skySheen=mix(vec3(.029,.037,.049),vec3(.045,.043,.053),irid)*streak*cold;
  // Cool light from the open sky skims folded rows and backlit
  // flight feathers even if the primary source is behind the bird.
  vec3 bounce=normalize(vec3(.57,.32,.76));
  if(studio)bounce=normalize(vec3(key.z,.24,-key.x));
  float fill=sheen(normalize(e+bounce),n,axis,slope*.67)*sat(dot(n,bounce));
  vec3 grazing=vec3(.015,.019,.028)*cold*(fill+rim*.21);
  if(vane){
   float lip=smoothstep(.57,.88,st.y)*(1.-smoothstep(.895,.998,st.y));
   grazing+=vec3(.012,.015,.019)*lip*(.16+.5*ndl+.32*rim);
   // Broad, very low amplitude grazing reflection between long rows.
   float silk=sheen(H,n,axis,slope*.24)*ndl;
   grazing+=vec3(.006,.007,.01)*silk*pose;
   if(!studio)grazing+=vec3(.024,.031,.045)*smoothstep(.65,1.,lengthV)*
     sat(-dot(key,n))*(.21+.72*rim)*cold;
  }
  c=c*(vane?.719:.851)+polish*(skySheen+grazing+.19*lampSheen)*(1.+.86*rim);
  if(solar>0.){
   vec3 sunTint=sunGlow*(daylight.x*vec3(.97,.951,.88)+daylight.y*vec3(1.,.425,.128));
   float edge=pow(1.-view,2.)*sat(dot(-e,key));
   c*=1.+daylight.x*.61+daylight.y*.09;
   c+=sunTint*(.011*ndl+.082*polish*streak+.215*edge*(.35+.65*ndl));
  }
 }
 c*=max(.13,factor)*overlap;
 c+=shine*vec3(.25,.097,.027)*(.064+rim);
 if(kind==4||kind==8||kind==12){
   float rings=hash(floor(vec2(st.x*287.,st.y*117.)));
   float wear=.85+.25*rings+.047*sin(st.x*276.+3.*sin(37.*st.y));
   c=(vec3(.013,.013,.016)+vec3(.025,.029,.036)*ndl+vec3(.117,.135,.152)*pow(luster,15.)+
      (.029+.14*rim)*reflection+local*.69+warm*.043)*wear;
   if(kind==4)c+=vec3(.043,.046,.055)*(1.-smoothstep(.0,.082,abs(sin(st.x*6.283))))*sat(ndl+.22);
   if(kind==8)c*=.62;
   if(kind==12)c*=.49;
 }else if(kind==5){
   // The radius is measured in bind space so the iris travels with the
   // head. Corneal reflections travel with the viewer and the lights.
   vec2 o=(profile-vec2(323.,103.))/18.9;
   float radius=length(o),iris=smoothstep(.48,.56,radius)*(1.-smoothstep(.83,.98,radius));
   vec3 base=mix(vec3(.0011,.001,.0015),vec3(.026,.016,.011)*(.65+.57*o.y),iris);
   float glint=pow(luster,178.);
   if(!studio)glint+=.67*pow(sat(dot(n,normalize(e+vec3(-.29,.91,.31)))),229.);
   float dome=smoothstep(-.23,.52,ray.y)*(1.-smoothstep(.94,1.,ray.y));
   float window=smoothstep(.52,.67,ray.y)*(1.-smoothstep(.82,.95,ray.y));
   c=base+reflection*(.017+.094*rim)+local*.22+vec3(1.44,1.54,1.67)*glint;
   c+=vec3(.052,.061,.076)*window*sat(dot(ray,key));
   c+=vec3(.006,.008,.012)*dome+vec3(.096,.094,.092)*smoothstep(.9,1.,radius)*sat(.27+o.y);
 }else if(kind==9)c=vec3(.001,.00091,.0011);
 else if(kind==7||kind==11){
   float noise=hash(floor(vec2(st.x*49.,st.y*13.)));
   c=(vec3(.012,.011,.012)+vec3(.026,.023,.025)*ndl+vec3(.071,.075,.088)*pow(luster,24.)+
    reflection*(.012+.064*rim)+local*.59+warm*.022)*(.78+.37*noise);
   if(kind==11)c*=.67;
   if(kind==7){
     c+=vec3(.032,.03,.027)*smoothstep(.67,.97,st.y)*(.28+ndl)+vec3(.021,.02,.021)*rim;
     c+=vec3(.026,.028,.035)*pow(sat(dot(n,normalize(vec3(-.71,.45,-.55)))),6.);
   }
 }
 if(studio){
  c=pow(max(vec3(0.),c*1.04),vec3(.45455));
  gl_FragColor=vec4(c,1.);
 }else{
  // Stable screen-door coverage keeps layered feathers depth-correct.
  if(coverage<1.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=coverage)discard;
  gl_FragColor=vec4(max(c,vec3(.0001)),0.);
 }
}`
const geometry=new Map()
function mesh(name,hero,billOnly){
 if(!geometry.has(name))geometry.set(name,buildCrow(hero,billOnly))
 return geometry.get(name)
}
let detail
function plumage(){
 if(!detail){
  const loader=new T.TextureLoader()
  const sample=url=>{
   const texture=loader.load(url)
   texture.flipY=false
   texture.anisotropy=4
   return {value:texture}
  }
  detail={tracts:sample(grainMap(1536,1024,.62)),barbs:sample(grainMap(1774,887,1.15))}
 }
 return detail
}
export function crow(u,hero=false){
 const soles=new T.Vector4(0,0,0,0),joint=new T.Vector4()
 const uniforms={coverage:{value:1},sunGlow:u.sunGlow??{value:0},daylight:u.daylight??{value:new T.Vector2()},sunDir:u.sunDir??{value:new T.Vector3(0,1,0)},joint:{value:joint},soles:{value:soles},gridMin:u.gridMin,radiance:u.radiance,lamps:u.lamps,env:u.env,strike:u.strike,storm:u.storm,time:u.time,billOnly:{value:false},studio:{value:false},studioLight:{value:new T.Vector3(-.44,.809,-.458)},...plumage()}
 for(const k of ['phase','fold','stroke','steer','spread','shine','pose','stepPhase','walk'])uniforms[k]={value:0}
 const options={uniforms,vertexShader:featherVS,fragmentShader:featherFS,side:T.DoubleSide}
 const obj=new T.Mesh(mesh(hero?'hero':'flight',hero,false),new T.ShaderMaterial(options))
 obj.frustumCulled=false
 let bill
 if(hero){
  const mat=new T.ShaderMaterial({...options,uniforms:{...uniforms,billOnly:{value:true},coverage:{value:1}}})
  bill=new T.Mesh(mesh('bill',true,true),mat)
  bill.renderOrder=1000;bill.frustumCulled=false;bill.visible=false
 }
 function update(phase,stroke,fold,steer,spread,shine,pose=0,stepPhase=0,walk=0){
  wingCycle(phase,joint)
  const a={phase,stroke,fold,steer,spread,shine,pose,stepPhase,walk}
  for(const k in a)uniforms[k].value=a[k]
 }
 function setView(blend){
  uniforms.coverage.value=1-T.MathUtils.smoothstep(blend,.28,.66)
  obj.visible=blend<.66
  bill.visible=blend>.61
  bill.position.y=-.28*(1-T.MathUtils.smoothstep(blend,.61,1))
 }
 return {obj,update,bill,soles,setView}
}

