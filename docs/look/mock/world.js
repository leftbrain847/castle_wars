import * as THREE from 'three';import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const C=h=>new THREE.Color(h),mix=(a,b,t)=>C(a).lerp(C(b),t);
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const ss=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);},hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s);};
const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=ss(0,1,x-i),v=ss(0,1,y-j);return(hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;};
export const fbm=(x,y,o=4)=>{let a=.5,s=0;for(let i=0;i<o;i++){s+=a*vn(x,y);x=x*2.03+7.1;y=y*2.03+3.7;a*=.5;}return s;};
const plate=(x,z,cx,cz,rx,rz,hh,soft=.28)=>{const w=.35*(fbm(x*.03+cx,z*.03+cz,4)-.47),d=Math.hypot((x-cx)/rx,(z-cz)/rz)+w;return hh*(1-ss(1-soft*.5,1+soft,d));};
export const LAKE=-1.2,LX=c=>c?[-92,8]:[-62,-10],DX=c=>c?[118,22]:[92,-8];
export function height(x,z,castle){
  let h=2.4*(fbm(x*.014+5,z*.014+2,4)-.35)+.35*fbm(x*.09,z*.09,2);
  h=Math.max(h,0)+0;
  const lake=1-ss(.72,1.22,Math.hypot((x-LX(castle)[0])/(castle?52:40),(z-LX(castle)[1])/(castle?38:34))+.35*(fbm(x*.03,z*.03,3)-.45));h=h*(1-lake)-5*lake;
  const lake2=1-ss(.7,1.25,Math.hypot((x-70)/22,(z-86)/14)+.3*(fbm(x*.05,z*.05,3)-.45));h=h*(1-lake2)-3.2*lake2;
  const up=v=>{if(v>.02)h=Math.max(h,h<0?h+v:v);};up((castle?plate(x,z,78,-86,46,30,15)+plate(x,z,92,-98,24,17,8,.2):plate(x,z,34,-104,44,28,15)+plate(x,z,44,-114,23,16,8,.2)));up(plate(x,z,-62,-112,44,24,12));up(plate(x,z,-20,-172,70,22,20));
  const dn=ss(.0,1,1-Math.hypot((x-DX(castle)[0])/58,(z-DX(castle)[1])/62));if(dn>0){const q=(x*.8+z*.6)*.105+2.2*fbm(x*.02,z*.02,3),f=q-Math.floor(q);h+=dn*4.6*(f<.72?ss(0,.72,f):1-ss(.72,1,f));}
  const hill=1-ss(castle?47:25,castle?84:50,Math.hypot(x,z*.95)+9*(fbm(x*.03+9,z*.03,3)-.45));h=h*(1-hill)+6*hill;
  if(castle){const d=Math.hypot(x,z);const m=ss(31.5,33.5,d)*(1-ss(40.5,43,d));h-=5.2*m;if(d<33)h=6;}
  return h;}
export function terrain(pal,castle,size=440,n=440){
  const g=new THREE.PlaneGeometry(size,size,n,n);g.rotateX(-Math.PI/2);const p=g.attributes.position,c=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i),castle));g.computeVertexNormals();const N=g.attributes.normal,K=Object.fromEntries(Object.entries(pal).map(([k,v])=>[k,C(v)]));const o=new THREE.Color();
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=1-N.getY(i),f=fbm(x*.05,z*.05,3);
    o.copy(K.low).lerp(K.grass,ss(.32,.58,f));if(y>8)o.lerp(K.high,ss(8,14,y)*.8);
    const dn=ss(.12,.5,1-Math.hypot((x-DX(castle)[0])/58,(z-DX(castle)[1])/62));o.lerp(K.sand,dn);o.lerp(K.sand,1-ss(LAKE+.3,LAKE+1.5,y));
    if(castle){const d=Math.hypot(x,z);o.lerp(K.path,(1-ss(29,34,d))*.8);const px=Math.abs(x-3*Math.sin(z*.06));if(z>40)o.lerp(K.path,(1-ss(2.2,4.4,px+1.5*f))*.75);}
    o.lerp(K.rock,ss(.13,.3,s)*(1-dn));o.multiplyScalar(.94+.12*hash(Math.floor(x*1.3),Math.floor(z*1.3)));o.toArray(c,i*3);}
  g.setAttribute('color',new THREE.BufferAttribute(c,3));const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92}));m.receiveShadow=m.castShadow=true;return m;}
const canvas=(n,f)=>{const c=document.createElement('canvas');c.width=c.height=n;f(c.getContext('2d'),n);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;};
const stoneTex=canvas(512,(x,n)=>{const R=rng(3);x.fillStyle='#333';x.fillRect(0,0,n,n);const rows=8,h=n/rows;for(let j=0;j<rows;j++){let u=(j%2)*-40;while(u<n){const w=60+R()*50,g=170+R()*70|0;x.fillStyle=`rgb(${g},${g},${g})`;for(const du of[0,n]){x.beginPath();x.roundRect(u+3+du-(du&&0),j*h+3,Math.min(w,n-u+3)-5,h-5,7);x.fill();}u+=w;}}});
const plankTex=canvas(256,(x,n)=>{const R=rng(5);x.fillStyle='#222';x.fillRect(0,0,n,n);for(let i=0;i<8;i++){const g=170+R()*60|0;x.fillStyle=`rgb(${g},${g},${g})`;x.fillRect(i*32+2,0,28,n);}});
const shingle=canvas(256,(x,n)=>{const R=rng(6);x.fillStyle='#222';x.fillRect(0,0,n,n);for(let j=0;j<8;j++)for(let i=-1;i<9;i++){const g=150+R()*90|0;x.fillStyle=`rgb(${g},${g},${g})`;x.beginPath();x.roundRect(i*32+(j%2)*16+1,j*32-6,30,36,[0,0,12,12]);x.fill();}});
export const ripple=canvas(512,(x,n)=>{const im=x.createImageData(n,n),W=[];const R=rng(8);for(let i=0;i<26;i++){const a=R()*6.28,k=3+R()*15|0;W.push([Math.round(Math.cos(a)*k),Math.round(Math.sin(a)*k),R()*6.28,1/k**.7]);}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){let dx=0,dy=0;for(const[a,b,p,m]of W){const c=Math.cos((a*i+b*j)/n*6.2832+p)*m;dx+=c*a;dy+=c*b;}const q=(j*n+i)*4;im.data[q]=128+dx*2.6;im.data[q+1]=128+dy*2.6;im.data[q+2]=255;im.data[q+3]=255;}x.putImageData(im,0,0);});
export const plastic=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.42,metalness:.02,...o});
export function tones(team){const m=(c,o)=>new THREE.MeshStandardMaterial({color:c,roughness:.62,metalness:.02,side:THREE.DoubleSide,...o});return{
  stone:m(mix(team,'#c3beb2',.74),{bumpMap:stoneTex,bumpScale:3.2,map:soft(stoneTex)}),dark:m(mix(team,'#8b887f',.8),{bumpMap:stoneTex,bumpScale:3.2,map:soft(stoneTex)}),
  roof:m(mix(mix(team,'#4a4e57',.6),'#a9a69c',.12),{bumpMap:shingle,bumpScale:4}),wood:m(mix(team,'#8d7657',.78),{bumpMap:plankTex,bumpScale:3}),plaster:m(mix(team,'#ddd6c6',.84)),hide:m(mix(team,'#cfc4ab',.7)),flag:plastic(team,{side:THREE.DoubleSide}),black:m('#0b0c0f')};}
function soft(t){const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,512,512);x.globalAlpha=.26;x.drawImage(t.image,0,0,512,512);const q=new THREE.CanvasTexture(c);q.wrapS=q.wrapT=THREE.RepeatWrapping;q.colorSpace=THREE.SRGBColorSpace;q.anisotropy=8;return q;}
// boxes and drums with their uvs in metres, so every stone is one size
const TS=.26;
export function uvm(g){g=g.index?g.toNonIndexed():g;g.computeVertexNormals();const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){const X=Math.abs(n.getX(i)),Y=Math.abs(n.getY(i)),Z=Math.abs(n.getZ(i));let a,b;if(Y>.8){a=p.getX(i);b=p.getZ(i);}else if(X>Z){a=p.getZ(i);b=p.getY(i);}else{a=p.getX(i);b=p.getY(i);}uv[i*2]=a*TS;uv[i*2+1]=b*TS;}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;}
const drum=(r0,r1,h,n=28,open=false)=>{const g=new THREE.CylinderGeometry(r1,r0,h,n,1,open),u=g.attributes.uv,L=Math.round(2*Math.PI*r0*TS);for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*L,u.getY(i)*h*TS);return g;};
export class Builder{constructor(M){this.M=M;this.g=new THREE.Group();}
  add(geo,mat,x=0,y=0,z=0,ry=0,rx=0,rz=0){const m=new THREE.Mesh(geo,this.M[mat]||mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz,'YXZ');m.castShadow=m.receiveShadow=true;(this.at||this.g).add(m);return m;}
  box(w,h,d,mat,x,y,z,ry=0){return this.add(uvm(new THREE.BoxGeometry(w,h,d)),mat,x,y+h/2,z,ry);}
  drum(r0,r1,h,mat,x,y,z){return this.add(drum(r0,r1,h),mat,x,y+h/2,z);}
  cone(r,h,mat,x,y,z,n=28){const g=new THREE.ConeGeometry(r,h,n,1),u=g.attributes.uv,L=Math.round(r*2.2);for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*L,u.getY(i)*h*.3);return this.add(g,mat,x,y+h/2,z);}
  group(x,y,z,ry,f){const o=this.at,g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;(o||this.g).add(g);this.at=g;f();this.at=o;return g;}
  flag(x,y,z,h=4,s=1,ph=0){this.add(new THREE.CylinderGeometry(.05*s,.06*s,h,8),'wood',x,y+h/2,z);const g=new THREE.PlaneGeometry(2.2*s,1.15*s,16,4),p=g.attributes.position;for(let i=0;i<p.count;i++){const u=(p.getX(i)+1.1*s)/(2.2*s);p.setZ(i,Math.sin(u*6+ph)*.2*s*u);p.setY(i,p.getY(i)*(1-.35*u)-.12*u*s);}g.computeVertexNormals();this.add(g,'flag',x+1.12*s,y+h-.65*s,z);}
  ring(r,n,w,h,d,mat,x,y,z){for(let i=0;i<n;i++){const a=i/n*6.2832;this.box(w,h,d,mat,x+Math.cos(a)*r,y,z+Math.sin(a)*r,-a+Math.PI/2);}}
  slit(r,x,y,z,a){this.box(.2,1.3,.12,'black',x+Math.cos(a)*r,y,z+Math.sin(a)*r,-a+Math.PI/2);}
  tower(x,z,y,r,h,roof=true,ph=0){this.drum(r*1.16,r*1.02,1.6,'dark',x,y-1,z);this.drum(r,r*.96,h,'stone',x,y,z);this.drum(r*.98,r*1.2,.9,'dark',x,y+h-.9,z);this.drum(r*1.2,r*1.2,.8,'stone',x,y+h,z);this.ring(r*1.12,12,r*.34,.85,.42,'stone',x,y+h+.8,z);
    for(let i=0;i<6;i++)this.slit(r*.99,x,y+h*.45+(i%2)*1.8,z,i*1.047+.4);
    if(roof){this.drum(r*.82,r*.82,2.2,'plaster',x,y+h+.8,z);this.cone(r*1.12,r*1.75,'roof',x,y+h+3,z);this.flag(x,y+h+2.9+r*1.7,z,2.6,.85,ph);}}
  wall(ax,az,bx,bz,y,h,t=1.7){const L=Math.hypot(bx-ax,bz-az),a=Math.atan2(-(bz-az),bx-ax);this.group((ax+bx)/2,y,(az+bz)/2,a,()=>{this.box(L,h,t,'stone',0,0,0);this.box(L,1.1,t+.6,'dark',0,-.6,0);this.box(L,.35,t+.5,'dark',0,h-.35,0);const n=Math.floor(L/1.75);for(let i=0;i<n;i++)this.box(.95,.95,.45,'stone',(i-(n-1)/2)*1.75,h,t/2);for(let i=0;i<n/3;i++)this.box(.18,1.1,.08,'black',(i-(n/3-1)/2)*5.2,h*.52,t/2+.02);});}
  house(x,y,z,w,d,h,ry,k=0){this.group(x,y,z,ry,()=>{this.box(w+.1,.8,d+.1,'dark',0,0,0);this.box(w,h,d,'plaster',0,0,0);for(const sx of[-1,0,1])for(const sz of[-1,1])this.box(.2,h,.1,'wood',sx*(w/2-.1),0,sz*(d/2+.02));for(const sz of[-1,1])this.box(w,.2,.1,'wood',0,h*.55,sz*(d/2+.03));this.box(.95,1.9,.12,'wood',w*.18,0,d/2+.06);this.box(.8,.8,.1,'black',-w*.25,h*.35,d/2+.04);
      const s=new THREE.Shape();s.moveTo(-d/2-.5,0);s.lineTo(0,d*.62);s.lineTo(d/2+.5,0);s.lineTo(d/2+.5,-.18);s.lineTo(0,d*.62-.25);s.lineTo(-d/2-.5,-.18);const g=new THREE.ExtrudeGeometry(s,{depth:w+.9,bevelEnabled:false});g.translate(0,0,-(w+.9)/2);const q=uvm(g);const rf=this.add(q,'roof',0,h,0,Math.PI/2);const s2=new THREE.Shape();s2.moveTo(-d/2,0);s2.lineTo(0,d*.58);s2.lineTo(d/2,0);const g2=new THREE.ExtrudeGeometry(s2,{depth:w-.1,bevelEnabled:false});g2.translate(0,0,-(w-.1)/2);this.add(g2,'plaster',0,h,0,Math.PI/2);if(k)this.box(.7,d*.5+1,.7,'dark',-w*.3,h+.4,-d*.15);});}
  yurt(x,y,z,r=3.6,ry=0){this.group(x,y,z,ry,()=>{this.drum(r,r,2,'hide',0,0,0);const g=new THREE.LatheGeometry([[r*1.05,0],[r*.96,.35],[r*.55,1.35],[r*.2,1.85],[r*.2,2.05],[.01,2.15]].map(p=>new THREE.Vector2(...p)),32);this.add(g,'hide',0,1.95,0);for(const k of[.45,1.5])this.add(new THREE.TorusGeometry(r+.02,.055,6,40),'flag',0,k,0,0,Math.PI/2);for(let i=0;i<14;i++){const a=i/14*6.283;const c=new THREE.CylinderGeometry(.035,.035,r*.98,5);const m=this.add(c,'wood',Math.cos(a)*r*.6,3.02,Math.sin(a)*r*.6);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(Math.cos(a)*r*.86,-1.62,Math.sin(a)*r*.86).normalize());}
      this.box(1.3,1.9,.2,'flag',0,0,r-.02);this.box(1.6,.2,.4,'wood',0,1.9,r-.05);this.drum(r*.22,r*.22,.2,'wood',0,4,0);});this.flag(x+r*.9,y,z-r*.5,6.4,1);}
  treb(x,y,z,ry,loaded=1){this.group(x,y,z,ry,()=>{for(const s of[-1,1]){this.box(.35,.35,6.4,'wood',s*1.3,.45,0);const leg=(z0,z1)=>{const L=Math.hypot(4.6,z1-z0),g=new THREE.BoxGeometry(.3,L,.3);this.add(uvm(g),'wood',s*1.15,2.9,(z0+z1)/2,0,Math.atan2(z1-z0,4.6));};leg(-2.2,0);leg(2.2,0);for(const zz of[-2.5,2.5]){const c=new THREE.CylinderGeometry(.62,.62,.25,16);this.add(c,'wood',s*1.65,.62,zz,0,0,Math.PI/2);this.add(new THREE.CylinderGeometry(.18,.18,.36,8),'flag',s*1.65,.62,zz,0,0,Math.PI/2);}}
      for(const zz of[-2.6,0,2.6])this.box(2.8,.28,.28,'wood',0,.48,zz);this.add(new THREE.CylinderGeometry(.16,.16,2.9,10),'wood',0,5.2,0,0,0,Math.PI/2);const a=loaded?-.72:.95;const arm=new THREE.Group();arm.position.set(0,5.2,0);arm.rotation.x=a;this.at.add(arm);const o=this.at;this.at=arm;this.add(uvm(new THREE.BoxGeometry(.34,.34,9)),'wood',0,0,-2.2);const w=new THREE.Group();w.position.set(0,0,2.1);w.rotation.x=-a;arm.add(w);this.at=w;this.box(1.7,1.7,1.7,'flag',0,-2.3,0);this.box(.12,.9,.12,'wood',-.6,-.8,0);this.box(.12,.9,.12,'wood',.6,-.8,0);this.at=o;});}
  tent(x,y,z,s=1,ry=0){this.group(x,y,z,ry,()=>{this.cone(2.1*s,3*s,'hide',0,0,0,8);this.box(.7*s,1.4*s,.1,'flag',0,0,1.72*s);this.flag(0,2.7*s,0,1.5*s,.5*s);});}
  tree(){}}
export function castle(M,B=new Builder(M)){const y=6,R=28,n=8,P=[...Array(n)].map((_,i)=>{const a=(i+.5)/n*6.2832+Math.PI/2;return[Math.cos(a)*R,Math.sin(a)*R];}),H=7.2;
  P.forEach((p,i)=>{const q=P[(i+1)%n];B.tower(p[0],p[1],y,2.9,11+(i%2)*1.6,true,i);if(i===n-1){B.wall(q[0],q[1],3.6,q[1],y,H);B.wall(-3.6,p[1],p[0],p[1],y,H);}else B.wall(q[0],q[1],p[0],p[1],y,H);});
  const gz=P[0][1];for(const s of[-1,1])B.tower(s*4.6,gz+.8,y,2.35,11.6,true,s);B.box(6,4.2,3,'stone',0,y+5.6,gz);B.box(4.8,5.6,.3,'black',0,y,gz+.6);for(let i=-3;i<=3;i++)B.box(.14,5.4,.14,'wood',i*.62,y+1.8,gz+1.1);for(let j=0;j<5;j++)B.box(4.4,.14,.14,'wood',0,y+2+j*.95,gz+1.1);for(let i=0;i<4;i++)B.box(.9,.9,.45,'stone',(i-1.5)*1.5,y+9.8,gz+1.3);
  B.box(4.6,.35,15.5,'wood',0,y-.1,gz+9);for(const s of[-1,1]){const g=new THREE.CylinderGeometry(.07,.07,11,6);B.add(g,'black',s*2.15,y+4,gz+5.4,0,-.98);const b=new THREE.PlaneGeometry(1.5,3.6);B.add(b,'flag',s*4.6,y+6.8,gz+3.22);}
  // the keep
  B.group(0,y,-7,.0,()=>{B.box(15,1.4,13,'dark',0,-.3,0);B.box(14,13,12,'stone',0,0,0);B.box(14.8,.6,12.8,'dark',0,12.6,0);for(let i=0;i<8;i++)for(const s of[-1,1]){B.box(1,1,.5,'stone',(i-3.5)*1.86,13.2,s*6.1);}for(let i=0;i<6;i++)for(const s of[-1,1])B.box(.5,1,1,'stone',s*7.1,13.2,(i-2.5)*1.95);
    for(const sx of[-1,1])for(const sz of[-1,1])B.tower(sx*7,sz*6,0,2,16.5,true,sx+sz);B.box(8,5,7,'stone',0,13,0);B.cone(6.2,5.5,'roof',0,18,0,4).rotation.y=Math.PI/4;B.flag(0,23,0,5,1.7);for(let i=-1;i<=1;i++){B.box(1,2.4,.15,'black',i*3.4,7.5,6.02);B.box(1.4,.25,.35,'dark',i*3.4,7.2,6.05);}B.box(2.6,3.6,.2,'wood',0,0,6.05);B.add(new THREE.PlaneGeometry(1.8,4.6),'flag',-3.5,4.2,6.12);B.add(new THREE.PlaneGeometry(1.8,4.6),'flag',3.5,4.2,6.12);});
  B.house(-16,y,6,7,5,3.4,.5,1);B.house(-13.5,y,14.5,6,4.6,3.2,2.2);B.house(16,y,8,7.5,5,3.6,-.6,1);B.house(12.5,y,16,5.4,4.4,3,.9);B.house(18,y,-4,6,5,3.2,-1.3);B.house(-18.5,y,-4,6,5,3.6,1.4,1);
  B.drum(1.1,1.1,1,'stone',-5,y,8.5);B.cone(1.5,1.1,'roof',-5,y+2.6,8.5,10);for(const s of[-1,1])B.box(.14,2.2,.14,'wood',-5+s*.95,y+.6,8.5);
  for(const[x,z]of[[6.5,8],[8.3,10.5]]){B.box(2.4,.9,1.2,'wood',x,y,z,.4);const c=new THREE.PlaneGeometry(3,2);B.add(c,'flag',x,y+2.5,z,.4,-1.25);for(const s of[-1,1])B.box(.1,2.5,.1,'wood',x+s*1.2,y,z);}
  return B;}
export function treeGeo(seed){const R=rng(seed),G=[];const h=3.6+R()*1.4;for(let i=0;i<6;i++){const a=i*2.4,rad=i?1.05:0,g=new THREE.SphereGeometry(1.35+R()*.55,22,16),p=g.attributes.position;for(let k=0;k<p.count;k++){const f=1+.13*Math.sin(p.getX(k)*4+i)*Math.cos(p.getY(k)*3.7+p.getZ(k)*3);p.setXYZ(k,p.getX(k)*f,p.getY(k)*f*.9,p.getZ(k)*f);}g.translate(Math.cos(a)*rad,h+(i?R()*1.3-.4:1.2),Math.sin(a)*rad);g.computeVertexNormals();G.push(g);}const m=mergeGeometries(G);return{crown:m,trunk:new THREE.CylinderGeometry(.16,.3,h,8).translate(0,h/2,0)};}
export function pineGeo(){const G=[];for(let i=0;i<4;i++){const g=new THREE.ConeGeometry(1.75-i*.36,2.2,14);g.translate(0,2.2+i*1.25,0);G.push(g);}return{crown:mergeGeometries(G),trunk:new THREE.CylinderGeometry(.15,.24,2,8).translate(0,.8,0)};}
