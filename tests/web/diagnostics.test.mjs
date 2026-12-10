import test from "node:test";
import assert from "node:assert/strict";
import {diagnosticLandmarks,drawDiagnostics,DiagnosticRenderer,visibleEdges} from "../../src/web/diagnostics.mjs";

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

test("unchanged diagnostics skip redraw; expiry, force changes and resize repaint",()=>{
  let clears=0;
  const ctx=Object.fromEntries(["beginPath","moveTo","lineTo","arc","stroke","fill"].map(k=>[k,()=>{}]));
  ctx.clearRect=()=>{clears++;};
  const renderer=new DiagnosticRenderer(ctx);
  const hand=diagnosticLandmarks("hand",[Array.from({length:21},()=>({x:.25,y:.5}))]);
  const s={x:20,y:30,active:true,weight:1};
  assert.equal(renderer.draw(200,100,{hand},[s]),true);
  assert.equal(renderer.draw(200,100,{hand},[{...s}]),false);
  assert.equal(renderer.draw(200,100,{hand},[{...s,weight:.5}]),true);
  assert.equal(renderer.draw(200,100,{},[]),true);
  assert.equal(renderer.draw(400,200,{},[]),true);
  renderer.reset();assert.equal(renderer.draw(400,200,{},[]),true);
  assert.equal(clears,5);
});

test("face overlay shows contours and iris centers without hundreds of dots",()=>{
  const calls=[];
  const ctx=Object.fromEntries(["clearRect","beginPath","moveTo","lineTo","arc","stroke","fill"].map(k=>[k,(...args)=>calls.push([k,...args])]));
  const face=diagnosticLandmarks("face",[Array.from({length:478},()=>({x:.5,y:.5}))]);
  drawDiagnostics(ctx,200,100,{face},[]);
  assert.equal(calls.filter(c=>c[0]==="arc").length,2);
});

test("gross pose edge outliers are omitted and face/hand overlap is simplified",()=>{
  const pose=Array.from({length:33},(_,i)=>({x:.4+i*.003,y:.4+i*.002}));
  pose[15]={x:.99,y:.99};
  const edges=visibleEdges("pose",pose);
  assert.ok(edges.some(([a,b])=>a===11&&b===12));
  assert.ok(!edges.some(([a,b])=>a===13&&b===15));
  assert.ok(!edges.some(([a,b])=>a===0||b===0||b===17||b===19||b===21));
});
