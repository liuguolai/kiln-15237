import * as THREE from 'three';
import {createState,transition} from './state.mjs';
const el=document.querySelector('canvas'),status=document.querySelector('output');
const renderer=new THREE.WebGLRenderer({canvas:el,antialias:true});
const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-5,5,2.5,-2.5,.1,60);
camera.position.set(0,5,14);
camera.lookAt(0,0,0);
const panel=new THREE.Mesh(new THREE.BoxGeometry(12,6,.5),new THREE.MeshStandardMaterial({color:0x432e24}));
panel.position.z=-.4;
scene.add(panel,new THREE.HemisphereLight(0xffebcb,0xa88855,2.4));
const light=new THREE.DirectionalLight(0xffe4bd,2);
light.position.set(-4,5,8); scene.add(light);
const slots=Array.from({length:5},(_,i)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(1.58,2.36,.09),new THREE.MeshStandardMaterial({color:0x62503b}));
  mesh.position.x=(i-2)*1.8;mesh.userData.slot=i;
  scene.add(mesh);return mesh;
});
const ray=new THREE.Raycaster();
const draw=()=>renderer.render(scene,camera);
const input=slot=>{
  slots.forEach((m,i)=>m.material.color.set(i===slot?0x32ac98:0x62503b));
  status.textContent='已选牌位 '+(slot+1)+' · 请由学员接入实体编号与状态转换';
  draw();
};
el.addEventListener('click',event=>{
  const box=el.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((event.clientX-box.left)/box.width*2-1,1-(event.clientY-box.top)/box.height*2),camera);
  const hit=ray.intersectObjects(slots,false)[0];
  if(hit)input(hit.object.userData.slot);
});
addEventListener('keydown',e=>{if(/^[1-5]$/.test(e.key))input(Number(e.key)-1)});
new ResizeObserver(()=>{
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(el.clientWidth,el.clientHeight,false);draw();
}).observe(el);
const spec=await fetch('../assets/data.json').then(r=>r.json());
const state=createState(7,spec);
status.textContent='Three.js r'+THREE.REVISION+' · '+Object.keys(spec.cards).length+' 种牌 · 种子 '+state.seed;
export {scene,camera,renderer,transition};
