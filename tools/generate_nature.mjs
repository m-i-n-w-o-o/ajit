// Original AJIT scenery. Generated geometry is dedicated to CC0 1.0.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'web', 'public', 'assets');
mkdirSync(out, { recursive: true });
const positions = [], normals = [], layers = [];
function shell(y0, y1, r0, r1, color, phase = 0) {
  const sides = 9, ring = (y, r) => Array.from({length:sides}, (_, i) => [r*Math.cos(phase+2*Math.PI*i/sides), y, r*Math.sin(phase+2*Math.PI*i/sides)]);
  const a = ring(y0,r0), b = ring(y1,r1), start = positions.length;
  for (let i=0;i<sides;i++) {
    const j=(i+1)%sides;
    for (const tri of [[a[i],b[i],a[j]],[a[j],b[i],b[j]]]) {
      const u=tri[1].map((v,k)=>v-tri[0][k]), v=tri[2].map((w,k)=>w-tri[0][k]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const len=Math.hypot(...n)||1;
      for (const p of tri) { positions.push(p); normals.push(n.map(t=>t/len)); }
    }
  }
  layers.push({start, count:positions.length-start, color});
}
shell(0,2.8,.28,.19,[.29,.15,.07,1]);
shell(1.5,3.8,1.65,.35,[.12,.32,.10,1],.12);
shell(2.4,4.6,1.35,.24,[.16,.39,.13,1],.30);
shell(3.35,5.4,1,.02,[.21,.44,.16,1],.1);
const pos=Buffer.from(new Float32Array(positions.flat()).buffer), norm=Buffer.from(new Float32Array(normals.flat()).buffer);
const bin=Buffer.concat([pos,norm]);
const bounds = [0,1,2].map(k=>[Math.min(...positions.map(p=>p[k])),Math.max(...positions.map(p=>p[k]))]);
const accessors=[{bufferView:0,componentType:5126,type:'VEC3',count:positions.length,min:bounds.map(b=>b[0]),max:bounds.map(b=>b[1])},{bufferView:1,componentType:5126,type:'VEC3',count:normals.length}];
const primitives=layers.map((l,i)=>{accessors.push({bufferView:0,byteOffset:l.start*12,componentType:5126,type:'VEC3',count:l.count}); const b=positions.slice(l.start,l.start+l.count); accessors.at(-1).min=[0,1,2].map(k=>Math.min(...b.map(p=>p[k]))); accessors.at(-1).max=[0,1,2].map(k=>Math.max(...b.map(p=>p[k]))); const ni=accessors.length; accessors.push({bufferView:1,byteOffset:l.start*12,componentType:5126,type:'VEC3',count:l.count}); return {attributes:{POSITION:ni-1,NORMAL:ni},material:i};});
const doc={asset:{version:'2.0',generator:'AJIT original CC0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives}],materials:layers.map(l=>({pbrMetallicRoughness:{baseColorFactor:l.color,roughnessFactor:.9},doubleSided:true})),buffers:[{byteLength:bin.length}],bufferViews:[{buffer:0,byteOffset:0,byteLength:pos.length},{buffer:0,byteOffset:pos.length,byteLength:norm.length}],accessors};
let json=Buffer.from(JSON.stringify(doc)); json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const header=Buffer.alloc(20); header.writeUInt32LE(0x46546c67,0); header.writeUInt32LE(2,4); header.writeUInt32LE(28+json.length+bin.length,8); header.writeUInt32LE(json.length,12); header.writeUInt32LE(0x4e4f534a,16);
const bh=Buffer.alloc(8); bh.writeUInt32LE(bin.length,0); bh.writeUInt32LE(0x004e4942,4);
writeFileSync(join(out,'ajit-spruce.glb'),Buffer.concat([header,json,bh,bin]));
