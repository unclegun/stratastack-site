import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as rules from '../src/rules.js';
// Exercise the actual simulation without a GPU or browser automation.
function game(){
 const nodes=new Map();const context2d=new Proxy({}, {get:()=>()=>{}});
 function node(id){if(nodes.has(id))return nodes.get(id);const n={id,style:{},dataset:{},classList:{toggle(){},add(){},remove(){}},hidden:false,disabled:false,textContent:'',clientWidth:1000,children:[],getContext:()=>context2d,getBoundingClientRect:()=>({width:1000,height:700,left:0,top:0}),querySelector:s=>node(id+s),addEventListener(){},setAttribute(){},focus(){},setPointerCapture(){}};nodes.set(id,n);return n}
 const context=vm.createContext({...rules,console,Math,Set,window:{},document:{getElementById:node,querySelectorAll:()=>[],addEventListener(){}},matchMedia:()=>({matches:true}),ResizeObserver:class{observe(){}},requestAnimationFrame(){},addEventListener(){},HTMLButtonElement:class{}});
 const source=fs.readFileSync(new URL('../src/game.js',import.meta.url),'utf8').replace(/^import .*;\n/,'');vm.runInContext(source,context);
 return {run:code=>vm.runInContext(code,context),nodes};
}
test('launch initializes cargo, crew and weapon state',()=>{const g=game();g.run('launch()');assert.equal(g.run('mode'),'play');assert.equal(g.run('train[1].cargo'),200);assert.equal(g.run('train[0].engineers'),1);g.run('switchWeapon("tesla")');assert.equal(g.run('weapon'),'tesla')});
test('pausing blocks damage abilities and preserves simulation time',()=>{const g=game();g.run('launch(); combo=1; train[0].hp=50; pause(); useCombo(); shoot(); boost(); repair();');assert.equal(g.run('train[0].hp'),50);assert.equal(g.run('shots'),0);assert.equal(g.run('boosting'),false);assert.equal(g.run('combo'),1);g.run('launch()');assert.equal(g.run('train[0].hp'),50)});
test('a live run reaches a terminal state and restart restores supplies',()=>{const g=game();g.run('launch(); for(let i=0;i<6000&&mode==="play";i++)update(.05);');assert.equal(g.run('mode'),'result');g.run('launch()');assert.equal(g.run('train[1].cargo'),200);assert.equal(g.run('elapsed'),0)});
test('blockade stops progress until both generators are destroyed',()=>{const g=game();g.run('launch();trainZ=peak*.67;update(.01)');assert.equal(g.run('gate'),true);const at=g.run('trainZ');g.run('update(.05)');assert.equal(g.run('trainZ'),at);g.run('for(const e of [...enemies])if(e.kind==="generator")hitEnemy(e,100)');assert.equal(g.run('gate'),false)});
test('delivery outcome uses cargo threshold, and weapons retain heat',()=>{const g=game();g.run('launch();heat=70;switchWeapon("tesla");switchWeapon("cannon");');assert.equal(g.run('heat'),70);g.run('trainZ=peak;gateTriggered=true;train[1].cargo=100;update(.01)');assert.equal(g.run('mode'),'result');assert.equal(g.nodes.get('eyebrow').textContent,'SHIPMENT LOST')});
test('loss of both gun cars at the gate ends the run instead of trapping it',()=>{const g=game();g.run('launch();gate=true;gateTriggered=true;train[1].hp=0;train[2].hp=0;update(.01)');assert.equal(g.run('mode'),'result');assert.match(g.nodes.get('copy').textContent,/generators cannot be cleared/)});

test('gunner stays on the rear caboose mount while aiming and moving',()=>{const g=game();g.run('launch();trainZ=300;');const before=g.run('camera()');assert.ok(before.z<300-2);g.run('yaw=1.5');const after=g.run('camera()');assert.equal(after.x,before.x);assert.equal(after.z,before.z);assert.equal(after.y,4.8);});
