#version 300 es
precision highp float;
in vec4 shade;
uniform highp sampler2D uDepth;
uniform vec2 uPixel;
out vec4 colour;
void main(){
    if(texture(uDepth,gl_FragCoord.xy*uPixel).r<gl_FragCoord.z)discard;
    colour=shade;
}
