import * as THREE from './three.module.min.js';
import {OrbitControls} from './OrbitControls.js';

/* Maquette du projet de terrain de foot à 5 (30 x 18 m), d'après les rendus Casal Sport / Metalu-Plast.
   Repère : x = longueur (-15 à 15), z = largeur (-9 à 9), y = hauteur.
   z positif = côté « avant » (celui de la porte), x négatif = fronton de la porte. */
const HL=15, HW=9;          // demi-longueur, demi-largeur (ligne de clôture)
const PANEL_H=1.17;         // panneaux / poteaux intermédiaires
const NET_H=6;              // hauteur des filets
const GOAL_HW=2, GOAL_H=2, GOAL_D=1;
const DOOR=[7.15,8.65];     // porte PMR sur le fronton x=-15, près de l'angle avant
const C={light:'#74b364',dark:'#58a24b',line:'#f4f6f2',asphalt:0x414244,panel:0x24292a,green:0x0a4a24,white:0xf2f2f2,led:0x1c1c1c};

export const VIEWS={
 ensemble:{p:[-25.9,22.85,28.1],t:[-2.9,-1.1,1.3]},
 gazon:{p:[0,40,0.001],t:[0,0,1.2]},
 structure:{p:[2,4.6,1.5],t:[-15,2.6,-0.5]},
 cadre:{p:[-2,4.6,-1.5],t:[15,2.6,0.5]},
 panneaux:{p:[0,1.5,1],t:[-6,0.7,-9]},
 buts:{p:[-7,1.5,0],t:[-15,1.1,0]},
 eclairage:{p:[-6.5,3.2,-5],t:[0,4.4,9.45]},
 acces:{p:[-19.5,1.7,9.6],t:[-15,1.1,7.9]},
 filets:{p:[2,2.4,4],t:[15,3.6,-1.5]},
 marque:{p:[0.5,1.7,0.5],t:[6,0.7,9]}
};

function stripeTexture(){
 const ppm=68, w=30*ppm, h=18*ppm, cv=document.createElement('canvas');cv.width=2048;cv.height=1228;
 const g=cv.getContext('2d'), sx=cv.width/w, sy=cv.height/h; g.scale(sx,sy);
 // bandes de 2,5 m, bande claire centrée sur la ligne médiane
 for(let x=-15;x<15;x+=0.05){const k=Math.floor((x+1.25)/2.5);g.fillStyle=(((k%2)+2)%2===0)?C.light:C.dark;g.fillRect((x+15)*ppm,0,0.05*ppm+1,h)}
 g.strokeStyle=C.line;g.fillStyle=C.line;const lw=0.08*ppm;g.lineWidth=lw;
 const m=(x)=>(x+15)*ppm, n=(z)=>(z+9)*ppm, ins=0.15;
 g.strokeRect(m(-15+ins),n(-9+ins),(30-2*ins)*ppm,(18-2*ins)*ppm);
 g.beginPath();g.moveTo(m(0),n(-9+ins));g.lineTo(m(0),n(9-ins));g.stroke();
 g.beginPath();g.arc(m(0),n(0),0.13*ppm,0,Math.PI*2);g.fill();
 for(const s of [-1,1]){const x0=s<0?m(-15+ins):m(15-ins-5);g.strokeRect(x0,n(-4.5),5*ppm,9*ppm)}
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function netTexture(col,line,size=64){
 const cv=document.createElement('canvas');cv.width=cv.height=size;const g=cv.getContext('2d');
 g.fillStyle=col;g.fillRect(0,0,size,line);g.fillRect(0,0,line,size);
 const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t;
}

export function init(canvas){
 const r=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
 r.setPixelRatio(Math.min(devicePixelRatio,2));
 r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;
 const sc=new THREE.Scene();
 const cam=new THREE.PerspectiveCamera(34,1,0.1,300);
 sc.add(new THREE.HemisphereLight(0xffffff,0x8a8f88,1.9));
 const sun=new THREE.DirectionalLight(0xffffff,1.5);sun.position.set(-14,22,14);
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const sc2=sun.shadow.camera;sc2.left=-22;sc2.right=22;sc2.top=22;sc2.bottom=-22;sc2.near=1;sc2.far=70;sun.shadow.bias=-0.0004;sun.shadow.radius=3;
 sc.add(sun);
 const aniso=r.capabilities.getMaxAnisotropy();
 const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.9,metalness:0,...o});
 const M_post=mat(C.green,{roughness:.6}), M_panel=mat(C.panel,{roughness:.7}), M_white=mat(C.white,{roughness:.4});
 const add=(m,shadow=true)=>{m.castShadow=shadow;m.receiveShadow=true;sc.add(m);return m};
 const box=(w,h,d,m,x,y,z,shadow=true)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);return add(b,shadow)};
 const rod=(a,b,rad,m)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),len=A.distanceTo(B);
  const c=new THREE.Mesh(new THREE.CylinderGeometry(rad,rad,len,10),m);c.position.copy(A).add(B).multiplyScalar(.5);
  c.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A).normalize());return add(c)};

 // --- sol : enrobé, bandes vertes devant les frontons, gazon
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(37,22.4),mat(C.asphalt,{roughness:1}));ground.rotation.x=-Math.PI/2;add(ground,false);
 for(const s of [-1,1]){const a=new THREE.Mesh(new THREE.PlaneGeometry(1.5,19.2),mat(C.light,{roughness:1}));a.rotation.x=-Math.PI/2;a.position.set(s*(HL+.75),.004,0);add(a,false)}
 const tt=stripeTexture();tt.anisotropy=aniso;
 const turf=new THREE.Mesh(new THREE.PlaneGeometry(30,18),new THREE.MeshStandardMaterial({map:tt,roughness:1}));turf.rotation.x=-Math.PI/2;turf.position.y=.008;add(turf,false);

 // --- filets (maille 120 x 120 mm, vert foncé) et filets de but (blancs)
 const NT=netTexture('#143f24',6);NT.anisotropy=aniso;
 const GT=netTexture('#ffffff',5);GT.anisotropy=aniso;
 const netMat=(tex,rx,ry,op=1)=>{const t=tex.clone();t.needsUpdate=true;t.repeat.set(rx,ry);
  return new THREE.MeshStandardMaterial({map:t,transparent:true,opacity:op,alphaTest:.02,side:THREE.DoubleSide,depthWrite:false,roughness:1})};
 // plan de filet vertical : de (x1,z1) à (x2,z2), de y0 à y1
 const net=(x1,z1,x2,z2,y0,y1,tex=NT,cell=.19,op=1)=>{const len=Math.hypot(x2-x1,z2-z1),h=y1-y0;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(len,h),netMat(tex,len/cell,h/cell,op));
  m.position.set((x1+x2)/2,(y0+y1)/2,(z1+z2)/2);m.rotation.y=-Math.atan2(z2-z1,x2-x1);m.renderOrder=2;return add(m,false)};

 // --- palissades (côtés longs)
 for(const z of [-HW,HW]){
  box(30,PANEL_H,.06,M_panel,0,PANEL_H/2,z);
  box(30,.05,.08,M_post,0,PANEL_H,z);                       // lisse haute
  net(-HL,z,HL,z,PANEL_H,NET_H);
  box(30,.04,.04,M_post,0,NET_H,z,false);                    // câble haut
  for(let x=-12;x<=12;x+=3){ if(x%6) box(.08,PANEL_H+.04,.08,M_post,x,(PANEL_H+.04)/2,z+Math.sign(z)*.05)}
  for(const x of [-13.5,13.5]) box(.08,PANEL_H+.04,.08,M_post,x,(PANEL_H+.04)/2,z+Math.sign(z)*.05);
  for(const x of [-12,-6,0,6,12]) box(.08,NET_H,.08,M_post,x,NET_H/2,z+Math.sign(z)*.05);
 }

 // --- emplacement partenaire « Votre marque ici » sur la palissade avant (x 4,5 à 7,5)
 let setSign=()=>{};
 {const cv=document.createElement('canvas');cv.width=1024;cv.height=400;const g=cv.getContext('2d');let sTxt='',sImg=null;
  const fit=(txt,max,w)=>{let f=max;do{g.font=`700 ${f}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`;f-=4}while(g.measureText(txt).width>w&&f>30);};
  const paint=()=>{g.setLineDash([]);g.textAlign='center';g.textBaseline='middle';
   if(sImg){g.fillStyle='#ffffff';g.fillRect(0,0,1024,400);const k=Math.min(940/sImg.width,330/sImg.height);const w=sImg.width*k,h=sImg.height*k;g.drawImage(sImg,512-w/2,200-h/2,w,h);return}
   if(sTxt){g.fillStyle='#432666';g.fillRect(0,0,1024,400);g.fillStyle='#ffffff';fit(sTxt,190,920);g.fillText(sTxt,512,208);return}
   g.fillStyle='#432666';g.fillRect(0,0,1024,400);g.strokeStyle='#d9c8f5';g.lineWidth=14;g.setLineDash([36,22]);g.strokeRect(22,22,980,356);g.setLineDash([]);
   g.fillStyle='#ffffff';g.font='700 118px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';g.fillText('VOTRE MARQUE ICI',512,205)};
  paint();const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;
  const redraw=()=>{paint();t.needsUpdate=true;setTimeout(()=>draw&&draw(),0)};
  if(document.fonts)document.fonts.load('700 118px "Barlow Condensed"').then(redraw).catch(()=>{});
  setSign=(txt,src)=>{sTxt=(txt||'').trim();if(!src){sImg=null;redraw();return}const im=new Image();im.onload=()=>{sImg=im;redraw()};im.src=src};
  for(const side of [-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(2.9,1.05),new THREE.MeshStandardMaterial({map:t,roughness:.6}));
   m.position.set(6,.6,HW+side*.036);m.rotation.y=side>0?0:Math.PI;add(m,false)}}
 // --- frontons (bouts) avec but intégré et porte
 for(const s of [-1,1]){const x=s*HL, xo=x+s*.05;
  const seg=(z1,z2)=>box(.06,PANEL_H,z2-z1,M_panel,x,PANEL_H/2,(z1+z2)/2);
  const rail=(z1,z2,y)=>box(.08,.05,z2-z1,M_post,x,y,(z1+z2)/2);
  if(s<0){seg(-HW,-GOAL_HW);seg(GOAL_HW,DOOR[0]);seg(DOOR[1],HW);rail(-HW,-GOAL_HW,PANEL_H);rail(GOAL_HW,DOOR[0],PANEL_H);rail(DOOR[1],HW,PANEL_H)}
  else{seg(-HW,-GOAL_HW);seg(GOAL_HW,HW);rail(-HW,-GOAL_HW,PANEL_H);rail(GOAL_HW,HW,PANEL_H)}
  net(x,-HW,x,-GOAL_HW,PANEL_H,NET_H);
  net(x,-GOAL_HW,x,GOAL_HW,GOAL_H,NET_H);
  if(s<0){net(x,GOAL_HW,x,DOOR[0],PANEL_H,NET_H);net(x,DOOR[0],x,DOOR[1],2.02,NET_H);net(x,DOOR[1],x,HW,PANEL_H,NET_H)}
  else net(x,GOAL_HW,x,HW,PANEL_H,NET_H);
  box(.04,.04,18,M_post,x,NET_H,0,false);
  for(const z of [-6.75,-4.5,4.5,6.75]) if(!(s<0&&z===6.75)) box(.08,PANEL_H+.04,.08,M_post,xo,(PANEL_H+.04)/2,z);
  for(const z of [-GOAL_HW-.1,GOAL_HW+.1]) box(.08,NET_H,.08,M_post,xo,NET_H/2,z);
  rail(-GOAL_HW,GOAL_HW,GOAL_H+.03);
 }
 // poteaux d'angle (haubanage 6,30 m) + jambes de force dans les deux plans
 for(const sx of [-1,1])for(const sz of [-1,1]){const x=sx*HL,z=sz*HW;
  box(.1,6.3,.1,M_post,x,3.15,z);
  rod([x,5.7,z],[x-sx*2.6,PANEL_H+.05,z],.03,M_post);
  rod([x,5.7,z],[x,PANEL_H+.05,z-sz*2.6],.03,M_post);
 }
 // --- porte PMR (bas plein, haut en treillis soudé)
 {const x=-HL,z0=DOOR[0],z1=DOOR[1],zc=(z0+z1)/2,w=z1-z0;
  box(.07,2,.07,M_post,x,1,z0);box(.07,2,.07,M_post,x,1,z1);box(.07,.07,w,M_post,x,2,zc);
  box(.05,PANEL_H,w-.1,M_panel,x,PANEL_H/2,zc);box(.07,.05,w,M_post,x,PANEL_H,zc);
  net(x-.01,z0,x-.01,z1,PANEL_H,2,netTexture('#0b4a22',10),.1);
  box(.06,.14,.1,mat(0x111111),x-.05,1.05,z1-.15);}

 // --- buts 4 x 2 m intégrés aux frontons, cage vers l'extérieur
 for(const s of [-1,1]){const x=s*HL, xb=x+s*GOAL_D, R=.04;
  for(const z of [-GOAL_HW,GOAL_HW]){
   rod([x,0,z],[x,GOAL_H,z],R,M_white);                         // montants
   rod([x,GOAL_H,z],[xb-s*.25,GOAL_H,z],.028,M_white);          // arceau haut
   const arc=new THREE.Mesh(new THREE.TorusGeometry(.25,.028,8,16,Math.PI/2),M_white);
   arc.position.set(xb-s*.25,GOAL_H-.25,z);arc.rotation.y=s<0?Math.PI:0;add(arc);
   rod([xb,GOAL_H-.25,z],[xb,0,z],.028,M_white);
   rod([x,.03,z],[xb,.03,z],.02,M_white);
  }
  rod([x,GOAL_H,-GOAL_HW],[x,GOAL_H,GOAL_HW],R,M_white);
  rod([xb,.03,-GOAL_HW],[xb,.03,GOAL_HW],.02,M_white);
  rod([xb,GOAL_H-.25,-GOAL_HW],[xb,GOAL_H-.25,GOAL_HW],.02,M_white);
  net(xb,-GOAL_HW,xb,GOAL_HW,0,GOAL_H-.1,GT,.1,.8);
  net(x,-GOAL_HW,xb,-GOAL_HW,0,GOAL_H,GT,.1,.8);net(x,GOAL_HW,xb,GOAL_HW,0,GOAL_H,GT,.1,.8);
  const top=new THREE.Mesh(new THREE.PlaneGeometry(GOAL_D,4),netMat(GT,GOAL_D/.1,4/.1,.8));top.rotation.x=-Math.PI/2;top.position.set((x+xb)/2,GOAL_H,0);add(top,false);
  // voile blanc léger pour l'effet « filet de but »
  const veil=new THREE.Mesh(new THREE.BoxGeometry(GOAL_D,GOAL_H,4),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.32,depthWrite:false}));
  veil.position.set((x+xb)/2,GOAL_H/2,0);veil.renderOrder=1;sc.add(veil);
 }

 // --- 6 mâts LED de 6,30 m, à l'extérieur des palissades
 const M_led=mat(C.led,{roughness:.5}), M_lens=new THREE.MeshStandardMaterial({color:0xdfe6ea,emissive:0x8a8f92,roughness:.3});
 for(const sz of [-1,1])for(const x of [-12,0,12]){const z=sz*(HW+.35), zi=sz*(HW-.4);
  box(.12,6.3,.12,M_post,x,3.15,z);                            // mât derrière la palissade
  box(.08,.08,Math.abs(z-zi)+.06,M_post,x,6.3,(z+zi)/2);       // potence au-dessus du filet
  box(1.15,.08,.08,M_post,x,6.34,zi);                           // traverse des 2 projecteurs
  for(const d of [-.4,.4]){const g=new THREE.Group();g.position.set(x+d,6.2,zi);
   const h=new THREE.Mesh(new THREE.BoxGeometry(.62,.11,.46),M_led);h.castShadow=true;g.add(h);
   const l=new THREE.Mesh(new THREE.PlaneGeometry(.55,.38),M_lens);l.rotation.x=Math.PI/2;l.position.y=-.057;g.add(l);
   g.rotation.x=sz*.55;g.rotation.z=d>0?-.12:.12;sc.add(g)}
 }

 // --- caméra, navigation libre, animations
 cam.position.set(...VIEWS.ensemble.p);
 // molette : laisse défiler la page, zoom seulement avec Ctrl (ou pincement / boutons)
 canvas.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey){e.stopImmediatePropagation()}else e.preventDefault()},{capture:true,passive:false});
 const ctl=new OrbitControls(cam,canvas);
 ctl.target.set(...VIEWS.ensemble.t);ctl.enableDamping=false;ctl.minDistance=3;ctl.maxDistance=60;ctl.maxPolarAngle=Math.PI/2-.04;ctl.screenSpacePanning=false;ctl.zoomSpeed=.8;ctl.rotateSpeed=.7;
 const clampT=()=>{const t=ctl.target;t.x=Math.max(-20,Math.min(20,t.x));t.z=Math.max(-14,Math.min(14,t.z));t.y=Math.max(0,Math.min(7,t.y))};
 const subs=[];const draw=()=>{r.render(sc,cam);for(const f of subs)f()};
 let anim=null,raf=0;
 ctl.addEventListener('start',()=>{anim=null;if(raf){cancelAnimationFrame(raf);raf=0}});
 ctl.addEventListener('change',()=>{clampT();draw()});
 const size=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();draw()};
 new ResizeObserver(size).observe(canvas);ctl.update();size();
 const ease=t=>.5-.5*Math.cos(Math.PI*t);            // accélération et freinage doux, vitesse régulière
 const sph=(p,t)=>{const d=p.clone().sub(t);const r=d.length();return {r,phi:Math.acos(Math.min(1,Math.max(-1,d.y/r))),th:Math.atan2(d.x,d.z)}};
 const tick=now=>{const a=anim;if(!a){raf=0;return}const k=Math.min(1,(now-a.t0)/a.dur),e=ease(k);
  ctl.target.lerpVectors(a.q0,a.q1,e);
  const r=a.s0.r+(a.s1.r-a.s0.r)*e, phi=a.s0.phi+(a.s1.phi-a.s0.phi)*e, th=a.s0.th+a.dth*e;
  cam.position.set(ctl.target.x+r*Math.sin(phi)*Math.sin(th),ctl.target.y+r*Math.cos(phi),ctl.target.z+r*Math.sin(phi)*Math.cos(th));
  cam.lookAt(ctl.target);draw();
  if(k<1)raf=requestAnimationFrame(tick);else{raf=0;anim=null;ctl.update()}};
 const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const zoom=f=>{const d=cam.position.clone().sub(ctl.target);const L=Math.max(ctl.minDistance,Math.min(ctl.maxDistance,d.length()*f));cam.position.copy(ctl.target).add(d.setLength(L));ctl.update()};
 return {
  fly(key){const v=VIEWS[key]||VIEWS.ensemble;const p1=new THREE.Vector3(...v.p),q1=new THREE.Vector3(...v.t);
   if(reduce){cam.position.copy(p1);ctl.target.copy(q1);ctl.update();return}
   const s0=sph(cam.position,ctl.target),s1=sph(p1,q1);let dth=s1.th-s0.th;dth=Math.atan2(Math.sin(dth),Math.cos(dth));
   const d=cam.position.distanceTo(p1)+ctl.target.distanceTo(q1);anim={q0:ctl.target.clone(),q1,s0,s1,dth,t0:performance.now(),dur:Math.min(2200,900+d*30)};
   if(!raf)raf=requestAnimationFrame(tick)},
  zoomIn(){zoom(.8)},zoomOut(){zoom(1.25)},draw,
  onDraw(f){subs.push(f)},
  project(x,y,z){const v=new THREE.Vector3(x,y,z).project(cam);return {x:(v.x+1)/2*canvas.clientWidth,y:(1-v.y)/2*canvas.clientHeight,ok:v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05}},
  set(p,t){cam.position.set(...p);ctl.target.set(...t);ctl.update()},
  setFov(f){cam.fov=f;cam.updateProjectionMatrix();draw()},
  setSign(txt,src){setSign(txt,src)}
 };
}
