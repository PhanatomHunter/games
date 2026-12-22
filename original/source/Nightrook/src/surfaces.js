import {probes} from './radiance.js'
export const vertex=`
attribute vec4 aCenter,aSize,aStyle;
flat out int home;
uniform float time;
#ifdef MACHINE
attribute vec3 acColor;
#endif
varying vec3 world,N,face,sz;
varying vec4 paint;
varying float kind;
varying vec2 st;
varying vec3 al;
mat2 rot(float angle){float s=sin(angle),c=cos(angle);return mat2(c,s,-s,c);}
void main(){
 kind=aSize.w; paint=aStyle; sz=aSize.xyz;
 home=0;
 if(kind==1.||kind==2.){
  home=int(aStyle.x)/32;
  paint.x-=float(home*32);
 }
 vec3 p=position*sz; vec3 n=normal;face=normal;st=uv;
 // Cloth is pegged at the top. Shape the sleeve, hems and wind on the mesh.
 if(kind==4.){
  float phase=aStyle.x*83.1;
  float x=position.x*sz.x;
  float tip=position.z+.5;
  if(aStyle.x>22.){
   float wave=(uv.x*8.+aStyle.w)*6.2831853;
   p.y+=.022*sin(wave)+.005*sin(x*7.+aStyle.x)*tip;
   p.z+=tip*.012*sin(wave);
  }
  // The loose edge curls away from the beam. Keep the attachment
  // side almost straight and the displacement inside its collision pad.
  float sag=sin(x*2.28+phase)*.028+sin(x*5.6+phase*.89)*.011;
  p.y+=tip*(.011*sin(x*21.+phase)+sag*tip);
  p.z+=tip*tip*(.024*cos(x*4.3+phase)+.043*sin(x*1.2+phase));
 }
 if(kind==17. && position.y>.334){
  float branch=position.y-.334;
  p.x+=branch*branch*(.13*sin(time*1.47+aStyle.w*9.)+.294*sin(position.x*12.));
  p.z+=branch*branch*.36*cos(position.x*21.+aStyle.w*36.);
 }
 if(kind==7. && sz.x>.07){
   float fall=1.-uv.y,ph=aStyle.w*51.+aStyle.x*12.;
   float gust=sin(ph+time*1.46-fall*2.1);
   float fold=uv.x*23.+.61*gust+sin(12.*uv.x+ph);
   float drape=sin(fold)*(.021+.013*fall);
   if(paint.x<.39){
    float sleeve=smoothstep(.13,.34,fall);
    p.x*=mix(1.23,.755,sleeve);
    p.y-=.104*smoothstep(.27,.5,abs(position.x))*(1.-sleeve);
   }else if(paint.x<.67){
    float leg=1.-smoothstep(.0,.24,abs(position.x));
    p.y+=leg*leg*smoothstep(.28,.66,fall)*sz.y*.53;
   }
   p.x+=fall*fall*.06*gust;
   p.z+=drape+fall*fall*(.09+.146*gust);
   p.y+=fall*.026*sin(uv.x*9.+ph+time*.94);
   n=normalize(vec3(-.53*cos(fold),.18*fall*gust,1.));
 }
 // At corner bays the side return can coincide with the concrete core.
 if(kind==1. && abs(normal.x)>.99)p.x+=normal.x*.003;
 if(kind>9.5 && kind<10.5){
   p.yz*=max(1.,length(cameraPosition-(modelMatrix*vec4(aCenter.xyz,1.)).xyz)*.00198/max(.01,sz.y));
   p.xy=rot(paint.z)*p.xy; n.xy=rot(paint.z)*n.xy;
 }else{
   p.yz=rot(paint.z)*p.yz; n.yz=rot(paint.z)*n.yz;
 }
 float angle=kind>9.5 && kind<10.5?aCenter.w:aCenter.w*1.57079633;
 p.xz=rot(-angle)*p.xz;n.xz=rot(-angle)*n.xz;
 al=vec3(1.);
 #ifdef MACHINE
 al=acColor;
 #endif
 world=(modelMatrix*vec4(p+aCenter.xyz,1.)).xyz;N=n;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
export const windowGLSL=`float houseLight(int id){
 return texelFetch(lightList,ivec2((id/4)%256,64+id/1024),0)[id%4];
}
vec3 roomView(vec2 pane,vec2 span,vec3 n,vec3 V,float tile,float hue,vec2 ripple){
 vec3 right=normalize(cross(vec3(0.,1.,0.),n));
 vec3 ray=vec3(-dot(V,right),-V.y,max(.0001,dot(n,V)));
 ray.xy+=ripple*.009;
 if(hue>.51){pane.x=1.-pane.x;ray.x=-ray.x;}
 vec3 p=vec3((pane*2.-1.)*vec2(.83,.68)+vec2(0.,.065),-1.);
 float depth=mix(1.65,3.25,fract(tile*.618+.27*hue));
 vec3 d=ray/vec3(span/vec2(1.66,1.36),depth*.5);
 vec3 s=mix(vec3(-1.),vec3(1.),step(vec3(0.),d));
 vec3 farT=(1.-s*p)/max(abs(d),vec3(.000001));
 float t=min(farT.x,min(farT.y,farT.z));
 vec3 q=clamp(p+t*d,-1.,1.);
 bool side=farT.x==t, vertical=!side&&farT.y==t;
 // Standard GL cube face orientation. Keep samples inside each cell
 // even when the hardware filters across the chosen mip level.
 vec2 uv=side?vec2(-s.x*q.z,-q.y):vertical?vec2(q.x,s.y*q.z):vec2(q.x,-q.y);
 vec2 footprint=fwidth(pane)*256.;
 float lod=clamp(log2(max(1.,max(footprint.x,footprint.y)*.82)),0.,4.);
 float border=1.35*exp2(lod)/256.;
 vec2 cell=vec2(mod(tile,4.),floor(tile*.25));
 vec2 a=(cell+.5+(.5-border)*uv)*.5-1.;
 vec3 dir=side?vec3(s.x,-a.y,-s.x*a.x):vertical?vec3(a.x,s.y,s.y*a.y):vec3(a.x,-a.y,1.);
 vec3 wall=textureLod(rooms,dir,lod).rgb;
 // The interior curtain plane sits behind the sash but in front of
 // the room. Only composite when the ray reaches it before a side wall.
 float inT=(.31+.24*fract(tile*.382))/max(.00001,d.z);
 if(inT<t){
  vec2 hit=(p+d*inT).xy;
  vec2 cut=(cell+.5+(.5-border)*vec2(hit.x,-hit.y))*.5-1.;
  vec4 props=textureLod(rooms,vec3(-cut.x,-cut.y,-1.),lod);
  float opacity=props.a*(1.-smoothstep(.924,1.,max(abs(hit.x),abs(hit.y))));
  wall=mix(wall,props.rgb,.94*opacity);
 }
 // Occlusion at wall junctions and around the inside of the sill.
 float edge=1.-max(abs(uv.x),abs(uv.y));
 return wall*(.51+.49*smoothstep(.0,.115,edge))*(.68+.32*smoothstep(-1.,.15,q.z));
}
// The only light transmitted by a window comes from the box-projected
// cubemap. A complete bank of panes shares a single room behind its bars.
vec3 windowLight(vec2 pane,vec2 span,vec3 normal,vec3 V,float tile,float tint,float power,vec2 ripple,int slot){
 vec3 room=roomView(pane,span,normal,V,tile,tint,ripple);
 vec2 edges=min(pane,1.-pane);
 float shade=.47+.53*smoothstep(0.,.15,min(edges.x,edges.y));
 vec3 unlit=shade*vec3(.055,.092,.13)*dot(room,vec3(.3,.6,.1));
 if(power<0.)return unlit;
 // Worn panes transmit a mix of tungsten, paper shade and cooler fluorescents.
 float cool=smoothstep(.75,.965,tint);
 vec3 warmth=mix(vec3(1.1,.95,.79),vec3(.69,1.28,1.71),cool);
 vec3 indoor=room*.82+.18*dot(room,vec3(.32,.58,.1));
 return mix(unlit,indoor*power*vec3(3.51,3.66,4.13)*warmth*shade,houseLight(slot));
}
`
export const fragment=`
${probes}
flat in int home;
varying vec3 world,N,face,sz;
varying vec4 paint;
varying float kind;
varying vec2 st;
varying vec3 al;
uniform samplerCube rooms;
uniform sampler2D patina,elevation,glazing,plaster,wallNormal,wallARM,iron,tinNormal,tinARM,env,nearShade,farShade;
uniform highp usampler3D lightIndex;
uniform highp sampler2D lightList;
uniform mat4 nearVP,farVP;
uniform vec2 shadowPixel;
uniform bool softPenumbra,areaEmitters;
uniform int maxLights;
uniform vec3 shift;
uniform float time,quarter,storm,strike,horizon;
uniform vec2 daylight;
uniform vec3 sunDir;
uniform float sunGlow;
uniform vec4 talon;
uniform vec2 claws;
float sat(float x){return clamp(x,0.,1.);}
float runoff(vec2 p){
 vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
vec2 rainRing(vec2 x,float offset){
 vec2 cell=floor(x);
 float phase=runoff(cell+.781);
 vec2 p=fract(x)-.5+.32*(vec2(phase,runoff(cell+4.31))-.5);
 float r=length(p);
 float life=fract(time*(.82+.317*phase)+phase*16.+offset);
 float s=r-life*.356;
 float ring=exp(-207.*s*s)*cos(s*104.)*smoothstep(.0,.093,life)*(1.-smoothstep(.32,.97,life));
 return p*(ring/max(.024,r));
}
vec3 ibl(vec3 ray,float lod){
 return textureLod(env,vec2(atan(ray.z,ray.x)*.159155+.5,asin(clamp(ray.y,-1.,1.))*.31831+.5),lod).rgb;
}
float shadow(sampler2D map,vec3 q,float px){
 q=q*.5+.5;
 // A short blocker search changes the receiver filter radius near roof edges.
 vec2 d=vec2(.72,.34)*px;
 if(softPenumbra){
  vec4 samples=vec4(texture2D(map,q.xy+d*2.68).r,texture2D(map,q.xy-d*2.68).r,
   texture2D(map,q.xy+vec2(d.y,-d.x)*2.68).r,texture2D(map,q.xy+vec2(-d.y,d.x)*2.68).r);
  vec4 inFront=step(samples,vec4(q.z-.00015));
  float dz=dot(vec4(q.z)-samples,inFront)/max(1.,dot(inFront,vec4(1.)));
  float r=px*clamp(.81+dz*216.,.81,3.65);
  vec2 axis=vec2(.653,.274);
  float sum=0.;
  for(int j=0;j<9;j++){
   sum+=step(q.z,texture2D(map,q.xy+axis*r*sqrt((float(j)+.4)/5.)).r);
   axis=mat2(-.737,.675,-.675,-.737)*axis;
  }
  return sum/9.;
 }
 float s=step(q.z,texture2D(map,q.xy+d).r)+step(q.z,texture2D(map,q.xy-d).r)+
 step(q.z,texture2D(map,q.xy+vec2(-d.y,d.x)).r)+step(q.z,texture2D(map,q.xy+vec2(d.y,-d.x)).r);
 return .25*s;
}
// Trace the ray from its physical entry point to the first plane of a
// room box. Map that hit into the matching cell of a hardware cubemap.
// Projecting only the UV, or reflecting the ray here, would lock the
// interior to the glass when moving parallel to a row of windows.
${windowGLSL}vec3 wallTint(float p){
 return p<.155?vec3(.71,.23,.17):p<.31?vec3(.31,.57,.52):p<.54?vec3(.59,.624,.60):p<.73?vec3(.87,.76,.63):p<.84?vec3(.29,.386,.408):vec3(.87,.848,.79);
}
// Plaster ages in metres. The wall-space masks describe where the
// water starts, the world-space traces carry it over joints between floors.
void weather(inout vec3 c,inout vec3 n,inout float wet,inout float rough,
             inout float occ,vec2 uv,float seed,float mask,bool street,bool exposedSide){
 vec2 metres=vec2(abs(face.x)>.5?sz.z:sz.x,sz.y);
 vec2 gap=min(st,1.-st)*metres;
 vec2 P=uv+vec2(seed*.786,seed*.431);
 vec3 worn=texture2D(patina,P*vec2(.734,.561)).rgb;
 float grit=texture2D(plaster,P*vec2(2.159,2.341)).g;
 vec3 weep=texture2D(patina,uv*vec2(2.374,.257)+worn.r*.019).rgb;
 vec3 leak=texture2D(iron,P*vec2(2.746,.263)+.009*grit).rgb;
 float scratch=texture2D(wallARM,P*vec2(4.43,1.76)).r;
 float top=(1.-st.y)*sz.y,foot=st.y*sz.y;
 float margin=1.-smoothstep(.025,.38,gap.x);
 float toe=1.-smoothstep(.012,.39,foot);
 float drip=1.-smoothstep(.024,.88,top);
 // Capillary damp rises from the bottom lip. A tapered stain descends
 // from each end of the concrete sill and from individual cracks.
 float below=(.31-st.y)*sz.y;
 float sill=step(0.,below)*(1.-smoothstep(.0,.86,below));
 float strip=1.-smoothstep(.014,.165,abs(abs(st.x-.5)-.348)*metres.x);
 float trail=1.-smoothstep(.061,.239,weep.g+.037*(grit-.53));
 float line=1.-smoothstep(.143,.456,leak.r+.04*scratch);
 float wetZone=sat(.44*margin+.55*toe+.47*drip+.41*strip*sill+.18*sill);
 float soak=sat(.064+.491*trail*trail+.16*line+wetZone*(.77+.37*line));
 float moss=smoothstep(.62,1.02,soak+.56*(worn.g-worn.r)+.21*toe);
 float erosion=.65*worn.g+.17*weep.g+.087*grit+.11*scratch-.135*wetZone;
 float damage=1.-smoothstep(.168,.255,erosion);
 float edge=1.-smoothstep(.0,.023,abs(erosion-.202));
 vec3 lime=wallTint(seed);
 vec3 render=lime*(.456+1.84*worn.g+.311*grit);
 // Some owners have refaced the wall with glazed tiles or patched
 // vertical enamel sheets. Use a physical pitch and filter subpixel joints.
 float finish=fract(seed*8.47+.154);
 float glaze=0.;
 if(finish<.242&&sz.y>.33&&sz.y<4.6){
    vec2 tile=P*vec2(15.8,31.)+seed;
    vec2 fw=max(fwidth(tile),.001);
    vec2 gap=abs(fract(tile+.5)-.5);
    vec2 joint=(1.-smoothstep(vec2(.01),vec2(.019,.036)+.52*fw,gap))*(1.-smoothstep(.27,.73,fw));
    glaze=(1.-max(joint.x,joint.y))*(1.-damage);
    render*=vec3(.72,.861,.844)*(.96-.49*max(joint.x,joint.y));
 }else if(finish>.815&&sz.y>.54&&sz.y<4.6){
    vec2 panel=P*vec2(4.71,2.51);
    vec2 fw=max(fwidth(panel),.00001);
    vec2 d=abs(fract(panel+.5)-.5);
    vec2 line=(1.-smoothstep(vec2(.0025),vec2(.008,.004)+fw*.41,d))*(1.-smoothstep(.073,.271,fw));
    float seam=max(line.x,line.y);
    float screws=(1.-smoothstep(.007,.024+fw.x,length(vec2(d.x-.043,fract(panel.y*5.)*.204))))*(1.-smoothstep(.02,.18,fw.x));
    render*=vec3(.79,.851,.888)*(1.-.66*seam-.41*screws);
    glaze=.55*(1.-damage);
 }
 vec3 raw=vec3(.34,.29,.237)*(.39+1.73*worn.g+.566*grit);
 vec3 finishColor=mix(render,raw,damage*.769)+vec3(.121,.105,.081)*edge;
 float history=fract(seed*13.71+.112);
 float coat=street?.289:(exposedSide?.774:.634);
 float repaint=(.26+.54*history)*(1.-damage)*(.39+.61*(1.-soak));
 finishColor=mix(finishColor,lime*(.632+.65*grit),.573*repaint);
 finishColor*=mix(vec3(.81,.823,.828),vec3(1.13,1.061,1.),history);
 vec3 body=mix(c*vec3(1.29,1.16,1.06),finishColor,coat);
 body*=.731+1.576*worn.g+.149*grit;
 body*=1.-.57*soak-.132*trail;
 body=mix(body,body*vec3(.361,.466,.221),moss*.781);
 float rust=smoothstep(.075,.37,leak.r-leak.b)*(.19+wetZone*.854+.42*strip*sill);
 body=mix(body,body*vec3(.699,.279,.132)+vec3(.051,.009,.001),sat(rust));
 c=mix(c,body,mask);
 float sheen=sat(.57*soak+.31*trail*trail+.46*glaze);
 wet=mix(wet,.084+.74*sheen,mask);
 rough=mix(rough,mix(.843,.19,sheen),mask);
 occ*=1.-mask*(.27*margin+.249*drip+.139*toe);
 vec3 chip=texture2D(wallNormal,P*1.163).rgb*2.-1.;
 vec3 axis=normalize(cross(vec3(0.,1.,0.),N));
 n=normalize(n+mask*(.135+.51*damage+.149*edge)*(axis*chip.x+vec3(0.,chip.y,0.)));
}
void main(){
 vec3 eye=cameraPosition-world;float dist=length(eye);vec3 V=eye/dist,n=normalize(N);
 vec3 wp=world+shift;
 vec2 tex=abs(n.y)>.6?wp.xz:vec2(abs(n.x)>.6?wp.z:wp.x,wp.y);
 tex*=.33;
 vec3 sun=sunDir,base=vec3(.14,.14,.13),em=vec3(0.);
 float ao=1.,metal=0.,rough=.74,wet=0.,masonry=0.;
 int m=int(kind+.5);
 float tile=floor(paint.x+.5),power=paint.y,tint=paint.w;
 bool hasBay=m==1&&tile>=16.;
 if(hasBay)tile-=16.;
 vec2 fuv=vec2(mod(tile,4.),3.-floor(tile*.25));
 vec3 wax=wallTint(tint);
 
 if((m==1||m==2)&&face.z>.99){
  vec2 p=st;
  float paneMask=1.;
  if(m==2){
   vec2 ripple=texture2D(wallNormal,tex*.34375).xy-.5;
   base=vec3(.009,.025,.045);
   em=windowLight(st,sz.xy,n,V,tile,tint,power,ripple,home);
  }else{
   // Mirror only the facade lookup. roomView mirrors the aperture and
   // the ray together, preserving parallax for either orientation.
   if(tint>.51)p.x=1.-p.x;
   vec2 uv=(fuv+.018+.964*p)*.25;
   vec3 photo=texture2D(elevation,uv).rgb;
   vec2 mask=texture2D(glazing,uv).rg;
   float aperture=sat(mask.r+mask.g);
   vec3 metalFrame=vec3(.038,.054,.069)+min(photo,vec3(.19))*.6;
   base=photo*mix(wax,vec3(.49,.54,.60),smoothstep(.19,.31,p.y))*1.65;
   base=mix(base,metalFrame,aperture);
   ao=mix(.3,1.,smoothstep(.0,.15,min(p.x,1.-p.x)))*(.37+.63*smoothstep(.0,.22,1.-p.y));
   paneMask=hasBay?0.:mask.r;
   masonry=hasBay?1.:1.-aperture;
   if(!hasBay){
    // Includes high transoms and glass next to unlit objects. Mipmaps
    // filter distant rooms without switching to a baked window image.
    vec2 extent=vec2(.965,.714);
    vec2 pane=clamp((st-vec2(.0175,.216))/extent,0.,1.);
    base=mix(base,vec3(.009,.025,.045),paneMask);
    em=windowLight(pane,sz.xy*extent,n,V,tile,tint,power,vec2(0.),home)*paneMask*.66;
   }else{
    // An opaque surround behind a separate projecting pane prevents a
    // second, unrelated glowing interior peeking out around the frame.
    base=mix(base,wax*.17,aperture);
   }
  }
  vec3 moisture=texture2D(wallNormal,tex*vec2(2.25,.51)).rgb;
  float wetEdge=texture2D(plaster,tex*vec2(.86,1.68)).r;
  float film=texture2D(iron,tex*vec2(2.71,.53)).r;
  em*=.801+.296*film;
  wet=paneMask*.67; rough=mix(.81,.187+wetEdge*.126,paneMask);

  // Condensation and streaks on the outer pane are independent of
  // the refracted ray used for the room.
  vec2 glassUV=tex*vec2(1.547,.736);
  float streak=texture2D(patina,glassUV).r;
  float drizzle=smoothstep(.35,.52,streak);
  float glint=pow(max(0.,dot(n,V)),3.);
  base+=paneMask*drizzle*vec3(.058,.087,.105)*(.32+.73*glint);
  em*=1.-.22*drizzle;
  // Dirt only attenuates the room, so every illuminated texel still
  // responds to changes in the eye position.
  em*=.82+.34*wetEdge;
  n=normalize(n+vec3(moisture.rg-.5,moisture.b-.87)*(.12*paneMask));
  // Edge grime where the frame meets a pane, with cold sky on the glass.
  float border=min(min(p.x,1.-p.x),min(p.y,1.-p.y));
  base*=.76+.24*smoothstep(0.,.08,border);
  em+=vec3(.016,.046,.067)*pow(1.-sat(dot(n,V)),4.)*paneMask;
 }else if(m==3||m==10){
  vec3 oxide=texture2D(iron,tex*.71875).rgb;
  base=m==3?mix(vec3(.079,.086,.086),oxide,.384)*power:vec3(.008,.011,.012);
  float worn=smoothstep(.022,.21,oxide.r-oxide.b);
  if(m==3)base=mix(base*1.32,vec3(.237,.075,.024)*(.49+oxide.r),worn*.779);
  metal=.72-.31*worn;rough=.287+.39*worn;wet=m==3?.54-.29*worn:.12;
 }else if(m==5||m==6){
  float hot=.35+.65*sin(st.y*3.14159);
  float ribs=sin(st.y*58.);
  em=m==5?mix(vec3(.466,.015,.001),vec3(4.8,.312,.035),pow(hot,2.2)*(.695+.305*abs(dot(n,V))))*(.81+.19*ribs):
  vec3(10.,5.88,2.11)*(.57+.67*abs(dot(n,V)));
  base*=.1;
 }else if(m==7){
  if(!gl_FrontFacing)n=-n;
  float dye=paint.w;
  base=(dye<.26?vec3(.48,.032,.018):dye<.47?vec3(.057,.082,.112):dye<.61?vec3(.35,.195,.082):vec3(.562,.57,.518));
  base*=.79+.19*texture2D(plaster,tex*2.).r+.067*cos(st.x*41.);
  if(paint.x>.78){
    float hem=min(abs(st.y-.112),abs(st.y-.057));
    base*=mix(.21,1.,smoothstep(.009,.015+fwidth(st.y),hem));
  }else if(paint.x<.185){
    float stripe=st.y*12.;
    float pattern=(1.-smoothstep(.08,.196+fwidth(stripe)*.5,abs(fract(stripe)-.5)))*(1.-smoothstep(.22,.73,fwidth(stripe)));
    base=mix(base,vec3(.74,.658,.549),.633*pattern);
  }
  base*=.78+.425*smoothstep(0.,.491,st.y);
  base*=.949+.155*cos(22.*st.x+3.*st.y+dye*4.);
  if(dye<.26)base*=vec3(1.445,.94,.79);
  rough=.91;
 }else if(m==11){
  base=mix(vec3(.009,.026,.006),vec3(.069,.169,.037),tint);rough=.57;
 }else if(m==8){
  base=wallTint(tint)*power*(.4+.76*texture2D(plaster,tex).r);rough=.95;
 }else if(m==9||m>=12){
  base=al*power*(.45+.67*texture2D(plaster,tex).g);rough=m==13?.31:.58;metal=m==13?.68:.28;wet=m==13?.8:.16;
  if(m==14){
   rough=.33;metal=.27;wet=.42;
   if(al.r>al.g*1.81)base=mix(base,base.bgr*1.4,smoothstep(.37,.61,tint));
  }
  if(m==9||m==12||m==13||m==15){
   float scale=texture2D(patina,tex*vec2(1.26,.83)+.3*tint).g;
   base*=vec3(.577,.526,.453)+vec3(1.137,1.41,1.762)*scale;
  }
  if(m==13||m==22){
    vec3 corroded=texture2D(iron,tex*vec2(.931,.671)+.27*tint).rgb;
    float leaks=texture2D(patina,tex*vec2(1.61,.361)+tint).r;
    float rust=smoothstep(.207,.396,.29*corroded.r+.88*leaks);
    if(m==13){
      vec3 skin=tint<.277?vec3(.721,.048,.025):tint<.409?vec3(.038,.148,.275):vec3(.58,.716,.741);
      base*=skin*(.417+.618*leaks);
      base=mix(base,vec3(.197,.051,.013)*(.59+leaks),rust*.82);
      base+=vec3(.026,.059,.084)*max(n.y,0.);
    }else base*=vec3(.751,.868,.881)*(.61+.476*leaks);
    rough=.173+.39*rust;metal=.65-.379*rust;wet=.89;
  }
  if(m==19){
    float wear=texture2D(patina,tex*vec2(1.17,.87)+.37*tint).g;
    if(al.g>al.r*1.15)base=mix(base,base.gbr*1.12,smoothstep(.79,.93,tint));
    base*=.71+1.56*wear;
    rough=.397;metal=.241;wet=.423;
  }
  if(m==18){
    if(al.r>al.g*2.)base=mix(base,base.brg*1.34,smoothstep(.621,.746,tint));
    rough=.344;wet=.39;metal=.173;
  }
  if(m==17){metal=.076;rough=.51;wet=.28;base*=mix(vec3(.954,.84,.723),vec3(1.186,1.431,1.053),tint);}
  if(m==15||m==16){base*=vec3(.67,.645,.574);metal=.58;rough=.49;wet=.33;}
 }else{
  bool tin=m==4;
  vec2 uv=tin?vec2(st.x*sz.x*.427,st.y*sz.z*.44):tex;
  vec3 c=tin?texture2D(iron,uv).rgb:texture2D(plaster,uv).rgb;
  vec3 arm=tin?texture2D(tinARM,uv).rgb:texture2D(wallARM,uv).rgb;
  vec3 bump=tin?texture2D(tinNormal,uv).rgb:texture2D(wallNormal,uv).rgb;
  vec3 axis=abs(n.y)>.65?vec3(0,0,1):vec3(0,1,0);
  vec3 T=normalize(cross(axis,n)),B=cross(n,T);
  bump=bump*2.-1.;
  if(tin){
    vec3 du=dFdx(world),dv=dFdy(world);
    vec2 ux=dFdx(uv),uy=dFdy(uv);
    T=normalize(du*uy.y-dv*ux.y);B=normalize(cross(n,T));
   }
  n=normalize(n+(T*bump.x+B*bump.y)*(tin?.35:.51));
  rough=max(.17,arm.g*(tin?.49:.83));metal=tin?.473:arm.b*.21;ao=arm.r;
  wet=tin?.87:.07;
  vec3 lime=mix(c,vec3(dot(c,vec3(.32,.55,.13))),.76);
  base=tin?(c+.021)*vec3(.392,.582,.736)*power:(lime*.827+.064)*wax*vec3(.88,1.,1.114);
  if(tin&&abs(face.y)>.8){
   // Wavelength in metres. Fade ridges before they become sub-pixel.
   float X=st.x*sz.x;
   float u=paint.x>22.?st.x*8.+tint:X*8.9;
   float fade=1.-smoothstep(.245,.89,fwidth(u));
   float ridge=cos(u*6.2831853)*fade;
   float seam=1.-smoothstep(.005,.037,abs(fract(X*.93)-.5));
   float water=smoothstep(.092,.59,texture2D(patina,wp.xz*vec2(.294,.41)+.38).r);
   float drip=texture2D(wallNormal,wp.xz*.726+vec2(.0,time*.016)).x-.5;
   n=normalize(n+vec3(.18,.09,.21)*drip*water);
   n=normalize(n+T*(ridge*.394+seam*.16)+B*bump.y*.154);
   rough=mix(.315,.108,water);
   ao*=.838+.144*ridge;
   float lip=smoothstep(.657,.993,1.-st.y);
   float scab=texture2D(patina,wp.xz*vec2(.367,.163)+tint).g;
   float oxide=smoothstep(.136,.364,c.r-c.b+.147*(1.-scab)+.14*lip);
   vec3 enamel=tint<.141?vec3(.682,.203,.103):tint<.371?vec3(.361,.754,.645):tint<.754?vec3(.38,.544,.734):vec3(.771,.782,.788);
   base=mix(base,enamel*(.082+.436*scab),.451);
   base=mix(base,vec3(.196,.074,.037)*(.672+scab),oxide*.744);
   base*=(1.-.71*seam)*(.693+scab*1.08);
   rough+=oxide*.251;
   base+=vec3(.033,.045,.059)*water;
   if(paint.x>22.){
    float trail=texture2D(patina,vec2(X*1.71,st.y*.568)+tint+.25*paint.x).r;
    float scar=smoothstep(.194,.389,.29*lip+oxide*.38+trail*.802);
    float color=fract(.673*paint.x+1.08*tint);
    vec3 zinc=mix(vec3(.09,.123,.147),vec3(.046,.072,.076),color);
    vec3 red=vec3(.335,.073,.026);
    vec3 coat=mix(zinc,red,smoothstep(.72,.95,color));
    base=mix(base*.48,coat*(.366+scab*.715),.72);
    base=mix(base,red*(.45+scab*.63),scar*.88);
    base*=.39+.72*smoothstep(-1.,.67,ridge);
    rough=.136+.193*scar;
    metal=.6-.311*scar;
    n=normalize(n+T*(.216*ridge)+vec3(bump.xy,0.)*.057);
   }
   wet=.65+water*.35;
  }else if(!tin&&abs(face.y)<.1){
   masonry=1.;
  }else if(!tin&&face.y>.8){
   float puddle=smoothstep(.069,.268,texture2D(patina,wp.xz*.226+tint).g);
   wet=.26+.68*puddle;rough=.62-.471*puddle;
   base*=.69-.25*puddle;
   // Coal tar and old concrete patched with cut slabs. Puddle outlines
   // are in world metres. Ripples change the reflected ray and its lobe.
   if(tile==23.||abs(paint.x-.1)<.001&&sz.y<.19){
    vec2 p=wp.xz;
    vec2 stone=p*vec2(.986,1.23)+tint;
    float stoneID=runoff(floor(stone)+.077);
    vec2 edge=abs(fract(stone)-.5);
    float joint=smoothstep(.482,.499,max(edge.x,edge.y));
    vec3 grit=texture2D(patina,p*.217+vec2(.291,.32)).rgb;
    float pooling=texture2D(patina,p*.119+vec2(.56,.12)*tint).r*.63+grit.g*.23+.14*texture2D(iron,p*.331).b;
    float water=smoothstep(.129,.186,pooling-.018*stoneID);
    float seal=texture2D(plaster,p*.104).r;
    vec3 basalt=vec3(.058,.069,.074)*(.28+.133*stoneID+.66*grit.b+.82*seal);
    base=mix(basalt*(1.-joint*.72),vec3(.005,.009,.013),.89*water);
    base*=.633+.481*smoothstep(.065,.365,grit.g);
    rough=mix(.535,.059,water);
    wet=.172+.821*water;
    vec2 ripple=bump.xy*(.138-.118*water);
    if(dist<14.)ripple+=water*(rainRing(p*1.357,.13)+rainRing(p*1.963+.61,.55))*.093*(1.-smoothstep(7.,14.,dist));
    n=normalize(N+vec3(ripple.x,0.,ripple.y));
    metal=.167*water;
   }
  }
  if(m==1){
   if(abs(face.x)>.95&&sz.z>1.31&&st.x>.24&&st.x<.94&&st.y>.33&&st.y<.82&&tint<.57){
    vec2 sideUV=vec2((st.x-.24)/.7,(st.y-.33)/.49);
    // Plaster normals must not steer rays through the flat side pane.
    n=normalize(N);masonry=0.;
    // Retain dark side rooms. Occupied ones share their home switch.
    float sidePower=mod(tile,2.)<.5?abs(power):-abs(power);
    vec3 glass=windowLight(sideUV,sz.zy*vec2(.7,.49),n,V,tile,tint,sidePower,vec2(0.),home);
    vec2 bars=abs(fract(sideUV*vec2(3.,2.)+.5)-.5);
    vec2 aa=max(.5*fwidth(sideUV)*vec2(3.,2.),.001);
    vec2 openPane=smoothstep(vec2(.037,.025)-aa,vec2(.037,.025)+aa,bars);
    float grid=openPane.x*openPane.y;
    base=mix(vec3(.086,.094,.097)*(.36+tint),vec3(.018,.03,.045),grid);
    em=glass*grid*.57;
    rough=.31;wet=.6*grid;metal=0.;ao=1.;
   }
  }
 }
 if(masonry>.003){
  weather(base,n,wet,rough,ao,tex,tint,masonry,m==1&&face.z>.99,m==1&&abs(face.x)>.99);
 }
 float ndl=max(0.,dot(n,sun)),ndv=max(.01,dot(n,V));
 vec3 H=normalize(V+sun);
 float sh=1.;
 if(dist<87.){
   vec3 off=world+N*.055+sun*.025;
   vec3 a=(nearVP*vec4(off,1.)).xyz,b=(farVP*vec4(off,1.)).xyz;
   float f=max(abs(a.x),abs(a.y));
   float coarse=shadow(farShade,b,shadowPixel.y);
   sh=mix(f<.99?shadow(nearShade,a,shadowPixel.x):coarse,coarse,smoothstep(.81,.96,f));
 }
 vec4 grid=lightAt(world+N*.53);
 vec4 openAir=lightAt(world+N*1.35+vec3(0.,.44,0.));
 vec3 bounce=practical(grid.rg*.74+openAir.rg*.38);
 float exposed=(1.-.61*grid.a)*(1.-.58*grid.b);
 float sky=.38+.62*max(0.,n.y*.78+.22);
 vec3 indirect=vec3(.124,.238,.303)*sky*(.72+.28*n.y)+vec3(.045,.017,.006)*max(0.,-n.y);
 vec3 L=indirect*(.44+.83*exposed)+ndl*vec3(.285,.56,.735)*(.075+.925*sh);
 vec3 moon=normalize(vec3(-.39,.39,-1.));
 float skylight=(.16+.84*sh)*exposed;
 L+=skylight*(vec3(.138,.31,.526)*(.43*storm+.79*horizon)*max(.0,dot(n,moon))+vec3(.414,.715,1.16)*strike*(.23+.91*ndl));
 L+=masonry*vec3(.026,.034,.036)*(.349+.819*exposed);
 float solar=daylight.x+daylight.y;
 float lampsOn=1.-.87*daylight.x-.37*daylight.y;
 vec3 sunPower=sunGlow*(daylight.x*vec3(3.66,3.27,2.82)+daylight.y*vec3(4.33,1.36,.31));
 vec3 vault=daylight.x*vec3(.97,1.28,1.72)+daylight.y*vec3(.637,.41,.614);
 if(solar>0.){
   float visibility=(.43+.57*exposed)*(.23+.77*sky);
   vec3 bounced=daylight.x*vec3(.281,.255,.218)+daylight.y*vec3(.201,.08,.032);
   L=L*(1.-solar)+vault*visibility+bounced*(1.-.73*n.y)+sunPower*ndl*sh;
   // Retain texture in deep porticoes and glazing at midday.
   L+=masonry*.15*vault;
   if(m!=1&&m!=2)em*=lampsOn;
 }
 L+=bounce*lampsOn*(.567+.363*max(n.y,0.))*(1.-.54*grid.b);
 ao*=1.-.34*openAir.b;
 vec3 spec=vec3(0.);
 // Each fragment resolves the lights in its own 2 m cluster. The
 // attenuated probe volume remains for diffuse spill between clusters.
 vec3 cell=world-gridMin;
 if(dist<48.&&all(greaterThanEqual(cell,vec3(.0)))&&all(lessThan(cell,vec3(88.,76.,88.)))){
  uvec4 ids=texelFetch(lightIndex,ivec3(cell*.5),0);
  vec3 ramp=abs(cell/vec3(88.,76.,88.)-.5);
  float fade=(1.-smoothstep(.35,.473,max(max(ramp.x,ramp.y),ramp.z)))*(1.-smoothstep(33.,48.,dist));
  for(int i=0;i<4;i++){
   if(i>=maxLights)break;
   int id=int(ids[i]);if(id==0)break;
   vec4 l=texelFetch(lightList,ivec2(id%256,id/256),0);
   vec3 delta=l.xyz-cell;
   float extent=0.,visibility=1.;
   // Closest point on the luminous rectangle for diffuse spill. Project
   // the reflection vector onto the same pane for a shaped specular lobe.
   vec3 mirrorDelta=delta;
   vec4 pane=texelFetch(lightList,ivec2(id%256,32+id/256),0);
   int slot=int(floor(pane.x*.25+.5));
   float intensity=slot>0?houseLight(slot):lampsOn;
   if(intensity<=0.)continue;
   if(areaEmitters){
    if(pane.z>.001){
     pane.x-=float(slot*4);
     vec3 T=vec3(pane.x,0.,pane.y),Z=vec3(-pane.y,0.,pane.x);
     float front=dot(-delta,Z);
     visibility=.16+.84*smoothstep(-.53,.038,front);
     vec3 reflected=reflect(-V,n);
     float along=dot(reflected,Z);
     vec3 toFoot=reflected*max(0.,-front/min(-.022,along))-delta;
     mirrorDelta+=T*clamp(dot(toFoot,T),-pane.z,pane.z)+vec3(0.,clamp(toFoot.y,-pane.w,pane.w),0.);
     delta-=.87*(T*clamp(dot(delta,T),-pane.z,pane.z)+vec3(0.,clamp(delta.y,-pane.w,pane.w),0.));
     extent=min(1.,pane.z*pane.w);
    }
   }
   float r=dot(delta,delta);
   if(r>12.25)continue;
   vec3 w=delta*inversesqrt(.0001+r);
   float edge=max(0.,1.-r*.08163);
   float att=intensity*visibility*fade*abs(l.w)*edge*edge*(1.+.35*extent)/(r+.376+.31*extent);
   vec3 color=l.w<0.?vec3(1.63,.105,.016):vec3(1.636,.709,.215);
   float lit=max(0.,dot(w,n));
   float selfShadow=1.-.76*lightAt(world+delta*.58).b;
   float spot=l.w>1.85?.58+.76*smoothstep(-.2,.69,w.y):1.;
   L+=att*color*spot*selfShadow*(.026+.97*lit);
   vec3 mRay=mirrorDelta*inversesqrt(max(.00001,dot(mirrorDelta,mirrorDelta)));
   float specW=pow(max(0.,dot(n,normalize(mRay+V))),mix(102.,12.,rough));
   float coat=wet*wet*pow(max(0.,dot(n,normalize(mRay+V))),211.);
   specW+=coat*(tile==23.?2.98:.31);
   spec+=color*att*specW*lit*selfShadow;
  }
 }
 vec3 F0=mix(vec3(.039),min(vec3(.75),base),metal);
 float a2=pow(rough,4.);
 float nh=max(.0,dot(n,H)),t=nh*nh*(a2-1.)+1.;
 float D=a2/(3.14159*t*t+.00001);
 float k=.125*(rough+1.)*(rough+1.);
 float G=ndv/(ndv*(1.-k)+k)*ndl/(ndl*(1.-k)+k);
 vec3 F=F0+(1.-F0)*pow(1.-max(0.,dot(V,H)),5.);
 vec3 col=base*L*ao*(1.-metal*.48)+em*(1.-.143*quarter);
 col+=F*D*G*sh*mix(vec3(.127,.255,.42),sunPower*.59,solar)/max(.2,4.*ndv);
 if(wet>.05){
   vec3 ref=reflect(-V,n);
   vec3 probe=min(ibl(ref,rough*6.),vec3(.91))*vec3(.22,.41,.553);
   probe+=vec3(.068,.182,.242)*max(.0,ref.y+.24);
   if(solar>0.){
     float halo=pow(sat(dot(ref,sun)),mix(33.,3.,rough));
     probe=probe*(1.-.72*solar)+vault*(.11+.31*sat(ref.y+.18))+sunPower*sh*halo*.35;
   }
   probe*=.315+.685*exposed;
   vec4 reflected=lightAt(world+.15*N+ref*1.79);
   vec3 glow=practical(reflected.rg)*lampsOn;
   probe+=glow*.48;
   if(m==4){
    // Wet scallops break up the opening reflected in the metal. The
    // broader lobe stays present even when a source leaves the screen.
    float skyLobe=(.13+pow(max(.0,ref.y),1.45))*(.13+.87*exposed);
    vec3 sheen=mix(vec3(.193,.456,.627),vault*.7+sunPower*.16,solar)*skyLobe;
    float ridge=pow(max(.0,n.y),18.);
    probe+=sheen*(.12+1.47*ridge)+glow*(.33+.78*ridge);
    col+=mix(vec3(.046,.121,.184),vault*.093,solar)*skyLobe*ridge;
     if(paint.x>22.&&face.y>.84){
       float glint=pow(max(.0,dot(ref,normalize(vec3(-.391,.72,-.59)))),11.);
       float stripe=texture2D(patina,vec2(st.x*4.52,st.y*1.12)+.116*paint.x).r;
       float glitter=smoothstep(.089,.307,stripe);
       float rib=st.x*8.+tint;
       float under=1.-smoothstep(.27,.72,fwidth(rib));
       float bead=under*pow(.5+.5*sin(6.28318*rib),5.);
       float catchlight=.25+.75*pow(1.-ndv,1.4);
       float specularEdge=.17+.83*pow(sat(dot(ref,normalize(vec3(.35,.48,-.811)))),4.);
       float sheenNoise=texture2D(patina,wp.xz*.671).g;
       col+=mix(vec3(.156,.441,.672),vault*.22+sunPower*.18,solar)*(.384+sheenNoise*2.)*(.49+strike)*bead*(.06+1.39*glitter)*(.71*catchlight+specularEdge)*(.42+.58*sh);
       float crest=pow(max(.0,n.y),33.);
       col*=.539+.21*crest;
       col+=mix(vec3(.089,.279,.462),sunPower*.26,solar)*(.26+strike)*skylight*glitter*(.079+crest*1.79+glint*1.45);
     }
   }
   if(tile==23.&&face.y>.9){
     float rippled=.31+.69*pow(max(0.,dot(reflect(-V,n),normalize(vec3(-.51,.578,-.69)))),5.);
     probe+=mix(vec3(.076,.253,.399),vault*.23,solar)*wet*wet*rippled*(.35+sh);
   }
   col+=wet*((F0+.62*pow(1.-ndv,3.))*probe+min(spec,vec3(1.37))*.51);
 }
 if(wet>.1){
   float sheen=pow(max(0.,dot(reflect(-V,n),mix(moon,sun,solar))),16.);
   col+=mix(vec3(.114,.391,.61),sunPower*.33,solar)*skylight*wet*sheen*(.32*storm+.68*horizon+strike);
 }
 if(talon.w>.001&&abs(world.y-talon.y)<.055&&face.y>.84){
   vec2 p=world.xz-talon.xz;
   vec2 q=vec2(dot(p,claws),dot(p,vec2(-claws.y,claws.x)));
   vec2 a=q*vec2(4.85,2.98)-vec2(.11,.031);
   vec2 b=vec2(abs(q.x)-.064,q.y+.014)*vec2(24.,11.);
   float contact=exp(-dot(b,b));
   col*=1.-talon.w*min(.91,.68*exp(-dot(a,a))+.39*contact);
 }
 gl_FragColor=vec4(max(vec3(0.),col),wet);
}`
