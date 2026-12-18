import { freshTrain, damageCar, repairTick, delivered, transferEngineer } from './rules.js';

'use strict';
const $=id=>document.getElementById(id), canvas=$('view'), g=canvas.getContext('2d',{alpha:true});
const TAU=Math.PI*2, clamp=(n,a,b)=>Math.max(a,Math.min(n,b)), mix=(a,b,t)=>a+(b-a)*t;
const angle=n=>Math.atan2(Math.sin(n),Math.cos(n)), dist=(a,b)=>Math.hypot(a,b);
const shade=(c,k)=>c.map(x=>Math.round(x*k));
const P={sand:[179,111,77],dirt:[153,91,70],sleeper:[87,53,57],steel:[169,151,138],rail:[107,111,119],dark:[57,49,65],green:[65,103,87],trim:[205,141,76],roof:[98,66,75],wood:[130,77,65],silver:[170,178,177],red:[161,65,55],white:[255,211,155],enemy:[182,59,51],cloth:[104,52,81],rock:[164,89,65],cactus:[73,111,81],black:[53,44,59],fog:[202,149,118]};
const prefersReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const peak=940, speed=13.8, near=.24, far=148;
const route=z=>8*Math.sin(z*.013)+5*Math.sin(z*.028);
const tangent=z=>Math.atan2(route(z+.3)-route(z-.3),.6);
let w=360,h=228,f=260,dirty=true;
function resize(){const r=canvas.getBoundingClientRect(),scale=Math.min(.66,450/Math.max(1,r.width),355/Math.max(1,r.height));w=Math.max(1,Math.round(r.width*scale));h=Math.max(1,Math.round(r.height*scale));canvas.width=w;canvas.height=h;f=Math.min(w,h)*.86;dirty=true}
new ResizeObserver(resize).observe(canvas);resize();
let mode='menu', trainZ=0, yaw=0, pitch=-.095, cam, hull=100, patches=2, heat=0, over=false, elapsed=0, fireDelay=0, kills=0, shots=0, hits=0, recoil=0, hitFlash=0, hurt=0, patchFlash=0, alertText='', alertUntil=0, sfx=false, seed=64;
let enemies=[], rounds=[], particles=[], waves=[], nextWave=0, lastFrame=0;
const keys=new Set(), fireIds=new Set();let aimId=null,lastX=0,lastY=0;

const WEAPONS={
 cannon:{name:'Cannon',delay:.36,heat:23,damage:2,radius:1.1,color:'#ffda8a'},
 flame:{name:'Flamethrower',delay:.12,heat:8,damage:.8,radius:3,color:'#ff8c37',range:27},
 tnt:{name:'TNT launcher',delay:.88,heat:45,damage:4,radius:1.5,color:'#ffc473',splash:9},
 tesla:{name:'Tesla cannon',delay:.24,heat:18,damage:1.3,radius:1.8,color:'#92eee3'}
};
let train=freshTrain(),selectedCar=0,weapon='cannon',weaponHeat={cannon:0,flame:0,tnt:0,tesla:0},fuel=100,boosting=false,boostCooldown=0,autoDelay=0,marshalTarget=null,combo=0,comboKills=0,gate=false,gateTriggered=false,earnings=0;
function switchWeapon(next){if(mode==='paused')return;weaponHeat[weapon]=heat;weapon=next;heat=weaponHeat[next];over=heat>=95;fireDelay=Math.max(fireDelay,.15);if(mode==='play')notify(WEAPONS[weapon].name);updateEquipment();}
function updateEquipment(){for(const b of document.querySelectorAll('[data-weapon]')){b.classList.toggle('selected',b.dataset.weapon===weapon);b.setAttribute('aria-pressed',String(b.dataset.weapon===weapon));} $('weaponName').textContent=WEAPONS[weapon].name; $('cross').querySelector('img').src='assets/'+(weapon==='tesla'?'tesla-reticle.png':weapon==='flame'?'flame-reticle.png':'reticle.png');}
function boost(){if(mode!=='play'||gate||(!boosting&&fuel<5)||boostCooldown>0)return;boosting=!boosting;notify(boosting?'FULL STEAM AHEAD':'CRUISING SPEED');}
function useCombo(){if(mode!=='play'||!combo)return;combo--;for(const c of train)if(c.hp>0)c.hp=Math.min(c.max,c.hp+30);patchFlash=1;notify('COMBO · FIELD REPAIR +20%');}
function hitEnemy(e,damage){if(!enemies.includes(e))return;e.hp-=damage;e.flash=.14;if(e.hp<=0){enemies.splice(enemies.indexOf(e),1);kills++;earnings+=e.kind==='airship'?40:e.kind==='generator'?0:20;comboKills++;if(comboKills>=5){combo=Math.min(3,combo+1);comboKills=0;notify('COMBO READY · Q TO REPAIR')}burst(...enemyPoint(e),'#fd945b',13);tone(154,56,.22,.12);if(e.kind==='generator'&&!enemies.some(v=>v.kind==='generator')){gate=false;notify('GATE CLEARED · FULL STEAM AHEAD')}}}

const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
function hash(n){let x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function reset(){
 train=freshTrain();selectedCar=0;weaponHeat={cannon:0,flame:0,tnt:0,tesla:0};fuel=100;boosting=false;boostCooldown=0;autoDelay=0;combo=0;comboKills=0;gate=false;gateTriggered=false;earnings=0;
 trainZ=0;yaw=0;pitch=-.095;hull=100;patches=2;heat=0;over=false;elapsed=0;fireDelay=0;kills=0;shots=0;hits=0;recoil=0;hitFlash=0;hurt=0;patchFlash=0;seed=64;
 enemies=[];rounds=[];particles=[];nextWave=0;alertUntil=0;
 waves=[
 [4,[-1],'SPEEDER · PORT SIDE'],[11,[1],'RAIDER · STARBOARD'],[19,[-1,1],'LOOTERS · PROTECT THE FREIGHT'],
 [27,[1,1],'DIRIGIBLE INBOUND'],[35,[-1,1],'CANYON CROSSFIRE'],[43,[-1,-1],'LOOTERS · PORT SIDE'],
 [51,[1,-1],'AIR RAID'],[60,[-1,1],'LAST AMBUSH'],[69,[1],'STATION AHEAD']
 ];notify('DRAG TO AIM · HOLD FIRE',2.8);
}
function notify(text,seconds=2.5){alertText=text.toUpperCase();alertUntil=elapsed+seconds}
function camera(){
 const heading=tangent(trainZ)+yaw, p=pitch-recoil*.009;
 const sy=Math.sin(heading),cy=Math.cos(heading),sp=Math.sin(p),cp=Math.cos(p);
 // Anchor the gunner at the rear roof edge, along the caboose orientation.
 const rear=-2.65, a=tangent(trainZ);
 const x=route(trainZ)+Math.sin(a)*rear,z=trainZ+Math.cos(a)*rear,y=4.8+(prefersReduced?0:Math.sin(elapsed*17)*.025);
 return {x,y,z, sy,cy,sp,cp, heading,p};
}
function toCamera(x,y,z){const X=x-cam.x,Y=y-cam.y,Z=z-cam.z,H=X*cam.sy+Z*cam.cy;return [X*cam.cy-Z*cam.sy,Y*cam.cp-H*cam.sp,H*cam.cp+Y*cam.sp]}
function proj(v){return [w*.5+v[0]*f/v[2],h*.5-v[1]*f/v[2]]}
function fog(c,d){const a=clamp((d-24)/116,0,.94);return 'rgb('+c.map((q,i)=>Math.round(mix(q,P.fog[i],a))).join(',')+')'}
const layers=[[],[]];
function poly(verts,c,layer=1){
 let v=verts.map(p=>toCamera(...p));
 if(v.every(q=>q[2]<near)||v.every(q=>q[2]>far))return;
 if(v.some(q=>q[2]<near)){
  const out=[];for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length];if(a[2]>=near)out.push(a);if((a[2]>=near)!==(b[2]>=near)){const t=(near-a[2])/(b[2]-a[2]);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),near])}}
  v=out;
 }
 if(v.length<3)return;const p=v.map(proj);
 if(p.every(q=>q[0]<0)||p.every(q=>q[0]>w)||p.every(q=>q[1]<0)||p.every(q=>q[1]>h))return;
 const d=v.reduce((s,q)=>s+q[2],0)/v.length;
 layers[layer].push({p,d,c});
}
function flat(x,y,z,ww,ll,c,heading=0,layer=1){const s=Math.sin(heading),t=Math.cos(heading);poly([[-ww,-ll],[ww,-ll],[ww,ll],[-ww,ll]].map(([a,b])=>[x+a*t+b*s,y,z-a*s+b*t]),c,layer)}
function geom(x,y,z,ww,hh,ll,c,rot=0,sides=4,top=1,bias=0){
 const sy=Math.sin(rot),cy=Math.cos(rot),bottom=[],high=[];
 for(let i=0;i<sides;i++){
  const a=(i+.5)*TAU/sides,b=(i+.5+bias)*TAU/sides;
  const k=sides===4?Math.SQRT2:1;
  const u=Math.cos(a)*ww*k,v=Math.sin(a)*ll*k,U=Math.cos(b)*ww*top*k,V=Math.sin(b)*ll*top*k;
  bottom.push([x+u*cy+v*sy,y,z-u*sy+v*cy]);high.push([x+U*cy+V*sy,y+hh,z-U*sy+V*cy]);
 }
 if(cam.y>y+hh)poly(high,shade(c,1.22));
 if(cam.y<y)poly(bottom,shade(c,.56));
 for(let i=0;i<sides;i++){
  const j=(i+1)%sides,a=(i+1)*TAU/sides,dx=Math.cos(a),dz=Math.sin(a);
  const nx=dx*cy+dz*sy,nz=-dx*sy+dz*cy;
  if((cam.x-bottom[i][0])*nx+(cam.z-bottom[i][2])*nz+(cam.y-y)*Math.max(ww,ll)*(1-top)/Math.max(.01,hh)>0)poly([bottom[i],bottom[j],high[j],high[i]],shade(c,.84+nx*.19-nz*.12));
 }
}
function local(x,z,rot,u,v){return [x+u*Math.cos(rot)+v*Math.sin(rot),z-u*Math.sin(rot)+v*Math.cos(rot)]}
function trainCar(z,type){
 const x=route(z),r=tangent(z);
 const part=(u,y,v,ww,hh,ll,c,n=4,top=1)=>{const [X,Z]=local(x,z,r,u,v);geom(X,y,Z,ww,hh,ll,c,r,n,top)};
 part(0,.19,0,1.38,.40,2.95,P.dark);
 part(0,.6,0,1.4,.24,2.92,P.rail);
 for(const s of [-1,1])for(const L of [-2,-.94,.94,2])part(s*1.18,.12,L,.19,.59,.36,P.black);
 part(0,.39,3.25,.20,.24,.49,P.steel);
 if(type===0){
  part(0,.84,-1.04,1.34,1.70,1.02,P.green);
  part(0,2.55,-1.04,1.48,.27,1.13,P.dark);
  part(0,.86,1.45,1.12,1.24,1.47,P.green,8,.89);
  part(0,2.06,2.0,.37,.67,.36,P.dark,8,.86);
  part(0,2.71,2.0,.47,.19,.43,P.dark,8,.97);
  part(0,1.44,2.81,.33,.30,.19,P.trim);
  part(0,.56,3.01,1.48,.42,.23,P.red,4,.8);
  for(const side of [-1,1])part(side*1.355,1.77,-.88,.025,.51,.46,P.black);
 }else{
  const roof=type===1?P.roof:P.red;
  part(0,.84,0,1.3,1.37,2.78,type===1?P.wood:P.green);
  part(0,2.21,0,1.48,.25,2.87,roof,4,.9);
  for(const side of [-1,1]){
   for(const L of [-2.35,-.78,.78,2.35])part(side*1.309,1,L,.032,1.02,.08,P.trim);
   if(type===1)part(side*1.34,1.3,0,.028,.73,.40,P.black);
   else part(side*1.328,1.61,0,.025,.43,.66,P.black);
  }
  if(type===1)part(0,2.45,0,.91,.14,.91,P.dark,8);
 }
}
function ground(){
 // Keep terrain under the props, so very long strips never paint over nearer models.
 const base=Math.floor(trainZ/8)*8;
 for(let z=base-152;z<base+153;z+=8){
  const d=z+8, r0=route(z),r1=route(d);
  const c=hash(z+4)>.5?P.sand:[174,106,77];
  poly([[r0-155,0,z],[r0+155,0,z],[r1+155,0,d],[r1-155,0,d]],c,0);
  poly([[r0-1.92,.018,z],[r0+1.92,.018,z],[r1+1.92,.018,d],[r1-1.92,.018,d]],P.dirt,0);
 }
 // Bed, sleepers, and strips use independent height and are close-spaced through curves.
 const start=Math.floor(trainZ/2)*2;
 for(let z=start-110;z<start+119;z+=2){
  flat(route(z),.064,z,1.54,.19,P.sleeper,tangent(z));
  for(const side of [-1,1]){
   const [x0,z0]=local(route(z),z,tangent(z),side*.93,0),[x1,z1]=local(route(z+2),z+2,tangent(z+2),side*.93,0);
   poly([[x0-.072,.10,z0],[x0+.072,.10,z0],[x1+.072,.10,z1],[x1-.072,.10,z1]],P.steel);
  }
 }
 for(let n=Math.floor(trainZ/13)-9;n<Math.floor(trainZ/13)+10;n++){
  const z=n*13+hash(n+564)*8,r=route(z);
  for(const s of [-1,1]){
   const x=r+s*(7+hash(n*4+s)*29),a=hash(n*5+s+13);
   if(a<.44){const height=1.1+hash(n*6+s)*1.25;geom(x,0,z,.23,height,.23,P.cactus,0,5,.63);geom(x+s*.33,height*.42,z,.31,.17,.16,P.cactus);geom(x+s*.55,height*.45,z,.13,height*.31,.13,P.cactus,0,5,.54)}
   else if(a<.80){geom(x,0,z,1.25,.88,1.03,P.rock,a*6,5,.57,.17)}
   else {const X=r+s*(29+a*15);geom(X,0,z,7+a*5,7+a*4,10,P.rock,a*2,5,.68,.13);geom(X+s*2,0,z+5,7,2.6,9,[138,73,64],a*2,5,.84)}
   flat(r+s*(3.4+hash(n*12+s)*7),.037,z+1,1.45,.23,[156,94,69],a*2,0);
   for(let k=0;k<4;k++){
    const id=n*23+s*6+k, X=r+s*(3.7+hash(id)*36), Z=z+(k-1)*2;
    flat(X,.034,Z,.42+hash(id+20)*1.13,.16+hash(id-19)*.34,k%2?[202,132,92]:[164,99,71],hash(id+11)*2,0);
    if(k%2===0&&Math.abs(z-trainZ)<61)geom(X,.03,Z,.22,.14,.25,k?[158,96,76]:[192,125,86],a,5,.62);
   }
  }
 }
 for(const [z,s] of [[91,-1],[164,1],[372,-1],[418,1],[655,1]]){
  if(Math.abs(z-trainZ)>150)continue;
  const x=route(z)+s*18;
  geom(x,0,z,8,3.1,11,[141,73,60],s*.24,6,.94);
  geom(x,3.1,z,7.52,1.05,10.34,[194,106,72],s*.24,6,.96);
  geom(x,4.15,z,7.22,6.4,9.92,[159,82,67],s*.24,6,.83);
  geom(x,10.55,z,6,1.2,8.24,[181,97,68],s*.24,6,.90);
  geom(x+s*3,0,z+1,9,2.2,12,[144,72,61],s*.24,6,.91,.18);
  geom(x+s*3,0,z+9,3.6,4.4,5,[173,93,62],s*.48,5,.59,.2);
 }
 if(trainZ>805){
  const z=peak,x=route(z)+6;
  geom(x,0,z,4.8,.42,13,P.wood);geom(x,.42,z+3,3.75,3.45,5.6,[151,108,81]);
  geom(x,3.86,z+3,4.65,.96,6.7,P.red,0,4,.60);
  geom(x-3.76,1.27,z+2,.02,1.56,.77,P.dark);
  for(const k of [-4,2,8])geom(x-3.9,1.85,z+k,.04,.71,.61,P.white);
  geom(x+2,0,z-10,.18,4,.18,P.wood);geom(x+2,3.6,z-10,1.65,.67,.14,P.trim);
 }
}
function raiderModel(e){
 if(e.kind==='generator'){geom(e.x,0,e.z,1,3,1,P.trim);return}
 if(e.kind==='airship'){geom(e.x,8,e.z,2.4,2.8,4,P.wood,0,8,.65);geom(e.x,7.8,e.z,.8,.7,1.5,P.dark);return}
 const r=tangent(e.z)-e.side*.12;
 const part=(u,y,v,ww,hh,ll,c,n=4,top=1)=>{const [X,Z]=local(e.x,e.z,r,u,v);geom(X,y,Z,ww,hh,ll,c,r,n,top)};
 const stripe=e.flash>0?P.white:e.buggy?P.cloth:P.enemy;
 const width=e.buggy?.80:.42;
 for(const s of [-1,1])for(const v of [-.64,.65])part(s*width,.10,v,.18,.43,.32,P.black,6,.94);
 part(0,.39,0,width,.37,1.00,stripe,4,.81);
 if(e.buggy){part(0,.76,.38,.62,.40,.44,P.dark);part(0,1.05,.65,.21,.44,.14,P.steel,6,.86)}
 part(0,.72,-.28,.30,.60,.34,stripe,6,.82);
 part(0,1.32,-.25,.22,.28,.22,P.white,6,.87);
 part(0,1.55,-.25,.35,.09,.30,P.dark,6,.91);
 part(0,1.64,-.25,.20,.12,.20,P.dark,6,.9);
 if(e.warning>0)part(e.side*-.58,1.22,-.20,.12,.13,.12,P.white,5);
}
function enemyPoint(e){return [e.x,e.kind==='airship'?9.4:e.kind==='generator'?1.7:1.06,e.z]}
function target(){
 let best=null,depth=Infinity;
 for(const e of enemies){
  const [x,y,z]=toCamera(...enemyPoint(e));
  if(z>near&&z<(WEAPONS[weapon].range||92)&&x*x+y*y<(e.kind==='airship'?3.5:e.kind==='generator'?2:WEAPONS[weapon].radius)**2&&z<depth){best=e;depth=z}
 }
 return best;
}
function line(x,y,z,X,Y,Z,color,thick=1){
 let a=toCamera(x,y,z),b=toCamera(X,Y,Z);
 if(a[2]<near&&b[2]<near)return;
 if(a[2]<near||b[2]<near){if(b[2]<near)[a,b]=[b,a];const t=(near-a[2])/(b[2]-a[2]);a=[mix(a[0],b[0],t),mix(a[1],b[1],t),near]}
 a=proj(a);b=proj(b);g.strokeStyle=color;g.lineWidth=thick;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();
}
function dot(x,y,z,size,color){
 const q=toCamera(x,y,z);if(q[2]<near||q[2]>far)return;
 const [u,v]=proj(q),s=clamp(size*f/q[2],1,Math.ceil(Math.min(w,h)*.19));g.fillStyle=color;g.fillRect(Math.round(u-s*.5),Math.round(v-s*.5),Math.ceil(s),Math.ceil(s))
}
function sky(){
 const horizon=h*.5+Math.tan(cam.p)*f;
 const grd=g.createLinearGradient(0,Math.max(0,horizon-h*.64),0,Math.max(1,horizon+20));
 grd.addColorStop(0,'#495777');grd.addColorStop(.56,'#a27384');grd.addColorStop(1,'#efb78a');
 g.fillStyle=grd;g.fillRect(0,0,w,h);
 const sunX=w*.5+angle(.35-cam.heading)*f*.85, sunY=horizon-h*.23;
 for(let i=0;i<7;i++){
  const a=angle(.45+i*.94-cam.heading), x=w*.5+Math.tan(a)*f;
  if(Math.abs(a)>1.1)continue;
  const y=horizon-h*(.14+hash(i+24)*.21),sz=(.065+hash(i+50)*.13)*h;
  polygon([[x-sz,y],[x-sz*.76,y-sz*.10],[x-sz*.36,y-sz*.15],[x-sz*.18,y-sz*.25],[x+sz*.34,y-sz*.25],[x+sz*.61,y-sz*.14],[x+sz,y-sz*.08],[x+sz*.88,y]],'#fbd1a54a');
 }
 if(sunX>-24&&sunX<w+24){g.fillStyle='#ffd69c';g.beginPath();for(let i=0;i<12;i++){const a=i*TAU/12;g.lineTo(Math.round(sunX+Math.cos(a)*h*.063),Math.round(sunY+Math.sin(a)*h*.063))}g.fill()}
 for(let j=0;j<2;j++){
  g.fillStyle=j?'#a06d72':'#b68083';g.beginPath();g.moveTo(0,horizon+30);
  for(let x=0;x<=w+8;x+=7){const theta=cam.heading+Math.atan2(x-w*.5,f);const v=Math.sin(theta*5+j*4)*.35+Math.cos(theta*11-j*7)*.29+Math.sin(theta*17+j)*.19;g.lineTo(x,Math.round(horizon-(.052+v*.057+j*.018)*h))}
  g.lineTo(w,horizon+32);g.closePath();g.fill()
 }
 const floor=g.createLinearGradient(0,Math.min(h-2,Math.max(0,horizon-1)),0,Math.min(h,Math.max(2,horizon+Math.max(6,h*.052))));
 floor.addColorStop(0,'#b38a82');floor.addColorStop(1,'#c89073');g.fillStyle=floor;g.fillRect(0,Math.ceil(horizon),w,h);
}
function polygon(pts,color){g.fillStyle=color;g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);g.closePath();g.fill()}
function cockpit(){
 const cx=w*.5, b=h+3, s=Math.min(w*.42,h*.52)/100;
 const v=(x,y)=>[Math.round(cx+x*s),Math.round(b+y*s+recoil*6)];
 const face=(c,...p)=>polygon(p.map(q=>v(...q)),c);
 face('#2a2436',[-101,0],[-84,-17],[-31,-25],[31,-25],[84,-17],[101,0]);
 face('#564755',[-68,0],[-44,-34],[-29,-47],[29,-47],[44,-34],[68,0]);
 face('#293549',[-28,-45],[-15,-81],[15,-81],[28,-45],[23,-23],[-23,-23]);
 face('#6b7781',[-15,-81],[-10,-87],[10,-87],[15,-81],[12,-46],[-12,-46]);
 face('#d0975f',[-14,-72],[14,-72],[15,-66],[-15,-66]);
 face('#161626',[-17,-52],[17,-52],[22,-24],[-22,-24]);
 face('#a17559',[-20,-28],[20,-28],[29,-14],[-29,-14]);
 face('#f6bf7e',[-20,-28],[20,-28],[19,-24],[-19,-24]);
 if(recoil>.63){
  const [x,y]=v(0,-90),m=9*s;
  polygon([[x-m,y],[x-m*.22,y-m*.55],[x,y-m*2.15],[x+m*.24,y-m*.60],[x+m,y],[x,y+m*.48]],'#ffbe61');
  polygon([[x-m*.51,y],[x,y-m*1.42],[x+m*.53,y],[x,y+m*.21]],'#fff8af');
 }
}
function markers(){
 g.font='bold '+Math.max(8,Math.round(Math.min(w,h)*.031))+'px monospace';g.textAlign='center';
 const off={left:null,right:null};
 for(const e of enemies){
  const [x,y,z]=toCamera(...enemyPoint(e)),q=z>near?proj([x,y,z]):null,color=e.warning>0?'#ffe497':'#ff8e70';
  if(q&&q[0]>w*.095&&q[0]<w*.905&&q[1]>h*.18&&q[1]<h*.80){
   const [u,v]=q,vv=Math.round(v-clamp(f*1.34/z,6,28));
   polygon([[u-4,vv-5],[u+4,vv-5],[u,vv]],color);
  }else{
   const d=angle(Math.atan2(e.x-cam.x,e.z-cam.z)-cam.heading),side=d<0?'left':'right';
   const r=off[side]||(off[side]={count:0,warn:false});r.count++;r.warn||=e.warning>0;
  }
 }
 for(const side of ['left','right']){
  const e=off[side];if(!e)continue;
  const x=side==='left'?16:w-16,y=Math.max(54,h*.52);
  g.fillStyle='#281a27';g.fillRect(x-14,y-11,28,19);
  g.fillStyle=e.warn?'#ffe497':'#ff9674';g.fillText(side==='left'?'‹ '+e.count:e.count+' ›',x,y+2);
 }
}
function render(){
 if(window.world3d?.ready){
  f=h/(2*Math.tan((boosting?72:66)*Math.PI/360));cam=camera();window.world3d.draw({trainZ,elapsed,cam,enemies,rounds,particles,mode,train,boosting,marshalTarget,gate});g.clearRect(0,0,w,h);
  if(mode==='play'||mode==='paused'){markers();if(train[2].hp>0)cockpit();}
  if(hurt>0){g.strokeStyle='rgba(241,76,35,'+hurt*.5+')';g.lineWidth=4;g.strokeRect(0,0,w,h)}
  if(patchFlash>0){g.strokeStyle='rgba(155,231,142,'+patchFlash*.5+')';g.lineWidth=3;g.strokeRect(0,0,w,h)}
  return;
 }

 cam=camera();layers[0].length=layers[1].length=0;sky();ground();
 trainCar(trainZ+14,0);trainCar(trainZ+7,1);trainCar(trainZ,2);
 for(const e of enemies)raiderModel(e);
 for(let i=0;i<2;i++)for(const q of layers[i].sort((a,b)=>b.d-a.d)){
  const col=fog(q.c,q.d);polygon(q.p,col);
  if(i===0){g.strokeStyle=col;g.lineWidth=.6;g.stroke()}
 }
 for(let i=0;i<7;i++){
  const age=(elapsed*2.7+i/7)%1,z=trainZ+9-age*16,x=route(trainZ+9)+Math.sin(i*5+elapsed)*age*.47;
  dot(x,3.22+age*3.1,z,.18+age*.55,'rgba(255,219,177,'+(.39*(1-age))+')');
 }
 for(const p of particles)dot(p.x,p.y,p.z,p.size,p.color);
 for(const a of rounds)line(...a.a,...a.b,a.color,a.color==='#ffda8a'?1.4:1);
 if(mode!=='menu')markers();
 cockpit();
 if(hurt>0){g.strokeStyle='rgba(255,67,60,'+(hurt*.45)+')';g.lineWidth=Math.max(3,Math.round(Math.min(w,h)*.024));g.strokeRect(0,0,w,h)}
 if(patchFlash>0){g.strokeStyle='rgba(118,231,154,'+patchFlash*.55+')';g.lineWidth=3;g.strokeRect(1,1,w-2,h-2)}
}
let audio=null;
function tone(from,to,time,volume,type='triangle',delay=0){
 if(!sfx||!audio||audio.state!=='running')return;
 const t=audio.currentTime+delay,o=audio.createOscillator(),a=audio.createGain();
 o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+time);
 a.gain.setValueAtTime(volume,t);a.gain.exponentialRampToValueAtTime(.001,t+time);
 o.connect(a);a.connect(audio.destination);o.start(t);o.stop(t+time+.01)
}
function spawn(side,number,wave){
 const kind=wave===3||wave===6?'airship':wave===2||wave===5?'looter':'speeder';
 const dx=side*(19+number*7),hp=kind==='airship'?8:kind==='looter'?4:3;
 enemies.push({side,dx,z:trainZ+32-number*10,x:route(trainZ)+dx,age:0,seed:rand()*TAU,buggy:kind==='looter',kind,hp,max:hp,target:kind==='looter'?1:Math.floor(rand()*3),delay:3+number*.69+rand()*.65,warning:0,flash:0});
}
function burst(x,y,z,color,n=11){
 for(let i=0;i<n;i++){const life=.22+rand()*.45;particles.push({x,y,z,vx:(rand()-.5)*8,vy:rand()*5+.6,vz:2+rand()*10,life,size:.12+rand()*.19,color})}
}
function shoot(){
 if(mode!=='play'||train[2].hp<=0||over||fireDelay>0)return;
 const gun=WEAPONS[weapon];fireDelay=gun.delay;heat=Math.min(100,heat+gun.heat);weaponHeat[weapon]=heat;shots++;
 tone(weapon==='tesla'?480:95,weapon==='tesla'?160:36,.107,.10,weapon==='tesla'?'triangle':'sawtooth');
 if(sfx&&weapon==='cannon'){const clip=new Audio('assets/cannon.wav');clip.volume=.12;clip.play().catch(()=>{});}
 if(heat>=100){over=true;notify('WEAPON HOT · COOLING',1.25)}
 cam=camera();const e=target(),cp=cam.cp;recoil=1;
 const end=e?enemyPoint(e):[cam.x+cam.sy*cp*85,cam.y+cam.sp*85,cam.z+cam.cy*cp*85];
 rounds.push({a:[cam.x+cam.sy*.9+cam.cy*.30,cam.y-.63,cam.z+cam.cy*.9-cam.sy*.30],b:end,life:weapon==='tesla'?.15:.085,color:gun.color});
 if(!e)return;hits++;hitFlash=.15;burst(...end,gun.color,5);hitEnemy(e,gun.damage);
 if(gun.splash)for(const other of [...enemies])if(Math.hypot(other.x-end[0],other.z-end[2])<gun.splash)hitEnemy(other,gun.damage*.65);
}
function repair(){if(mode!=='play')return;if(transferEngineer(train,selectedCar)){patchFlash=.4;notify('ENGINEER MOVED TO '+train[selectedCar].name)}else notify(train[selectedCar].hp<=0?'CAR DESTROYED · CANNOT REPAIR':'ENGINEER ALREADY ON THIS CAR');}
function update(dt){
 elapsed+=dt;boostCooldown=Math.max(0,boostCooldown-dt);fuel=clamp(fuel+dt*(boosting?-17:3),0,100);if(boosting&&fuel<=0){boosting=false;boostCooldown=5;notify('BOOST EXHAUSTED · COOLING')}
 const running=gate?0:speed*(train[0].hp<52?.65:1)*(boosting?2.5:1);trainZ=Math.min(peak,trainZ+running*dt);
 for(const c of train)repairTick(c,dt);
 if(trainZ>peak*.66&&!gateTriggered){gateTriggered=true;gate=true;boosting=false;for(const side of [-1,1])enemies.push({kind:'generator',x:route(trainZ+21)+side*6,z:trainZ+21,hp:6,max:6,side,age:0,delay:99,flash:0});notify('RAIL BLOCKADE · DESTROY BOTH GENERATORS',4);}
 autoDelay-=dt;marshalTarget=null;if(train[1].hp>0){marshalTarget=enemies.find(e=>e.kind==='generator')||enemies.find(e=>Math.abs(e.z-trainZ)<45);if(marshalTarget&&autoDelay<=0){autoDelay=1.4;rounds.push({a:[route(trainZ+7),3.5,trainZ+7],b:enemyPoint(marshalTarget),life:.12,color:'#ffda8a'});hitEnemy(marshalTarget,.8);}}

 if(keys.has('ArrowLeft')||keys.has('KeyA'))yaw=angle(yaw-dt*1.85);
 if(keys.has('ArrowRight')||keys.has('KeyD'))yaw=angle(yaw+dt*1.85);
 if(keys.has('ArrowUp')||keys.has('KeyW'))pitch=clamp(pitch+dt*1.15,-.79,.55);
 if(keys.has('ArrowDown')||keys.has('KeyS'))pitch=clamp(pitch-dt*1.15,-.79,.55);
 if(waves[nextWave]&&elapsed>=waves[nextWave][0]){const [,sides,call]=waves[nextWave];sides.forEach((s,i)=>spawn(s,i,nextWave));nextWave++;notify(call,2.3);tone(241,191,.17,.056,'square')}
 recoil=Math.max(0,recoil-dt*12);hitFlash=Math.max(0,hitFlash-dt);hurt=Math.max(0,hurt-dt*3);patchFlash=Math.max(0,patchFlash-dt*3);
 for(const e of [...enemies]){
  if(e.kind==='generator')continue;
  e.age+=dt;const spread=e.kind==='airship'?17:e.buggy?9.5:12;
  e.z+=(running-1+Math.sin(e.age*1.6+e.seed)*1.45)*dt;
  e.dx=mix(e.dx,e.side*(spread+Math.sin(e.age*1.8+e.seed)*1.95),Math.min(1,dt*.9));
  e.x=route(e.z)+e.dx;e.flash=Math.max(0,e.flash-dt);e.delay-=dt;e.warning=e.delay<.58?1:0;
  if(e.delay<=0){e.delay=e.kind==='airship'?3.6:3.2;let victim=train[e.target];if(victim.hp<=0){e.target=0;victim=train[0];}
   damageCar(victim,e.kind==='airship'?12:7,e.kind==='looter'?10:0);hurt=1;
   const z=trainZ+(2-e.target)*7;rounds.push({a:enemyPoint(e),b:[route(z),1.7,z],life:.16,color:'#ff775f'});
   burst(route(z)+e.side*1.35,2.2,z,'#ffac64',5);tone(67,34,.16,.07,'square');notify(victim.name.toUpperCase()+(e.kind==='looter'?' · SUPPLIES STOLEN':' UNDER ATTACK'),1.3);
  }
 }
 enemies=enemies.filter(e=>e.kind==='generator'||e.age<22&&e.z>trainZ-32);
 fireDelay=Math.max(0,fireDelay-dt);
 const firing=keys.has('Space')||fireIds.size>0;
 heat=Math.max(0,heat-dt*(over?42:firing?15:34));weaponHeat[weapon]=heat;for(const key of Object.keys(weaponHeat))if(key!==weapon)weaponHeat[key]=Math.max(0,weaponHeat[key]-dt*25);if(over&&heat<28)over=false;
 if(firing&&!over&&fireDelay===0)shoot();
 rounds=rounds.filter(a=>(a.life-=dt)>0);
 particles=particles.filter(a=>{a.life-=dt;a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;a.vy-=11*dt;return a.life>0});
 hull=train[0].hp/150*100;if(gate&&train[1].hp<=0&&train[2].hp<=0)end(false,'Both gun cars are lost. The remaining generators cannot be cleared.');else if(train[0].hp<=0)end(false);else if(trainZ>=peak)end(delivered(train));
}
function ui(){
 const D=Math.floor(trainZ/peak*100),T=Math.ceil(heat);
 $('hull').textContent=Math.ceil(train[0].hp)+' / 150';$('distance').textContent=D+'%';$('heat').textContent=over?'COOLING':T+'%';
 $('hullbar').style.width=(train[0].hp/150*100)+'%';$('progress').style.width=D+'%';$('heatbar').style.width=T+'%';
 $('cargo').textContent=train[1].cargo+' / 200';$('cargo').classList.toggle('danger',train[1].cargo<101);
 $('fuel').textContent=Math.round(fuel)+'%';$('boost').disabled=gate||boostCooldown>0||(!boosting&&fuel<5);$('boost').classList.toggle('selected',boosting);
 $('repair').disabled=train[selectedCar].hp<=0||train[selectedCar].engineers>0;$('repair').title='Move the engineer to '+train[selectedCar].name;
 $('combo').disabled=combo<=0;$('combo').textContent='COMBO '+combo;
 $('fire').disabled=train[2].hp<=0;$('weaponName').textContent=WEAPONS[weapon].name;
 for(let i=0;i<3;i++){const c=train[i],node=$('car'+i);node.classList.toggle('selected',selectedCar===i);node.classList.toggle('wreck',c.hp<=0);node.setAttribute('aria-pressed',String(selectedCar===i));node.querySelector('.carhp').textContent=c.hp<=0?'DESTROYED':Math.ceil(c.hp)+' HP';node.querySelector('.carfill').style.width=(c.hp/c.max*100)+'%';node.querySelector('.crewtag').textContent=(c.engineers?'E1':'E0')+(i===1?' · M1':'');}
 const a=angle(yaw),deg=Math.round(Math.abs(a)*180/Math.PI);
 $('heading').textContent=deg<11?'AHEAD':deg>169?'ASTERN':a<0?'PORT '+deg+'°':'STARBOARD '+deg+'°';
 $('banner').textContent=elapsed<alertUntil?alertText:gate?'DESTROY THE GENERATORS':train[2].hp<=0?'CABOOSE LOST · MARSHAL STILL DEFENDING':trainZ>820?'CACTUS PLAINS STATION':'';
 $('cross').classList.toggle('lock',!!target());$('cross').classList.toggle('hit',hitFlash>0);
 $('fire').classList.toggle('pressed',keys.has('Space')||fireIds.size>0);
}
function stopInput(){keys.clear();fireIds.clear();aimId=null}
function visibility(play){
 for(const id of ['hud','heading','banner','cross','controls','battleboard'])$(id).hidden=!play;
 $('overlay').hidden=play;$('game').dataset.mode=mode;
}
function launch(){
 if(mode!=='paused')reset();$('loadout').hidden=true;mode='play';stopInput();visibility(true);canvas.focus({preventScroll:true});ui();
}
function pause(){
 if(mode!=='play')return;mode='paused';stopInput();visibility(false);
 $('loadout').hidden=true;$('eyebrow').textContent='EXPRESS ON HOLD';$('title').textContent='Hold up, partner.';
 $('copy').textContent='The train and raiders are on hold.';$('stats').hidden=true;$('start').textContent='RESUME';
 $('start').focus({preventScroll:true});
}
function end(win,reason=''){
 mode='result';stopInput();visibility(false);
 $('eyebrow').textContent=win?'SHIPMENT DELIVERED':'SHIPMENT LOST';$('title').textContent=win?'End of the line.':'Run off the rails.';
 $('loadout').hidden=false;$('copy').textContent=reason||(win?'The supply line is open. Your freight reached Cactus Plains.':train[0].hp<=0?'The locomotive was destroyed. Move your engineer to damaged cars and use boost to escape ambushes.':'Too much freight was lost. At least 101 of 200 supplies must reach the station.');
 $('stats').hidden=false;$('stats').textContent=train[1].cargo+'/200 SUPPLIES · '+kills+' DOWN · $'+(earnings+(win?600:0))+' EARNED';
 $('start').textContent='RIDE AGAIN';$('start').focus({preventScroll:true});
 if(win){tone(246,260,.24,.085);tone(329,352,.24,.085,'triangle',.2);tone(392,523,.42,.115,'triangle',.39)}
}
for(const b of document.querySelectorAll('[data-weapon]'))b.addEventListener('click',()=>switchWeapon(b.dataset.weapon));
for(let i=0;i<3;i++)$('car'+i).addEventListener('click',()=>{if(mode==='play'){selectedCar=i;ui();}});
$('boost').addEventListener('click',boost);$('combo').addEventListener('click',useCombo);
updateEquipment();
$('start').addEventListener('click',launch);
$('pause').addEventListener('click',pause);
$('repair').addEventListener('click',repair);
$('center').addEventListener('click',()=>{yaw=0;pitch=-.095;canvas.focus({preventScroll:true})});
$('sound').addEventListener('click',async()=>{
 if(sfx){sfx=false}else{
  const A=window.AudioContext||window.webkitAudioContext;
  if(!A){$('sound').disabled=true;return}
  try{audio ||= new A();await audio.resume();sfx=audio.state==='running'}catch{sfx=false}
 }
 $('sound').setAttribute('aria-pressed',String(sfx));$('sound').textContent=sfx?'SFX ON':'SFX OFF';if(sfx)tone(330,480,.10,.08);
});
function insideAim(e){return e.button===0&&mode==='play'}
canvas.addEventListener('pointerdown',e=>{if(!insideAim(e)||aimId!==null)return;e.preventDefault();aimId=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(e.pointerId!==aimId||mode!=='play')return;const sens=clamp(2.55/canvas.clientWidth,.004,.009);yaw=angle(yaw+(e.clientX-lastX)*sens);pitch=clamp(pitch-(e.clientY-lastY)*sens*.82,-.79,.55);lastX=e.clientX;lastY=e.clientY});
const releaseAim=e=>{if(e.pointerId===aimId)aimId=null};for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,releaseAim);
const fire=$('fire');
fire.addEventListener('pointerdown',e=>{if(!insideAim(e))return;e.preventDefault();fireIds.add(e.pointerId);fire.setPointerCapture(e.pointerId);if(!over&&fireDelay===0)shoot()});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])fire.addEventListener(ev,e=>fireIds.delete(e.pointerId));
fire.addEventListener('click',e=>{if(e.detail===0&&mode==='play'&&!over&&fireDelay===0){shoot();ui()}});
const playKeys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','Space','KeyR','KeyC','KeyB','KeyQ','Digit1','Digit2','Digit3','Digit4'];
addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey)return;
 if(e.code==='Escape'&&!e.repeat){if(mode==='paused')launch();else pause();return}
 if(mode!=='play'||!playKeys.includes(e.code))return;
 if(e.target instanceof HTMLButtonElement&&e.code==='Space')return;
 e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat&&!over&&fireDelay===0)shoot();
 if(!e.repeat){if(e.code==='KeyB')boost();if(e.code==='KeyQ')useCombo();if(e.code.startsWith('Digit'))switchWeapon(Object.keys(WEAPONS)[Number(e.code.slice(-1))-1]);}if(e.code==='KeyR'&&!e.repeat)repair();if(e.code==='KeyC'){yaw=0;pitch=-.095}
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{if(mode==='play')pause();else stopInput()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause()});
function loop(t){
 const dt=Math.min(.05,(t-(lastFrame||t))/1000);lastFrame=t;
 if(mode==='play'){update(dt);render();if(mode==='play')ui()}
 else if(mode==='menu'){elapsed+=dt;yaw=prefersReduced?-.26:Math.sin(elapsed*.32)*.46-.24;render()}
 else if(dirty){render();dirty=false}
 requestAnimationFrame(loop);
}
if(g){resize();requestAnimationFrame(loop)}else{$('copy').textContent='This browser could not start the canvas. Try opening this page in Chrome, Firefox, or Safari.';$('start').disabled=true}
