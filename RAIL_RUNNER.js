/* RAIL RUNNER game — alag JS file.
   index.html ke saath use hota hai: RailGame.open()
   Rules (Spin / Chirp ki tarah): ek user din mai sirf 5 match khel sakta hai (IST ke hisaab se din).
          Match mai jitne coin 🪙 jama kiye, utne points (1 coin = 1 point) account (currentAccount.points) mai jaate hain.
   Match start aur points save dono server (Supabase) karta hai: rail_start / rail_finish
   (SQL file: rail_runner_supabase.sql — Supabase SQL Editor mai ek baar run karni hai). */
(function () {
  var THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
  var DAILY_LIMIT = 5;
  var CSS = "#rrRoot{position:fixed;inset:0;z-index:60;display:none;background:#12182b;overflow:hidden;font-family:system-ui,sans-serif;touch-action:none;-webkit-user-select:none;user-select:none;color:#fff}\n#rrRoot canvas{display:block;width:100%;height:100%}\n#rrHud{position:fixed;top:0;left:0;right:0;padding:calc(env(safe-area-inset-top,0px) + 10px) 14px 0;display:flex;justify-content:space-between;color:#fff;font-weight:800;font-size:24px;text-shadow:0 2px 0 #0008;pointer-events:none}\n#rrOv{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;background:linear-gradient(#000b,#0002 32%,#0002 52%,#000c);color:#fff;text-align:center;padding:calc(env(safe-area-inset-top,0px) + 120px) 20px calc(env(safe-area-inset-bottom,0px) + 34px)}\n#rrVg{position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,#0000 52%,#0008 100%)}\n#rrOv h1{font-size:46px;margin:0;color:#ffd23f;text-shadow:0 4px 18px #000a}\n#rrOv p{margin:4px 0 12px;opacity:.9;line-height:1.5}\n#rrNote{min-height:20px;margin:0 0 12px;font-size:14px;color:#ffd9a0}\n#rrOv button{font-size:22px;font-weight:800;padding:12px 36px;border:0;border-radius:14px;background:#ffd23f;color:#222}\n#rrOv button:disabled{filter:grayscale(.8) brightness(.7)}\n#rrBar{position:fixed;z-index:5;left:10px;right:10px;top:calc(env(safe-area-inset-top,0px) + 48px);display:grid;grid-template-columns:auto 1fr 1fr;gap:8px;align-items:stretch}\n#rrBar button{padding:0 12px;border:1px solid rgba(233,199,122,.4);border-radius:12px;background:#0007;color:#e9e3d0;font:700 13px system-ui,sans-serif}\n#rrBar .rrc{padding:6px;text-align:center;border:1px solid rgba(233,199,122,.4);border-radius:12px;background:#0007}\n#rrBar .rrc small{display:block;font:700 9px system-ui,sans-serif;letter-spacing:1.5px;color:#aab3c7}\n#rrBar .rrc b{display:block;margin-top:3px;font:800 20px system-ui,sans-serif;color:#f8e5b1;line-height:1}";
  var HTML = "<div id=\"rrVg\"></div>\n<div id=\"rrHud\"><span id=\"rrSc\">0 m</span><span id=\"rrMu\" style=\"pointer-events:auto;font-size:26px\">🔊</span><span id=\"rrCo\">🪙 0</span></div>\n<div id=\"rrOv\"><div><h1>Rail Runner</h1></div><div><p id=\"rrMsg\"></p><div id=\"rrNote\"></div><button id=\"rrGo\" type=\"button\">Play</button></div></div>\n<div id=\"rrBar\"><button id=\"rrBack\" type=\"button\">← BACK</button><div class=\"rrc\"><small>POINTS</small><b id=\"rrPts\">0</b></div><div class=\"rrc\"><small>MATCHES LEFT</small><b id=\"rrLeft\">5</b></div></div>";
  var INTRO = "Swipe ← → lane badlo<br>↑ jump · ↓ roll<br>Keyboard: arrow keys<br>1 coin 🪙 = 1 point";
  var api = null, loading = false;

  function loadThree(cb, fail) {
    if (window.THREE) return cb();
    var sc = document.createElement("script");
    sc.src = THREE_URL;
    sc.onload = cb;
    sc.onerror = function () { sc.remove(); fail(); };
    document.body.appendChild(sc);
  }

  function boot() {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    var root = document.createElement("div"); root.id = "rrRoot"; root.innerHTML = HTML; document.body.appendChild(root);
    var active = false, looping = false, busy = false, saving = false, left = DAILY_LIMIT, prevOverflow = "";
    var $ = function (id) { return document.getElementById(id); };
    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    function acct() { return window.getCurrentAccount && getCurrentAccount(); }
    function todayIST() { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); }
    function usedToday(a) { return a && a.rail && a.rail.date === todayIST() ? (a.rail.count || 0) : 0; }
    function isActive() { var s = $("railGame"); return !!(s && s.classList.contains("active")); }
    function bkey() { var a = acct(); return "railrunner." + (a ? a.id : "guest") + ".best"; }

    /* ================= GAME (original Rail Runner HD) ================= */

const T=THREE,LW=2.2,TWD=3*LW+1.2;
const ov=document.getElementById('rrOv'),hs=document.getElementById('rrSc'),hc=document.getElementById('rrCo'),msg=document.getElementById('rrMsg');
const ren=new T.WebGLRenderer({antialias:true});
ren.setPixelRatio(Math.min(devicePixelRatio||1,1.75));ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFShadowMap;
ren.outputEncoding=T.sRGBEncoding;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1;
document.getElementById('rrRoot').prepend(ren.domElement);
const aniso=Math.min(4,ren.capabilities.getMaxAnisotropy());
const shd=(h,f)=>{const n=parseInt(h.slice(1),16);return`rgb(${Math.min(255,(n>>16)*f|0)},${Math.min(255,(n>>8&255)*f|0)},${Math.min(255,(n&255)*f|0)})`};
function cvs(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=aniso;return t}
const M=(c,r=.6,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const sc3=new T.Scene();
function drawSky(g,w,h){const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#1d2a6e');q.addColorStop(.25,'#8a4a9a');q.addColorStop(.42,'#ff8a5b');q.addColorStop(.52,'#ffd9a0');q.addColorStop(1,'#ffd9a0');g.fillStyle=q;g.fillRect(0,0,w,h);
 for(let i=0;i<46;i++){const y=h*(.12+Math.random()*.36),x=Math.random()*w,rx=40+Math.random()*130,ry=rx*.1+Math.random()*6,k=(y/h-.1)/.4,a=.16+Math.random()*.2,c=k>.55?'255,150,110':k>.3?'255,120,140':'150,90,190';
  g.save();g.translate(x,y);g.scale(1,ry/rx);const r=g.createRadialGradient(0,0,0,0,0,rx);r.addColorStop(0,`rgba(${c},${a})`);r.addColorStop(1,`rgba(${c},0)`);g.fillStyle=r;g.beginPath();g.arc(0,0,rx,0,7);g.fill();g.restore()}}
sc3.background=cvs(1024,512,drawSky);
const skyEnv=cvs(1024,512,drawSky);skyEnv.mapping=T.EquirectangularReflectionMapping;
try{sc3.environment=new T.PMREMGenerator(ren).fromEquirectangular(skyEnv).texture}catch(e){}
sc3.fog=new T.Fog(0xf2a47f,30,150);
sc3.add(new T.HemisphereLight(0xffd9b0,0x3a3350,.6));const fill=new T.DirectionalLight(0xffe0c0,.45);fill.position.set(6,9,16);const rim=new T.DirectionalLight(0x8fb0ff,.5);rim.position.set(8,6,-20);sc3.add(fill,rim);
const sun=new T.DirectionalLight(0xffc48a,1.7);sun.position.set(-10,22,8);sun.target.position.set(0,0,-18);sc3.add(sun,sun.target);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const sh=sun.shadow.camera;sh.left=-24;sh.right=24;sh.top=42;sh.bottom=-32;sh.near=1;sh.far=95;sun.shadow.bias=-.0004;
const sunS=new T.Sprite(new T.SpriteMaterial({map:cvs(256,256,g=>{const r=g.createRadialGradient(128,128,0,128,128,128);r.addColorStop(0,'rgba(255,250,210,1)');r.addColorStop(.2,'rgba(255,214,140,.9)');r.addColorStop(1,'rgba(255,160,90,0)');g.fillStyle=r;g.fillRect(0,0,256,256)}),fog:false,depthWrite:false}));
sunS.scale.set(110,110,1);sunS.position.set(0,30,-230);sc3.add(sunS);
const cam=new T.PerspectiveCamera(68,1,.1,400);
let camZ=10;
function fit(){const a=innerWidth/innerHeight;ren.setSize(innerWidth,innerHeight);cam.aspect=a;cam.updateProjectionMatrix();camZ=Math.max(7,Math.min(20,5/(Math.tan(34*Math.PI/180)*a)))}
fit();window.addEventListener('resize',fit);
// ground
const trackTex=cvs(1024,1024,(g,w,h)=>{g.fillStyle='#6a6470';g.fillRect(0,0,w,h);for(let i=0;i<32000;i++){const v=70+Math.random()*80|0;g.fillStyle=`rgb(${v},${v-4},${v+6})`;g.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*3,2+Math.random()*3)}g.fillStyle='#5b4332';g.fillRect(0,h*.12,w,h*.2);for(let i=0;i<400;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*.2})`;g.fillRect(Math.random()*w,h*.12+Math.random()*h*.2,6+Math.random()*30,1)}g.fillStyle='#2e2014';g.fillRect(0,h*.12,w,4);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(0,h*.32,w,6)});
trackTex.wrapS=trackTex.wrapT=T.RepeatWrapping;trackTex.repeat.set(1,60);
const trk=new T.Mesh(new T.PlaneGeometry(TWD,240),new T.MeshStandardMaterial({map:trackTex,bumpMap:trackTex,bumpScale:1.4,roughness:.95}));trk.rotation.x=-Math.PI/2;trk.position.set(0,.01,-90);trk.receiveShadow=true;sc3.add(trk);
const gravT=cvs(256,256,(g,w,h)=>{g.fillStyle='#3d3846';g.fillRect(0,0,w,h);for(let i=0;i<5000;i++){const v=40+Math.random()*55|0;g.fillStyle=`rgb(${v},${v-3},${v+5})`;g.beginPath();g.arc(Math.random()*w,Math.random()*h,1+Math.random()*2.4,0,7);g.fill()}});gravT.wrapS=gravT.wrapT=T.RepeatWrapping;gravT.repeat.set(40,40);
const side=new T.Mesh(new T.PlaneGeometry(300,300),new T.MeshStandardMaterial({map:gravT,bumpMap:gravT,bumpScale:1,roughness:1}));side.rotation.x=-Math.PI/2;side.position.set(0,0,-90);side.receiveShadow=true;sc3.add(side);
const railG=new T.BoxGeometry(.1,.14,240),railM=M('#c8ccd6',.35,.9);
for(let l=-1;l<=1;l++)for(const o of[-.55,.55]){const r=new T.Mesh(railG,railM);r.position.set(l*LW+o,.13,-90);r.castShadow=true;sc3.add(r)}
// skyline, gantries, wires
const skyL=new T.Mesh(new T.PlaneGeometry(520,100),new T.MeshBasicMaterial({map:cvs(2048,256,(g,w,h)=>{let x=0;g.fillStyle='#5b3f78';while(x<w){const bw=30+Math.random()*70,bh=h*(.25+Math.random()*.55);g.fillRect(x,h-bh,bw,bh);for(let k=0;k<bh/14;k++){if(Math.random()<.4){g.fillStyle='#ffd98a';g.fillRect(x+6+Math.random()*(bw-14),h-bh+6+k*14,4,5);g.fillStyle='#5b3f78'}}x+=bw+Math.random()*6}
 g.globalCompositeOperation='source-atop';let q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'rgba(255,170,130,0)');q.addColorStop(1,'rgba(255,170,130,.8)');g.fillStyle=q;g.fillRect(0,0,w,h);
 g.globalCompositeOperation='destination-in';q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#000');q.addColorStop(.6,'#000');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,w,h)}),transparent:true,fog:false,depthWrite:false}));
skyL.position.set(0,40,-205);sc3.add(skyL);
const gan=[],ganM=M('#6d727c',.5,.7),hw=TWD/2+1;
for(let i=0;i<8;i++){const g=new T.Group();for(const sd of[-1,1]){const p=new T.Mesh(new T.CylinderGeometry(.1,.14,19,10),ganM);p.position.set(sd*hw,9.5,0);g.add(p)}
 const b=new T.Mesh(new T.BoxGeometry(hw*2,.16,.2),ganM);b.position.y=18.8;g.add(b);g.position.z=14-i*28;sc3.add(g);gan.push(g)}
for(const x of[-.9,.9]){const w=new T.Mesh(new T.CylinderGeometry(.016,.016,300,6),M('#222',.5,.6));w.rotation.x=Math.PI/2;w.position.set(x,17.5,-90);sc3.add(w)}
// buildings
const Hs=[22,28,35,42],BC=['#4a4a78','#6b4a68','#3f5a7a','#5a4a58'];
function bMat(H,col){const rows=Math.round(H/2.2),cols=4,w=256,h=rows*48,lit=[];for(let i=0;i<rows*cols;i++)lit.push(Math.random()>.55);
 const draw=(g,em)=>{g.fillStyle=em?'#000':col;g.fillRect(0,0,w,h);for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const x=c*64+12,y=r*48+10,on=lit[r*cols+c];if(em){if(on){g.fillStyle='#ffd98a';g.fillRect(x,y,40,26)}}else{g.fillStyle=on?'#ffe8b0':'#1b2145';g.fillRect(x,y,40,26);g.fillStyle='rgba(255,255,255,.1)';g.fillRect(x,y,40,5)}}};
 const m=cvs(w,h,g=>{draw(g,0);for(let i=0;i<600;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*.1})`;g.fillRect(Math.random()*w,Math.random()*h,3,3)}}),e=cvs(w,h,g=>draw(g,1));
 return new T.MeshStandardMaterial({map:m,emissiveMap:e,emissive:0xffffff,emissiveIntensity:.9,roughness:.85})}
const bM=Hs.map((h,i)=>bMat(h,BC[i])),bld=[];
for(const s of[-1,1])for(let i=0;i<13;i++){const v=(i*2+(s>0?1:0))%4,m=new T.Mesh(new T.BoxGeometry(8,Hs[v],8),bM[v]);m.position.set(s*(TWD/2+5.5+(i%3)*1.5),Hs[v]/2,14-i*13);sc3.add(m);bld.push(m)}
// trains
const TH=3.3,TL=14,TWI=1.9,TCOL=['#1f7a8c','#b8322f','#2d5fa8','#c9861a'],tm={};
function trainMats(c){if(tm[c])return tm[c];
 const sideT=cvs(512,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,shd(c,1.25));q.addColorStop(1,shd(c,.8));g.fillStyle=q;g.fillRect(0,0,w,h);g.fillStyle='#ffd23f';g.fillRect(0,h*.62,w,h*.07);g.fillStyle='#1b1b22';g.fillRect(0,h*.86,w,h*.14);g.fillStyle='rgba(0,0,0,.4)';for(const x of[6,176,346,510])g.fillRect(x,h*.08,3,h*.78);for(let i=0;i<64;i++){g.fillStyle='rgba(255,255,255,.2)';g.fillRect(i*8+2,h*.6,2,2)}
  for(let i=0;i<3;i++){const x=20+i*166;g.fillStyle='#0f1824';g.fillRect(x,h*.14,130,h*.38);const gr=g.createLinearGradient(x,0,x+130,0);gr.addColorStop(0,'#7fb8e0');gr.addColorStop(.5,'#cdeaff');gr.addColorStop(1,'#6aa0c8');g.fillStyle=gr;g.fillRect(x+4,h*.14+4,122,h*.38-8);g.fillStyle='rgba(255,255,255,.25)';g.beginPath();g.moveTo(x+30,h*.14+4);g.lineTo(x+60,h*.14+4);g.lineTo(x+30,h*.52-4);g.lineTo(x,h*.52-4);g.fill()}
  for(let i=0;i<1200;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*.08})`;g.fillRect(Math.random()*w,Math.random()*h,2,2+Math.random()*10)}});
 sideT.wrapS=T.RepeatWrapping;sideT.repeat.set(2,1);
 const frontT=cvs(256,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,shd(c,1.25));q.addColorStop(1,shd(c,.8));g.fillStyle=q;g.fillRect(0,0,w,h);g.fillStyle='#0f1824';g.fillRect(24,26,208,104);const gr=g.createLinearGradient(0,30,0,126);gr.addColorStop(0,'#cdeaff');gr.addColorStop(1,'#5f93bd');g.fillStyle=gr;g.fillRect(30,32,196,92);g.fillStyle='#ffd23f';g.fillRect(0,150,w,14);g.fillStyle='#1b1b22';g.fillRect(0,216,w,40);g.fillStyle='#fff';g.fillRect(100,176,56,26);g.fillStyle='#222';g.fillRect(108,184,40,10);
  for(const x of[44,212]){g.fillStyle='#fffbe0';g.beginPath();g.arc(x,190,14,0,7);g.fill()}});
 const bmp=cvs(512,256,(g,w,h)=>{g.fillStyle='#909090';g.fillRect(0,0,w,h);g.fillStyle='#303030';for(const x of[6,176,346,510])g.fillRect(x,h*.08,4,h*.78);g.fillRect(0,h*.62,w,3);for(let i=0;i<3;i++)g.fillRect(20+i*166,h*.14,130,h*.38);for(let i=0;i<64;i++){g.fillStyle='#b8b8b8';g.fillRect(i*8+2,h*.6,3,3)}});bmp.wrapS=T.RepeatWrapping;bmp.repeat.set(2,1);
 const sm=new T.MeshStandardMaterial({map:sideT,bumpMap:bmp,bumpScale:1.2,roughness:.38,metalness:.35}),fm=new T.MeshStandardMaterial({map:frontT,roughness:.45,metalness:.25});
 return tm[c]=[sm,sm,M('#9aa0a8',.6,.3),M('#1c1c22'),fm,M(c,.5,.2)]}
const lampM=new T.MeshStandardMaterial({color:'#fffbe0',emissive:'#fff2b0',emissiveIntensity:1.5}),lampG=new T.SphereGeometry(.13,12,8);
const trainG=new T.BoxGeometry(TWI,TH-.5,TL),underG=new T.BoxGeometry(TWI-.3,.5,TL-1),acG=new T.BoxGeometry(.9,.2,1),darkM=M('#1c1c22',.8);
const wheelG=new T.CylinderGeometry(.38,.38,.14,20),steelM=M('#2a2d33',.4,.8),acM=M('#aab0b8',.5,.4);
function mkTrain(){const g=new T.Group(),b=new T.Mesh(trainG,trainMats(TCOL[Math.random()*4|0]));b.position.y=.5+(TH-.5)/2;g.add(b);
 const u=new T.Mesh(underG,darkM);u.position.y=.25;g.add(u);for(const z of[-4.5,4.5])for(const x of[-.86,.86]){const w=new T.Mesh(wheelG,steelM);w.rotation.z=Math.PI/2;w.position.set(x,.38,z);g.add(w)}
 for(const z of[-4,2]){const a=new T.Mesh(acG,acM);a.position.set(0,TH+.1,z);g.add(a)}
 for(const x of[-.6,.6]){const l=new T.Mesh(lampG,lampM);l.position.set(x,.95,TL/2+.05);g.add(l)}
 g.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true}});return g}
const stripeM=(a,b)=>{const t=cvs(128,64,(g,w,h)=>{g.fillStyle=a;g.fillRect(0,0,w,h);g.fillStyle=b;for(let i=-2;i<8;i++){g.beginPath();g.moveTo(i*24,0);g.lineTo(i*24+14,0);g.lineTo(i*24+14-h*.5,h);g.lineTo(i*24-h*.5,h);g.fill()}});return new T.MeshStandardMaterial({map:t,roughness:.6})};
const blkM=stripeM('#e0533d','#f5f5f5'),barM=stripeM('#ffd23f','#222'),postM=M('#555',.5,.6);
function mkBlock(){const m=new T.Mesh(new T.BoxGeometry(1.8,1.1,.7),blkM);m.position.y=.55;m.castShadow=m.receiveShadow=true;const g=new T.Group();g.add(m);return g}
function mkBar(){const g=new T.Group(),c=new T.Mesh(new T.BoxGeometry(1.9,.4,.3),barM);c.position.y=1.7;g.add(c);
 for(const x of[-.9,.9]){const p=new T.Mesh(new T.CylinderGeometry(.06,.06,2.3,10),postM);p.position.set(x,1.15,0);g.add(p)}
 g.traverse(o=>{if(o.isMesh)o.castShadow=true});return g}
const coinG=new T.CylinderGeometry(.35,.35,.08,28),coinM=new T.MeshStandardMaterial({color:'#ffcf2e',metalness:.85,roughness:.25,emissive:'#6a4300',emissiveIntensity:.5});
function mkCoin(){const g=new T.Group(),m=new T.Mesh(coinG,coinM);m.rotation.x=Math.PI/2;m.castShadow=true;g.add(m);g.position.y=.9;return g}
const pl=new T.Group(),hip=new T.Group();hip.position.y=.95;pl.add(hip);
const torso=new T.Group();hip.add(torso);
const fab=cvs(64,64,(g,w,h)=>{g.fillStyle='#808080';g.fillRect(0,0,w,h);for(let i=0;i<w;i+=2){g.fillStyle=i%4?'#6a6a6a':'#999';g.fillRect(i,0,1,h)}for(let i=0;i<500;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*.15})`;g.fillRect(Math.random()*w,Math.random()*h,1,1)}});fab.wrapS=fab.wrapT=T.RepeatWrapping;fab.repeat.set(6,6);
const F=(c,r=.8)=>new T.MeshStandardMaterial({color:c,roughness:r,bumpMap:fab,bumpScale:.6});
const jacket=F('#1f3a5f'),jog=F('#3c424d'),cuffM=F('#23272e'),acc=M('#ff7a1a',.6),white=M('#f2f2f2',.5),pack=F('#2b2f36',.7),skin=M('#c08a62',.55),hairM=M('#15110e',.8),blk=M('#101114',.5),mouthM=M('#7a3b32',.7);
function limb(rT,rB,h,mat,par,x,y,z){const g=new T.Group();g.position.set(x,y,z);const m=new T.Mesh(new T.CylinderGeometry(rT,rB,h,14),mat);m.position.y=-h/2;m.castShadow=true;g.add(m);const e=new T.Mesh(new T.SphereGeometry(rB,12,8),mat);e.position.y=-h;e.castShadow=true;g.add(e);par.add(g);return g}
function ball(r,mat,par,x,y,z,sx=1,sy=1,sz=1){const m=new T.Mesh(new T.SphereGeometry(r,14,10),mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;par.add(m);return m}
function bx(w,h,d,mat,par,x,y,z){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;par.add(m);return m}
function cyl(r,h,mat,par,y){const m=new T.Mesh(new T.CylinderGeometry(r,r,h,18),mat);m.position.y=y;m.castShadow=true;par.add(m);return m}
function ring(R,r,mat,par,y,sz){const m=new T.Mesh(new T.TorusGeometry(R,r,8,32),mat);m.rotation.x=Math.PI/2;m.scale.y=sz;m.position.y=y;par.add(m);return m}
// legs: joggers + white sneakers
const legs=[-1,1].map(s=>{const th=limb(.098,.075,.46,jog,hip,s*.105,0,0),kn=limb(.075,.057,.43,jog,th,0,-.46,0);ball(.098,jog,hip,s*.105,0,0);
 bx(.012,.36,.035,acc,th,s*.097,-.24,0);cyl(.064,.05,cuffM,kn,-.38);
 ball(.073,white,kn,0,-.44,-.045,1,.8,1.9);bx(.16,.035,.34,white,kn,0,-.485,-.05);bx(.162,.015,.345,acc,kn,0,-.5,-.05);ball(.06,white,kn,0,-.46,.07,1,.9,1);bx(.05,.012,.14,blk,kn,0,-.405,-.07);bx(.168,.012,.05,acc,kn,0,-.43,-.1);
 return{th,kn}});
// torso: tapered athletic jacket
const tp=[[.002,-.06],[.19,-.06],[.2,.05],[.215,.2],[.25,.38],[.285,.5],[.27,.58],[.15,.64],[.002,.65]].map(q=>new T.Vector2(q[0],q[1]));
const chest=new T.Mesh(new T.LatheGeometry(tp,32),jacket);chest.scale.z=.64;chest.castShadow=true;torso.add(chest);
ring(.205,.014,acc,torso,.04,.64);ring(.262,.012,acc,torso,.42,.64);ring(.085,.028,jacket,torso,.64,1);

// arms
const arms=[-1,1].map(s=>{const sh=limb(.07,.058,.28,jacket,torso,s*.3,.54,0),el=limb(.058,.046,.26,jacket,sh,0,-.28,0);ball(.075,jacket,sh,0,0,0);
 cyl(.049,.045,acc,el,-.22);ball(.048,skin,el,0,-.29,-.01,.95,1.15,.85);if(s<0)cyl(.052,.035,blk,el,-.255);return{sh,el}});
// neck + head
limb(.062,.068,.14,skin,torso,0,.72,0);
const head=new T.Group();head.position.set(0,.7,0);torso.add(head);
ball(.105,skin,head,0,.14,0,.93,1.2,1.02);ball(.07,skin,head,0,.05,-.03,1,.9,.95);ball(.025,skin,head,-.095,.14,.005,.6,1,1);ball(.025,skin,head,.095,.14,.005,.6,1,1);
ball(.02,skin,head,0,.125,-.108,1,1.2,1.3);ball(.016,white,head,-.038,.17,-.09);ball(.016,white,head,.038,.17,-.09);ball(.009,blk,head,-.038,.17,-.103);ball(.009,blk,head,.038,.17,-.103);
bx(.05,.01,.012,hairM,head,-.04,.2,-.093);bx(.05,.01,.012,hairM,head,.04,.2,-.093);bx(.045,.008,.006,mouthM,head,0,.07,-.1);
ball(.11,hairM,head,0,.215,.035,.99,1,1.04);ball(.045,hairM,head,0,.265,-.07,1.4,.7,1);bx(.012,.05,.04,hairM,head,-.09,.16,-.02);bx(.012,.05,.04,hairM,head,.09,.16,-.02);
ball(.12,jacket,torso,0,.63,.1,1.25,.7,1);
const dec=new T.Mesh(new T.PlaneGeometry(.24,.26),new T.MeshStandardMaterial({map:cvs(128,128,(g,w,h)=>{g.fillStyle='#ff7a1a';g.fillRect(18,0,16,h);g.fillRect(94,0,16,h);g.fillStyle='#f2f2f2';g.font='bold 54px sans-serif';g.textAlign='center';g.fillText('07',64,78)}),transparent:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2}));
dec.position.set(0,.405,.166);dec.rotation.x=.15;torso.add(dec);head.scale.setScalar(1.12);
sc3.add(pl);pl.rotation.y=Math.PI*.9;
// game
let AC,MG,musicT=null,mute=false;
function initAudio(){if(AC){if(AC.state==='suspended')AC.resume();return}try{AC=new(window.AudioContext||window.webkitAudioContext)();MG=AC.createGain();MG.gain.value=mute?0:.8;MG.connect(AC.destination)}catch(e){}}
function tone(f,t0,d,type,vol,f2){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t0);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t0+d);g.gain.setValueAtTime(vol,t0);g.gain.exponentialRampToValueAtTime(.001,t0+d);o.connect(g);g.connect(MG);o.start(t0);o.stop(t0+d+.02)}
function noise(t0,d,vol,fq,type){if(!AC)return;const n=AC.sampleRate*d|0,b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=Math.random()*2-1;const s=AC.createBufferSource();s.buffer=b;const f=AC.createBiquadFilter();f.type=type||'lowpass';f.frequency.setValueAtTime(fq,t0);f.frequency.exponentialRampToValueAtTime(Math.max(60,fq/4),t0+d);const g=AC.createGain();g.gain.setValueAtTime(vol,t0);g.gain.exponentialRampToValueAtTime(.001,t0+d);s.connect(f);f.connect(g);g.connect(MG);s.start(t0)}
function sfx(k){if(!AC)return;const t=AC.currentTime;
 if(k==='coin'){tone(988,t,.09,'square',.12);tone(1319,t+.08,.22,'square',.12)}
 else if(k==='jump')tone(260,t,.22,'sine',.25,620);
 else if(k==='slide')noise(t,.35,.35,3000,'bandpass');
 else if(k==='lane')noise(t,.12,.18,2500,'bandpass');
 else if(k==='step')noise(t,.07,.22,900);
 else if(k==='crash'){noise(t,.7,.9,1800);tone(140,t,.6,'sawtooth',.4,40)}}
const NOTES=[220,262,330,392,330,262,220,262,196,247,294,392,294,247,196,247,175,220,262,349,262,220,175,220,196,247,294,370,294,247,196,247];let mi=0;
function startMusic(){stopMusic();if(!AC)return;mi=0;let next=AC.currentTime+.1;musicT=setInterval(()=>{const st=Math.max(.11,.2-(S?S.sp:20)*.0016);while(next<AC.currentTime+.3){const n=NOTES[mi%NOTES.length];tone(n,next,st*.9,'triangle',.09);if(mi%2===0)tone(n/2,next,st*1.8,'sine',.12);if(mi%4===0)noise(next,.05,.12,6000,'highpass');mi++;next+=st}},60)}
function stopMusic(){clearInterval(musicT);musicT=null}
const mu=document.getElementById('rrMu');mu.addEventListener('touchend',e=>e.stopPropagation());mu.onclick=()=>{mute=!mute;if(MG)MG.gain.value=mute?0:.8;mu.textContent=mute?'🔇':'🔊'};
let best=0;
let S,OB=[];
function reset(){for(const o of OB)sc3.remove(o.m);OB=[];S={lane:1,px:0,py:0,vy:0,roll:0,sp:24,dist:0,coins:0,gap:10,dead:false,on:false,t:0,shake:0}}
reset();
function add(k,x,z){const m=k==='train'?mkTrain():k==='bar'?mkBar():k==='block'?mkBlock():mkCoin();m.position.set(x,0,z);if(k==='coin')m.position.y=.9;sc3.add(m);OB.push({k,m,x,len:k==='train'?TL:k==='block'?.7:k==='bar'?.5:0})}
function spawn(){const z0=-150,free=Math.random()*3|0;for(let l=0;l<3;l++){const x=(l-1)*LW,r=Math.random();
 if(l===free){if(r<.15)add('coin',x,z0);continue}
 if(r<.5)add('train',x,z0-7);else if(r<.8)add('bar',x,z0);else add('block',x,z0)}}
function die(){S.dead=true;S.shake=.6;sfx('crash');stopMusic();finish()}
function dir(d){if(S.dead||!S.on)return;
 if(d==='L'){S.lane=Math.max(0,S.lane-1);sfx('lane')}if(d==='R'){S.lane=Math.min(2,S.lane+1);sfx('lane')}
 if(d==='U'&&S.py<=.01){S.vy=11;S.roll=0;sfx('jump')}
 if(d==='D'){S.roll=.5;if(S.py>0)S.vy=-18;else sfx('slide')}}
window.addEventListener('keydown',e=>{if(!active)return;const m={ArrowLeft:'L',ArrowRight:'R',ArrowUp:'U',ArrowDown:'D',a:'L',d:'R',w:'U',s:'D'}[e.key];if(m){dir(m);e.preventDefault()}});
let tx,ty;
root.addEventListener('touchstart',e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
root.addEventListener('touchend',e=>{const t=e.changedTouches[0],dx=t.clientX-tx,dy=t.clientY-ty;
 if(Math.max(Math.abs(dx),Math.abs(dy))<20)return dir('U');
 Math.abs(dx)>Math.abs(dy)?dir(dx>0?'R':'L'):dir(dy<0?'U':'D')},{passive:true});
let last=0;
function frame(t){if(!active){looping=false;return}
 const dt=Math.min(.05,(t-last)/1000||.016);last=t;S.t+=dt;
 const run=S.on&&!S.dead,sp=run?S.sp:(S.dead?0:3);
 if(run){S.sp=Math.min(55,24+S.dist/18);S.dist+=S.sp*dt;
  S.px+=((S.lane-1)*LW-S.px)*Math.min(1,dt*9);
  if(S.py>0||S.vy>0){S.py+=S.vy*dt;S.vy-=32*dt;if(S.py<=0){S.py=0;S.vy=0}}
  if(S.roll>0)S.roll-=dt;S.fs=(S.fs||0)-dt;if(S.fs<=0&&S.py<=.01&&S.roll<=0){S.fs=Math.max(.12,.3-S.sp*.004);sfx('step')}
  S.gap-=S.sp*dt;if(S.gap<=0){spawn();S.gap=20+Math.random()*6}
  for(const o of OB){o.m.position.z+=S.sp*dt;const z=o.m.position.z;if(o.gone)continue;
   const near=Math.abs(o.x-S.px)<.7;if(!near)continue;
   if(o.k==='coin'){if(Math.abs(z)<.5&&S.py<1.2){o.gone=1;sc3.remove(o.m);S.coins++;sfx('coin')}}
   else if(z-o.len/2<.5&&z+o.len/2>-.5){
    if(o.k==='train'&&S.py<TH+.2)die();else if(o.k==='block'&&S.py<1.15)die();else if(o.k==='bar'&&S.roll<=0&&S.py<1.9)die()}}
  OB=OB.filter(o=>{if(o.gone)return false;if(o.m.position.z-o.len/2>camZ+6){sc3.remove(o.m);return false}return true});
  hs.textContent=Math.floor(S.dist)+' m';hc.textContent='🪙 '+S.coins}
 trackTex.offset.y+=sp*dt/4;gravT.offset.y+=sp*dt/7.5;for(const g of gan){g.position.z+=sp*dt;if(g.position.z>22)g.position.z-=224}
 for(const b of bld){b.position.z+=sp*dt;if(b.position.z>22)b.position.z-=169}
 for(const o of OB)if(o.k==='coin')o.m.rotation.y+=dt*4;
 // player anim
 const ph=S.t*14,air=S.py>0.02,slide=S.roll>0&&run,sy=Math.sin(ph),cy=Math.cos(ph);
 pl.position.set(S.px,S.py,0);pl.rotation.y+=((S.on?0:Math.PI*.9)-pl.rotation.y)*Math.min(1,dt*6);pl.rotation.z=run?-((S.lane-1)*LW-S.px)*.12:0;
 let hY=.95,hR=0,tl=0,tw=0,thL=.05,thR=.05,knL=-.05,knR=-.05,shL=0,shR=0,elL=.15,elR=.15;
 if(S.dead){hR=-.3;thL=.5;thR=-.2;knL=-.6;knR=-.3;shL=-1.6;shR=1.2}
 else if(!run){hY=.95+Math.sin(S.t*2)*.01;shL=Math.sin(S.t*2)*.05;shR=-shL}
 else if(air){thL=1.0;knL=-1.3;thR=-.35;knR=-.6;shL=2.3;shR=2.0;elL=elR=.3;tl=-.15}
 else if(slide){hY=.38;hR=1.3;thL=thR=.15;knL=knR=-.25;shL=.5;shR=.5;elL=elR=.4}
 else{thL=sy*.9+.1;thR=-sy*.9+.1;knL=-(.25+Math.max(0,cy)*1.3);knR=-(.25+Math.max(0,-cy)*1.3);shL=-sy*.9;shR=sy*.9;elL=elR=1.25;tl=-.3;tw=sy*.15;hY=.9+Math.abs(sy)*.07}
 hip.position.y=hY;hip.rotation.x=hR;torso.rotation.x=tl;torso.rotation.y=tw;
 legs[0].th.rotation.x=thL;legs[0].kn.rotation.x=knL;legs[1].th.rotation.x=thR;legs[1].kn.rotation.x=knR;
 arms[0].sh.rotation.x=shL;arms[0].el.rotation.x=elL;arms[1].sh.rotation.x=shR;arms[1].el.rotation.x=elR;
 pl.rotation.x=S.dead?Math.max(-1.4,pl.rotation.x-dt*4):0;
 // camera
 S.shake=Math.max(0,S.shake-dt);const k=S.shake*.6;
 cam.position.set(S.px*.5+(Math.random()-.5)*k,2.4+camZ*.33+(Math.random()-.5)*k,camZ);cam.fov+=((run?66+Math.min(9,(S.sp-24)*.3):68)-cam.fov)*Math.min(1,dt*3);cam.updateProjectionMatrix();cam.lookAt(S.px*.3,1,-10);
 ren.render(sc3,cam);requestAnimationFrame(frame)}

    /* ================= /GAME ================= */

    var go = $("rrGo");

    function ui() {
      var a = acct(); if (!a) return;
      $("rrPts").textContent = a.points;
      left = Math.max(0, DAILY_LIMIT - usedToday(a));
      $("rrLeft").textContent = left;
      go.disabled = busy || left <= 0;
      if (!(S.on && !S.dead)) $("rrNote").textContent = left <= 0 ? "TODAY REFRESH 👋 Aaj ke matches khatam, kal phir khelo." : "";
      if (window.refreshPoints) refreshPoints();
    }

    async function begin() {
      if (busy || (S.on && !S.dead)) return;
      busy = true; go.disabled = true;
      var oldTxt = go.textContent; go.textContent = "Please wait...";
      try {
        while (saving) await sleep(100);                 // pichle match ke points save ho rahe ho to wait
        if (!(await syncAccount())) return;              // account hata diya gaya ho to yahin logout
        var a = acct();
        if (!a || usedToday(a) >= DAILY_LIMIT) { ui(); return; }
        var res = await sb.rpc("rail_start");
        if (res.error) {
          await syncAccount(); ui();
          if (!/no matches/i.test(res.error.message)) $("rrNote").textContent = "Error: " + res.error.message;
          return;
        }
        a = acct(); if (a) a.rail = { date: todayIST(), count: res.data.used };
        if (!isActive()) return;
        $("rrNote").textContent = "";
        initAudio(); reset(); S.on = true; startMusic();
        $("rrOv").style.display = "none";
        hs.textContent = "0 m"; hc.textContent = "🪙 0"; pl.rotation.x = 0;
      } finally {
        busy = false; go.textContent = oldTxt; ui();
      }
    }

    function finish() {                                  // match khatam: points server par save
      if (S.sub) return; S.sub = true;
      var m = Math.floor(S.dist), coins = S.coins;
      if (m > best) { best = m; try { localStorage.setItem(bkey(), best); } catch (e) {} }
      msg.innerHTML = "Game over!<br>" + m + " m · 🪙 " + coins + "<br>Best: " + best + ' m<br><span id="rrAw">Points save ho rahe hain...</span>';
      go.textContent = "Dobara khelo";
      setTimeout(function () { if (active) $("rrOv").style.display = "flex"; }, 700);
      submit(coins);
    }

    async function submit(coins) {
      saving = true;
      var res = null;
      try {
        for (var tries = 0; tries < 2; tries++) {
          res = await sb.rpc("rail_finish", { p_coins: coins });
          if (!res.error) break;
          await sleep(900);
        }
        var aw = $("rrAw");
        if (res.error) { if (aw) aw.textContent = "Points save nahi hue: " + res.error.message; return; }
        var a = acct(); if (a) a.points = res.data.points;
        if (aw) aw.textContent = "+" + res.data.awarded + " points mile 🎉";
        ui();
      } finally { saving = false; }
    }

    function leave() {
      if (!active) return;
      if (S.on && !S.dead) { S.dead = true; stopMusic(); finish(); }   // beech mai chhodne par abhi tak ke coins save
      active = false; stopMusic();
      root.style.display = "none";
      document.body.style.overflow = prevOverflow;
    }

    go.onclick = begin;
    $("rrBack").addEventListener("click", function () { if (busy) return; leave(); show("games"); });
    ["touchstart", "touchend"].forEach(function (ev) {
      $("rrBack").addEventListener(ev, function (e) { e.stopPropagation(); });
    });
    setInterval(function () { if (active && !isActive()) leave(); }, 400);   // logout / dusri screen par jaane par band

    return {
      open: function () {
        var a = acct();
        try { best = +localStorage.getItem(bkey()) || 0; } catch (e) { best = 0; }
        reset(); S.on = false;
        hs.textContent = "0 m"; hc.textContent = "🪙 0";
        msg.innerHTML = INTRO; go.textContent = "Play"; $("rrOv").style.display = "flex";
        prevOverflow = document.body.style.overflow; document.body.style.overflow = "hidden";
        root.style.display = "block"; active = true;
        fit(); ui();
        if (!looping) { looping = true; requestAnimationFrame(frame); }
      }
    };
  }

  window.RailGame = {
    open: function () {
      if (api) return api.open();
      if (loading) return;
      loading = true;
      loadThree(function () {
        try { api = boot(); api.open(); }
        catch (e) { alert("Rail Runner error: " + e.message); if (window.show) show("games"); }
        loading = false;
      }, function () {
        loading = false;
        alert("Rail Runner ke liye internet chahiye (3D engine load nahi hua). Internet check karke dobara try karo.");
        if (window.show) show("games");
      });
    }
  };
})();
