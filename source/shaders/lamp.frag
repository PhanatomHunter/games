#version 300 es
precision highp float;
uniform highp sampler2D uDepth;
uniform vec2 uClip,uPixel;
in vec2 vUv;
flat in vec3 lamp;
flat in float zCentre;
flat in vec2 centre;
out vec4 colour;
float z(vec2 uv){
    float d=texture(uDepth,uv).r;
    return uClip.x*uClip.y/(uClip.y-(uClip.y-uClip.x)*d);
}
void main(){
    if(zCentre<.33||z(centre)<zCentre-.039)discard;
    vec2 p=vUv*vec2(.98,1.08);
    float r=dot(p,p);
    float beam=exp(-r*4.18)*.32+exp(-r*16.)*.82+exp(-r*48.)*.68;
    beam+=.263*exp(-p.y*p.y*824.)*(1.-smoothstep(.01,.86,abs(p.x)));
    beam*=smoothstep(-.31,.0,z(gl_FragCoord.xy*uPixel)-zCentre);
    colour=vec4(beam*lamp,0.);
}
