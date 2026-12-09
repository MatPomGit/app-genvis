import test from "node:test";
import assert from "node:assert/strict";
import {diagnosticLandmarks,drawDiagnostics} from "../../src/web/diagnostics.mjs";

test("bounded mirrored coordinates and visibility",()=>{
  const hand=Array.from({length:21},()=>({x:.2,y:.4}));
  hand[1]={x:NaN,y:0};
  const groups=diagnosticLandmarks("hand",[hand,hand,hand]);
  assert.equal(groups.length,2);
  assert.deepEqual(groups[0][0],{x:.8,y:.4});
  assert.equal(groups[0][1],null);
  const pose=Array.from({length:33},()=>({x:.1,y:.3,visibility:.2}));
  assert.deepEqual(diagnosticLandmarks("pose",[pose]),[]);
  assert.deepEqual(diagnosticLandmarks("face",[[{x:0,y:0}]]),[]);
});
test("overlay draws real points and exact pixel-space source markers; clears empty frame",()=>{
  const calls=[];
  const ctx=Object.fromEntries(["clearRect","beginPath","moveTo","lineTo","arc","stroke","fill"].map(k=>[k,(...args)=>calls.push([k,...args])]));
  const hand=diagnosticLandmarks("hand",[Array.from({length:21},()=>({x:.25,y:.5}))]);
  drawDiagnostics(ctx,200,100,{hand},[{x:20,y:30,active:true,weight:1}]);
  assert.ok(calls.some(c=>c[0]==="arc"&&c[1]===150&&c[2]===50));
  assert.ok(calls.some(c=>c[0]==="arc"&&c[1]===20&&c[2]===30));
  calls.length=0;drawDiagnostics(ctx,200,100,{},[]);
  assert.deepEqual(calls[0],["clearRect",0,0,200,100]);
  assert.ok(!calls.some(c=>c[0]==="arc"));
});
