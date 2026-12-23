// The engine's own body, clothes and motions, posed once and baked into plain shapes: one paint, hundreds of soldiers.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {loadFigureAssets,makeFigure,teamCache} from '/src/figures.js';
import {loadMotionLibrary,createMotion} from '/src/motion.js';
import {footballKit,footballMotionTable} from '/kits/football/index.js';
import {gallerySets,galleryOutfit} from '/tools/motion_sets.js';
import {withActs,tool} from '/src/acts.js';
import {addHands} from '/src/hands.js';
import {HORSE,prepareHorse,makeHorse} from '/kits/street_1924/horse.js';
import {gltfUrl} from '/src/asset_urls.js';
import {RIDE} from '/src/acts_ride.js';
const V=(...a)=>new THREE.Vector3(...a);
const clean=g=>{g=g.index?g.toNonIndexed():g;const o=new THREE.BufferGeometry();o.setAttribute('position',g.attributes.position.clone());if(g.attributes.normal)o.setAttribute('normal',g.attributes.normal.clone());else o.computeVertexNormals();return o;};
const put=(g,m)=>clean(g).applyMatrix4(m);
export const rod=(a,b,r,r2=r,n=8)=>{const d=V(...b).sub(V(...a)),L=d.length(),g=new THREE.CylinderGeometry(r2,r,L,n);return put(g,new THREE.Matrix4().compose(V(...a).add(V(...b)).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()),V(1,1,1)));};
const R=(s,a)=>(s==='left'?1:-1);
const hold=(side,at,along,palm)=>tool(side,'handle',{at,along,palm});
// weapons, built in body space where the pose puts the hand
const dir=a=>V(...a).normalize();
function spear(at,al,L=2.7,back=1){const d=dir(al),p=V(...at),a=p.clone().addScaledVector(d,-back),b=p.clone().addScaledVector(d,L-back),t=b.clone().addScaledVector(d,.34);return[rod(a.toArray(),b.toArray(),.019),rod(b.toArray(),t.toArray(),.05,.002,4)];}
function sword(at,al){const d=dir(al),p=V(...at),f=k=>p.clone().addScaledVector(d,k).toArray(),x=dir([d.y,-d.x,.15]);return[rod(f(-.1),f(.1),.017),rod(p.clone().addScaledVector(d,.1).addScaledVector(x,-.12).toArray(),p.clone().addScaledVector(d,.1).addScaledVector(x,.12).toArray(),.017),rod(f(.1),f(.86),.034,.022,4),rod(f(.86),f(.98),.022,.001,4)];}
function shield(at,n){const s=new THREE.Shape();s.moveTo(-.3,.36);s.quadraticCurveTo(0,.44,.3,.36);s.quadraticCurveTo(.33,-.12,0,-.55);s.quadraticCurveTo(-.33,-.12,-.3,.36);const g=new THREE.ExtrudeGeometry(s,{depth:.035,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2,curveSegments:10}),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)-p.getX(i)**2*.8);g.computeVertexNormals();
  const boss=new THREE.SphereGeometry(.075,10,6);boss.translate(0,.05,.05);const m=new THREE.Matrix4().compose(V(...at).addScaledVector(dir(n),.07),new THREE.Quaternion().setFromUnitVectors(V(0,0,1),dir(n)),V(1,1,1));return[put(g,m),put(boss,m)];}
function bow(at,nock,drawn){const p=V(...at),o=[],N=14,f=V(...nock).sub(p).setY(0).normalize(),pt=t=>V(p.x,p.y+t*.72,p.z).addScaledVector(f,(drawn?.34:.2)*t*t-.02);for(let i=0;i<N;i++){const a=-1+2*i/N,b=-1+2*(i+1)/N;o.push(rod(pt(a).toArray(),pt(b).toArray(),.021-.008*Math.abs(a),.021-.008*Math.abs(b),6));}
  o.push(rod(pt(-1).toArray(),nock,.006,.006,4),rod(pt(1).toArray(),nock,.006,.006,4));if(drawn){const e=p.clone().addScaledVector(f,-.12).toArray();o.push(rod(nock,e,.009,.009,5),rod(e,p.clone().addScaledVector(f,-.24).toArray(),.026,.001,4));}return o;}
function helm(kind){const pts=kind==='kettle'?[[.001,.17],[.06,.165],[.11,.12],[.128,.03],[.13,-.005],[.2,-.045],[.205,-.055],[.125,-.03]]:[[.001,.27],[.03,.21],[.075,.135],[.11,.06],[.127,-.02],[.13,-.07],[.122,-.07]];const g=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(...p)).reverse(),18),o=[clean(g)];if(kind!=='kettle'){o.push(rod([0,.03,.135],[0,-.1,.155],.017,.014,4));}return o;}
const stance={footL:[.17,.078,.26],footR:[-.17,.078,-.26],soleL:[0,8,1],soleR:[0,-40,1],kneeL:20,kneeR:16,hips:[0,.95,0]};
const P={ // every pose: the body, then what is in its hands
  guard:{pose:{...hold('right',[-.34,1.12,.2],[0,1,.02],[1,0,0]),...hold('left',[.27,1.12,.3],[-1,0,0],[0,0,-1])},gear:()=>[...spear([-.34,1.12,.2],[0,1,.02]),...shield([.2,1.08,.33],[.12,0,1])]},
  brace:{pose:{...stance,chest:[6,-12,0],...hold('right',[-.26,1.08,.12],[0.08,.16,1],[1,0,0]),...hold('left',[.2,1.15,.4],[-1,0,0],[0,0,-1])},gear:()=>[...spear([-.26,1.08,.12],[.08,.16,1],2.7,.9),...shield([.14,1.12,.43],[.05,0,1])]},
  thrust:{pose:{...stance,hips:[0,.9,.1],footL:[.17,.078,.48],footR:[-.17,.1,-.42],kneeL:45,back:[14,0,0],chest:[8,18,0],...hold('right',[-.18,1.28,.5],[.05,-.06,1],[1,0,0]),...hold('left',[.3,1.12,.36],[-1,0,0],[0,0,-1])},gear:()=>[...spear([-.18,1.28,.5],[.05,-.06,1],2.6,1.1),...shield([.27,1.08,.4],[.25,0,1])]},
  slash:{pose:{...stance,hips:[0,.92,.05],footL:[.17,.078,.4],footR:[-.17,.1,-.36],chest:[-8,-22,0],back:[4,-8,0],...hold('right',[-.36,1.86,-.02],[-.1,.75,-.65],[1,.1,.2]),...hold('left',[.24,1.2,.36],[-1,0,0],[0,0,-1])},gear:()=>[...sword([-.36,1.86,-.02],[-.1,.75,-.65]),...shield([.2,1.18,.4],[.1,0,1])]},
  swing:{pose:{...stance,hips:[0,.88,.12],footL:[.17,.078,.5],footR:[-.17,.1,-.4],kneeL:42,chest:[14,26,0],back:[12,8,0],...hold('right',[.05,1.15,.62],[.5,.1,.85],[.4,-.8,0]),...hold('left',[.38,1.1,.22],[-1,0,.3],[0,0,-1])},gear:()=>[...sword([.05,1.15,.62],[.5,.1,.85]),...shield([.38,1.05,.28],[.6,0,.8])]},
  draw:{pose:{...stance,soleL:[0,30,1],soleR:[0,-70,1],chest:[-4,-32,0],spine:[0,-18,0],neck:[0,22,0],head:[-4,26,0],...hold('left',[.1,1.62,.66],[0,1,0],[-1,0,.2]),handR:[-.15,1.56,.1],palmR:[.3,0,1,0,0,0,1],gripR:.8},gear:()=>bow([.1,1.62,.66],[-.12,1.55,.13],true)},
  loose:{pose:{...stance,soleL:[0,30,1],soleR:[0,-70,1],chest:[-9,-30,0],spine:[-4,-18,0],neck:[0,22,0],head:[-10,26,0],...hold('left',[.1,1.78,.58],[0,1,-.25],[-1,0,.2]),handR:[-.34,1.62,-.02],palmR:[0,0,1,.3,0,0,1],gripR:.2},gear:()=>bow([.1,1.78,.58],[.02,1.72,.36],false)},
  work:{pose:{chest:[14,0,0],back:[12,0,0],...hold('right',[-.16,1.5,.42],[0,.7,-.7],[1,0,0]),handL:[.18,1.0,.45]},gear:()=>[rod([-.16,1.4,.52],[-.16,1.75,.17],.017),rod([-.24,1.75,.17],[-.08,1.75,.17],.045,.045,6)],bare:1},
  carry:{pose:{...hold('right',[-.24,1.62,.02],[0,.1,1],[0,-1,0]),handL:[.3,.9,.12]},gear:()=>[rod([-.27,1.66,-1.1],[-.27,1.7,1.2],.07,.065,8),rod([-.39,1.68,-1],[-.39,1.72,1.1],.065,.06,8)],bare:1,walk:1},
  pole:{pose:{...hold('right',[-.3,1.15,.24],[0,1,0],[1,0,0])},gear:()=>[rod([-.3,.05,.24],[-.3,3.7,.24],.024)]},
};
let kit=null;
export async function loadArmy(){
  const assets=await loadFigureAssets(footballKit.figures),base=await loadMotionLibrary(footballKit.motions.gltf,footballMotionTable(await(await fetch(footballKit.motions.meta)).json()));
  let lib=gallerySets(base,assets.skeleton).lib;
  lib=withActs(lib,assets.skeleton,Object.entries(P).map(([n,p])=>({name:'cw_'+n,group:'cw',seconds:4,still:true,pose:p.pose,loop:[[0,{}],[2,{}]],grips:{...(p.pose.palmR?{right:'handle'}:{}),left:'handle'}})));
  const out={},level=1;
  const bakeFig=(fig,skip=/eyes/)=>{fig.root.updateMatrixWorld(true);const gs=[];fig.root.traverse(m=>{if(!m.isMesh||skip.test(m.name))return;let q=m,vis=true;while(q){vis&&=q.visible;q=q.parent;}if(!vis)return;
      const src=m.geometry,pos=src.attributes.position,ix=src.index,o=new Float32Array(pos.count*3),v=V();
      if(m.isSkinnedMesh)m.skeleton.update();for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);if(m.isSkinnedMesh)m.applyBoneTransform(i,v);v.applyMatrix4(m.matrixWorld);v.toArray(o,i*3);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(o,3));g.setIndex(ix?Array.from(ix.array):null);g.computeVertexNormals();gs.push(clean(g));});return gs;};
  const mk=(outfit='fatigues')=>{const f=makeFigure(assets,{spec:{kind:'character',values:{weight:.15,muscle:.4}},outfit:galleryOutfit(outfit),team:teamCache(),skin:'medium',device:'desktop',level});try{addHands(f)}catch(e){}f.setLevel?.(level);return f;};
  const headM=f=>{const b=f.skeleton.bones.find(x=>x.name==='Head');b.updateWorldMatrix(true,false);return b;};
  const fig=mk(),rest=headM(fig).getWorldQuaternion(new THREE.Quaternion()).invert();
  const hat=(f,kind)=>{const b=headM(f),q=b.getWorldQuaternion(new THREE.Quaternion()).multiply(rest),p=b.getWorldPosition(V()).add(V(0,.145,.022).applyQuaternion(q)),m=new THREE.Matrix4().compose(p,q,V(1,1,1));return helm(kind).map(g=>put(g,m));};
  const skirt=f=>{const h=f.skeleton.bones.find(x=>x.name==='Hips').getWorldPosition(V());const g=new THREE.LatheGeometry([[.275,-.36],[.25,-.18],[.2,.03],[.185,.1]].map(p=>new THREE.Vector2(...p)),20);g.scale(1,1,.86);g.translate(h.x,h.y+.02,h.z);const o=clean(g),i=clean(g);const a=i.attributes.position;for(let k=0;k<a.count;k+=3){const t=[a.getX(k),a.getY(k),a.getZ(k)];a.setXYZ(k,a.getX(k+2),a.getY(k+2),a.getZ(k+2));a.setXYZ(k+2,...t);}i.computeVertexNormals();return[o,i];};
  const take=(name,action,speed,t,gear,o={})=>{const mo=createMotion(fig,lib,{facing:false});mo.setAction('stand',{});for(let s=0;s<t;s+=1/60){mo.setAction(action,{speed,heading:0});fig.root.position.set(0,fig.ground,0);mo.update(1/60);}
    out[name]=mergeGeometries([...bakeFig(fig),...(o.bare?[]:[...hat(fig,o.helm),...(o.noskirt?[]:skirt(fig))]),...gear]);mo.dispose();};
  for(const[n,p]of Object.entries(P))take(n,'cw_'+n,0,1.6,p.gear(),{bare:p.bare,helm:/draw|loose/.test(n)?'kettle':'cone'});
  const hand=(s)=>fig.skeleton.bones.find(b=>b.name===s+'Hand').getWorldPosition(V()).toArray();
  for(const[i,t]of[1.0,1.17,1.33,1.5].entries()){const mo=createMotion(fig,lib,{facing:false});for(let s=0;s<t+1;s+=1/60){mo.setAction('move',{speed:4.6,heading:0});fig.root.position.set(0,fig.ground,0);mo.update(1/60);}fig.root.updateMatrixWorld(true);
    const r=hand('Right'),l=hand('Left');out['run'+i]=mergeGeometries([...bakeFig(fig),...hat(fig,'cone'),...skirt(fig),...(i%2?sword([r[0],r[1]-.04,r[2]+.05],[-.15,.8,.6]):spear([r[0]-.02,r[1]-.05,r[2]+.03],[0,.3,1],2.5,1.1)),...shield([l[0]+.02,l[1],l[2]+.06],[.5,0,.85])]);mo.dispose();}
  for(const[i,t]of[1,1.3].entries()){const mo=createMotion(fig,lib,{facing:false});for(let s=0;s<t+1;s+=1/60){mo.setAction('move',{speed:1.3,heading:0});fig.root.position.set(0,fig.ground,0);mo.update(1/60);}out['walk'+i]=mergeGeometries(bakeFig(fig));mo.dispose();}
  const falls=Object.keys(lib.table.actions).filter(a=>/^fall/.test(a));out.falls=falls;
  for(const[i,a]of falls.slice(0,3).entries()){try{take('dead'+i,a,0,2.2,[],{helm:'cone',noskirt:1});}catch(e){console.log('fall '+e)}}
  // cavalry: the engine's horse at a canter with the engine's rider on it
  const T={THREE,SkeletonUtils,mergeGeometries};const model=prepareHorse(T,await gltfUrl(HORSE.url));
  for(const k of[0,1]){const h=makeHorse(T,model,{color:'bay',tack:'saddle'});for(let s=0;s<1.2+k*.21;s+=1/60)h.update(1/60,8);h.root.updateMatrixWorld(true);const seat=h.seat.getWorldPosition(V());
    const mo=createMotion(fig,lib,{facing:false});for(let s=0;s<1.2;s+=1/60){mo.setAction('ride_gallop',{});fig.root.position.set(seat.x,seat.y-RIDE.hips,seat.z);mo.update(1/60);}fig.root.updateMatrixWorld(true);const r=hand('Right');
    const hg=bakeFig({root:h.root},/^$/);out['cav'+k]=mergeGeometries([...hg,...bakeFig(fig),...hat(fig,'cone'),...spear([r[0]-.04,r[1],r[2]],[.03,.02,1],3.6,1.1),...shield([seat.x+.4,seat.y+.42,seat.z+.2],[1,0,.35])]);mo.dispose();}
  return out;
}
