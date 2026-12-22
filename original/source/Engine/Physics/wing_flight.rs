//! Inertial flight for a winged actor. Metres and seconds. Caller provides
//! the desired heading and the local expanded AABBs in orbit_flight's buffer.
#![no_std]
#[path="orbit_flight.rs"] #[allow(unused_attributes)]
mod orbit;
#[repr(C)]
pub struct Wing {
    pub position:[f32;3], pub velocity:[f32;3],
    pub bank:f32, pub pitch:f32, pub rate:f32, pub contact:f32
}
static mut BIRD:Wing=Wing{position:[0.;3],velocity:[0.;3],bank:0.,pitch:0.,rate:0.,contact:0.};
#[no_mangle]
pub extern "C" fn wing_pointer()->*mut Wing{core::ptr::addr_of_mut!(BIRD)}
#[no_mangle]
pub extern "C" fn wing_tick(state:&mut Wing, sin:f32, cos:f32, speed:f32,
    rise:f32, turn:f32, brake:f32, duration:f32, objects:usize) {
    let mut t=duration.clamp(0.,0.10);
    let goal=[sin*speed,rise,-cos*speed];
    while t>0. {
        let dt=t.min(1./120.);
        t-=dt;
        let prev=state.position;
        let mut desired=prev;
        for i in 0..3{
            let response=if i==1 {6.5} else {3.55+brake*5.25};
            state.velocity[i]+=(goal[i]-state.velocity[i])*response*dt/(1.+response*dt);
            desired[i]+=state.velocity[i]*dt;
        }
        orbit::slide(&mut state.position,desired[0],desired[1],desired[2],objects);
        state.contact=(state.contact-dt*2.4).max(0.);
        for i in 0..3{
            let miss=desired[i]-state.position[i];
            if miss.abs()>0.0001 {
                state.contact=state.contact.max((state.velocity[i].abs()/7.).min(1.));
                state.velocity[i]=0.;
            }
        }
        let pitch=(state.velocity[1]*0.061).clamp(-0.8,0.91);
        state.pitch+=(pitch-state.pitch)*dt*5.;
        let bank=turn.clamp(-1.,1.)*(-0.78);
        state.rate+=((bank-state.bank)*74.-state.rate*14.)*dt;
        state.bank+=state.rate*dt;
    }
}
// Maximum fraction of a camera boom before it enters an expanded box.
#[no_mangle]
pub extern "C" fn boom(x:f32,y:f32,z:f32,dx:f32,dy:f32,dz:f32,n:usize)->f32{
    let mut pt=[x,y,z];
    orbit::slide(&mut pt,x+dx,y+dy,z+dz,n);
    let mut f=1.0f32;
    if dx.abs()>0.002{f=f.min((pt[0]-x)/dx)}
    if dy.abs()>0.002{f=f.min((pt[1]-y)/dy)}
    if dz.abs()>0.002{f=f.min((pt[2]-z)/dz)}
    f.clamp(0.015,1.)
}

// A grounded bird has tangential motion only. Restrict both feet to the
// chosen slab and still sweep against neighbouring walls and roof equipment.
#[no_mangle]
pub extern "C" fn ground_step(state:&mut Wing, vx:f32, vz:f32, duration:f32,
    x0:f32, z0:f32, x1:f32, z1:f32, objects:usize) {
    if x1 <= x0 || z1 <= z0 {return}
    let mut t=duration.clamp(0.,0.10);
    state.velocity[1]=0.;
    state.contact=0.;
    while t>0. {
        let dt=t.min(1./120.);
        t-=dt;
        let mut next=state.position;
        for (axis,v,a,b) in [(0,vx,x0,x1),(2,vz,z0,z1)] {
            let vel=&mut state.velocity[axis];
            *vel+=(v-*vel)*dt*18./(1.+dt*18.);
            next[axis]=(next[axis]+dt*(*vel)).max(a).min(b);
        }
        let prev=state.position;
        orbit::slide(&mut state.position,next[0],next[1],next[2],objects);
        for i in [0,2] {
            if (state.position[i]-prev[i]).abs()<0.00001 || (state.position[i]-next[i]).abs()>0.0001 {
                state.velocity[i]=0.;
            }
        }
    }
}
