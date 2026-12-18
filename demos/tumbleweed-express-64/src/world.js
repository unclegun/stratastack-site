import { THREE as T, FBXLoader } from '../vendor.js';

// The simulation remains renderer-independent; original FBX files are read directly.
const route=z=>8*Math.sin(z*.013)+5*Math.sin(z*.028);
const tangent=z=>Math.atan2(route(z+.3)-route(z-.3),.6);
const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const scene=new T.Scene();scene.background=new T.Color('#caa681');scene.fog=new T.Fog('#caa681',60,165);
const camera=new T.PerspectiveCamera(66,1,.08,190);
let renderer;
try { renderer=new T.WebGLRenderer({canvas:document.querySelector('#world'),antialias:false,powerPreference:'high-performance'}); }
catch { document.querySelector('#assetStatus').textContent='Classic renderer ready'; }
if(renderer){
 renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
 scene.add(new T.HemisphereLight('#fff1cc','#685143',2.5));
 const sun=new T.DirectionalLight('#ffe7b7',3);sun.position.set(-35,60,20);scene.add(sun);
 const mats=new Map();const mat=color=>{if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color,flatShading:true}));return mats.get(color)};
 const cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,7);
 function box(parent,x,y,z,sx,sy,sz,color){const m=new T.Mesh(cube,mat(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m}
 function cyl(parent,x,y,z,r,height,color){const m=new T.Mesh(cylinder,mat(color));m.position.set(x,y,z);m.scale.set(r,height,r);parent.add(m);return m}
 const groundTexture=new T.TextureLoader().load(new URL('../assets/terrain.png',import.meta.url).href);groundTexture.wrapS=groundTexture.wrapT=T.RepeatWrapping;groundTexture.repeat.set(100,100);groundTexture.colorSpace=T.SRGBColorSpace;
 const land=new T.Mesh(new T.PlaneGeometry(650,650),new T.MeshLambertMaterial({map:groundTexture,color:'#d2b18a'}));land.rotation.x=-Math.PI/2;land.position.y=-.06;scene.add(land);
 // Recycled route sections and props avoid growing allocations as the train moves.
 const sleepers=new T.InstancedMesh(cube,mat('#514333'),150), rails=new T.InstancedMesh(cube,mat('#8e9289'),300),bed=new T.InstancedMesh(cube,mat('#9d8b72'),75);
 sleepers.frustumCulled=rails.frustumCulled=bed.frustumCulled=false;scene.add(sleepers,rails,bed);const dummy=new T.Object3D();
 function instance(mesh,i,x,y,z,sx,sy,sz,a=0){dummy.position.set(x,y,z);dummy.rotation.set(0,a,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)}
 const props=[];
 for(let i=0;i<90;i++){
  const obj=new T.Group();const n=hash(i+11);
  if(i%3===0){cyl(obj,0,1.4,0,.23,2.8,'#53674b');box(obj,.53,1.2,0,1,.25,.3,'#53674b');cyl(obj,.91,1.7,0,.16,1.2,'#53674b');}
  else {const rock=new T.Mesh(new T.CylinderGeometry(.55,1,1,5),mat(i%2?'#966c4c':'#ad7755'));rock.scale.set(2+n*5,2+n*8,2+n*5);rock.position.y=rock.scale.y/2;obj.add(rock);}
  scene.add(obj);props.push(obj);
 }
 const station=new T.Group();box(station,9,.3,0,11,.6,22,'#735a40');box(station,11,2.3,2,7,4,12,'#aa875c');box(station,11,4.6,2,9,.6,14,'#714d38');for(let z=-3;z<9;z+=4)box(station,7.45,2.5,z,.1,1.2,1.6,'#343a32');scene.add(station);
 function fallback(kind){const g=new T.Group();box(g,0,.6,0,2.6,.65,5.8,'#343b37');box(g,0,1.9,0,2.5,2.1,5.3,kind==='engine'?'#bf6429':'#444b43');box(g,0,3.05,0,2.7,.25,5.5,'#b36532');for(const x of [-1.3,1.3])for(const z of [-1.8,1.8])box(g,x,.4,z,.35,.8,.9,'#252b28');return g}
 const cars=['engine','freight','caboose'].map(kind=>{const g=new T.Group();g.add(fallback(kind));scene.add(g);return g});
 // A visible automatic cannon on the freight car, matching the original dome silhouette.
 const autoGun=new T.Group();cyl(autoGun,0,0,0,.65,.22,'#363d37');const dome=new T.Mesh(new T.SphereGeometry(.55,8,5),mat('#be702c'));dome.scale.y=.65;autoGun.add(dome);box(autoGun,0,.12,.7,.2,.2,1.6,'#747c73');scene.add(autoGun);
 const playerGun=autoGun.clone(true);playerGun.name='rear-caboose-turret';scene.add(playerGun);
 const enemyMeshes=new Map(),templates={};
 const manager=new T.LoadingManager();const sources=await fetch(new URL('../assets/sources.json',import.meta.url)).then(r=>r.json());
 const normalized=s=>s.toLowerCase().replace(/^tex_/,'').replace(/\.(png|tga)$/,'');const names=Object.keys(sources);
 manager.setURLModifier(url=>{
  if(url.startsWith('blob:')||url.startsWith('data:')||/\.fbx$/i.test(url))return url;
  const name=decodeURIComponent(url).split(/[\\/]/).at(-1);
  const found=names.find(n=>normalized(n)===normalized(name));
  return found?new URL('../assets/'+found,import.meta.url).href:url;
 });
 manager.addHandler(/\.tga$/i,new T.TextureLoader(manager));
 const loader=new FBXLoader(manager);let loaded=0;
 const speederTexture=new T.TextureLoader(manager).load(new URL('../assets/SpeederCL.png',import.meta.url).href);speederTexture.colorSpace=T.SRGBColorSpace;
 async function model(name,length){
  const root=await loader.loadAsync(new URL('../assets/'+name+'.fbx',import.meta.url).href);
  root.traverse(o=>{if(o.isMesh){const convert=m=>new T.MeshLambertMaterial({color:m.map||name==='speeder'?'#ffffff':m.color,map:name==='speeder'?speederTexture:m.map,side:T.DoubleSide});o.material=Array.isArray(o.material)?o.material.map(convert):convert(o.material);}});
  const oriented=new T.Group();oriented.add(root);oriented.updateMatrixWorld(true);let bounds=new T.Box3().setFromObject(oriented),size=bounds.getSize(new T.Vector3());
  if(size.x>size.z){oriented.rotation.y=Math.PI/2;oriented.updateMatrixWorld(true);bounds.setFromObject(oriented);size=bounds.getSize(new T.Vector3());}
  const scale=length/size.z;oriented.scale.multiplyScalar(scale);oriented.updateMatrixWorld(true);bounds.setFromObject(oriented);const center=bounds.getCenter(new T.Vector3());
  oriented.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));
  const group=new T.Group();group.add(oriented);
  // The locomotive FBX faces -Z; all cars travel along local +Z.
  if(name==='engine')group.rotation.y=Math.PI;
  group.name=name;loaded++;document.querySelector('#assetStatus').textContent=loaded===5?'Original train & enemy models loaded':`Loading original models · ${loaded}/5`;
  return group;
 }
 const loads=['engine','freight','caboose','speeder','dirigible'].map(async(name,i)=>{
  try{const g=await model(name,i<3?6.2:i===3?2.8:8.5);templates[name]=g;if(i<3){cars[i].clear();cars[i].add(g)}}
  catch(error){console.error('Original model failed:',name,error);document.querySelector('#assetStatus').textContent='Some original models unavailable · simplified models active';}
 });
 function enemyFallback(e){const g=new T.Group();if(e.kind==='generator'){box(g,0,1.4,0,2,2.8,2,'#404d40');box(g,0,1.7,-1.02,1.2,1.8,.1,'#e7b442');cyl(g,0,3,0,.3,.6,'#8fe0b7')}else if(e.kind==='airship'){const m=new T.Mesh(new T.SphereGeometry(1,10,6),mat('#ae956c'));m.scale.set(2,1.8,4);g.add(m)}else{box(g,0,.6,0,1.4,1,2.6,'#ae602e');box(g,0,1.3,0,1,.6,1.2,'#363f38')}return g}
 const barrier=new T.Group();box(barrier,0,1.2,0,4.6,.45,.45,'#dab44d');for(const x of [-2.5,2.5])box(barrier,x,1.1,0,.4,2.2,.4,'#39483c');scene.add(barrier);
 const lineGeometry=new T.BufferGeometry();const linePositions=new Float32Array(600*6);lineGeometry.setAttribute('position',new T.BufferAttribute(linePositions,3));const lineColors=new Float32Array(600*6);lineGeometry.setAttribute('color',new T.BufferAttribute(lineColors,3));const traces=new T.LineSegments(lineGeometry,new T.LineBasicMaterial({vertexColors:true}));traces.frustumCulled=false;scene.add(traces);
 const puffGeo=new T.IcosahedronGeometry(1,0),smoke=new T.InstancedMesh(puffGeo,new T.MeshBasicMaterial({color:'#c7c4b1',transparent:true,opacity:.35}),12);smoke.frustumCulled=false;scene.add(smoke);
 const sparks=new T.InstancedMesh(puffGeo,new T.MeshBasicMaterial({color:'#ffb75d'}),400);scene.add(sparks);sparks.frustumCulled=false;const traceColor=new T.Color();
 let viewport='';
 window.world3d={ready:true,loads,draw(state){
  const {trainZ,elapsed,cam,enemies,rounds,particles,mode,train,boosting,marshalTarget,gate}=state;
  const rect=document.querySelector('#game').getBoundingClientRect(),key=rect.width+':'+rect.height;
  if(key!==viewport){viewport=key;const scale=Math.min(1,1120/rect.width,760/rect.height);renderer.setSize(Math.round(rect.width*scale),Math.round(rect.height*scale),false);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();}
  land.position.z=trainZ;station.position.set(route(940),0,940);
  const start=Math.floor(trainZ/2)*2-110;
  for(let i=0;i<150;i++){const z=start+i*2,a=tangent(z);instance(sleepers,i,route(z),.05,z,3.2,.12,.32,a);for(let side=0;side<2;side++){const s=side?1:-1;instance(rails,i*2+side,route(z)+s*.93*Math.cos(a),.16,z-s*.93*Math.sin(a),.14,.16,2.08,a)}if(i%2===0)instance(bed,i/2,route(z),-.01,z,4,.08,4.1,a)}
  sleepers.instanceMatrix.needsUpdate=rails.instanceMatrix.needsUpdate=bed.instanceMatrix.needsUpdate=true;
  props.forEach((p,i)=>{const segment=Math.floor(trainZ/20)-4+Math.floor(i/6),z=segment*20+(i%3)*5,side=i%2?1:-1;p.position.set(route(z)+side*(16+hash(i%6+segment*13)*45),0,z);p.rotation.y=hash(i%6+segment*13)*6.28});
  cars.forEach((c,i)=>{const z=trainZ+(2-i)*7;c.position.set(route(z),0,z);c.rotation.y=tangent(z);c.visible=true;c.traverse(o=>{if(o.isMesh){for(const m of Array.isArray(o.material)?o.material:[o.material]){if(templates[['engine','freight','caboose'][i]])m.color.set(train?.[i]?.hp<=0?'#3a3028':'#ffffff');}}})});
  autoGun.position.set(route(trainZ+7),2.7,trainZ+7);autoGun.rotation.y=marshalTarget?Math.atan2(marshalTarget.x-autoGun.position.x,marshalTarget.z-autoGun.position.z):tangent(trainZ+7);autoGun.visible=!train||train[1].hp>0;
  // The first-person weapon overlay and projectile origins share this rear mount.
  const rear=-2.65,a=tangent(trainZ);
  playerGun.position.set(route(trainZ)+Math.sin(a)*rear,3.1,trainZ+Math.cos(a)*rear);
  playerGun.rotation.y=cam.heading??a;playerGun.visible=(mode==='menu'||mode==='result')&&(!train||train[2].hp>0);
  for(const [e,m] of enemyMeshes)if(!enemies.includes(e)){scene.remove(m);enemyMeshes.delete(e)}
  for(const e of enemies){let m=enemyMeshes.get(e);if(!m){m=(e.kind==='generator'?null:templates[e.kind==='airship'?'dirigible':'speeder']?.clone(true))||enemyFallback(e);scene.add(m);enemyMeshes.set(e,m)}m.position.set(e.x,e.kind==='airship'?8:0,e.z);m.rotation.y=tangent(e.z)-e.side*.12;}
  barrier.visible=gate;barrier.position.set(route(trainZ+18),0,trainZ+18);barrier.rotation.y=tangent(trainZ+18);
  let count=0;for(const r of rounds.slice(-600)){linePositions.set(r.a,count);linePositions.set(r.b,count+3);traceColor.set(r.color);traceColor.toArray(lineColors,count);traceColor.toArray(lineColors,count+3);count+=6}lineGeometry.attributes.position.needsUpdate=true;lineGeometry.attributes.color.needsUpdate=true;lineGeometry.setDrawRange(0,count/3);
  sparks.count=Math.min(400,particles.length);for(let i=0;i<sparks.count;i++){const p=particles[i];instance(sparks,i,p.x,p.y,p.z,p.size,p.size,p.size);sparks.setColorAt(i,traceColor.set(p.color));}sparks.instanceMatrix.needsUpdate=true;if(sparks.instanceColor)sparks.instanceColor.needsUpdate=true;
  for(let i=0;i<12;i++){const age=(elapsed*1.5+i/12)%1,z=trainZ+16-age*12,scale=.25+age*.9;instance(smoke,i,route(z),3.8+age*3,z,scale,scale,scale)}smoke.instanceMatrix.needsUpdate=true;
  if(mode==='menu'||mode==='result'){camera.setViewOffset(rect.width,rect.height,rect.width>700?-rect.width*.22:0,0,rect.width,rect.height);camera.position.set(route(trainZ)+14,9,trainZ-17);camera.lookAt(route(trainZ+7),1.8,trainZ+7);}
  else{camera.clearViewOffset();camera.position.set(cam.x,cam.y,cam.z);camera.lookAt(cam.x+cam.sy*cam.cp,cam.y+cam.sp,cam.z+cam.cy*cam.cp);}
  camera.fov=boosting?72:66;camera.updateProjectionMatrix();renderer.render(scene,camera);
 }};
 Promise.allSettled(loads).then(()=>{document.querySelector('#game').dataset.models=String(loaded)});
}
