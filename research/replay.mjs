// Offline scenario replay only. Run in a dedicated Node process. The UI uses its own built-in locations.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {defaults,travel,solve} from '../public/solver.js';
const coords=JSON.parse(readFileSync(new URL('./seattle.json',import.meta.url),'utf8'));
const radians=n=>Math.PI*n/180;
const km=([x,y],[a,b])=>12742*Math.asin(Math.sqrt(Math.sin(radians(a-x)/2)**2+
 Math.cos(radians(x))*Math.cos(radians(a))*Math.sin(radians(b-y)/2)**2));
const orig=structuredClone(travel);
assert.equal(coords.length,39);
try {
 for(const speed of [15,25,35]){
 const result={speed,shifts:0,better:0,same:0,worse:0,planned:0,nearest:0,drive:0,nearestDrive:0};
 for(const depot of coords){
   const near=coords.filter(x=>x!==depot).sort((a,b)=>km(a,depot)-km(b,depot));
   const sites=[depot,...near.slice(0,4)];
   sites.forEach((a,i)=>sites.forEach((b,j)=>{
     travel[i][j]=i===j?0:Math.max(1,Math.ceil(60*km(a,b)*1.35/speed));
   }));
   for(let delay=0;delay<10;delay++){
     const d=structuredClone(defaults);
     d.delay=delay;
     const {best,nearest}=solve(d);
     assert(best.drops.every(x=>x.finish<=d.sites[x.id-1].close));
     result.shifts++;
     result[best.placed>nearest.placed?'better':best.placed<nearest.placed?'worse':'same']++;
     result.planned+=best.placed;
     result.nearest+=nearest.placed;
     result.drive+=best.drive;
     result.nearestDrive+=nearest.drive;
   }
 }
 assert.equal(result.shifts,390);
 assert.equal(result.worse,0);
 console.log(JSON.stringify(result));
 }
} finally {orig.forEach((row,i)=>travel[i]=row)}
