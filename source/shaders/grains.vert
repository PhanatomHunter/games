#version 300 es
precision highp float;
precision highp sampler2DShadow;
layout(location=6) in vec4 aParticle;
layout(location=7) in vec4 aVelocity;
uniform mat4 uVP,uSunVP;
uniform vec3 uSun,uEye;
uniform sampler2DShadow uShadow;
out vec4 shade;

// Instanced tetrahedra, with the tail swept along the velocity vector.
// Each mote occupies 3D space so its parallax survives a photo-mode orbit.
const int corners[12]=int[12](0,1,2, 0,3,1, 0,2,3, 1,3,2);
void main(){
    vec3 p=aParticle.xyz,v=aVelocity.xyz;
    float r=aParticle.w,speed=length(v);
    bool wind=aVelocity.w<0.;
    vec3 f=normalize(v+vec3(.001,0.,0.));
    vec3 x=normalize(cross(f,abs(f.y)>.97?vec3(1,0,0):vec3(0,1,0)));
    vec3 y=cross(f,x);
    vec3 q=(uSunVP*vec4(p,1.)).xyz*.5+.5;
    float sun=texture(uShadow,q-vec3(0.,0.,.00046));
    float exposed=abs(aVelocity.w);
    float distance=length(uEye-p);
    int k=corners[gl_VertexID];
    vec3 delta=k==0?f*r:k==1?(x-.6*y)*r:k==2?(-x-.6*y)*r:y*r;
    if(k==3)delta-=f*(r+min(.14,speed*(wind?.0118:.0045)));
    gl_Position=uVP*vec4(p+delta,1.);
    float alpha=smoothstep(.5,2.,distance)*(1.-smoothstep(13.,27.,distance));
    vec3 light=wind?mix(vec3(.68,.417,.238),vec3(1.,.928,.726),smoothstep(.47,1.18,exposed)):
        mix(vec3(.238,.132,.092),vec3(1.,.77,.49),smoothstep(.36,1.46,exposed));
    light*=mix(vec3(.46,.418,.464),vec3(1.),sun)*(.81+.13*dot(y,uSun)+(k==2?.28:.0));
    shade=vec4(light,alpha*(wind?.55:.94)*(k==3?.31:1.));
}
