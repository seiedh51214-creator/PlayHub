import * as T from "https://esm.sh/three@0.170.0";
import {OrbitControls} from "https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js";
const cache=new WeakMap(), chessSelection=new WeakMap(), chessSequence=new WeakMap(), C={red:0xef476f,yellow:0xffd166,green:0x06d6a0,blue:0x4387f5,wild:0x8d79ff};
function mat(c,m=.25){return new T.MeshStandardMaterial({color:c,metalness:m,roughness:.32});}
function piece(t,w){const g=new T.Group(),a=mat(w?0xf3f4ff:0x202b48,.4),b=mat(w?0x9da9c6:0x7785a7,.65);const add=(geo,ma,y)=>{const o=new T.Mesh(geo,ma);o.position.y=y;o.castShadow=true;g.add(o);};add(new T.CylinderGeometry(.25,.32,.12,28),b,.08);add(new T.CylinderGeometry(.17,.23,.22,24),a,.23);if(t==="p")add(new T.SphereGeometry(.17,20,14),b,.46);else{add(new T.CylinderGeometry(.12,.23,.4,24),a,.5);add(new T.SphereGeometry(t==="q"?.22:.16,20,14),b,.78);if(t==="k"){add(new T.BoxGeometry(.08,.28,.08),b,1.04);add(new T.BoxGeometry(.25,.08,.08),b,1.04);}if(t==="r")add(new T.CylinderGeometry(.27,.27,.12,8),b,.78);if(t==="b")add(new T.ConeGeometry(.1,.2,16),a,.98);if(t==="n"){const h=new T.Mesh(new T.SphereGeometry(.19,18,12),a);h.position.set(.1,.7,.04);h.scale.set(.8,1.3,1.2);g.add(h);}}return g;}
function startLoop(x){
  if(x.running)return;
  x.running=true;
  const loop=()=>{
    if(!x.running)return;
    x.frame=requestAnimationFrame(loop);
    x.controls.update();
    x.renderer.render(x.scene,x.cam);
  };
  loop();
}
function init(root){
  const cached=cache.get(root);
  if(cached){
    root.replaceChildren();
    root.classList.add("ph3d-stage");
    root.append(cached.renderer.domElement);
    cached.resize();
    startLoop(cached);
    return cached;
  }
  root.replaceChildren();
  root.classList.add("ph3d-stage");
  const scene=new T.Scene();
  scene.background=new T.Color(0x111a30);
  const cam=new T.PerspectiveCamera(42,1,.1,80);
  cam.position.set(7,9,9);
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
  renderer.shadowMap.enabled=true;
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.domElement.className="ph3d-canvas";
  root.append(renderer.domElement);
  const controls=new OrbitControls(cam,renderer.domElement);
  controls.enableDamping=true;
  controls.minDistance=5;
  controls.maxDistance=18;
  controls.maxPolarAngle=Math.PI*.49;
  scene.add(new T.HemisphereLight(0xdbe8ff,0x33294f,2));
  const light=new T.DirectionalLight(0xffffff,3);
  light.position.set(4,9,5);
  light.castShadow=true;
  scene.add(light);
  const glow=new T.PointLight(0x987bff,22,18);
  glow.position.set(-4,4,-3);
  scene.add(glow);
  const group=new T.Group();
  scene.add(group);
  const floor=new T.Mesh(new T.CircleGeometry(10,48),mat(0x1b2943));
  floor.rotation.x=-Math.PI/2;
  floor.position.y=-.3;
  scene.add(floor);
  const resize=()=>{
    const w=Math.max(1,root.clientWidth),h=Math.max(280,Math.min(560,w*.82));
    renderer.setSize(w,h,false);
    cam.aspect=w/h;
    cam.updateProjectionMatrix();
    root.style.height=h+"px";
  };
  const obs=new ResizeObserver(resize);
  obs.observe(root);
  const x={scene,group,cam,controls,renderer,obs,resize,frame:0,running:false};
  cache.set(root,x);
  resize();
  startLoop(x);
  return x;
}
function deactivate(){
  const root=document.getElementById("gameBoard");
  if(!root)return;
  const x=cache.get(root);
  if(x?.running){
    x.running=false;
    cancelAnimationFrame(x.frame);
  }
  root.replaceChildren();
  root.classList.remove("ph3d-stage");
  root.style.removeProperty("height");
}
function reset(g){while(g.children.length){const o=g.children.pop();o.traverse?.(v=>{v.geometry?.dispose?.();if(v.material){const dispose=m=>{m.map?.dispose?.();m.dispose?.();};if(Array.isArray(v.material))v.material.forEach(dispose);else dispose(v.material);}});}}
function chess(root,state,userId,send){const x=init(root),g=x.group;reset(g);if(chessSequence.get(root)!==state.seq){chessSelection.delete(root);chessSequence.set(root,state.seq);}const legal=Array.isArray(state.legalMoves)?state.legalMoves:[];let selected=chessSelection.get(root)||null;g.rotation.y=(state.players||[])[1]===userId?Math.PI:0;if(selected&&!legal.some(m=>m.from===selected))selected=null;const base=new T.Mesh(new T.BoxGeometry(8.25,.3,8.25),mat(0x6b7ba0,.5));base.position.y=-.1;g.add(base);const squares=new Map();for(let r=0;r<8;r++)for(let c=0;c<8;c++){const name=String.fromCharCode(97+c)+(8-r),q=new T.Mesh(new T.BoxGeometry(.99,.1,.99),mat((r+c)%2?0x53678e:0xdce5f7));q.position.set(c-3.5,.1,r-3.5);q.receiveShadow=true;q.userData.square=name;squares.set(name,q);g.add(q);}const targets=new Set(selected?legal.filter(m=>m.from===selected).map(m=>m.to):[]);for(const sq of targets){const q=squares.get(sq);if(!q)continue;const marker=new T.Mesh(new T.CylinderGeometry(.19,.19,.035,24),new T.MeshBasicMaterial({color:0x38d6ae,transparent:true,opacity:.9}));marker.position.set(q.position.x,.19,q.position.z);marker.userData.square=sq;g.add(marker);}String(state.fen||"").split(" ")[0].split("/").forEach((line,r)=>{let c=0;for(const ch of line){if(/[1-8]/.test(ch)){c+=+ch;continue;}const q=piece(ch.toLowerCase(),ch===ch.toUpperCase());q.position.set(c-3.5,.16,r-3.5);g.add(q);c++;}});const ray=new T.Raycaster(),pt=new T.Vector2();x.renderer.domElement.onclick=e=>{if(state.currentPlayer!==userId||state.winner)return;const b=x.renderer.domElement.getBoundingClientRect();pt.set((e.clientX-b.left)/b.width*2-1,-((e.clientY-b.top)/b.height)*2+1);ray.setFromCamera(pt,x.cam);const hit=ray.intersectObjects(g.children,true).find(h=>h.object.userData.square);if(!hit)return;const sq=hit.object.userData.square;if(selected&&targets.has(sq)){const m=legal.find(v=>v.from===selected&&v.to===sq);if(!m)return;let promotion=m.promotion;if(promotion){const value=String(window.prompt("ترفیع پیاده: q / r / b / n","q")||"q").toLowerCase();promotion=["q","r","b","n"].includes(value)?value:"q";}chessSelection.delete(root);send({type:"move",move:{from:m.from,to:m.to,...(promotion?{promotion}:{})}});return;}selected=legal.some(v=>v.from===sq)?sq:null;chessSelection.set(root,selected);chess(root,state,userId,send);};}
function labelPlane(g,text,x,y,z,rotation=0){const canvas=document.createElement("canvas");canvas.width=256;canvas.height=256;const ctx=canvas.getContext("2d");ctx.clearRect(0,0,256,256);ctx.fillStyle="#fff";ctx.font="bold 150px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.shadowColor="#111a30";ctx.shadowBlur=14;ctx.fillText(String(text).slice(0,7),128,128);const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;const mesh=new T.Mesh(new T.PlaneGeometry(.86,.86),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide}));mesh.position.set(x,y,z);mesh.rotation.x=-Math.PI/2;mesh.rotation.z=rotation;g.add(mesh);}
function card(g,x,z,color,index=null,text=""){const group=new T.Group();group.position.set(x,.31,z);const body=new T.Mesh(new T.BoxGeometry(1.05,.12,1.55),mat(C[color]||C.wild,.25));body.castShadow=true;group.add(body);const rim=new T.Mesh(new T.BoxGeometry(.94,.025,1.42),new T.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.88}));rim.position.y=.075;if(index!==null)rim.userData.cardIndex=index;group.add(rim);if(index!==null)group.userData.cardIndex=index;labelPlane(group,text,0,.09,0);g.add(group);}
function uno(root,s,userId,send){
  const x=init(root),g=x.group;
  reset(g);
  root.querySelector(".ph3d-controls")?.remove();
  g.rotation.y=0;
  const table=new T.Mesh(new T.CylinderGeometry(5,5,.3,56),mat(0x17465a,.4));
  table.position.y=-.1;g.add(table);
  const rim=new T.Mesh(new T.TorusGeometry(4.85,.1,12,80),mat(0x9b82ff,.65));
  rim.rotation.x=Math.PI/2;rim.position.y=.08;g.add(rim);
  const top=s.topCard||{},names={skip:"⛔",reverse:"↻",draw2:"+۲",wild:"★",wild4:"+۴"};
  card(g,-1,0,top.color,null,names[top.type]||top.type||"");
  card(g,1,0,"wild",null,"UNO");
  const hand=s.hand||[];
  hand.forEach((c,i)=>card(g,(i-(hand.length-1)/2)*.72,2.1,c.color,i,names[c.type]||c.type||"?"));
  const controls=document.createElement("div");
  controls.className="ph3d-controls";
  const info=document.createElement("div");
  info.className="ph3d-info";
  info.textContent=s.winner?(s.winner===userId?"بردی! 🎉":"بازی تمام شد"):(s.currentPlayer===userId?"نوبت توست":"در انتظار حرکت حریف...");
  controls.append(info);
  const legal=Array.isArray(s.legalMoves)?s.legalMoves:[];
  const labels={draw:"کشیدن کارت",pass:"رد نوبت",accept:"پذیرفتن جریمه",challenge:"چالش +۴",callUno:"اعلام UNO",catchUno:"گرفتن UNO"};
  const chooseColor=()=>{const value=String(window.prompt("رنگ کارت را انتخاب کن: قرمز، زرد، سبز یا آبی","قرمز")||"").trim().toLowerCase();return ({red:"red",yellow:"yellow",green:"green",blue:"blue","قرمز":"red","زرد":"yellow","سبز":"green","آبی":"blue"})[value]||null;};
  legal.filter(m=>m.type!=="play").forEach(move=>{
    const button=document.createElement("button");
    button.type="button";
    button.className="button secondary game-action";
    button.textContent=move.type==="stack"?"ادامه زنجیره جریمه":(labels[move.type]||move.type);
    button.disabled=!!s.winner;
    button.addEventListener("click",()=>{
      if(move.type==="stack"){
        const c=hand[move.index];
        const color=c?.type==="wild4"?chooseColor():null;
        if(c?.type==="wild4"&&!color)return;
        send({type:"stack",index:move.index,...(color?{color}:{})});
      }else send({type:move.type});
    });
    controls.append(button);
  });
  if(!legal.length&&!s.winner){
    const waiting=document.createElement("span");
    waiting.className="game-muted";
    waiting.textContent="در انتظار نوبت بعدی...";
    controls.append(waiting);
  }
  root.append(controls);
  const ray=new T.Raycaster(),pt=new T.Vector2();
  x.renderer.domElement.onclick=e=>{
    if(s.currentPlayer!==userId||s.winner)return;
    const b=x.renderer.domElement.getBoundingClientRect();
    pt.set((e.clientX-b.left)/b.width*2-1,-((e.clientY-b.top)/b.height)*2+1);
    ray.setFromCamera(pt,x.cam);
    const hit=ray.intersectObjects(g.children,true).find(h=>h.object.userData.cardIndex!==undefined);
    if(!hit)return;
    const index=hit.object.userData.cardIndex;
    if(!legal.some(m=>m.type==="play"&&m.index===index))return;
    const c=hand[index];
    const color=(c.type==="wild"||c.type==="wild4")?chooseColor():null;
    if((c.type==="wild"||c.type==="wild4")&&!color)return;
    send({type:"play",index,...(color?{color}:{})});
  };
}
window.PlayHub3D={deactivate,render(state,userId,send){const root=document.getElementById("gameBoard");if(!root)return false;try{if(state.gameType==="chess")chess(root,state,userId,send);else if(state.gameType==="uno")uno(root,state,userId,send);else return false;return true;}catch(error){console.warn("PlayHub 3D render failed",error);return false;}}};
