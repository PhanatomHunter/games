#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D uColor;
uniform vec2 uPixel;
uniform float uQuality;
out vec4 result;
float y(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
    vec3 c=texture(uColor,uv).rgb;
    float centre=y(c);
    float nw=y(texture(uColor,uv+vec2(-1,1)*uPixel).rgb);
    float ne=y(texture(uColor,uv+vec2(1,1)*uPixel).rgb);
    float sw=y(texture(uColor,uv+vec2(-1,-1)*uPixel).rgb);
    float se=y(texture(uColor,uv+vec2(1,-1)*uPixel).rgb);
    float lo=min(centre,min(min(nw,ne),min(sw,se)));
    float hi=max(centre,max(max(nw,ne),max(sw,se)));
    if(hi-lo>.068){
        vec2 d=vec2(sw+se-nw-ne,nw+sw-ne-se);
        float k=1./(min(abs(d.x),abs(d.y))+max((nw+ne+sw+se)*.03125,.008));
        d=clamp(d*k,-6.,6.)*uPixel;
        vec3 a=.5*(texture(uColor,uv+d*.167).xyz+texture(uColor,uv-d*.167).xyz);
        vec3 b=a*.5+.25*(texture(uColor,uv+d*.5).xyz+texture(uColor,uv-d*.5).xyz);
        c=mix(c,(y(b)<lo||y(b)>hi)?a:b,.82);
    }
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5;
    result=vec4(c+grain*.012,1);
}
