import * as THREE from 'three';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function seedStream(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}

// Horizontal bands, kiln crackle, ink hills and gilding drawn on the unfolded vessel.
function underglaze(index) {
  const rng = seedStream(8091 + index);
  const tile = document.createElement('canvas');
  tile.width = 2048;
  tile.height = 768;
  const c = tile.getContext('2d');
  const ramp = c.createLinearGradient(0,0,0,768);
  const palettes = [
    ['#308b8b','#c2f5dc','#71d6c0','#298f92','#125365'],
    ['#fceccc','#fff2cf','#e8a684','#ad4c46','#732a40'],
    ['#247286','#afe7e5','#4dafbc','#316485','#172952']
  ];
  palettes[index].forEach((color,i)=>ramp.addColorStop(i/4,color));
  c.fillStyle=ramp;
  c.fillRect(0,0,2048,768);
  c.lineCap='round';
  for(let i=0;i<2200;i++){
    const y=rng()*768;
    c.fillStyle=rng()>.55?'#fff8df10':'#0f273909';
    c.fillRect(rng()*2048,y,42+255*rng(),1+rng());
  }
  function disk(x,y,r,color) {
    c.fillStyle=color;
    c.beginPath(); c.arc(x,y,r,0,TAU); c.fill();
  }
  const ink = ['#103f4f','#671e30','#112a50'][index];
  const gold = '#ffdf88';
  if(index===1) {
    // Alternating lotus petals on the bowl.
    for(let row=0;row<2;row++) for(let i=0;i<18;i++){
      const x=(i+row*.5)*2048/18;
      c.save(); c.translate(x,row*142);
      c.beginPath(); c.moveTo(0,502);
      c.bezierCurveTo(-92,438,-54,184,0,88);
      c.bezierCurveTo(54,184,92,438,0,502);
      c.fillStyle=row?'#ae3954':'#e67465';
      c.fill();
      c.strokeStyle=gold;c.lineWidth=4; c.stroke();
      c.beginPath();c.moveTo(0,434);c.quadraticCurveTo(-9,260,0,205);c.stroke();
      disk(0,167,8,gold);
      c.restore();
    }
  } else {
    const ly=index===0?322:228;
    const ox=index===0?1086:964;
    c.save(); c.translate(ox,ly); c.scale(index===0?1.36:1.12,.88); c.translate(-ox,-ly);
    disk(ox,ly,66,gold);
    disk(ox,ly,59,index===0?'#ff9761':'#ffe3ab');
    for(let i=0;i<36;i++){
      const a=TAU*i/36;
      c.beginPath();
      c.moveTo(ox+71*Math.cos(a),ly+71*Math.sin(a));
      c.lineTo(ox+(i%2?77:83)*Math.cos(a),ly+(i%2?77:83)*Math.sin(a));
      c.strokeStyle=gold;c.lineWidth=2;c.stroke();
    }
    c.restore();
    for(let layer=0;layer<4;layer++){
      const baseline=ly+56+layer*74;
      const ridge = x=>baseline+52*Math.sin(.016*x+layer*2.1)+21*Math.sin(x*.04+layer)+5*Math.cos(x*.103)+
        (layer?0:31*Math.exp(-((x-ox)*(x-ox))/9850));
      c.beginPath();c.moveTo(0,768);
      for(let x=0;x<=2048;x+=4)c.lineTo(x,ridge(x)+rng()*6);
      c.lineTo(2048,768);c.closePath();
      c.fillStyle=ink;c.globalAlpha=.28+.17*layer;c.fill();
      c.globalAlpha=.78;c.strokeStyle=gold;c.lineWidth=3;c.stroke();c.globalAlpha=1;
      for(let n=0;n<70;n++){
        const x=rng()*2048;
        c.fillStyle=gold;
        c.fillRect(x,ridge(x)+18+42*rng(),6+rng()*24,1.8);
      }
      if(layer===2){
        for(const x of [855,890,923,1139,1160,1182,1216,1245]){
          const h=48+102*rng();
          c.save(); c.translate(x,ridge(x)+28);c.rotate(.13*rng()-.08);
          c.fillStyle=ink;c.fillRect(-3,-h,6,h+5);
          for(let j=0;j<7;j++){
            const w=6+j*4;
            const y=h*(-1+j*.113);
            c.beginPath();c.moveTo(-w,y+6);c.lineTo(0,y-19);c.lineTo(w,y+6);
            c.lineTo(0,y+1);c.fill();
          }
          c.restore();
        }
      }
    }
    c.strokeStyle=ink;c.lineWidth=5;
    for(let i=0;i<3;i++){
      c.save(); c.translate(index===0?925+i*43:1100+i*39,ly-27-i*24); c.rotate(-.28);
      c.beginPath(); c.moveTo(-21,-6);c.quadraticCurveTo(-5,-6,0,7);
      c.quadraticCurveTo(4,-5,16,-8);c.stroke(); c.restore();
    }
  }
  // Irregular crack network, fine enough to fade at lower mip levels.
  const nodes=Array.from({length:22},(_,j)=>Array.from({length:47},(_,i)=>[
    (i-.6+rng()*.62)*46,(j-1+rng()*.74)*42
  ]));
  c.strokeStyle='#17496152';c.lineWidth=1.32;
  c.beginPath();
  for(let j=1;j<nodes.length;j++)for(let i=1;i<nodes[j].length;i++){
    const p=nodes[j][i];
    c.moveTo(...nodes[j-1][i]);c.lineTo(...p);
    if(rng()>.28)c.lineTo(...nodes[j][i-1]);
  }
  c.stroke();
  for (const y of [18,31,690,707,732,...(index===0?[149,157]:[])]) {
    c.fillStyle=ink;c.fillRect(0,y-2,2048,7);
    c.fillStyle=gold;c.fillRect(0,y,2048,3);
  }
  const map=new THREE.CanvasTexture(tile);
  map.flipY=false;
  map.wrapS=THREE.RepeatWrapping;
  return map;
}

// Revolve an outside profile, then roll the lip over into the interior.
const shapes=[
  [[.29,0],[.34,.03],[.35,.1],[.29,.13],[.48,.2],[.66,.35],[.8,.54],[.89,.76],[.92,.95],[.91,1.11],[.86,1.31],[.76,1.51],[.6,1.67],[.41,1.78],[.25,1.86],[.21,1.95],[.21,2.19],[.23,2.27],[.31,2.34],[.32,2.38],[.3,2.41],[.25,2.41],[.23,2.36],[.16,2.23],[.15,1.91],[0,1.8]],
  [[.28,0],[.35,.04],[.35,.1],[.28,.16],[.24,.26],[.24,.36],[.3,.44],[.49,.51],[.75,.63],[.95,.8],[1.08,1.01],[1.16,1.23],[1.19,1.42],[1.24,1.56],[1.26,1.61],[1.24,1.63],[1.2,1.62],[1.13,1.43],[1.09,1.22],[.99,1.01],[.85,.85],[.67,.73],[.47,.65],[.25,.61],[0,.6]],
  [[.44,0],[.5,.04],[.51,.1],[.48,.17],[.43,.27],[.42,.44],[.46,.65],[.55,.92],[.68,1.19],[.79,1.46],[.86,1.68],[.87,1.86],[.82,2.02],[.73,2.14],[.58,2.23],[.37,2.28],[.23,2.32],[.19,2.39],[.19,2.5],[.25,2.54],[.25,2.6],[.21,2.61],[.16,2.6],[.14,2.54],[.13,2.32],[0,2.21]]
];
function form(index) {
  const profile=shapes[index], pos=[],uv=[],faces=[];
  const count=96, top=Math.max(...profile.map(([,h])=>h));
  profile.forEach(([r,h],j)=>{
    for(let k=0;k<=count;k++){
      const u=k/count,a=(u-.5)*TAU;
      const ripple=index===1?Math.pow(h/top,3)*Math.cos(10*a):0;
      const radius=r+.048*ripple;
      pos.push(Math.sin(a)*radius,h+.074*ripple,Math.cos(a)*radius*(index===0?.64:1));
      uv.push(u,1-h/top);
      if(k<count && j<profile.length-1){
        const p=j*(count+1)+k, q=p+count+1;
        faces.push(p,p+1,q,q,p+1,q+1);
      }
    }
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(faces);g.computeVertexNormals();
  return g;
}

const bodyVertex=`
varying vec3 n;
varying vec2 st;
void main(){
  n=mat3(modelMatrix)*normal;
  st=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
const bodyFragment=`
varying vec2 st;
varying vec3 n;
uniform sampler2D paint;
uniform float coating;
uniform float flame;
uniform float clock;
void main(){
  vec3 N=normalize(n);
  vec3 eye=normalize(vec3(0.,5.,14.));
  vec3 base=texture2D(paint,st).rgb;
  float d=max(dot(N,normalize(vec3(-.76,1.,.64))),0.);
  float edge=pow(1.-clamp(dot(N,eye),0.,1.),3.);
  vec3 tint=mix(vec3(.90,.93,.88),vec3(.86,1.03,1.08),coating);
  vec3 c=base*tint*(.69+.43*d);
  vec3 r=reflect(-eye,N);
  float shine=max(dot(r,normalize(vec3(-.85,.89,.38))),0.);
  float bar=exp(-pow(abs(r.x+.62)*9.,2.)-pow(abs(r.y-.36)*1.8,2.))*smoothstep(.1,.65,r.z);
  c+=vec3(.86,1.,1.)*(.42+.31*coating)*(pow(shine,65.)+.68*bar+.1*d*d*d*d);
  float side=max(0.,abs(N.x)-.35);
  c+=vec3(1.,.54,.21)*flame*(side*side*1.52+edge*.63+.13*max(0.,-N.y));
  c+=vec3(.87,.94,1.)*pow(max(0.,dot(r,normalize(vec3(.95,.3,.1)))),55.)*.41;
  c+=vec3(1.,.79,.41)*coating*.22*pow(max(0.,cos(st.y*14.+clock*2.)),25.);
  gl_FragColor=vec4(c,1.);
}
`;

// All still scenery shares a single vertex-coloured geometry.
// Colours here are display values. Light and grain are added in that same space.
const workshopVertex=`
varying vec3 p;
varying vec3 n;
varying vec4 albedo;
attribute vec4 pigment;
void main(){
  p=position; n=normal; albedo=pigment;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
const noise=`
float hash(vec2 q){
  vec3 a=fract(q.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float rough(vec2 q){
  vec2 id=floor(q),f=fract(q);f=f*f*(3.-2.*f);
  return mix(mix(hash(id),hash(id+vec2(1,0)),f.x),
    mix(hash(id+vec2(0,1)),hash(id+vec2(1,1)),f.x),f.y);
}
`;
const workshopFragment=noise+`
varying vec3 p;
varying vec3 n;
varying vec4 albedo;
uniform float flame;
void main(){
  vec3 N=normalize(n);
  float key=max(dot(N,normalize(vec3(-.4,.86,.36))),0.);
  vec3 toFire=vec3(0.,-.3,-.35)-p;
  float bounce=max(dot(N,normalize(toFire)),0.);
  float falloff=1./(1.+.21*dot(toFire,toFire));
  vec2 st=p.xy+vec2(p.z*.36,p.z*.81);
  float type=albedo.w;
  float grain=rough(st*16.)*.11+(hash(st*193.)-.5)*.115+rough(st*4.)*.13;
  if(type>.5&&type<1.5)grain+=.08*sin(st.y*137.+rough(st*6.)*9.);
  vec3 c=albedo.rgb*(.39+.52*key+grain);
  c+=vec3(.03,.017,.032);
  c+=flame*vec3(1.,.41,.12)*falloff*(.19+bounce*.93);
  if(type>1.5){
    float gloss=pow(max(0.,dot(N,normalize(vec3(-.42,.57,.74)))),26.);
    c+=vec3(1.,.87,.55)*(.44*gloss+.18*key);
  }
  if(type>2.5)c=mix(c,albedo.rgb*(.78+flame*.47),.9);
  if(type>3.5)c*=1.-.84*exp(-dot(p.xz,p.xz)*3.1);
  float dim=1.-smoothstep(2.34,6.52,abs(p.x))*.74;
  if(p.z< -1.48 && abs(p.x)>2.86)dim*=.6;
  if(p.y< -1.49){
    dim*=.56;
    dim*=.22+.78*smoothstep(1.1,1.7,length(p.xz));
    dim*=.36+.64*smoothstep(.9,1.68,length(vec2(abs(p.x)-4.,p.z)));
  }
  dim*=1.-smoothstep(.52,3.92,p.y-p.z*.36)*.61;
  float spill=exp(-1.57*abs(abs(p.x)-1.82)-.84*abs(p.z)-.95*abs(p.y+1.24));
  c+=vec3(.52,.145,.029)*flame*spill;
  c=mix(vec3(.044,.029,.056),c,dim);
  gl_FragColor=vec4(c,1.);
}
`;
function batch(material) {
  const xyz=[],norm=[],colors=[];
  function add(g,x,y,z,hex,kind=0,ax=0,ay=0,az=0){
    const flat=g.index?g.toNonIndexed():g;
    flat.rotateX(ax);flat.rotateY(ay);flat.rotateZ(az);flat.translate(x,y,z);
    const {position,normal}=flat.attributes;
    const color=[hex>>16 & 255,hex>>8 & 255,hex & 255].map(i=>i/255);
    for(let i=0;i<position.count;i++){
      xyz.push(position.getX(i),position.getY(i),position.getZ(i));
      norm.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      colors.push(...color,kind);
    }
    if(flat!==g)flat.dispose();
    g.dispose();
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    for(const [name,data,size] of [['position',xyz,3],['normal',norm,3],['pigment',colors,4]]){
      g.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
    }
    return new THREE.Mesh(g,material);
  }
  return {add,finish};
}

function workshop(material) {
  const rng=seedStream(234);
  const {add,finish}=batch(material);
  const pick=list=>list[Math.floor(rng()*list.length)];
  const brick=()=>pick([0x994e3e,0x974838,0x6a332d,0x70312a,0x8e4032,0x703d31,0xb16042]);
  const wood=()=>pick([0x734833,0x854e34,0x63372d,0x71412e,0x985b37]);
  const box=(x,y,z,w,h,d,color,kind=0,...angles)=>add(new THREE.BoxGeometry(w,h,d),x,y,z,color,kind,...angles);
  const disc=(x,y,z,rt,rb,h,color,kind=0,count=64,...angles)=>add(new THREE.CylinderGeometry(rt,rb,h,count),x,y,z,color,kind,...angles);
  function pot(x,y,z,k,color,broad=false) {
    const points=(broad?[[.27,0],[.28,.1],[.48,.28],[.57,.65],[.59,.74],[.54,.74],[.51,.61],[0,.32]]
      :[[.27,0],[.31,.09],[.39,.53],[.36,.7],[.22,.81],[.16,.84],[.16,.93],[.21,.96],[.21,1],[.13,1],[.11,.86],[0,.74]]);
    add(new THREE.LatheGeometry(points.map(([r,h])=>new THREE.Vector2(r*k,h*k)),20),x,y,z,color,2);
    const radius=(broad?.566:.364)*k;
    disc(x,y+(broad?.605:.669)*k,z,radius+.012,radius+.017,.028*k,0xb99660,2,20);
    disc(x,y+.015,z,.38*k,.38*k,.021,0x130e13,0,20);
  }
  // Staggered masonry and timber benches.
  box(0,0,-3.55,22,14,.4,0x170f1d);
  for(let row=0;row<15;row++)for(let col=-11;col<=11;col++){
    box((col+row%2*.5)*.85,row*.37-1.66,-3.27,.83,.352,.24+rng()*.045,
      pick([0x261621,0x30222a,0x472731,0x46262c,0x492928]));
  }
  for(let i=0;i<15;i++)box(0,-1.68,-3+i*.64,21,.32,.622,wood(),1);
  for(const side of [-1,1]){
    for(const x of [3.01,5.18,7.51,9.76]){
      box(x*side,.4,-2.6,.25,9,.29,0x4d2423,1);
      box(x*side,1.58,-2.39,.34,.17,.19,wood(),1);
    }
    for(const y of [-.66,.92,2.41]){
      box(6.25*side,y,-2.34,6.36,.17,1.1,wood(),1);
      box(6.25*side,y-.1,-1.82,6.36,.075,.09,0x371d1b);
      for(const x of [3.65,4.61,5.84,6.95]){
        pot(x*side,y+.09,-2.24,.62+rng()*.37,
          pick([0x2e5459,0x7a4f3c,0x6c4035,0x484550,0x455764]),rng()<.3);
      }
    }
    box(side*3.08,.03,-2.88,.17,5,.26,0x4f302d);
    for(let j=0;j<4;j++)box(side*2.61,-1.3+.32*j,-1.56,1.04,.311,1.91,brick());
  }
  // Tapered brick courses with recessed side faces, chamfered front edges and a keystone.
  function archBrick(a,b,ir,or,z0,z1,color){
    const pts=[],idx=[];
    for(const [z,pad] of [[z0,.012],[z1-.042,.012],[z1,.052]]){
      for(const [r,t] of [[ir+pad,a+pad/ir],[or-pad,a+pad/or],[or-pad,b-pad/or],[ir+pad,b-pad/ir]]){
        pts.push(Math.cos(t)*r,Math.sin(t)*r-.36,z);
      }
    }
    idx.push(8,9,10,8,10,11);
    for(let ring=0;ring<2;ring++)for(let j=0;j<4;j++){
      const p=ring*4+j,q=ring*4+(j+1)%4;
      idx.push(p,q,q+4,p,q+4,p+4);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setIndex(idx);
    const flat=g.toNonIndexed();flat.computeVertexNormals();add(flat,0,0,0,color);
    g.dispose();
  }
  for(let i=0;i<17;i++){
    const d=Math.PI/17;
    const key=i===8;
    archBrick(i*d,(i+1)*d,key?1.96:2.04,key?2.87:2.72,-2.36,-.44+rng()*.063+(key?.12:0),key?0xd5884e:brick());
    archBrick(i*d,(i+1)*d,1.93,2.05,-2.73,-.51,0xa95435);
    archBrick(i*d,(i+1)*d,2.73,3.02,-2.56,-.72,brick());
  }
  for(let i=0;i<2;i++){
    for(let j=0;j<23;j++){
      const d=Math.PI/23;
      archBrick(j*d,(j+1)*d,1.88+i*.44,2.32+i*.44,-3.06,-2.67,0x57292a);
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)box(s*2.49,-.53-i*.348,-.64,1.09,.33,.53,brick());
    box(s*2.5,-.36,-.75,1.2,.13,.87,0xb26543);
    box(s*2.5,-1.42,-.79,1.24,.19,1.07,0x723e34);
  }
  // Rotating stand and firebrick hearth. Warm lines trace the brass inlays.
  disc(0,-1.417,0,1.3,1.06,.21,0x623020);
  disc(0,-1.284,0,1.56,1.33,.074,0xb86a3c);
  disc(0,-1.238,0,1.51,1.56,.066,0x743e2c);
  disc(0,-1.157,0,1.47,1.47,.12,0x281b21);
  disc(0,-1.08,0,1.58,1.49,.063,0xfdb14b,3);
  disc(0,-1.007,0,1.59,1.58,.099,0x502c24);
  disc(0,-.931,0,1.51,1.59,.085,0xbb7147);
  disc(0,-.881,0,1.48,1.51,.042,0x7a3c29,4);
  for(const radius of [.87,.91,1.28,1.39]){
    const ring=new THREE.TorusGeometry(radius,.009,4,64);
    ring.scale(1,.83,1);add(ring,0,-.857,0,0xf5b457,3,Math.PI/2);
  }
  for(let i=0;i<32;i++){
    const a=i*TAU/32;
    box(Math.sin(a)*1.096,-.855,Math.cos(a)*.91,.022,.01,i%4?.077:.19,0xd88b46,3,0,a);
  }
  // Clay pots, brushes, chop wood stacked with sawn ends towards the viewer.
  pot(3.42,-1.52,.03,1.28,0x436e71);
  pot(4.48,-1.52,.24,1.56,0x864334);
  pot(3.79,-1.52,1.02,.67,0x399185,true);
  pot(-3.64,-1.52,-1.12,1.38,0x9a503b);
  pot(-4.72,-1.52,-.73,.87,0x2a7177,true);
  for(let i=0;i<6;i++){
    const theta=-.48+i*.18;
    const l=.53+rng()*.62;
    const stick=(h,r1,r2,len,color)=>disc(4.48-Math.sin(theta)*h,-.04+Math.cos(theta)*h,.24+i*.039-.10,r1,r2,len,color,0,10,0,0,theta);
    stick((l-.13)/2,.033,.026,l+.13,0xc88848);
    stick(l,.045,.04,.14,0xd3a15a);
    stick(l+.19,.009,.082,.26,i%2?0x3f2d25:0xc8a876);
  }
  for(let i=0;i<3;i++)for(let j=0;j<5-i;j++){
    const x= -3.3-i*.19-j*.37, y=-1.34+i*.32, z=.28+rng()*.33;
    disc(x,y,z,.183,.179,1.54,wood(),1,8,1.57);
    disc(x,y,z+.784,.15,.15,.024,0xbc7b46,0,8,1.57);
    disc(x,y,z+.802,.108,.108,.012,0x885234,0,8,1.57);
    disc(x,y,z+.812,.085,.085,.01,0xb87540,0,8,1.57);
  }
  for(let i=0;i<155;i++){
    const a=TAU*(.22+.56*rng()),r=1.74+.44*rng();
    const coal=new THREE.IcosahedronGeometry(.052+rng()*.11);
    add(coal,r*Math.sin(a),-1.415+.14*rng(),r*Math.cos(a),
      pick([0x331c23,0x2a1d20,0x652420,0xde3812,0xff7826]),3,rng(),rng(),rng());
  }
  return finish();
}

// Superimpose two buoyant flame fronts with different rise rates.
const fireFragment=noise+`
varying vec2 st;
uniform float clock;
uniform float flame;
void main(){
  vec2 q=vec2((st.x-.5)*2.,st.y);
  float x=q.x;
  float y=q.y;
  float arch=1.-smoothstep(.79,1.,length(vec2(x,y*.94)));
  float rise=max(0.,y-.07)/(flame*.7+.39);
  float hot=exp(-rise*2.)*arch;
  vec2 at=vec2(x*5.,rise*3.41-clock*1.47);
  float wave=rough(at);
  float a=rough(at*1.86+wave*1.33+vec2(0.,clock*.86));
  float b=rough(at*.68+vec2(8.,clock*.46));
  float tongue=rise+.46*a+.28*wave-.56-.36*b;
  float tail=smoothstep(-.21,.16,-tongue)*arch;
  float mid=smoothstep(-.04,.022,-tongue-.087)*arch;
  float core=smoothstep(-.08,-.024,-tongue-.28)*arch;
  vec3 color=vec3(1.,.18,.011)*hot*.65+vec3(.88,.12,.012)*tail+
    vec3(.98,.29,.005)*mid+vec3(.97,.48,.23)*core;
  gl_FragColor=vec4(color*smoothstep(0.,.084,y),1.);
}
`;
function ears(index,mat){
  const {add,finish}=batch(mat);
  if(index===0)for(const side of [-1,1]){
    const path=new THREE.CatmullRomCurve3([[.205,2.18],[.38,2.24],[.56,2.17],[.55,2.02],[.44,1.91],[.4,1.76]].map(([x,y])=>V(x*side,y,0)));
    add(new THREE.TubeGeometry(path,25,.052,9),0,0,0,0xd39640,2);
    add(new THREE.SphereGeometry(.069,12,9),side*.353,2.24,.004,0xf5c471,2);
  }
  if(index!==1){
    const bands=index===0?[[.31,2.395],[.215,2.176],[.347,.068]]:[[.249,2.581],[.19,2.456],[.497,.068]];
    for(const [r,h] of bands) {
      const band=new THREE.TorusGeometry(r,.018,7,64);
      band.scale(1,index===0?.64:1,1);
      add(band,0,h,0,0xeeb85a,2,Math.PI/2);
    }
  }
  return finish();
}
function embers(){
  const rng=seedStream(7021);
  const amount=76;
  const g=new THREE.BufferGeometry();
  const p=new THREE.BufferAttribute(new Float32Array(amount*3),3);
  g.setAttribute('position',p);
  const material=new THREE.PointsMaterial({size:2.2,color:0xffad45,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
  const sparks=new THREE.Points(g,material);
  sparks.frustumCulled=false;
  const particles=Array.from({length:amount},()=>[rng(),(rng()-.5)*3.7,rng()*.35+.26,rng()]);
  function update(t,heat){
    for(let i=0;i<amount;i++){
      const [delay,x,speed,depth]=particles[i];
      const h=(t*speed+delay)%1;
      p.setXYZ(i,x*(1-.29*h)+Math.sin(9*h+speed*23)*.166,
        -1.3+(2.04+heat)*h,-.44-depth*.66);
    }
    p.needsUpdate=true;
    material.opacity=.55+.33*heat;
  }
  return {sparks,update};
}

export function makeKiln(scene) {
  const flame={value:.6},clock={value:0},coating={value:0};
  const uniforms={flame,clock,coating};
  const mat=new THREE.ShaderMaterial({uniforms,vertexShader:workshopVertex,fragmentShader:workshopFragment});
  const fire=new THREE.Mesh(new THREE.PlaneGeometry(4.34,2.79),new THREE.ShaderMaterial({
    uniforms,vertexShader:bodyVertex,fragmentShader:fireFragment,transparent:true,
    depthWrite:false,blending:THREE.AdditiveBlending
  }));
  fire.position.set(0,-.065,-1.24);
  const ash=embers();
  scene.add(workshop(mat),fire,ash.sparks);
  const pieces=shapes.map((_,i)=>{
    const piece=new THREE.Group();
    piece.name=['抱月瓶','莲口盏','梅瓶'][i];
    piece.position.y=-.86;
    const enamel=new THREE.ShaderMaterial({
      uniforms:{...uniforms,paint:{value:underglaze(i)}},
      vertexShader:bodyVertex,fragmentShader:bodyFragment
    });
    piece.add(new THREE.Mesh(form(i),enamel));
    if(i!==1)piece.add(ears(i,mat));
    scene.add(piece);
    return piece;
  });
  function update({round=1,heat=0,glaze=0,phase='play'},timeSeconds=0){
    clock.value=timeSeconds;
    flame.value=(.51+.057*heat+.043*Math.sin(timeSeconds*6.03)+.029*Math.sin(timeSeconds*10.27))*(phase==='lost'?.58:1);
    coating.value=phase==='won'||phase==='shop'?1:Math.min(1,glaze*.2);
    ash.update(timeSeconds,flame.value);
    pieces.forEach((piece,i)=>{
      piece.visible=i===Math.min(round,3)-1;
      piece.rotation.y=Math.sin(timeSeconds*.63)*.095;
    });
  }
  update({});
  return {update};
}
