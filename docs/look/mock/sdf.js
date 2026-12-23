// Smooth blobs to a mesh (surface nets): how the plastic animals are sculpted.
import * as THREE from 'three';
export const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
export const ell=(c,r)=>(x,y,z)=>{const a=(x-c[0])/r[0],b=(y-c[1])/r[1],d=(z-c[2])/r[2],k0=Math.hypot(a,b,d),k1=Math.hypot(a/r[0],b/r[1],d/r[2]);return k1<1e-6?-Math.min(...r):k0*(k0-1)/k1;};
export const cap=(a,b,ra,rb=ra)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=d[0]**2+d[1]**2+d[2]**2;return(x,y,z)=>{const t=Math.max(0,Math.min(1,((x-a[0])*d[0]+(y-a[1])*d[1]+(z-a[2])*d[2])/L));return Math.hypot(x-a[0]-d[0]*t,y-a[1]-d[1]*t,z-a[2]-d[2]*t)-(ra+(rb-ra)*t);};};
export function mesh(parts,lo,hi,s){
  const N=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/s)+1),[nx,ny,nz]=N,v=new Float32Array(nx*ny*nz),id=(i,j,k)=>i+nx*(j+ny*k);
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let d=9;const x=lo[0]+i*s,y=lo[1]+j*s,z=lo[2]+k*s;for(const[f,sm]of parts)d=smin(d,f(x,y,z),sm);v[id(i,j,k)]=d;}
  const cell=new Int32Array(nx*ny*nz).fill(-1),P=[],I=[];
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let n=0,p=[0,0,0];const c=[];for(let q=0;q<8;q++)c.push(v[id(i+(q&1),j+(q>>1&1),k+(q>>2))]);
    for(let a=0;a<8;a++)for(const b of[1,2,4])if(!(a&b)){const u=c[a],w=c[a|b];if((u<0)!==(w<0)){const t=u/(u-w);n++;p[0]+=(a&1)+(b===1?t:0);p[1]+=(a>>1&1)+(b===2?t:0);p[2]+=(a>>2)+(b===4?t:0);}}
    if(n){cell[id(i,j,k)]=P.length/3;P.push(lo[0]+(i+p[0]/n)*s,lo[1]+(j+p[1]/n)*s,lo[2]+(k+p[2]/n)*s);}}
  const quad=(a,b,c,d,f)=>{if(a<0||b<0||c<0||d<0)return;f?I.push(a,b,c,a,c,d):I.push(a,c,b,a,d,c);};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const o=v[id(i,j,k)]<0;
    if(o!==(v[id(i+1,j,k)]<0))quad(cell[id(i,j-1,k-1)],cell[id(i,j,k-1)],cell[id(i,j,k)],cell[id(i,j-1,k)],o);
    if(o!==(v[id(i,j+1,k)]<0))quad(cell[id(i-1,j,k-1)],cell[id(i-1,j,k)],cell[id(i,j,k)],cell[id(i,j,k-1)],o);
    if(o!==(v[id(i,j,k+1)]<0))quad(cell[id(i-1,j-1,k)],cell[id(i,j-1,k)],cell[id(i,j,k)],cell[id(i-1,j,k)],o);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g;}
export function elephant(){const S=[];const a=(f,k=.25)=>S.push([f,k]);
  a(ell([0,2.05,-.1],[.86,.95,1.4]),.01);a(ell([0,2.2,-.75],[.8,.85,.8]),.4);a(ell([0,2.5,1.5],[.5,.62,.58]),.45);a(ell([0,2.85,1.42],[.36,.3,.36]),.25);
  for(const s of[-1,1]){a(cap([.48*s,1.6,.85],[.5*s,.12,.95],.34,.26),.3);a(cap([.48*s,1.6,-1],[.5*s,.12,-1.05],.38,.27),.3);
    a(ell([s*.86,2.55,1.12],[.46,.52,.075]),.1);a(ell([s*.8,2.1,1.1],[.3,.36,.07]),.12);
    a(cap([s*.27,2.1,1.9],[s*.4,1.72,2.4],.085,.07),.06);a(cap([s*.4,1.72,2.4],[s*.36,1.78,2.95],.07,.025),.03);}
  const T=[[0,2.35,1.95,.27],[0,1.9,2.28,.22],[0,1.4,2.42,.18],[0,.95,2.5,.15],[0,.68,2.68,.125],[0,.66,2.95,.11],[0,.82,3.12,.1]];
  for(let i=0;i<6;i++)a(cap(T[i],T[i+1],T[i][3],T[i+1][3]),.12);a(cap([0,2.4,-1.45],[0,1.35,-1.75],.07,.05),.1);
  return mesh(S,[-1.7,-.25,-2.1],[1.7,3.4,3.4],.055);}
export function croc(){const S=[];const a=(f,k=.12)=>S.push([f,k]);
  a(ell([0,.3,0],[.42,.27,1.05]),.01);a(ell([0,.36,1.15],[.27,.2,.36]),.25);a(ell([0,.3,1.75],[.17,.1,.55]),.16);a(ell([0,.16,1.7],[.15,.06,.5]),.02);a(ell([0,.36,2.2],[.11,.07,.09]),.08);
  for(const s of[-1,1]){a(ell([.14*s,.55,1.12],[.08,.09,.1]),.05);for(const z of[.65,-.7]){a(cap([.35*s,.28,z],[.68*s,.2,z+.05],.13,.1),.1);a(cap([.68*s,.2,z+.05],[.75*s,.04,z+.28],.09,.07),.06);}}
  const T=[[0,.3,-.8,.27],[.1,.26,-1.5,.2],[.35,.24,-2.1,.13],[.75,.22,-2.6,.06]];for(let i=0;i<3;i++)a(cap(T[i],T[i+1],T[i][3],T[i+1][3]),.15);
  for(let i=0;i<9;i++){const z=.75-i*.25;for(const s of[-1,1])a(ell([.13*s,.56-.004*i*i,z],[.045,.085,.09]),.05);}
  return mesh(S,[-1,-.1,-2.8],[1.1,.8,2.5],.032);}
