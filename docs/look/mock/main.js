import * as THREE from 'three';import {loadArmy} from './army.js';import {elephant,croc} from './sdf.js';import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {C,mix,rng,fbm,height,terrain,tones,plastic,castle,Builder,treeGeo,pineGeo,ripple,LAKE,DX} from './world.js';
const Q=new URLSearchParams(location.search),W=+Q.get('w'),H=+Q.get('h'),DARK=Q.get('look')==='dark';
const BLUE='#2f6fde',RED='#d8432f';
const LOOK=DARK?{bg:'#0b0d10',fog:[95,250],pal:{low:'#23282a',grass:'#2b3230',high:'#343833',rock:'#3d3f42',sand:'#4a463c',path:'#3a3834'},sun:3.0,hemi:.75,leaf:'#3a4a40',water:'#0f2c38',env:.35}
 :{bg:'#c9ccc8',fog:[130,360],pal:{low:'#77806a',grass:'#8b9174',high:'#9a9a80',rock:'#8f8a80',sand:'#c2b490',path:'#a99b80'},sun:2.7,hemi:1.05,leaf:'#66785a',water:'#2c6f82',env:.4};
const r=new THREE.WebGLRenderer({canvas:document.getElementById('c'),antialias:true,preserveDrawingBuffer:true});r.setSize(W,H,false);r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;r.toneMapping=THREE.LinearToneMapping;r.toneMappingExposure=.92;
const A=await loadArmy();delete A.falls;A.elephant=elephant();A.croc=croc();
const env=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;
function stage(castled,sun,span,center){const s=new THREE.Scene();s.background=C(LOOK.bg);s.fog=new THREE.Fog(LOOK.bg,...LOOK.fog);s.environment=env;
  s.traverse(()=>{});const hm=new THREE.HemisphereLight('#f3f6ff',DARK?'#1a1c20':'#8a8268',LOOK.hemi);s.add(hm);const d=new THREE.DirectionalLight('#fff3df',LOOK.sun);d.position.set(center[0]+sun[0],sun[1],center[1]+sun[2]);d.target.position.set(center[0],0,center[1]);d.castShadow=true;d.shadow.mapSize.set(4096,4096);Object.assign(d.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:10,far:420});d.shadow.bias=-.0004;d.shadow.normalBias=.09;s.add(d,d.target);
  s.add(terrain(LOOK.pal,castled));return s;}
function water(s,geo,y){geo.rotateX(-Math.PI/2);const p=geo.attributes.position,u=geo.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/16,p.getZ(i)/16);const m=new THREE.Mesh(geo,new THREE.MeshPhysicalMaterial({color:LOOK.water,roughness:.1,metalness:.05,normalMap:ripple,normalScale:new THREE.Vector2(.35,.35),transparent:true,opacity:.86,envMapIntensity:1.6,clearcoat:.6}));m.position.y=y;m.receiveShadow=true;s.add(m);return m;}
const O=new THREE.Object3D();
class Army{constructor(s,cast){this.s=s;this.cast=cast;this.m=new Map();}put(kind,team,x,z,ry,sc=1,y=null,rx=0,rz=0){const k=kind+team;if(!this.m.has(k))this.m.set(k,{kind,team,L:[]});O.position.set(x,y??height(x,z,this.cast),z);O.rotation.set(rx,ry,rz,'YXZ');O.scale.setScalar(sc);O.updateMatrix();this.m.get(k).L.push(O.matrix.clone());}
 flush(){for(const{kind,team,L}of this.m.values()){const i=new THREE.InstancedMesh(A[kind],plastic(team,{envMapIntensity:LOOK.env*1.6,side:/ele|croc/.test(kind)?2:0}),L.length);L.forEach((m,k)=>i.setMatrixAt(k,m));i.castShadow=i.receiveShadow=true;i.frustumCulled=false;this.s.add(i);}}}
function forest(s,list,ghost){const kinds=[treeGeo(1),treeGeo(2),pineGeo()],leaf=C(LOOK.leaf);for(const g of[0,1])kinds.forEach((K,k)=>{const L=list.filter((t,i)=>i%3===k&&(!!g===ghost(t[0],t[1])));if(!L.length)return;const mk=(geo,mat)=>{const m=new THREE.InstancedMesh(geo,mat,L.length);L.forEach((t,i)=>{O.position.set(t[0],t[3]-.15,t[1]);O.rotation.set(0,i*1.7,0);O.scale.setScalar(t[2]);O.updateMatrix();m.setMatrixAt(i,O.matrix);});m.castShadow=!g;m.receiveShadow=true;m.frustumCulled=false;s.add(m);};
   mk(K.crown,plastic(leaf.clone().multiplyScalar(k===2?.85:1),{roughness:.6,envMapIntensity:.4,...(g?{transparent:true,opacity:.36}:{})}));mk(K.trunk,plastic(DARK?'#3a332b':'#7b6b55',{roughness:.7}));});}
const scatter=(n,seed,castled,f)=>{const R=rng(seed),o=[];let k=0;while(o.length<n&&k++<n*40){const x=(R()-.5)*330,z=(R()-.5)*330,y=height(x,z,castled),e=1.2,sl=Math.abs(height(x+e,z,castled)-y)+Math.abs(height(x,z+e,castled)-y);if(y<LAKE+1.2||sl>.75||Math.hypot((x-DX(castled)[0])/58,(z-DX(castled)[1])/62)<1||!f(x,z,R))continue;o.push([x,z,.85+R()*.6,y]);}return o;};
function out(s,cam,ao=.9){s.traverse(m=>{if(m.isMesh&&m.material.envMapIntensity===1)m.material.envMapIntensity=LOOK.env;});const rt=new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,samples:4}),c=new EffectComposer(r,rt);c.addPass(new RenderPass(s,cam));const g=new GTAOPass(s,cam,W,H);g.updateGtaoMaterial({radius:1.1,distanceExponent:1.4,thickness:1.5,scale:1.1,samples:12});g.blendIntensity=ao;c.addPass(g);c.addPass(new OutputPass());c.render();return r.domElement.toDataURL('image/jpeg',.93);}
const cam=(p,t,f)=>{const c=new THREE.PerspectiveCamera(f,W/H,.5,600);c.position.set(...p);c.lookAt(...t);return c;};
const S={};
S.landscape=()=>{const s=stage(false,[-100,95,60],150,[0,-20]);water(s,new THREE.PlaneGeometry(440,440,1,1),LAKE);const a=new Army(s,false),B=new Builder(tones(BLUE)),h=(x,z)=>height(x,z,false);
  B.yurt(-6,h(-6,16),16,4.6,.1);B.tent(6,h(6,9),9,1.15,.4);B.tent(-18,h(-18,8),8,1.1,.5);B.tent(11,h(11,19),19,.95,-.3);
  for(let j=0;j<3;j++)for(let i=0;i<4-j;i++)B.add(new THREE.CylinderGeometry(.17,.17,3.4,8),'wood',-22+i*.38+j*.19,h(-22,19)+.18+j*.31,19,.2,Math.PI/2);
  for(let i=0;i<15;i++){const x=-27+i*.62,z=27+.02*(i-7)**2;B.add(new THREE.CylinderGeometry(.13,.15,2.3,7),'wood',x,h(x,z)+1,z);B.add(new THREE.ConeGeometry(.14,.35,7),'wood',x,h(x,z)+2.3,z);}
  s.add(B.g);[['work',-17,25.6,.2],['work',-23.5,25.2,-.2],['walk0',-12,22,1],['walk1',1,19,-2],['carry',-15,17.5,-1.7],['carry',-12,18.2,-1.7],['guard',-3.2,22.6,.1],['guard',-8.8,22.6,.1],['pole',9,25,.3],['guard',13,24,.5],['draw',16,14,1.4],['walk0',4,14,2.4]].forEach(q=>a.put(q[0],BLUE,q[1],q[2],q[3],1.3));
  const E=new Builder(tones(RED));for(const[x,z,k]of[[36,-101,2.2],[24,-99,1.8],[48,-99,1.9]])E.tent(x,h(x,z),z,k,.1);E.flag(33,h(31,-97),-97,12,3);s.add(E.g);const R=rng(4);for(let i=0;i<30;i++)a.put('guard',RED,18+(i%15)*2.3,-88-Math.floor(i/15)*3,.0,1.7);
  for(let i=0;i<42;i++)a.put(['run0','run1','run2','run3'][i%4],RED,26+(i%7)*2.1+R(),-42-Math.floor(i/7)*2.8+R(),-.5,1.4);
  a.flush();forest(s,scatter(230,11,false,(x,z,R)=>fbm(x*.022+3,z*.022+8,3)>.46&&Math.hypot(x,z-14)>34&&z<62&&!(Math.abs(x-33)<9&&z<-34&&z>-66)&&!(x>8&&x<62&&z<-72&&z>-100)),(x,z)=>Math.hypot(x,z-14)<46||Math.hypot(x-33,z+48)<26);
  return[s,cam([-6,46,88],[-1,-3,-18],47)];};
function garrison(a,B,ready){const R=28;for(let i=0;i<8;i++){const t=(i+.5)/8*6.2832+Math.PI/2,u=(i+1.5)/8*6.2832+Math.PI/2;for(let k=1;k<6;k++){const f=k/6,x=(Math.cos(t)*(1-f)+Math.cos(u)*f)*(R-.35),z=(Math.sin(t)*(1-f)+Math.sin(u)*f)*(R-.35);if(i===7&&Math.abs(x)<7)continue;a.put(ready?(k%2?'draw':'loose'):(k%2?'guard':'pole'),BLUE,x,z,Math.atan2(x,z)*(ready?.4:1),1.15,13.2);}}}
function moat(s,a,n=6){water(s,new THREE.RingGeometry(31.8,43.2,96,1),4.5);const L=[[.98,36.6,2.4],[.62,37.6,.4],[1.42,38.4,2.9],[2.05,36.8,1.2],[2.45,38,4],[.2,37.5,3],[3.2,37,1]];L.slice(0,n).forEach(([t,r,ry])=>a.put('croc',BLUE,Math.cos(t)*r,Math.sin(t)*r,ry,1.35,4.24));}
S.castle=()=>{const s=stage(true,[-70,105,85],80,[0,5]),a=new Army(s,true),B=castle(tones(BLUE));water(s,new THREE.PlaneGeometry(440,440,1,1),LAKE);moat(s,a,7);garrison(a,B,false);
  B.treb(-23,height(-23,51,true),51,-2.7,1);B.treb(-15,height(-15,54,true),54,-3,1);s.add(B.g);
  const R=rng(9);[['walk0',-3,14,.4],['walk1',2,18,3],['carry',-7,17,1.5],['work',-9.5,7,1],['work',9.3,5,-1],['walk0',5,12,2],['walk1',-11,10,-1],['carry',4,20,3.1],['walk0',0,33,0],['carry',.8,36.5,3.1],['walk1',-1,40,.1],['walk0',11,11,-2]].forEach(q=>a.put(q[0],BLUE,q[1],q[2],q[3],1.15,q[2]>27?6.25:6));
  for(let j=0;j<4;j++)for(let i=0;i<9;i++)a.put('guard',BLUE,9+i*1.7,47.5+j*1.9,.0,1.15);for(let i=0;i<6;i++)a.put('cav'+(i%2),BLUE,-9+i*0-1.5*(i%2),50+i*2.6,.1,1.15);a.put('elephant',BLUE,31,46,.5,1.15);
  a.flush();forest(s,scatter(170,21,true,(x,z)=>Math.hypot(x,z)>50&&fbm(x*.022+3,z*.022+8,3)>.45&&!(z>38&&Math.abs(x)<38)),(x,z)=>z>40&&Math.hypot(x,z)<62);
  return[s,cam([42,40,92],[2,6,12],38)];};
S.battle=()=>{const s=stage(true,[-80,95,60],72,[4,58]),a=new Army(s,true),B=castle(tones(BLUE));water(s,new THREE.PlaneGeometry(440,440,1,1),LAKE);moat(s,a,7);garrison(a,B,true);
  const R=rng(12),j=k=>(R()-.5)*k,G=(x,z)=>height(x,z,true);
  B.treb(-21,G(-21,48),48,-.15,0);B.treb(20,G(20,48),48,.25,1);s.add(B.g);
  // blue line, archers behind it
  for(let q=0;q<2;q++)for(let i=0;i<21;i++)a.put(q?(i%3?'brace':'guard'):['thrust','slash','brace','swing','thrust'][Math.floor(R()*5)],BLUE,-19+i*1.8+j(.5),60-q*2.1+j(.6)+2.2*Math.sin(i*.3),j(.4),1.15);
  for(let q=0;q<2;q++)for(let i=0;i<15;i++)a.put(i%4===3?'loose':'draw',BLUE,-13+i*1.8+q*.8,53.2-q*2.2+j(.3),.05+j(.1),1.15);
  // the red wave
  for(let q=0;q<9;q++)for(let i=0;i<24;i++){const x=-23+i*1.9+j(1.1),z=62.6+q*2.5+j(1.3)+2.2*Math.sin(i*.3);if((Math.abs(x+9)<3.4&&z>70)||(Math.abs(x-14)<3.4&&z>67)||z>84)continue;a.put(q===0?['thrust','slash','swing','slash'][Math.floor(R()*4)]:['run0','run1','run2','run3','run0','slash'][Math.floor(R()*6)],RED,x,z,Math.PI+j(.5),1.15);}
  for(let i=0;i<22;i++)a.put('dead'+(i%3),i%3?RED:BLUE,-19+R()*38,57+R()*10,R()*6,1.15);
  const K=new Builder(tones(RED));for(const[x,z,ry]of[[-9,73.5,Math.PI+.15],[14,70.5,Math.PI-.2]]){a.put('elephant',RED,x,z,ry,1.5);const y=G(x,z);K.group(x,y+4.1,z,ry,()=>{K.box(2.6,.3,2.9,'wood',0,0,-.3);for(const q of[-1,1]){K.box(.14,1.1,2.9,'hide',q*1.25,.3,-.3);K.box(2.6,1.1,.14,'hide',0,.3,-.3+q*1.4);}K.flag(-1.1,.3,-1.5,3.4,.8);});for(const q of[-.55,.55])a.put('draw',RED,x+q,z+.3,ry,1.1,y+4.4);}
  for(let i=0;i<9;i++)a.put('cav'+(i%2),BLUE,29+(i%3)*2.8+j(1),64+Math.floor(i/3)*4+j(1),-1.75+j(.2),1.15);
  for(const[x,z,b]of[[-27,95,1],[2,101,0]])K.treb(x,G(x,z),z,Math.PI+.1,b);K.flag(5.5,G(5.5,80),80,6,1.3);K.flag(-16,G(-16,82),82,6,1.3);s.add(K.g);
  // arrows and stones in the air
  const am=plastic(BLUE),ar=new THREE.InstancedMesh(new THREE.CylinderGeometry(.028,.028,1.3,5).rotateX(Math.PI/2),am,60);for(let i=0;i<60;i++){const t=R(),z=55+t*20,x=-18+R()*36,y=G(x,z)+2+15*t*(1-t)*1.6+R();O.position.set(x,y,z);O.rotation.set(-(1-2*t)*.75,0,0);O.scale.setScalar(1);O.updateMatrix();ar.setMatrixAt(i,O.matrix);}s.add(ar);
  for(const[x,y,z,c]of[[-3,19,60,BLUE],[-1,15,80,RED]]){for(let k=0;k<9;k++){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(k?.62-.05*k:.85,2),k?new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.34-.035*k,depthWrite:false}):plastic(c));const d=c===RED?1:-1;m.position.set(x+k*.12,y-k*k*.045+k*.18*(c===RED?1:-1),z+d*k*.95);m.castShadow=!k;s.add(m);}}
  a.flush();forest(s,scatter(170,21,true,(x,z)=>Math.hypot(x,z)>50&&fbm(x*.022+3,z*.022+8,3)>.43&&!(z>42&&Math.abs(x)<27&&z<100)),(x,z)=>z>30&&Math.hypot(x,z)<100);
  return[s,cam([-40,30,99],[4,3,52],42)];};
window.shot=n=>out(...S[n]());window.ready=true;
