#version 300 es
precision highp float;
layout(location=6) in vec4 aSphere;
layout(location=7) in vec4 aState;
uniform vec3 uEye,uRight,uUp,uLook,uWind;
uniform mat4 uVP;
out vec3 vRay;
flat out vec4 vState,vSphere;
void main(){
    vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
    vSphere=aSphere;vState=aState;
    vec3 p=aSphere.xyz-uEye;
    vec3 wind=normalize(vec3(uWind.x,0.,uWind.z)+vec3(.001,0.,0.));
    mat3 axes=transpose(mat3(wind,vec3(0,1,0),vec3(wind.z,0.,-wind.x)));
    vec3 radii=aSphere.w*vec3(1.,abs(aState.w),aState.z<0.?1./2.9:1.);
    // Cover the entire eye-space box, including a sheet straddling the eye.
    // A quad through its centre used to disappear at the near clip plane.
    float depth=dot(p,uLook),extent=length((axes*uLook)*radii);
    float front=max(.33,depth-extent),back=depth+extent;
    if(back<=.33){
        vRay=uLook;
        gl_Position=vec4(2.,2.,0.,1.);
        return;
    }
    vec2 bound=vec2(dot(p,uRight),dot(p,uUp))+
               q*vec2(length((axes*uRight)*radii),length((axes*uUp)*radii));
    vec2 slope=bound/mix(vec2(back),vec2(front),step(vec2(0.),q*bound));
    vRay=uLook+uRight*slope.x+uUp*slope.y;
    vec4 clip=uVP*vec4(vRay,0.);
    gl_Position=vec4(clip.xy,0.,clip.w);
}
