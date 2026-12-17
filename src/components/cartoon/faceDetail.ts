import type {Face} from '../../../shared/faceDesign.ts';

// Paint in the unwrapped front view. Original photographs remain unchanged.
export function detail(ctx:CanvasRenderingContext2D,p:Face){
  const n=(k:string)=>Number(p[k]||0)/100;
  let seed=71;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  ctx.save();ctx.translate(320,0);
  function dot(x:number,y:number,w:number,h:number,color:string,alpha:number){
    ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();
  }
  function line(x:number,y:number,a:number,b:number,w:number,color:string,alpha:number){
    ctx.globalAlpha=alpha;ctx.lineWidth=w;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
  }
  const hair=String(p.browColor||'#291a17');
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    if(p.iris){dot(42,166,6,4,String(p.iris),.75);dot(42,166,2.3,2.6,'#130e0d',.9);dot(40,165,1,1,'white',.85)}
    if(p.brow||p.span||p.browColor){
      const thick=1+n('brow')*.72,len=1+n('span')*.32;
      if(n('brow')<0||n('span')<0)ctx.drawImage(ctx.canvas,side>0?328:244,129,68,11,8,137,68,17);
      for(let i=0;i<180;i++){
        const u=rand(),x=42+(u-.5)*50*len,y=147-5*Math.sin(u*Math.PI)+(rand()-.5)*7*thick;
        line(x,y,x+3,y-1,.85,hair,.45);
      }
    }
    if(p.lashes)for(let i=0;i<18;i++){
      const x=26+i*2,y=165-Math.sin(i/17*Math.PI)*4;
      line(x,y,x+i*.25*n('lashes'),y-8*n('lashes'),.9,hair,.8);
    }
    if(p.beard)for(let i=0;i<1700;i++){
      const x=rand()*92,y=259+rand()*54-x*.24;
      if((p.beard==='Goatee'&&x>33)||(x<32&&y<266))continue;
      line(x,y,x-1,y+(p.beard==='Stubble'?1:5),.8,'#261913',p.beard==='Stubble'?.23:.46);
    }
    if(p.moustache)for(let i=0;i<320;i++){
      const u=rand(),x=2+u*38,y=229+u*u*10+rand()*(p.moustache==='Pencil'?2:7)-(p.moustache==='Handlebar'?18*u**7:0);
      line(x,y,x+3,y+2,.9,'#281b17',.52);
    }
    ctx.restore();
  }
  if(p.wrinkles)for(let i=0;i<4;i++)for(let x=-50;x<50;x++){
    const y=99+i*8+Math.sin(x*.13+i)*1.2;
    line(x,y,x+1,y,.9,'#4e2f21',.48*n('wrinkles'));
  }
  if(p.pores)for(let i=0;i<3200;i++){
    const x=(rand()-.5)*146,y=94+rand()*175;
    if(y<137||y>181&&Math.abs(x)>24)dot(x,y,.55,.55,'#452b20',rand()*.55*n('pores'));
  }
  if(p.scar){
    const x=p.scar==='Forehead'?0:p.scar==='Left cheek'?-54:54,y=x?195:101,h=20+13*n('scarSize');
    line(x,y,x+8,y+h,2,'#8a3931',.69);line(x+1,y,x+9,y+h,1,'#ffd4b1',.62);
  }
  if(p.mole){const r=2+1.5*n('moleSize');dot(p.mole==='Chin'?10:p.mole==='Left cheek'?-48:48,p.mole==='Chin'?279:213,r,r,'#31160e',.87)}
  if(p.lipColor)dot(0,246,30,9,String(p.lipColor),.46);
  if(p.teeth||p.enamel||p.tongue){
    dot(0,247,23,6,'#40131a',.95);
    if(p.teeth||p.enamel)for(let i=-3;i<3;i++){
      const x=i*6,y=242+Math.abs(i+.5)*.5;
      ctx.fillStyle=String(p.enamel||'#fff4db');ctx.globalAlpha=.94;ctx.beginPath();
      if(p.teeth==='Pointed'){ctx.moveTo(x,y);ctx.lineTo(x+5.8,y);ctx.lineTo(x+3,y+6)}
      else ctx.roundRect(x,y,5.7,5,p.teeth==='Square'?0:1.9);
      ctx.fill();
    }
    if(p.tongue)dot(0,250,13,2.6,'#ce626e',.91);
  }
  ctx.restore();
}