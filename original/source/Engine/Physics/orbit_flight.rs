//! Free camera motion in a horizontal basis. Independent of the renderer.
#![no_std]
#[path="camera_spring.rs"]
#[allow(unused_attributes)]
mod spring;
use spring::{advance,spring_velocity};

#[repr(C)]
pub struct Rig {
    position:[f32;3], velocity:[f32;3], // orbit pivot and its velocity
    orbit:[f32;3], rate:[f32;3], // unwrapped yaw, pitch, dolly distance
}
static mut CURRENT: Rig=Rig {position:[0.;3],velocity:[0.;3],orbit:[0.;3],rate:[0.;3]};
#[no_mangle]
pub extern "C" fn rig_pointer()->*mut Rig { core::ptr::addr_of_mut!(CURRENT) }

// Horizontal slabs are shared across all moving cameras. Sweep an eye with a
// small safety margin against the expanded boxes and slide along contact axes.
#[derive(Copy,Clone)]
#[repr(C)]
struct Bounds {lo:[f32;3],hi:[f32;3]}
const MAX:usize=2048;
static mut SOLIDS:[Bounds;MAX]=[Bounds{lo:[0.;3],hi:[0.;3]};MAX];
#[no_mangle]
pub extern "C" fn bounds_pointer()->*mut f32 { core::ptr::addr_of_mut!(SOLIDS).cast() }

#[no_mangle]
pub extern "C" fn slide(eye:&mut [f32;3], x:f32,y:f32,z:f32, count:usize) {
    let mut movement=[x-eye[0],y-eye[1],z-eye[2]];
    for _ in 0..3 {
        let mut first=1.;
        let mut blocked=3;
        for i in 0..count.min(MAX){
            // The host writes the static array once, before starting the simulation.
            let bounds=unsafe {SOLIDS[i]};
            let (mut enter,mut exit,mut axis)=(-1.,1.,3);
            for j in 0..3 {
                let a=bounds.lo[j]-eye[j];
                let b=bounds.hi[j]-eye[j];
                let d=movement[j];
                if d.abs()<0.000001 {
                    if a>0. || b<0. {exit=-2.;break}
                } else {
                    let (t,u)=if d>0. {(a/d,b/d)} else {(b/d,a/d)};
                    if t>enter {enter=t;axis=j}
                    if u<exit {exit=u}
                    if enter>exit {break}
                }
            }
            if enter>=0. && enter<first && exit>=enter { first=enter; blocked=axis; }
        }
        for j in 0..3 {
            eye[j]+=movement[j]*first;
            if j==blocked {eye[j]-=if movement[j]>0. {0.002} else {-0.002};}
            movement[j]*=1.-first;
        }
        if blocked==3 {break}
        movement[blocked]=0.;
    }
}
static mut EYE:[f32;3]=[0.;3];
#[no_mangle]
pub extern "C" fn eye_pointer()->*mut f32 {core::ptr::addr_of_mut!(EYE).cast()}

#[no_mangle]
pub extern "C" fn fly(rig:&mut Rig, right:f32, up:f32, front:f32, sy:f32, cy:f32,
                       speed:f32, yaw:f32, pitch:f32, distance:f32, seconds:f32) {
    let local=[cy*right-sy*front,up,-sy*right-cy*front];
    let target=[yaw,pitch,distance];
    // This is the subject, not the eye. The eye's ground clearance is
    // enforced after rotating the arm, so a camera can orbit a low vehicle.
    let limits=[-515.,0.02,-515.];
    let mut remaining=seconds.clamp(0.,0.12);
    while remaining>0. {
        let dt=remaining.min(1./120.);
        remaining-=dt;
        for i in 0..3 {
            let v=rig.velocity[i];
            rig.velocity[i]=v+(local[i]*speed-v)*(dt*8.5)/(1.+dt*8.5);
            let p=advance(rig.position[i],rig.velocity[i],dt,limits[i],515.);
            if p==limits[i] || p==515. {rig.velocity[i]=0.;}
            rig.position[i]=p;
            rig.rate[i]=spring_velocity(rig.orbit[i],rig.rate[i],target[i],26.,dt);
            rig.orbit[i]+=rig.rate[i]*dt;
        }
    }
}
