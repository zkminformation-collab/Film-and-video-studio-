import type {Face} from '../../../shared/faceDesign.ts';
import {detail} from './faceDetail.ts';
import * as T from 'three';

// Portrait calibration in percent of a tile: eye midpoint, chin, half-width, eye-line slope.
const marks = {
  hero: [
    [52,41,77,23,0],[51,37,79,25,-.15],[50,40,75,23,0],[51,41,76,23,0],[51,39,79,25,0],
    [52,34,76,24,-.07],[50,39,75,23,.11],[51,37,73,23,.12],[49,40,82,24,0],[50,43,76,22,-.07],
    [50,34,72,25,-.08],[52,34,69,23,-.08],[51,34,71,24,0],[52,38,72,22,-.14],[51,39,81,23,0],
    [50,37,77,25,0],[50,34,69,22,-.12],[51,36,75,24,.03],[51,37,72,24,0],[51,36,74,24,-.06],
    [50,36,74,24,-.08],[52,40,81,23,0],[51,41,76,23,0],[51,35,71,23,.13],[51,42,79,24,0],
    [53,35,69,22,-.06],[54,36,66,20,0],[52,34,66,22,0],[51,34,66,21,-.08],[54,33,68,21,.09],
    [53,30,65,24,0],[51,30,70,24,.04],[51,34,70,25,.03],[54,31,68,22,0],[54,34,69,25,-.12],
    [53,28,69,25,0],[55,32,67,23,.03],[54,34,69,21,-.14],[52,34,74,24,.14],[54,34,68,23,0],
    [53,32,66,23,.13],[56,26,64,22,.25],[52,34,70,23,-.08],[55,34,68,22,.08],[58,31,68,24,.14],
    [53,33,77,26,0],[50,33,67,25,0],[52,33,78,25,0],[55,32,68,23,.08],[53,36,72,23,-.12]
  ],
  heroine: [
    [52,42,77,22,0],[52,39,74,23,-.06],[51,42,78,22,.02],[52,39,75,22,-.05],[52,39,74,22,-.07],
    [52,39,71,21,0],[51,42,74,20,0],[52,42,74,21,0],[53,35,72,24,0],[52,35,70,22,0],
    [52,37,71,21,0],[51,38,74,22,0],[51,37,71,21,0],[52,38,74,21,0],[52,36,69,23,-.05],
    [50,37,69,21,-.1],[51,35,69,21,-.14],[50,37,73,22,0],[50,35,68,22,0],[52,36,71,22,0],
    [49,36,68,21,0],[51,37,73,21,0],[50,38,72,21,-.15],[52,36,71,22,-.1],[52,31,66,22,0],
    [52,35,70,23,0],[51,36,70,22,0],[49,35,65,21,-.05],[51,37,71,21,0],[53,35,67,21,-.28],
    [51,32,68,23,-.04],[52,32,67,23,.02],[51,33,68,23,0],[54,30,65,23,.02],[53,33,68,23,-.16],
    [55,30,66,24,-.19],[53,32,68,24,-.09],[52,29,66,24,0],[53,29,66,24,-.14],[55,32,67,24,.01],
    [52,37,72,22,-.08],[52,33,69,21,-.27],[50,34,70,22,-.17],[50,32,68,22,0],[54,31,67,22,.25],
    [54,34,69,24,-.04],[52,32,69,23,-.18],[51,35,71,23,-.05],[52,39,75,24,.04],[52,33,72,24,-.08]
  ]
};
type Role = keyof typeof marks;
const clamp = (n:number)=>Math.max(0,Math.min(1,n));
const ease = (n:number)=>{const x=clamp(n);return x*x*(3-2*x)};
const gauss = (n:number)=>Math.exp(-n*n);
const mix = (a:number,b:number,t:number)=>a+(b-a)*t;
type Pixels = Uint8ClampedArray;
function pixel(img:Pixels,x:number,y:number) {
  return 4*(Math.round(clamp(y/100)*249)*250+Math.round(clamp(x/100)*249));
}
async function tile(role:Role,id:number,suffix:string) {
  const i=(id-1)%25;
  const img=new Image();
  img.src='/cast/'+role+Math.ceil(id/25)+suffix+'.webp';
  await img.decode();
  const c=document.createElement('canvas');
  c.width=c.height=250;
  const ctx=c.getContext('2d')!;
  ctx.drawImage(img,i%5*250.8+1,Math.floor(i/5)*250.8+1,248.8,248.8,0,0,250,250);
  return ctx.getImageData(0,0,250,250).data;
}

export async function buildBust(role:Role,id:number,design?:Face) {
  if (!marks[role][id-1]) throw Error('Invalid portrait');
  const images=await Promise.all(['','-side','-back'].map(s=>tile(role,id,s)));
  return makeBust(role,id,images,design);
}

// Smooth anatomical cross sections from crown to chin: height, width, front and back depth.
const rings=[
  [0,.001,0,0],[.04,.50,.45,.52],[.12,.81,.76,.87],[.24,.97,.94,1.09],
  [.35,1,1.01,1.14],[.45,.97,1.015,1.12],[.52,.94,.96,1.06],
  [.60,.96,.99,.98],[.68,.91,.99,.82],[.76,.86,1,.60],
  [.84,.79,1,.32],[.90,.65,.98,-.08],[.96,.44,.97,-.46],[1,.001,.79,-.79]
];
function section(t:number) {
  const i=Math.max(1,rings.findIndex(r=>r[0]>=t));
  const a=rings[i-1],b=rings[i],p=rings[Math.max(0,i-2)],q=rings[Math.min(i+1,rings.length-1)];
  const d=b[0]-a[0],u=(t-a[0])/d;
  return [1,2,3].map(k=>mix(a[k],b[k],ease(u))+u*(1-u)*d*((1-u)*(b[k]-p[k])/(b[0]-p[0])-u*(q[k]-a[k])/(q[0]-a[0])));
}

export function makeBust(role:Role,id:number,[front,side,back]:Pixels[],p:Face={}) {
  const n=(key:string)=>Number(p[key]||0)/100;
  const size=1+.14*n('size');
  const active=Object.keys(p).length>0;
  const [cx,ey,chin,w,tilt]=marks[role][id-1];
  const female=role==='heroine';
  const beard=!female && [2,5,6,9,15,16,18,22,32,36,38,39,46,48].includes(id);
  const turban=!female && [15,38,40].includes(id);
  const hair=female?1.09:turban?1.26:1.06;
  const group=new T.Group();
  group.name=role+'-'+id;
  const width=.076*(w/23)**.5;
  const height=.224*Math.max(.92,Math.min(1.09,(chin-ey)/36));
  const top=.156;
  const W=640,H=320;
  const canvas=document.createElement('canvas');
  canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d')!;
  const sheet=ctx.createImageData(W,H);
  // Bake the calibrated front, temple and rear views into one continuous UV map.
  for(let y=0;y<H;y++){
    const t=y/(H-1),[radius]=section(t);
    for(let x=0;x<W;x++){
      const a=(x/(W-1)-.5)*2*Math.PI,deg=Math.abs(a)*180/Math.PI;
      const dx=Math.sin(a)*radius*w*(1+.1*ease((.45-t)/.24));
      const dy=t<.52?mix(3,ey,t/.52):mix(ey,chin,(t-.52)/.48);
      const f=pixel(front,cx+dx-tilt*(dy-ey),dy+tilt*dx);
      const s=pixel(side,46+32*Math.cos(a)*radius,4+t*70);
      const b=pixel(back,50-22*Math.sin(a)*radius,4+t*69);
      const alpha=ease((deg-54)/27)*ease((1-t)/.16)*ease(t/.18);
      const beta=ease((deg-104)/35);
      const offset=4*(y*W+x);
      for(let k=0;k<3;k++)sheet.data[offset+k]=mix(front[f+k],mix(side[s+k],back[b+k],beta),alpha);
      sheet.data[offset+3]=255;
    }
  }
  ctx.putImageData(sheet,0,0);
  if(active)detail(ctx,p);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshStandardMaterial({map,roughness:.88});
  const head=new T.BufferGeometry();
  const pos:number[]=[],uv:number[]=[],indices:number[]=[];
  const cols=112,rows=100;
  for(let j=0;j<=rows;j++){
    const t=j/rows,[r,f,b]=section(t);
    for(let i=0;i<=cols;i++){
      const a=(i/cols-.5)*Math.PI*2,cos=Math.cos(a);
      const bulk=(hair-1)*ease((.51-t)/.22);
      const x=Math.sin(a)*r*(1+bulk),m=Math.abs(x);
      const bump=(u:number,v:number,sx:number,sy:number)=>gauss((m-u)/sx)*gauss((t-v)/sy);
      let z=(f-b)/2+cos*(f+b)/2*(1+bulk);
      if(cos>0){
        // Nasal bridge and tip, nostrils, brow, eye sockets, cheeks, lips and jaw.
        z+=ease(cos/.56)*(
          .17*bump(0,.58,.125,.113)+.255*bump(0,.657,.143,.045)
          +.092*bump(.139,.669,.072,.027)-.032*bump(0,.696,.16,.017)
          +.054*bump(.375,.454,.255,.039)-.087*bump(.38,.526,.23,.051)
          +.043*bump(.38,.526,.13,.021)+.067*bump(.50,.61,.256,.067)
          +.06*bump(0,.752,.245,.023)+.05*bump(0,.792,.216,.019)
          -.043*bump(0,.835,.22,.02)+.043*bump(0,.915,.26,.05)
          +(beard ? .065 : 0)*bump(0,.889,.58,.10));
      }
      const ear = .105*gauss((t-.57)/.082)*gauss((Math.abs(a)-1.52)/.18);
      const bun = female && [3,8,9,15,18,20,25,29,32,34,46,48,50].includes(id)
        ? .38*gauss((t-.615)/.165)*gauss((Math.PI-Math.abs(a))/.45):0;
      let xx=x+Math.sign(x)*ear,yy=top-t*height,zz=z-bun;
      if(active){
        const fore=gauss((t-.32)/.16),jaw=gauss((t-.845)/.1),cheek=gauss((t-.64)/.10);
        const shape=p.outline==='Round'?.105*jaw+.05*cheek:p.outline==='Oval'?-.075*jaw:
          p.outline==='Square'?.2*jaw+.04*fore:p.outline==='Diamond'?.11*cheek-.12*jaw-.07*fore:0;
        xx*=1+shape+.13*n('foreWidth')*fore+.16*n('jaw')*jaw;
        const side=Math.sign(x),earZone=gauss((Math.abs(a)-1.52)/.22)*gauss((t-.57)/.1);
        xx+=side*earZone*(.08*n('ear')+(p.earShape==='Pointed'?.12*gauss((t-.51)/.036):p.earShape==='Attached'?-.07:p.earShape==='Round'?.055:0));
        yy+=(.57-t)*.08*n('ear')*earZone+.012*n('foreHeight')*fore-.012*n('chin')*gauss((t-.96)/.07);
        if(cos>0){
          const eye=bump(.38,.52,.25,.065),nose=bump(0,.65,.23,.067),lip=bump(0,.77,.36,.049);
          xx+=side*(eye*(.065*n('gap')+(m-.38)*.42*n('eye'))+nose*m*.42*n('nostril'));
          yy+=eye*((.52-t)*(.12*n('eye')+(p.eyeShape==='Round'?.095:p.eyeShape==='Almond'?-.065:0))+
            (p.eyeShape==='Upturned'?(m-.38)*.03:0))-.009*n('nose')*nose+
            lip*((.77-t)*.16*n('lip')+(p.curve==='Smile'?m*.028:p.curve==='Downturned'?-m*.025:p.curve==='Bow'?.004*Math.cos(m*22):0));
          zz+=.12*n('cheek')*bump(.52,.635,.25,.095)+.13*n('tip')*bump(0,.925,.33,.07)+.052*n('lip')*lip+
            (p.bridge==='Button'?.08*nose-.09*bump(0,.59,.12,.06):p.bridge==='Aquiline'?.16*bump(0,.61,.12,.055):p.bridge==='Straight'?-.1*nose:0);
        }
        xx*=size*(1+.13*n('width'));yy=.04+(yy-.04)*size*(1+.11*n('length'));zz*=size;
      }
      pos.push(width*xx,yy,width*zz);
      uv.push(i/cols,1-t);
      if(i<cols&&j<rows){
        const k=j*(cols+1)+i;
        indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);
      }
    }
  }
  head.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  head.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  head.setIndex(indices);head.computeVertexNormals();
  const face=new T.Mesh(head,material);face.name='Portrait';
  face.userData.tongue=n('tongue');
  face.userData.mouthY=.04+(top-.77*height-.04)*size*(1+.11*n('length'));
  group.add(face);
  function colorAt(img:Pixels,x:number,y:number) {
    const rgb=[0,0,0];
    for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++){
      const k=pixel(img,x+u,y+v);
      for(let j=0;j<3;j++)rgb[j]+=img[k+j]/(49*255);
    }
    return new T.Color().setRGB(rgb[0],rgb[1],rgb[2],T.SRGBColorSpace);
  }
  const skin=colorAt(front,cx-w*.45,ey+(chin-ey)*.25);
  const fabric=colorAt(front,23,95);
  const hairTone=colorAt(back,50,31);
  function part(name:string,geo:T.BufferGeometry,color:T.Color,x:number,y:number,z:number){
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.9}));
    mesh.position.set(x,y,z);mesh.name=name;group.add(mesh);return mesh;
  }
  function oval(name:string,c:T.Color,x:number,y:number,z:number,sx:number,sy:number,sz:number){
    const mesh=part(name,new T.SphereGeometry(1,32,24),c,x,y,z);mesh.scale.set(sx,sy,sz);return mesh;
  }
  const neck=female ? .045 : .052;
  part('Neck',new T.CylinderGeometry(neck,neck*1.13,.138,48),skin,0,-.058,-.009);
  const body=new T.LatheGeometry([[0,-.197],[.188,-.197],[.19,-.178],[.185,-.151],[.167,-.129],[.135,-.12],[.092,-.109],[.069,-.099],[neck*1.18,-.091],[0,-.089]].map(([x,y])=>new T.Vector2(x,y)),80);
  const shoulders=part('Shoulders',body,fabric,0,0,-.009);shoulders.scale.z=.60;
  const band=part('Neckline',new T.CylinderGeometry(neck*1.16,neck*1.32,.024,56),fabric,0,-.100,-.009);
  band.scale.z=1.01;
  const collar=part('Collar',new T.TorusGeometry(neck*1.15,.007,12,60),fabric.clone().multiplyScalar(.68),0,-.088,-.009);
  collar.rotation.x=Math.PI/2;collar.scale.y=1.03;
  if(female){
    if([1,2,4,5,6,10,12,13,16,17,19,22,24,35,41,44,45].includes(id)){
      oval('Hair',hairTone,0,-.012,-.058,.085,.135,.044);
      for(const sign of [-1,1])oval('Side locks',hairTone,sign*.074,-.009,-.028,.021,.112,.04);
    }
  }
  return group;
}
