#version 300 es
precision highp float;
layout(location=0) in vec4 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aOcclusion;
layout(location=3) in vec2 aUV;
layout(location=4) in vec4 aWeights;
uniform mat4 uVP,uBody,uWheel[4];
uniform vec4 uLift;
uniform float uSteer,uScout;
out vec3 vLocal;
mat3 tilt(float a){
    vec3 axis=normalize(vec3(0.,.452,-.892));
    float k=cos(a),s=sin(a);
    mat3 skew=mat3(0.,axis.z,-axis.y,-axis.z,0.,axis.x,axis.y,-axis.x,0.);
    return mat3(1.)+skew*s+skew*skew*(1.-k);
}
out vec3 vP,vN;
out vec2 vUv;
out float vAO;
flat out int vTag;
void main(){
    int tag=int(aPosition.w+.5);
    int part=tag/8;
    vec3 p=aPosition.xyz*(1./8192.);
    vLocal=p;
    vec3 normal=aNormal;
    mat4 m=uBody;
    if(part==5){
        p.y+=dot(aWeights,uLift);
    }else if(part==7){
        mat3 rot=tilt(uSteer*6.7);
        vec3 pivot=vec3(.425,1.785,.465);
        p=rot*(p-pivot)+pivot+vec3(0.,-.12,-.159);
        normal=rot*normal;
    }else if(part==9){
        p+=vec3(0.,-.12,-.159);
    }else if(part>0&&part<5){
        m=uWheel[part-1];
    }
    if(uScout>.5&&!(part>0&&part<5)&&p.y>1.6){p.y=1.6+(p.y-1.6)*.88;normal.y/=.88;}
    vP=(m*vec4(p,1)).xyz;
    vN=mat3(m)*normal;
    vAO=aOcclusion;
    vTag=tag;
    vUv=aUV;
    gl_Position=uVP*vec4(vP,1);
}
