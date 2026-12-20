import {mat4} from 'gl-matrix'
import {mesh} from './gl.js'
import {detailedGeometry,detailedPalette} from './detailed-models.js'
const centers=[[1.06,.59,1.38],[-1.06,.59,1.38],[1.06,.59,-1.62],[-1.06,.59,-1.62]]
export class RivalRenderer{
 constructor(renderer){this.renderer=renderer;this.gl=renderer.gl;this.assets=new Map();this.poses=new Map();this.bytes=0;this.drawnTriangles=0}
 ensure(cars){for(const car of cars){if(!this.assets.has(car.kind)){
  const gl=this.gl,lods={};for(const lod of ['full','mid','far']){if(car.kind==='scout'&&lod==='full'){lods[lod]=this.renderer.originalTruck;continue}const data=detailedGeometry(car.kind,lod);lods[lod]=mesh(gl,data.vertices,data.indices,[20,[4,gl.SHORT,0,0],[3,gl.BYTE,1,8],[1,gl.UNSIGNED_BYTE,1,11],[2,gl.UNSIGNED_SHORT,1,12],[4,gl.UNSIGNED_BYTE,1,16]]);this.bytes+=lods[lod].bytes}
  const maps=car.kind==='scout'?null:detailedPalette(gl,car.kind,car.id%2===0);if(maps)this.bytes+=Math.ceil(2*256*256*4*4/3)
  this.assets.set(car.kind,{lods,maps})
 }
 if(!this.poses.has(car.id)){const wheel=new Float32Array(64);this.poses.set(car.id,{body:mat4.create(),wheel,wheels:Array.from({length:4},(_,i)=>wheel.subarray(i*16,i*16+16)),lift:new Float32Array(4),position:new Float32Array(3),negativeHubs:centers.map(c=>c.map(v=>-v))})}
 }}
 pose(car){const pose=this.poses.get(car.id),m=pose.body;pose.position.set([car.drawX??car.x,car.drawY??car.y,car.drawZ??car.z]);mat4.fromTranslation(m,pose.position);mat4.rotateY(m,m,car.drawYaw??car.yaw);mat4.rotateX(m,m,car.drawPitch??car.pitch);mat4.rotateZ(m,m,car.drawRoll??car.roll)
  for(let j=0;j<4;j++){const w=pose.wheels[j],c=centers[j];pose.lift[j]=car.drawLift?.[j]??car.lift?.[j]??0;mat4.translate(w,m,[c[0],c[1]+pose.lift[j],c[2]]);if(j<2)mat4.rotateY(w,w,(car.drawSteer??car.steer));mat4.rotateX(w,w,car.drawSpin??car.spin);mat4.translate(w,w,pose.negativeHubs[j])}return pose}
 uniforms(p,car,vp){const t=this.pose(car);p.use();p.m('uVP',vp);p.m('uBody',t.body);p.m('uWheel[0]',t.wheel);p.v4('uLift',t.lift);p.f('uSteer',car.steer);p.f('uScout',car.kind==='scout'?1:0)}
 draw(p,cars,shadow=false){const r=this.renderer,s=r.core.s,vp=shadow?r.detailVP:r.vp;if(!shadow)this.drawnTriangles=0
  for(const car of cars){const dx=car.x-s[0],dz=car.z-s[2],d2=dx*dx+dz*dz;if(d2>(shadow?225:350*350))continue;const asset=this.assets.get(car.kind);if(!asset)continue;this.uniforms(p,car,vp)
   if(!shadow){r.bind(0,asset.maps?.[0]||r.maps[r.appearance*2]);r.bind(1,asset.maps?.[1]||r.maps[r.appearance*2+1]);p.f('uBrake',car.braking?1:0);p.f('uCabin',0);p.f('uRpm',1800+car.speed*300);p.f('uSpeed',car.speed*3.6)}
   const lod=d2<55**2?'full':d2<140**2?'mid':'far',object=asset.lods[lod];object.draw();if(!shadow)this.drawnTriangles+=object.count/3
  }
 }
 dispose(){for(const a of this.assets.values()){for(const [lod,obj] of Object.entries(a.lods))if(obj!==this.renderer.originalTruck)obj.dispose();if(a.maps)for(const t of a.maps)this.gl.deleteTexture(t)}this.assets.clear();this.poses.clear();this.bytes=0}
}
