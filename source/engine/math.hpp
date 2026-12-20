#pragma once
// Small freestanding vector library shared by the asset compiler and the game.
using u8=unsigned char;
using i8=signed char;
using u16=unsigned short;
using i16=short;
using u32=unsigned int;
using i32=int;
#define EXPOSE(name) extern "C" __attribute__((export_name(#name)))
#define MATH(name) extern "C" __attribute__((import_module("math"),import_name(#name))) float host_##name(float); inline float name(float x){return host_##name(x);}
MATH(sin); MATH(cos); MATH(acos); MATH(exp); MATH(atan); MATH(tan);
extern "C" __attribute__((import_module("math"),import_name("atan2"))) float host_atan2(float,float);
inline float atan2(float a,float b){return host_atan2(a,b);}
constexpr float PI=3.14159265359f, TAU=2*PI;
inline float abs(float x){ return __builtin_fabsf(x); }
inline float sqrt(float x){return __builtin_sqrtf(x);}
inline float floor(float x){return __builtin_floorf(x);}
inline float ceil(float x){return __builtin_ceilf(x);}
inline float fract(float x){return x-floor(x);}
inline float sign(float x){return (x>0)-(x<0);}
inline float min(float a,float b){return a<b?a:b;}
inline float max(float a,float b){return a>b?a:b;}
inline float clamp(float x,float a,float b){return max(a,min(b,x));}
inline float sat(float x){return clamp(x,0,1);}
inline float sq(float x){return x*x;}
inline float smooth(float a,float b,float x){float t=sat((x-a)/(b-a));return t*t*(3-2*t);}
inline float approach(float x,float y,float amount){return x+clamp(y-x,-amount,amount);}
inline float wrap(float a,float len){return a-floor(a/len)*len;}
inline float wrapA(float a){return wrap(a+PI,TAU)-PI;}
template<class T> inline T mix(T a,T b,float t){return a+(b-a)*t;}
struct V2 {
    float x,z;
    constexpr V2(float a=0,float b=0):x(a),z(b){}
    V2 operator+(V2 b)const{return {x+b.x,z+b.z};}
    V2 operator-(V2 b)const{return {x-b.x,z-b.z};}
    V2 operator*(float k)const{return {x*k,z*k};}
    V2 operator/(float k)const{return *this*(1/k);}
    V2 perp()const{return {z,-x};}
};
inline float dot(V2 a,V2 b){return a.x*b.x+a.z*b.z;}
inline float len(V2 v){return sqrt(dot(v,v));}
inline V2 unit(V2 v){return v/max(.000001f,len(v));}
struct V3 {
    float x,y,z;
    constexpr V3(float a=0,float b=0,float c=0):x(a),y(b),z(c){}
    constexpr V3(V2 a,float h):x(a.x),y(h),z(a.z){}
    V2 xz()const{return {x,z};}
    V3 operator+(V3 b)const{return {x+b.x,y+b.y,z+b.z};}
    V3 operator-(V3 b)const{return {x-b.x,y-b.y,z-b.z};}
    V3 operator-()const{return {-x,-y,-z};}
    V3 operator*(float k)const{return {x*k,y*k,z*k};}
    V3 operator*(V3 b)const{return {x*b.x,y*b.y,z*b.z};}
    V3 operator/(float k)const{return *this*(1/k);}
    V3& operator+=(V3 a){x+=a.x;y+=a.y;z+=a.z;return *this;}
    V3& operator-=(V3 a){x-=a.x;y-=a.y;z-=a.z;return *this;}
    V3& operator*=(float k){x*=k;y*=k;z*=k;return *this;}
};
constexpr V3 X(1,0,0),Y(0,1,0),Z(0,0,1);
inline float dot(V3 a,V3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline V3 cross(V3 a,V3 b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline float len(V3 v){return sqrt(dot(v,v));}
inline V3 unit(V3 v){return v/max(.000001f,len(v));}
struct Q {
    V3 v; float w;
    constexpr Q(V3 xyz=V3(),float r=1):v(xyz),w(r){}
    Q operator*(Q b)const{return {v*b.w+b.v*w+cross(v,b.v),w*b.w-dot(v,b.v)};}
    V3 operator*(V3 p)const{V3 t=cross(v,p)*2;return p+t*w+cross(v,t);}
    Q inv()const{return {-v,w};}
    Q normalized()const{float k=1/sqrt(dot(v,v)+w*w);return {v*k,w*k};}
};
inline Q axis(V3 n,float a){return {n*sin(.5f*a),cos(.5f*a)};}
inline Q between(V3 a,V3 b){return Q(cross(a,b),1+dot(a,b)).normalized();}
struct Rng {
    u32 s;
    constexpr Rng(u32 seed=0x7ab423u):s(seed){}
    u32 bits(){s^=s<<13;s^=s>>17;s^=s<<5;return s;}
    float f(){return float(bits()>>8)*(1.f/16777216);}
    float operator()(float a,float b){return a+(b-a)*f();}
    V2 direction(){float a=f()*TAU;return {cos(a),sin(a)};}
};
inline u32 hash(u32 i){i^=i>>16;i*=0x7feb352d;i^=i>>15;i*=0x846ca68b;i^=i>>16;return i;}
inline float rand2(int x,int z){return float(hash(u32(x)*1327217885u+u32(z)*76353177u)>>8)*(2.f/16777216)-1;}
inline float noise(float x,float z){
    int a=int(floor(x)),b=int(floor(z));
    float p=x-a,q=z-b;p=p*p*(3-2*p);q=q*q*(3-2*q);
    return mix(mix(rand2(a,b),rand2(a+1,b),p),mix(rand2(a,b+1),rand2(a+1,b+1),p),q);
}
inline float noise(V2 p){return noise(p.x,p.z);}
