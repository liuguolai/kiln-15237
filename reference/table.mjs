import * as T from 'three';
import {makeKiln} from './kiln.mjs';
import {cards,kind} from './rules.mjs';

function mount(node,alpha=false){
  const web=new T.WebGLRenderer({antialias:true,alpha});
  web.setPixelRatio(Math.min(devicePixelRatio,1.75));
  node.prepend(web.domElement);
  const cam=new T.OrthographicCamera(-1,1,1,-1,.1,1800);
  const scene=new T.Scene();
  function resize(w,h,width=w,height=h){
    web.setSize(w,h,false);
    Object.assign(cam,{left:-width/2,right:width/2,top:height/2,bottom:-height/2});
    cam.updateProjectionMatrix();
  }
  return {node,web,cam,scene,resize,render:()=>web.render(scene,cam)};
}

export function lightKiln(node,get){
  const {cam,scene,resize,render}=mount(node);
  const kiln=makeKiln(scene);
  cam.position.set(0,5,14);
  cam.lookAt(0,0,0);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function layout(){
    const w=node.clientWidth,h=node.clientHeight,mobile=innerWidth<=760;
    const scale=mobile?Math.max(4.85/(h-55),7/w):4.85/h;
    resize(w,h,w*scale,h*scale);
    if(mobile){cam.top-=scale*27;cam.bottom-=scale*27;cam.updateProjectionMatrix()}
    render();
  }
  kiln.update(get(),0);layout();
  new ResizeObserver(layout).observe(node);
  let last=-100,prev;
  function frame(ms){
    const s=get();
    if(prev!==s||(!reduced.matches && ms-last>=33)){
      kiln.update(s,reduced.matches?0:ms/1000);render();last=ms;prev=s;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

async function illustrations(){
  const all={};
  await Promise.all(Object.keys(cards).map(async k=>{
    const image=new Image();
    image.src='../assets/cards/'+k+'.svg';
    await image.decode();
    all[k]=image;
  }));
  return all;
}
function material(canvas){
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return new T.MeshBasicMaterial({map:tex});
}
function face(images,id,no){
  const paper=document.createElement('canvas');
  paper.width=480;paper.height=680;
  const c=paper.getContext('2d'),back=id==='_';
  const base=kind(id),spec=cards[base];
  const warm='WEMPT'.includes(base),ink=warm?'#86371e':'#1e524d';
  const gradient=c.createLinearGradient(60,0,365,680);
  gradient.addColorStop(0,back?'#26393c':'#f9e7bf');
  gradient.addColorStop(.48,back?'#263438':'#ffedce');
  gradient.addColorStop(1,back?'#101d25':'#e8c18c');
  c.fillStyle=gradient;c.fillRect(0,0,480,680);
  const line=(pts,color='#a76e39',w=3)=>{
    c.beginPath();c.strokeStyle=color;c.lineWidth=w;
    pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
  };
  const label=(msg,x,y,size,color,serif=true,max=418)=>{
    c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
    c.font='bold '+size+'px '+(serif?'KaiTi,SimSun,serif':'"Microsoft YaHei",sans-serif');
    c.fillText(msg,x,y,max);
  };
  c.lineWidth=10;c.strokeStyle='#a16c38';c.strokeRect(4,4,472,672);
  c.lineWidth=3;c.strokeStyle=back?'#b29b6d':'#be874b';c.strokeRect(17,17,446,646);
  for(let x of [0,480])for(let y of [0,680]){
    c.save();c.translate(x,y);c.scale(x?-1:1,y?-1:1);
    line([[16,66],[42,66],[42,42],[66,42],[66,16]],'#bf8a51',5);c.restore();
  }
  if(back){
    for(let i=75;i<=195;i+=12){
      line([[240,340-i*1.35],[240+i,340],[240,340+i*1.35],[240-i,340],[240,340-i*1.35]],'#a7874d',i===195?6:2);
    }
    label('窑',240,340,88,'#d4a469');
  }else{
    label(spec.name,240,86,68,'#45261d');
    label(id,79,88,39,ink,false,85);
    c.fillStyle=ink;c.beginPath();c.arc(401,85,32,0,2*Math.PI);c.fill();
    label(no,401,88,41,'#ffeab9',false);
    c.fillStyle='#754224';c.fillRect(31,141,418,266);
    c.drawImage(images[base],35,145,410,258);
    line([[49,451],[218,451],[240,467],[262,451],[431,451]]);
    line([[222,451],[240,437],[258,451]],ink,6);
    const desc=spec.desc.replace('=',' = ');
    if(desc.length>7){
      const [one,two]=base==='E'?['升温量 = 1','+ 当前釉层数']:desc.split('，');
      label(one,240,516,41,ink,false);label(two,240,577,43,'#46251b',false);
    }else label(desc,240,546,53,ink,false,395);
    line([[90,622],[201,622],[215,612],[265,612],[279,622],[390,622]]);
  }
  return material(paper);
}
function cardShape(){
  const s=new T.Shape();
  s.moveTo(-216,-340);s.lineTo(216,-340);s.quadraticCurveTo(240,-340,240,-316);
  s.lineTo(240,316);s.quadraticCurveTo(240,340,216,340);
  s.lineTo(-216,340);s.quadraticCurveTo(-240,340,-240,316);
  s.lineTo(-240,-316);s.quadraticCurveTo(-240,-340,-216,-340);
  const geo=new T.ExtrudeGeometry(s,{depth:10,bevelThickness:2,bevelSize:3,bevelSegments:2,curveSegments:6});
  const {uv,position}=geo.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+position.getX(i)/480,.5+position.getY(i)/680);
  return geo;
}
function shadow(glow){
  const plane=document.createElement('canvas');
  plane.width=620;plane.height=820;
  const c=plane.getContext('2d');
  c.fillStyle=c.shadowColor=glow?'#ffc258':'#100706';
  c.shadowBlur=glow?42:40;
  c.beginPath();c.roundRect(65,65,490,690,28);c.fill();
  const m=material(plane);
  m.transparent=true;m.depthWrite=false;
  return new T.Mesh(new T.PlaneGeometry(620,820),m);
}
export async function makeTable(node,select){
  const {cam,scene,resize,web,render}=mount(node,true);
  const canvas=web.domElement,images=await illustrations();
  const geo=cardShape(),cache=new Map();
  const edge=new T.MeshBasicMaterial({color:'#a16d3d'});
  const shade=shadow(false),glow=shadow(true),ray=new T.Raycaster();
  cam.position.z=800;
  const pieces=[],stacks=[];
  function card(id,i){
    const key=id+'_'+i;
    if(!cache.has(key))cache.set(key,face(images,id,i));
    const mesh=new T.Mesh(geo,[cache.get(key),edge]);
    mesh.userData.id=id;
    scene.add(mesh);
    return mesh;
  }
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const m=card('_',0);
      stacks.push({side,i,m});
    }
  }
  let hand=[],chosen=null,hover=null,counts={};
  function layout(){
    const w=node.clientWidth,h=node.clientHeight;
    resize(w,h);
    const mobile=innerWidth<=760,rows=mobile&&hand.length>3?2:1;
    const cw=mobile?Math.min(w/3.15,(h-28)/(rows*1.49),156):Math.min(w*.138,(h-45)/1.59,255);
    const scale=cw/480;
    for(const {side,i,m} of stacks){
      const number=side<0?counts.pile:counts.discard;
      m.visible=!mobile&&i<=Math.min(3,number);
      if(!m.visible)continue;
      m.scale.setScalar(.61*scale);
      m.position.set(side*Math.max(w*.395,cw*3.14),i*3-9,-75+4*i);
      m.rotation.set(-.23,0,side*.06+i*.014);
      m.material[0].color.setScalar(.65);
    }
    pieces.forEach(({mesh,sh,light},idx)=>{
      const {id}=mesh.userData;
      const active=id===chosen,up=active||id===hover;
      const row=rows===2&&idx>=3?1:0;
      const n=rows===2?(row?hand.length-3:3):hand.length;
      const offset=idx-3*row-(n-1)*.5;
      const py=mobile?(rows===2?(.5-row)*cw*1.49:0):cw*(.04-.035*offset*offset);
      const lift=mobile?(up?7:0):(active?19:up?11:0);
      mesh.position.set(offset*cw*(mobile?1.04:1.055),py+lift,idx*5+(up?40:0));
      mesh.rotation.set(mobile?0:-.09,0,mobile||up?0:-.05*offset);
      mesh.scale.setScalar(scale);
      for(const m of [sh,light]){
        m.position.copy(mesh.position);m.position.z-=1;
        m.rotation.copy(mesh.rotation);m.scale.copy(mesh.scale);
      }
      sh.position.y-=8;light.visible=up;
    });
    render();
  }
  function show(s,id){
    if(hand.join('/')!==s.hand.join('/')){
      for(const {mesh,sh,light} of pieces)scene.remove(mesh,sh,light);
      hand=[...s.hand];pieces.length=0;hover=null;
      hand.forEach((name,i)=>{
        const mesh=card(name,i+1),sh=shade.clone(),light=glow.clone();
        scene.add(sh,light);pieces.push({mesh,sh,light});
      });
    }
    chosen=id;counts={pile:s.pile.length,discard:s.discard.length};layout();
    document.querySelector('#srhand').textContent=hand.map((v,i)=>(i+1)+' '+v+' '+cards[kind(v)].name+' '+cards[kind(v)].desc).join('。');
  }
  function hit(e){
    const b=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},cam);
    const m=ray.intersectObjects(pieces.map(p=>p.mesh),false)[0]?.object;
    if(m)return m.userData.id;
    if(ray.intersectObjects(stacks.filter(t=>t.m.visible).map(t=>t.m),false).length)return 'deck';
    return null;
  }
  canvas.addEventListener('click',e=>select(hit(e)));
  function move(id){
    if(hover===id)return;
    hover=id;canvas.style.cursor=hover?'pointer':'';layout();
  }
  canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')move(hit(e))});
  canvas.addEventListener('pointerleave',()=>move(null));
  new ResizeObserver(layout).observe(node);
  function point(id){
    const mesh=pieces.find(v=>v.mesh.userData.id===id)?.mesh;
    if(!mesh)return null;
    const p=mesh.position.clone().project(cam),b=canvas.getBoundingClientRect();
    return {x:b.left+(p.x+1)*b.width/2,y:b.top+(1-p.y)*b.height/2};
  }
  return {show,point};
}
