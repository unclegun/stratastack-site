import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {THREE,FBXLoader} from '../vendor.js';
import {freshTrain} from '../src/rules.js';

test('original models and texture paths load; scene updates in both camera modes',async()=>{
 const imageRequests=[],nodes=new Map();let lastScene,lastCamera,renders=0;
 const document={querySelector(id){if(!nodes.has(id))nodes.set(id,{dataset:{},textContent:'',getBoundingClientRect:()=>({width:1200,height:800})});return nodes.get(id)},createElementNS(){const events={};return {width:512,height:512,addEventListener(name,fn){events[name]=fn},removeEventListener(){},set src(url){imageRequests.push(url);assert.ok(fs.existsSync(fileURLToPath(url)),url);queueMicrotask(()=>events.load?.call(this));}}}};
 const saved={fetch:globalThis.fetch,document:globalThis.document,window:globalThis.window,ProgressEvent:globalThis.ProgressEvent};
 globalThis.ProgressEvent=class{constructor(type,init){this.type=type;Object.assign(this,init)}};
 globalThis.document=document;globalThis.window={URL};
 globalThis.fetch=async input=>{const url=typeof input==='string'?input:input.url||input.href;const data=fs.readFileSync(fileURLToPath(url));return new Response(data,{headers:{'Content-Length':String(data.length)}})};
 class FakeRenderer{setPixelRatio(){}setSize(){}render(scene,camera){lastScene=scene;lastCamera=camera;renders++}}
 try{
  const window={};const context=vm.createContext({T:{...THREE,WebGLRenderer:FakeRenderer},FBXLoader,document,window,fetch:globalThis.fetch,URL,console,Math,Map,Float32Array,Promise});
  const url=new URL('../src/world.js',import.meta.url),source=fs.readFileSync(url,'utf8').replace(/^import .*;\n/,'').replaceAll('import.meta.url',JSON.stringify(url.href));
  await vm.runInContext('(async()=>{'+source+'})()',context);
  await Promise.all(window.world3d.loads);
  assert.equal(document.querySelector('#game').dataset.models,'5');
  assert.ok(imageRequests.length>=10,'original material textures are referenced');
  const state={trainZ:0,elapsed:0,cam:{x:0,y:3.65,z:0,sy:0,cy:1,sp:0,cp:1},enemies:[],rounds:[],particles:[],mode:'menu',train:freshTrain(),boosting:false,gate:false};
  window.world3d.draw(state);
  assert.equal(lastScene.getObjectByName('engine').rotation.y,Math.PI);
  assert.ok(lastScene.getObjectByName('rear-caboose-turret').position.z < -2);
  state.mode='play';state.trainZ=650;state.gate=true;state.enemies=[{kind:'generator',x:6,z:670,side:1},{kind:'airship',x:-17,z:680,side:-1}];state.particles=[{x:1,y:3,z:655,size:.2,color:'#ff9933'}];state.rounds=[{a:[0,3,650],b:[6,2,670],color:'#92eee3'}];window.world3d.draw(state);
  assert.equal(renders,2);assert.equal(lastCamera.position.y,3.65);
  let meshes=0;lastScene.traverse(o=>{if(o.isMesh){meshes++;assert.ok(o.position.toArray().every(Number.isFinite))}});assert.ok(meshes>70);
 }finally{Object.assign(globalThis,saved)}
});
