/* Ajustes estilo Lightroom por foto: básico, cor, HSL, curva, divisão de tons, detalhe, efeitos,
   máscaras locais (pincel, gradientes, pessoa, fundo, sombra), remoção de objetos, automático,
   copiar/colar ajustes, seleção de fotos e salvamento automático. */
const LT={tool:null,mask:-1,sel:false,clip:null,hslMode:0};
const SLG=[["Básico",[["ev","Exposição",-3,3,.05],["co","Contraste",-100,100,1],["hi","Realces",-100,100,1],["sh","Sombras",-100,100,1],["wh","Brancos",-100,100,1],["bl","Pretos",-100,100,1]]],
 ["Cor",[["tmp","Temperatura",-100,100,1],["tint","Matiz (verde ↔ magenta)",-100,100,1],["vib","Vibração",-100,100,1],["sat","Saturação",-100,100,1]]],
 ["Presença",[["tex","Textura",-100,100,1],["cla","Clareza",-100,100,1],["dh","Remover neblina",-100,100,1]]],
 ["Curva por regiões",[["pcH","Realces",-100,100,1],["pcL","Tons claros",-100,100,1],["pcD","Tons escuros",-100,100,1],["pcS","Sombras",-100,100,1]]],
 ["Divisão de tons",[["gsH","Sombras: cor",0,360,1],["gsS","Sombras: força",0,100,1],["ghH","Realces: cor",0,360,1],["ghS","Realces: força",0,100,1]]],
 ["Detalhe",[["nr","Redução de ruído",0,100,1]]],
 ["Efeitos",[["vig","Vinheta",-100,100,1],["grain","Granulação",0,100,1]]]];
const HN=["Vermelho","Laranja","Amarelo","Verde","Água","Azul","Roxo","Magenta"],HC=["#e33","#e93","#ee3","#3b4","#3cc","#38e","#85d","#d4a"];
const MADJ=[["ev","Exposição",-3,3,.05],["co","Contraste",-100,100,1],["hi","Realces",-100,100,1],["sh","Sombras",-100,100,1],["tmp","Temperatura",-100,100,1],["sat","Saturação",-100,100,1]];
const LRSET=new Set(SLG.flatMap(g=>g[1].map(s=>s[0])));
const lrOf=it=>it.lr||(it.lr={}),hsOf=it=>it.hsl||(it.hsl={h:Array(8).fill(0),s:Array(8).fill(0),l:Array(8).fill(0)});
const lrAny=it=>!!it&&(Object.values(it.lr||{}).some(v=>v)||(it.hsl&&[...it.hsl.h,...it.hsl.s,...it.hsl.l].some(v=>v)));
/* ---------- tom ---------- */
const bump=(v,c,w)=>Math.max(0,1-Math.abs(v-c)/w);
function toneLUT(p,ch){const o=new Uint8ClampedArray(256),g=2**(p.ev||0),m=ch==0?1+(p.tmp||0)*.003:ch==2?1-(p.tmp||0)*.003:1-(p.tint||0)*.003;
 for(let i=0;i<256;i++){let v=cl(i/255*m);v=cl(v**2.2*g)**(1/2.2);
  v+=(p.co||0)/100*.9*v*(1-v)*(v-.5)*2;
  const w=cl((v-.35)/.55);v+=(p.hi||0)/100*.3*w*w*(3-2*w)*(1-v*v*v*.6)+(p.sh||0)/100*.2*6.75*v*(1-v)**2+(p.wh||0)/100*.15*v**3+(p.bl||0)/100*.12*(1-v)**3;
  v+=.15*((p.pcH||0)*bump(v,.85,.25)+(p.pcL||0)*bump(v,.62,.22)+(p.pcD||0)*bump(v,.38,.22)+(p.pcS||0)*bump(v,.15,.25))/100;
  o[i]=cl(v)*255}return o}
function toneApply(d,p){const R=toneLUT(p,0),G=toneLUT(p,1),B=toneLUT(p,2);for(let i=0;i<d.length;i+=4){d[i]=R[d[i]];d[i+1]=G[d[i+1]];d[i+2]=B[d[i+2]]}}
function satApply(d,sat,vib){if(!sat&&!vib)return;const s=1+(sat||0)/100,vb=(vib||0)/100;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2],l=.299*r+.587*g+.114*b,mx=Math.max(r,g,b),mn=Math.min(r,g,b),S=mx?(mx-mn)/mx:0,k=s*(1+vb*(1-S)*(vb>0?1:0))*(vb<0?1+vb*S:1);
 d[i]=l+(r-l)*k;d[i+1]=l+(g-l)*k;d[i+2]=l+(b-l)*k}}
function hslApply(d,hs){if(!hs||![...hs.h,...hs.s,...hs.l].some(v=>v))return;
 for(let i=0;i<d.length;i+=4){let[H,S,L]=hsl(d[i]/255,d[i+1]/255,d[i+2]/255);if(S<.02)continue;let k=0;while(H>=CEN[k+1])k++;const f=(H-CEN[k])/(CEN[k+1]-CEN[k]),mix=q=>(q[k%8]*(1-f)+q[(k+1)%8]*f)/100;
  const col=Math.min(1,S*2);H=(H+mix(hs.h)*30+360)%360;S=cl(S*(1+mix(hs.s)));L=cl(L+mix(hs.l)*.2*col*4*L*(1-L));const o=rgb(H,S,L);d[i]=o[0]*255;d[i+1]=o[1]*255;d[i+2]=o[2]*255}}
function splitApply(d,p){if(!p.gsS&&!p.ghS)return;const a=rgb(p.gsH||0,1,.5),b=rgb(p.ghH||0,1,.5),sa=(p.gsS||0)/100*.35,sb=(p.ghS||0)/100*.35;
 for(let i=0;i<d.length;i+=4){const l=(.299*d[i]+.587*d[i+1]+.114*d[i+2])/255,ws=(1-l)**2*sa,wh=l*l*sb;for(let k=0;k<3;k++)d[i+k]+=(a[k]-.5)*255*ws*2+(b[k]-.5)*255*wh*2}}
/* ---------- detalhe e efeitos ---------- */
function spatial(d,W,H,p){const n=W*H,sz=Math.max(W,H);
 if(p.dh){const mn=new Float32Array(n);for(let i=0;i<n;i++)mn[i]=Math.min(d[i*4],d[i*4+1],d[i*4+2]);
  if(p.dh>0){const dc=boxBlur(boxBlur(mn,W,H,Math.max(2,Math.round(sz/60))),W,H,Math.max(2,Math.round(sz/60))),k=p.dh/100*.8;for(let i=0;i<n;i++){const A=235,t=Math.max(.35,1-k*dc[i]/A);for(let c=0;c<3;c++)d[i*4+c]=(d[i*4+c]-A*(1-t))/t}}
  else{const k=-p.dh/100*.4;for(let i=0;i<n;i++)for(let c=0;c<3;c++)d[i*4+c]=d[i*4+c]*(1-k)+225*k}}
 const L=new Float32Array(n);for(let i=0;i<n;i++)L[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];
 if(p.nr){const r=Math.max(1,Math.round(sz/800)),ch=[0,1,2].map(c=>{const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=d[i*4+c];return boxBlur(boxBlur(a,W,H,r),W,H,r)}),Bl=boxBlur(boxBlur(L,W,H,r),W,H,r);
  for(let i=0;i<n;i++){const e=Math.abs(L[i]-Bl[i]),a=p.nr/100*Math.max(0,1-e/(10+p.nr*.25));for(let c=0;c<3;c++)d[i*4+c]+=(ch[c][i]-d[i*4+c])*a}}
 if(p.tex||p.cla){const Bs=p.tex?boxBlur(boxBlur(L,W,H,Math.max(1,Math.round(sz/900))),W,H,Math.max(1,Math.round(sz/900))):null,Bg=p.cla?boxBlur(boxBlur(L,W,H,Math.max(3,Math.round(sz/70))),W,H,Math.max(3,Math.round(sz/70))):null;
  for(let i=0;i<n;i++){let q=0;if(Bs)q+=Math.max(-25,Math.min(25,(L[i]-Bs[i])*p.tex/100*1.6));if(Bg){const l=L[i]/255;q+=Math.max(-35,Math.min(35,(L[i]-Bg[i])*p.cla/100*.9*(1-(2*l-1)**2*.7)))}
   d[i*4]+=q;d[i*4+1]+=q;d[i*4+2]+=q}}
 if(p.vig){const v=p.vig/100;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=x/W-.5,dy=y/H-.5,q=cl((Math.sqrt(dx*dx+dy*dy)*1.414-.3)/.7),s=q*q*(3-2*q),i=(y*W+x)*4;
  if(v<0){const m=1+v*.9*s;d[i]*=m;d[i+1]*=m;d[i+2]*=m}else{const a=v*60*s;d[i]+=a;d[i+1]+=a;d[i+2]+=a}}}
 if(p.grain){const cs=Math.max(1,Math.round(sz/1400)),amp=p.grain/100*16;let s=2463534242;const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return((s>>>0)/4294967296)};
  const gw=Math.ceil(W/cs),gh=Math.ceil(H/cs),g=new Float32Array(gw*gh);for(let i=0;i<g.length;i++)g[i]=(rnd()+rnd()+rnd()-1.5)*2*amp;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=g[((y/cs)|0)*gw+((x/cs)|0)],l=L[y*W+x]/255,i=(y*W+x)*4,k=q*(1-(2*l-1)**2*.6);d[i]+=k;d[i+1]+=k;d[i+2]+=k}}}
/* ---------- coordenadas e máscaras ---------- */
function frameMap(c,it){const R=cropRect(it.rw,it.rh,it.crop);return{ax:R.x/it.rw,bx:R.w/it.rw/c.width,ay:R.y/it.rh,by:R.h/it.rh/c.height}}
const toFrame=(it,nx,ny)=>{const R=cropRect(it.rw,it.rh,it.crop);return[(R.x+nx*R.w)/it.rw,(R.y+ny*R.h)/it.rh]};
const newM=it=>{const s=384/Math.max(it.rw,it.rh);return{m:new Uint8Array(Math.round(it.rw*s)*Math.round(it.rh*s)),mw:Math.round(it.rw*s),mh:Math.round(it.rh*s)}};
function paintM(it,M,u,v,sizePct,erase,soft){const S=Math.max(it.rw,it.rh),r=sizePct/100*S/2,cx=u*it.rw,cy=v*it.rh;
 const x0=Math.max(0,Math.floor((cx-r)/it.rw*M.mw)),x1=Math.min(M.mw-1,Math.ceil((cx+r)/it.rw*M.mw)),y0=Math.max(0,Math.floor((cy-r)/it.rh*M.mh)),y1=Math.min(M.mh-1,Math.ceil((cy+r)/it.rh*M.mh));
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const dx=(x+.5)/M.mw*it.rw-cx,dy=(y+.5)/M.mh*it.rh-cy,q=Math.sqrt(dx*dx+dy*dy)/r;if(q>=1)continue;const a=soft?255*cl((1-q)/.6):255,i=y*M.mw+x;
  M.m[i]=erase?Math.max(0,M.m[i]-a):Math.max(M.m[i],a)}}
const sm=t=>t*t*(3-2*t);
function maskAlpha(c,it,mk){const W=c.width,H=c.height,a=new Float32Array(W*H),f=frameMap(c,it);
 if(mk.t=="brush"&&mk.M){const M=mk.M;for(let y=0;y<H;y++){const fy=(f.ay+f.by*(y+.5))*M.mh-.5;for(let x=0;x<W;x++)a[y*W+x]=bilin(M.m,M.mw,M.mh,(f.ax+f.bx*(x+.5))*M.mw-.5,fy)/255}}
 else if(mk.t=="lin"){const dx=(mk.x2-mk.x1)*it.rw,dy=(mk.y2-mk.y1)*it.rh,L2=dx*dx+dy*dy||1;for(let y=0;y<H;y++){const fy=f.ay+f.by*(y+.5);for(let x=0;x<W;x++){const fx=f.ax+f.bx*(x+.5),t=((fx-mk.x1)*it.rw*dx+(fy-mk.y1)*it.rh*dy)/L2;a[y*W+x]=1-sm(cl(t))}}}
 else if(mk.t=="rad"){const fe=mk.fe==null?.5:mk.fe;for(let y=0;y<H;y++){const fy=f.ay+f.by*(y+.5);for(let x=0;x<W;x++){const fx=f.ax+f.bx*(x+.5),d=Math.hypot((fx-mk.cx)/mk.rx,(fy-mk.cy)/mk.ry);a[y*W+x]=1-sm(cl((d-(1-fe))/Math.max(.05,fe)))}}}
 else if(mk.t=="person"||mk.t=="bg"){const sg=it.seg;if(!sg)return null;const key=W+"x"+H;if(sg.rk!==key){sg.r=refineMask(c,sg);sg.rk=key}const M=sg.r;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const m=bilin(M.m,M.w,M.h,(x+.5)*M.w/W-.5,(y+.5)*M.h/H-.5);a[y*W+x]=mk.t=="bg"?1-Math.min(1,m*1.25):Math.min(1,m*1.25)}}
 else return null;
 if(mk.inv)for(let i=0;i<a.length;i++)a[i]=1-a[i];
 return a}
function bgMask(c,sg,it){if(sg.rk!==c.width+"x"+c.height){sg.r=refineMask(c,sg);sg.rk=c.width+"x"+c.height}const M=sg.r;if(!it||(!it.kp&&!it.bp))return M;
 const f=frameMap(c,it),m=new Float32Array(M.m),Wd=c.width,Hd=c.height;
 for(let y=0;y<M.h;y++)for(let x=0;x<M.w;x++){const fx=f.ax+f.bx*(x+.5)/M.w*Wd,fy=f.ay+f.by*(y+.5)/M.h*Hd,i=y*M.w+x;let v=m[i];
  if(it.kp){const q=it.kp;v=Math.max(v,bilin(q.m,q.mw,q.mh,fx*q.mw-.5,fy*q.mh-.5)/255)}
  if(it.bp){const q=it.bp;v*=1-bilin(q.m,q.mw,q.mh,fx*q.mw-.5,fy*q.mh-.5)/255}m[i]=v}
 return{w:M.w,h:M.h,m}}
const mkAny=mk=>MADJ.some(s=>mk.adj&&mk.adj[s[0]]);
/* ---------- aplicação ---------- */
async function lrPrep(it){if((it.lm||[]).some(m=>(m.t=="person"||m.t=="bg")&&mkAny(m)))try{await subject(it)}catch{}}
function healCached(c,it){if(!it.ha)return;const k=it.v+"|"+(it.hv||0)+"|"+c.width;if(it.hcK!==k||!it.hcC){const t=document.createElement("canvas");t.width=c.width;t.height=c.height;t.getContext("2d").drawImage(c,0,0);healImg(t,it);it.hcC=t;it.hcK=k}
 c.getContext("2d").drawImage(it.hcC,0,0)}
function lrApply(c,it){const p=it.lr||{},lm=(it.lm||[]).filter(mkAny),any=lrAny(it)||lm.length;if(!any)return;const x=c.getContext("2d"),W=c.width,H=c.height,im=x.getImageData(0,0,W,H),d=im.data;
 if(lrAny(it)){toneApply(d,p);satApply(d,p.sat,p.vib);hslApply(d,it.hsl);splitApply(d,p);spatial(d,W,H,p)}
 for(const mk of lm){const a=maskAlpha(c,it,mk);if(!a)continue;const t=d.slice();toneApply(t,mk.adj);satApply(t,mk.adj.sat,0);const opk=mk.op==null?1:mk.op/100;for(let i=0;i<a.length;i++){const k=a[i]*opk;if(k<=.002)continue;for(let q=0;q<3;q++)d[i*4+q]+=(t[i*4+q]-d[i*4+q])*k}}
 x.putImageData(im,0,0)}
function lrOverlay(c,it){const x=c.getContext("2d"),W=c.width,H=c.height,f=frameMap(c,it);
 const tint=(M,col)=>{if(!M)return;const t=document.createElement("canvas");t.width=M.mw;t.height=M.mh;const g=t.getContext("2d"),im=g.createImageData(M.mw,M.mh);for(let i=0;i<M.m.length;i++){im.data[i*4]=col[0];im.data[i*4+1]=col[1];im.data[i*4+2]=col[2];im.data[i*4+3]=M.m[i]*.5}g.putImageData(im,0,0);
  const R=cropRect(it.rw,it.rh,it.crop);x.drawImage(t,R.x/it.rw*M.mw,R.y/it.rh*M.mh,R.w/it.rw*M.mw,R.h/it.rh*M.mh,0,0,W,H)};
 if(it.hm)tint(it.hm,[255,40,40]);if(LT.tool=="keep"||LT.tool=="more"){tint(it.kp,[40,200,90]);tint(it.bp,[255,150,30])}
 const mk=(it.lm||[])[LT.mask];if(mk&&mk.t=="brush"&&(LT.tool=="brush"||LT.tool=="shadow"||LT.mask>=0))tint(mk.M,[40,120,255]);
 if(mk&&mk.t=="lin"){const px=u=>(u-f.ax)/f.bx,py=v=>(v-f.ay)/f.by;x.save();x.strokeStyle="#4af";x.lineWidth=2;x.beginPath();x.moveTo(px(mk.x1),py(mk.y1));x.lineTo(px(mk.x2),py(mk.y2));x.stroke();x.restore()}
 if(mk&&mk.t=="rad"){x.save();x.strokeStyle="#4af";x.lineWidth=2;x.beginPath();x.ellipse((mk.cx-f.ax)/f.bx,(mk.cy-f.ay)/f.by,mk.rx/f.bx,mk.ry/f.by,0,0,7);x.stroke();x.restore()}}
/* ---------- automático ---------- */
async function autoLR(it){const c=await decode(it,420);process(c,it.stats);const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data,h=new Array(256).fill(0);let n=0,sr=0,sb=0,m=0,ss=0;
 for(let i=0;i<d.length;i+=4){const l=Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2]);h[l]++;n++;const mx=Math.max(d[i],d[i+1],d[i+2]),mi=Math.min(d[i],d[i+1],d[i+2]);ss+=mx?(mx-mi)/mx:0;if(l>70&&l<200&&mx-mi<mx*.2){sr+=d[i]-d[i+2];m++}}
 const pc=q=>{let a=0;for(let i=0;i<256;i++){a+=h[i];if(a>=n*q)return i}return 255},p5=pc(.05),p50=pc(.5),p95=pc(.95),p99=pc(.99),lr=lrOf(it);
 let ev=Math.max(-1.4,Math.min(1.4,2.2*Math.log2(138/Math.max(40,p50))*.75));if(Math.abs(ev)<.08)ev=0;
 const p95n=Math.min(255,p95*2**(ev/2.2)),hi=p95n>238||p99>252?-Math.min(80,Math.round((p95n-225)*3.5)):0,sh=p50<115||p5<20?Math.min(55,Math.round(25+(115-Math.min(115,p50))*.8)):0,bl=p5>40?-Math.min(35,Math.round((p5-35)*1.2)):0;
 let tmp=0;const rb=m>n*.04?sr/m:null;if(rb!=null)tmp=Math.max(-30,Math.min(30,Math.round(-(rb-4)/.78)));else{const all=0;tmp=0}
 const S=ss/n,rng=p95-p5;
 Object.assign(lr,{ev:+ev.toFixed(2),hi:Math.max(-80,hi),sh,bl,tmp,tex:8,cla:rng<150?14:8,vib:S<.28?14:S<.38?8:3,nr:p50<125?22:10,vig:-8,dh:rng<120?10:0,co:rng<110?8:0});return lr}
/* ---------- salvamento ---------- */
const DB="mps-migr",idbOpen=()=>new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore("s");r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const idbGet=async k=>{const db=await idbOpen();return new Promise((ok,no)=>{const r=db.transaction("s").objectStore("s").get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})};
const idbSet=async(k,v)=>{const db=await idbOpen();return new Promise((ok,no)=>{const t=db.transaction("s","readwrite");t.objectStore("s").put(v,k);t.oncomplete=()=>ok();t.onerror=()=>no(t.error)})};
const MF=["kp","bp","name","ori","rot","flip","crop","stats","thumb","body","lr","hsl","lm","bgv","ha","rw","rh"];let bsig="",pt;
function persistLater(){clearTimeout(pt);pt=setTimeout(persistNow,2500);clearTimeout(ct);ct=setTimeout(()=>lrCommit(list[cur]),450)}
async function persistNow(){if(!list.length)return;try{const sig=list.map(i=>i.name+(i.blob&&i.blob.size)).join("|");
 if(sig!==bsig){await idbSet("blobs",list.map(i=>i.blob));bsig=sig}
 await idbSet("meta",list.map(it=>{const o={};for(const k of MF)if(it[k]!==undefined)o[k]=it[k];return o}));$("lrsave").textContent="Salvo neste aparelho ✓"}catch{$("lrsave").textContent="Não consegui salvar automaticamente."}}
async function restoreSaved(){try{let items;const meta=await idbGet("meta"),bl=await idbGet("blobs");
 if(meta&&bl&&meta.length==bl.length)items=meta.map((m,i)=>({...m,blob:bl[i]}));else{const s=await idbGet("state");items=Array.isArray(s)?s:s&&s.items}
 if(!items||!items.length)return false;list.length=0;for(const it of items){delete it.prev;delete it.faces;delete it.seg;delete it.rawc;it.v=0;list.push(it)}cur=0;bsig=list.map(i=>i.name+(i.blob&&i.blob.size)).join("|");buildThumbs();return true}catch{return false}}
function buildThumbs(){$("thumbs").replaceChildren(...list.map((it,i)=>{const t=new Image();t.src=it.thumb;t.alt=it.name;t.className=i==cur?"on":"";t.onclick=()=>{cur=i;syncBody();syncCrop();paintThumbs();render()};return t}));
 $("view").hidden=!list.length;$("msg").textContent=`${list.length} foto(s) carregada(s).`;syncBody();syncCrop();buttons();paintThumbs();render()}
function paintThumbs(){[...$("thumbs").children].forEach((n,j)=>{n.className=(j==cur?"on ":"")+(list[j]&&list[j].sel?"sel":"")})}
/* ---------- interface ---------- */
const fmtV=(v,st,mi)=>st<1?(+v).toFixed(2):(mi<0&&v>0?"+":"")+Math.round(v);
const rowS=(par,key,lab,min,max,step,get,set,def=0)=>{const l=document.createElement("label"),hd=document.createElement("span"),nm=document.createElement("span"),ou=document.createElement("output"),i=document.createElement("input");hd.className="lb";nm.textContent=lab;hd.append(nm,ou);
 i.type="range";i.min=min;i.max=max;i.step=step;i.setAttribute("aria-label",lab);const paint=()=>{ou.textContent=fmtV(i.value,step,min);ou.style.opacity=+i.value==def?.5:1};i.value=get()||def;paint();
 i.oninput=()=>{set(+i.value);paint();stale();later()};i.ondblclick=()=>{i.value=def;set(def);paint();stale();later()};l.append(hd,i);par.append(l);return()=>{i.value=get()||def;paint()}};
const syncs=[];
function syncLR(){if(list[cur]&&!list[cur]._h)lrCommit(list[cur]);syncs.forEach(f=>f());drawMasks();$("f_bg").value=(list[cur]&&list[cur].bgv)||0}
window.syncLR=syncLR;
function build(){const css=document.createElement("style");css.textContent="#thumbs img.sel{outline:3px solid #2a8;outline-offset:-3px}details.lr{border:1px solid var(--ln);border-radius:10px;padding:8px}details.lr summary{cursor:pointer;font-weight:600;font-size:14px}details.lr>*:not(summary){margin-top:8px}.hs{display:flex;gap:4px;flex-wrap:wrap}.hs button{padding:6px 8px;font-size:13px}.lb{display:flex;justify-content:space-between;gap:8px}.lb output{color:var(--tx);font-variant-numeric:tabular-nums;font-size:13px}details.lr summary{list-style:none;display:flex;justify-content:space-between}details.lr summary::after{content:'▾';color:var(--mu)}details.lr[open] summary::after{content:'▴'}#hist{width:100%;height:72px;background:#0003;border-radius:8px;display:block}label.ck{display:flex;gap:8px;align-items:center;flex:0 0 auto}#tb button{padding:7px 4px;font-size:13px;flex:1 1 auto}#tb button[data-t].on,#tb button.on{background:var(--ac);color:#fff}#tb2{display:grid;gap:6px}#tb_hint{min-height:1em}#ring{position:fixed;pointer-events:none;border:2px solid #fff;box-shadow:0 0 0 1px #000a,inset 0 0 0 1px #000a;border-radius:50%;z-index:50;display:none}.rg{font-size:13px;padding:6px 10px}";document.head.append(css);
 const sec=document.createElement("section");sec.id="lrsec";const crop=$("aspects").closest("section");crop.after(sec);
 sec.innerHTML='<h2>Ajustes (estilo Lightroom)</h2><small>Valem só para a foto atual. Toque duas vezes em um controle para zerar.</small><div class="row"><button id="lr_auto" class="pri">Automático completo desta foto</button><button id="lr_zero">Zerar ajustes</button></div><button id="lr_autoall">Automático completo em TODAS as fotos</button><small>O automático ajusta luz, sombras, realces, cor, clareza, textura, ruído e vinheta de cada foto.</small><small>Looks prontos (somam aos ajustes de luz e cor):</small><div class="row hs" id="looks"></div><small id="lrsave"></small>';
 for(const[g,ss]of SLG){const d=document.createElement("details");d.className="lr";d.open=g=="Básico";const s=document.createElement("summary");s.textContent=g;d.append(s);
  if(g=="Básico"){const hc=document.createElement("canvas");hc.id="hist";hc.width=256;hc.height=72;d.append(hc)}
  for(const[k,lab,mi,ma,st]of ss)syncs.push(rowS(d,k,lab,mi,ma,st,()=>list[cur]&&lrOf(list[cur])[k],v=>{if(list[cur])lrOf(list[cur])[k]=v},0));
  const rg=document.createElement("button");rg.className="rg";rg.textContent="Zerar este grupo";rg.onclick=()=>{const it=list[cur];if(!it)return;ss.forEach(s=>delete lrOf(it)[s[0]]);syncLR();stale();later()};d.append(rg);sec.append(d)}
 /* HSL */
 const hd=document.createElement("details");hd.className="lr";hd.innerHTML="<summary>Cores (HSL)</summary>";const mr=document.createElement("div");mr.className="row";["Matiz","Saturação","Luminância"].forEach((n,i)=>{const b=document.createElement("button");b.textContent=n;b.onclick=()=>{LT.hslMode=i;[...mr.children].forEach((x,j)=>x.className=j==i?"on":"");syncs.forEach(f=>f())};if(!i)b.className="on";mr.append(b)});hd.append(mr);
 HN.forEach((n,k)=>syncs.push(rowS(hd,"hsl"+k,n,-100,100,1,()=>list[cur]&&hsOf(list[cur])["hsl"[0]=="h"?["h","s","l"][LT.hslMode]:"h"][k],v=>{if(list[cur])hsOf(list[cur])[["h","s","l"][LT.hslMode]][k]=v},0)));
 [...hd.querySelectorAll("label")].forEach((l,k)=>l.style.borderLeft="4px solid "+HC[k]);sec.append(hd);
 /* remoção de objetos */
 const rd=document.createElement("section");rd.id="rmsec";rd.innerHTML='<h2>Remover objetos e pessoas</h2><small>Toque em "Pincel de remoção", pinte por cima do objeto ou da pessoa que quer tirar (pode pintar com o dedo na foto) e toque em "Remover agora". O app preenche com o fundo em volta. Funciona melhor em pessoas pequenas ou ao fundo e com fundo simples.</small><div class="row"><button id="hl_on">Pincel de remoção</button><button id="hl_go" class="pri">Remover agora</button></div><small>O tamanho do pincel fica logo acima, abaixo da foto.</small><div class="row"><button id="hl_clr">Limpar pintura</button><button id="hl_undo">Desfazer última</button><button id="hl_undoall">Desfazer todas</button></div><small id="hlmsg"></small>';
 /* máscaras */
 const md=document.createElement("details");md.className="lr";md.innerHTML='<summary>Máscaras locais e sombras</summary><small>Escolha o tipo, pinte ou arraste na foto e ajuste só aquela área.</small><div class="row"><button data-m="brush">Pincel</button><button data-m="shadow">Tirar sombra</button><button data-m="lin">Gradiente</button><button data-m="rad">Radial</button></div><div class="row"><button data-m="person">Pessoa</button><button data-m="bg">Fundo</button></div><div id="mlist" class="hs"></div><div id="madj"></div><small id="mmsg"></small>';sec.append(md);
 /* fundo, seleção */
 const sel=document.createElement("section");sel.id="selsec";sel.innerHTML='<h2>Escolher fotos</h2><small>Ligue para tocar nas miniaturas e marcar várias fotos. Depois aplique desfoque, ajustes ou automático só nelas.</small><label style="display:flex;gap:8px"><input id="sel_on" type="checkbox">Marcar fotos tocando nas miniaturas</label><div class="row"><button id="sel_all">Marcar todas</button><button id="sel_none">Desmarcar</button></div><div class="row"><button id="sel_bg">Aplicar desfoque às marcadas</button><button id="sel_nobg">Tirar desfoque das marcadas</button></div><div class="row"><button id="sel_copy">Copiar ajustes desta foto</button><button id="sel_paste">Colar nas marcadas</button></div><button id="sel_auto" class="pri">Automático completo nas marcadas (ou em todas)</button><small id="selmsg"></small>';$("thumbs").closest("section").after(sel);
 sel.after(rd);Object.keys(LOOKS).forEach(n=>{const b=document.createElement("button");b.textContent=n;b.onclick=()=>applyLook(n);$("looks").append(b)});hook()}

const SZ=()=>+$("tb_size").value,ER=()=>$("tb_erase").checked;
const BR=["heal","brush","shadow","keep","more"],HINT={heal:"Pinte sobre o que quer remover e toque em Remover agora.",brush:"Pinte a área que quer ajustar e use os controles da máscara.",shadow:"Pinte a sombra que quer clarear.",keep:"Pinte o que deve ficar nítido.",more:"Pinte o que deve ser desfocado.",lin:"Arraste na foto do começo ao fim do degradê.",rad:"Arraste do centro até a borda da área."};
function syncTb(){const t=LT.tool;$("tb2").hidden=!t;$("tb_szl").style.display=BR.includes(t)?"":"none";$("tb_go").hidden=t!="heal";$("tb_hint").textContent=t?HINT[t]:"";
 $("tb").querySelectorAll("button[data-t]").forEach(b=>b.className=b.dataset.t==t?"on":"");$("hl_on")&&($("hl_on").className=t=="heal"?"on":"");$("bk_keep")&&($("bk_keep").className=t=="keep"?"on":"");$("bk_more")&&($("bk_more").className=t=="more"?"on":"");$("cv").style.touchAction=t?"none":"";if(!t)$("ring").style.display="none"}
function setTool(t){const it=list[cur];if(!it)return;LT.tool=LT.tool==t?null:t;if(LT.tool!="brush"&&LT.tool!="shadow"&&LT.tool!="lin"&&LT.tool!="rad")LT.mask=LT.tool?-1:LT.mask;
 if(LT.tool=="heal"&&!it.hm)it.hm=newM(it);if(LT.tool=="keep"&&!it.kp)it.kp=newM(it);if(LT.tool=="more"&&!it.bp)it.bp=newM(it);if((LT.tool=="keep"||LT.tool=="more")&&!(it.bgv>0)){it.bgv=55;$("f_bg").value=55}syncTb();later()}
/* desfazer / refazer (luz, cor, HSL e desfoque de cada foto) */
const snapOf=it=>JSON.stringify({lr:it.lr||{},hsl:it.hsl||null,bgv:it.bgv||0});let ct;
function lrCommit(it){if(!it)return;const s=snapOf(it);if(!it._h){it._h=[s];it._hi=0;return}if(it._h[it._hi]===s)return;it._h.length=it._hi+1;it._h.push(s);if(it._h.length>60)it._h.shift();it._hi=it._h.length-1}
function lrUndo(d){const it=list[cur];if(!it)return;lrCommit(it);const j=(it._hi||0)+d;if(!it._h||j<0||j>=it._h.length)return;it._hi=j;const s=JSON.parse(it._h[j]);it.lr=s.lr;it.hsl=s.hsl;it.bgv=s.bgv;syncLR();stale();later()}
/* histograma */
function lrHist(c){const hc=$("hist");if(!hc||!c.width)return;const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data,B=[0,1,2,3].map(()=>new Float32Array(256));let n=0;
 for(let i=0;i<d.length;i+=16){B[0][d[i]]++;B[1][d[i+1]]++;B[2][d[i+2]]++;B[3][Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2])]++;n++}
 const g=hc.getContext("2d"),W=256,H=72;g.clearRect(0,0,W,H);const mx=Math.max(...B.flatMap(a=>[...a.slice(2,254)]).map(v=>Math.sqrt(v)))||1;g.globalCompositeOperation="lighter";
 [["#f33",0],["#3d4",1],["#38f",2]].forEach(([col,k])=>{g.fillStyle=col+"7";g.beginPath();g.moveTo(0,H);for(let x=0;x<256;x++)g.lineTo(x,H-Math.min(1,Math.sqrt(B[k][x])/mx)*(H-4));g.lineTo(255,H);g.fill()});
 g.globalCompositeOperation="source-over";g.strokeStyle="#fffc";g.lineWidth=1;g.beginPath();for(let x=0;x<256;x++){const y=H-Math.min(1,Math.sqrt(B[3][x])/mx)*(H-4);x?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();
 const sh=(B[3][0]+B[3][1])/n,hi=(B[3][254]+B[3][255])/n;g.fillStyle="#58f";if(sh>.01){g.beginPath();g.moveTo(2,2);g.lineTo(14,2);g.lineTo(2,14);g.fill()}g.fillStyle="#f55";if(hi>.01){g.beginPath();g.moveTo(254,2);g.lineTo(242,2);g.lineTo(254,14);g.fill()}}
/* looks */
const LOOKS={Natural:{},Vivo:{co:15,vib:25,sat:6,cla:10},Suave:{co:-10,sh:22,hi:-12,bl:12,vib:-6},"Retrato quente":{tmp:8,sh:14,co:8,vib:-8,cla:-8},Matte:{bl:35,co:-10,sat:-10,wh:-8},Dramático:{co:30,hi:-30,sh:-12,cla:28,vig:-28},Cinema:{co:12,gsH:205,gsS:28,ghH:35,ghS:22,vig:-12},"P&B":{sat:-100,co:18,cla:12}};
const KEEP=["ev","hi","sh","wh","bl","tmp","tint"];
function applyLook(n){const it=list[cur];if(!it)return;const o=lrOf(it),base={};KEEP.forEach(k=>{if(o[k])base[k]=o[k]});it.lr={...base};for(const[k,v]of Object.entries(LOOKS[n])){it.lr[k]=(k=="hi"||k=="sh"||k=="bl"||k=="wh"||k=="tmp")?(it.lr[k]||0)+v:v}it.hsl=it.hsl;syncLR();stale();later()}

function drawMasks(){const it=list[cur],ml=$("mlist"),ma=$("madj");if(!ml)return;ml.replaceChildren();ma.replaceChildren();const L=(it&&it.lm)||[];
 const names={brush:"Pincel",shadow:"Sombra",lin:"Gradiente",rad:"Radial",person:"Pessoa",bg:"Fundo"};
 L.forEach((mk,i)=>{const b=document.createElement("button");b.textContent=(names[mk.k||mk.t])+" "+(i+1);b.className=i==LT.mask?"on":"";b.onclick=()=>{LT.mask=i;LT.tool=mk.t=="brush"?(mk.k=="shadow"?"shadow":"brush"):mk.t=="lin"||mk.t=="rad"?mk.t:null;drawMasks();syncTb();later()};ml.append(b)});
 const mk=L[LT.mask];if(!mk)return;
 for(const[k,lab,mi,ma2,st]of MADJ)rowS(ma,k,lab,mi,ma2,st,()=>mk.adj[k],v=>{mk.adj[k]=v},0);
 rowS(ma,"op","Intensidade da máscara",0,100,1,()=>mk.op==null?100:mk.op,v=>{mk.op=v},100);
 if(mk.t=="rad")rowS(ma,"fe","Suavidade da borda",5,100,1,()=>Math.round((mk.fe==null?.5:mk.fe)*100),v=>{mk.fe=v/100},50);
 const iv=document.createElement("label");iv.style.display="flex";iv.style.gap="8px";iv.innerHTML='<input type="checkbox">Inverter área';iv.firstChild.checked=!!mk.inv;iv.firstChild.onchange=()=>{mk.inv=iv.firstChild.checked;stale();later()};ma.append(iv);
 const del=document.createElement("button");del.textContent="Apagar esta máscara";del.onclick=()=>{L.splice(LT.mask,1);LT.mask=-1;LT.tool=null;stale();drawMasks();later()};ma.append(del)}
function addMask(kind){const it=list[cur];if(!it)return;const adj={},t=kind=="shadow"?"brush":kind;
 if(kind=="shadow"){adj.sh=70;adj.ev=.3;adj.co=-15}
 const mk={t,k:kind,adj};if(t=="brush")mk.M=newM(it);if(t=="lin"){mk.x1=.5;mk.y1=0;mk.x2=.5;mk.y2=.5;adj.ev=-.4}if(t=="rad"){mk.cx=.5;mk.cy=.5;mk.rx=.3;mk.ry=.3;mk.fe=.5;adj.ev=.4}if(t=="bg"){adj.ev=-.3}if(t=="person"){adj.ev=.2}
 (it.lm||(it.lm=[])).push(mk);LT.mask=it.lm.length-1;LT.tool=t=="brush"?(kind=="shadow"?"shadow":"brush"):t=="lin"||t=="rad"?t:null;LT.erase=false;
 $("mmsg").textContent=t=="brush"?(kind=="shadow"?"Pinte a sombra que quer clarear.":"Pinte a área que quer ajustar."):t=="lin"?"Arraste na foto do começo ao fim do degradê.":t=="rad"?"Arraste do centro até a borda da área.":"Ajuste os controles abaixo.";
  drawMasks();syncTb();stale();later()}
function hook(){
 const ring=document.createElement("div");ring.id="ring";document.body.append(ring);
 $("tb").querySelectorAll("button[data-t]").forEach(b=>b.onclick=()=>{const t=b.dataset.t;if(t=="heal")setTool("heal");else if(LT.tool==t){LT.tool=null;syncTb();later()}else addMask(t)});
 $("tb_undo").onclick=()=>lrUndo(-1);$("tb_redo").onclick=()=>lrUndo(1);$("tb_done").onclick=()=>{LT.tool=null;syncTb();later()};$("tb_go").onclick=()=>$("hl_go").click();
 $("hl_on").onclick=()=>setTool("heal");$("hl_undoall");
 document.addEventListener("keydown",e=>{const t=e.target&&e.target.tagName;if(t=="INPUT"||t=="TEXTAREA"||t=="SELECT")return;const k=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&k=="z"){e.preventDefault();lrUndo(e.shiftKey?1:-1)}else if((e.ctrlKey||e.metaKey)&&k=="y"){e.preventDefault();lrUndo(1)}
  else if(k=="arrowleft"&&cur>0)$("thumbs").children[cur-1].click();else if(k=="arrowright"&&cur<list.length-1)$("thumbs").children[cur+1].click();
  else if(k=="["){$("tb_size").value=Math.max(1,SZ()-2)}else if(k=="]"){$("tb_size").value=Math.min(30,SZ()+2)}else if(k=="escape"&&LT.tool){LT.tool=null;syncTb();later()}});
 $("lr_auto").onclick=async()=>{const it=list[cur];if(!it)return;await autoLR(it);syncLR();stale();later()};
 $("lr_autoall").onclick=()=>autoBatch(list,$("lrsave"));
 $("lr_zero").onclick=()=>{const it=list[cur];if(!it)return;it.lr={};it.hsl=null;it.lm=[];LT.mask=-1;syncLR();stale();later()};
 $("mlist").parentElement.querySelectorAll("button[data-m]").forEach(b=>b.onclick=()=>addMask(b.dataset.m));
 $("hl_go").onclick=async()=>{const it=list[cur];if(!it||!it.hm||!it.hm.m.some(v=>v>100)){$("hlmsg").textContent="Pinte primeiro a área a remover.";return}
  $("hlmsg").textContent="Removendo…";await new Promise(r=>setTimeout(r,30));(it.hs||(it.hs=[])).push(it.ha?{m:it.ha.m.slice(),mw:it.ha.mw,mh:it.ha.mh}:null);if(it.hs.length>12)it.hs.shift();const A=it.ha||(it.ha=newM(it));for(let i=0;i<A.m.length;i++)A.m[i]=Math.max(A.m[i],it.hm.m[i]);it.hm=newM(it);it.hv=(it.hv||0)+1;stale();await render();$("hlmsg").textContent="Pronto. Pode pintar outra coisa ou desfazer.";persistLater()};
 $("hl_clr").onclick=()=>{const it=list[cur];if(it){it.hm=newM(it);later()}};
 $("hl_undo").onclick=()=>{const it=list[cur];if(!it)return;if(it.hs&&it.hs.length)it.ha=it.hs.pop();else it.ha=null;it.hv=(it.hv||0)+1;it.hcC=null;stale();later();$("hlmsg").textContent="Última remoção desfeita."};
 $("hl_undoall").onclick=()=>{const it=list[cur];if(it){it.ha=null;it.hs=[];it.hv=(it.hv||0)+1;it.hcC=null;stale();later();$("hlmsg").textContent="Todas as remoções desfeitas."}};
 $("f_bg").oninput=()=>{const it=list[cur];if(it){it.bgv=val("f_bg");stale();later()}};
 $("bgauto").onclick=()=>{const it=list[cur];if(!it)return;it.bgv=55;$("f_bg").value=55;stale();later()};
 $("bgoff").onclick=()=>{const it=list[cur];if(!it)return;it.bgv=0;$("f_bg").value=0;$("bgmsg").textContent="";stale();later()};
const bgp=document.createElement("div");bgp.innerHTML='<small>Se o desfoque pegou onde não devia, pinte de verde para manter nítido. Para desfocar mais uma área, pinte de laranja.</small><div class="row"><button id="bk_keep">Manter nítido (verde)</button><button id="bk_more">Desfocar aqui (laranja)</button></div><button id="bk_clr">Limpar pinturas desta foto</button>';$("bgmsg").after(bgp);
 const bkTool=t=>setTool(t);
 $("bk_keep").onclick=()=>bkTool("keep");$("bk_more").onclick=()=>bkTool("more");$("bk_clr").onclick=()=>{const it=list[cur];if(it){it.kp=it.bp=null;stale();later()}};
 $("sel_on").onchange=()=>{LT.sel=$("sel_on").checked};
 const T=$("thumbs");T.addEventListener("click",e=>{if(!LT.sel)return;const i=[...T.children].indexOf(e.target);if(i<0)return;e.stopImmediatePropagation();e.preventDefault();list[i].sel=!list[i].sel;paintThumbs();$("selmsg").textContent=list.filter(x=>x.sel).length+" foto(s) marcada(s)."},true);
 const targets=()=>list.filter(x=>x.sel);
 $("sel_all").onclick=()=>{list.forEach(x=>x.sel=true);paintThumbs();$("selmsg").textContent=list.length+" marcadas."};
 $("sel_none").onclick=()=>{list.forEach(x=>x.sel=false);paintThumbs();$("selmsg").textContent="Nenhuma marcada."};
 $("sel_bg").onclick=()=>{const v=val("f_bg")||55,t=targets();t.forEach(x=>x.bgv=v);$("selmsg").textContent=`Desfoque ${v}% aplicado em ${t.length} foto(s). Fotos sem pessoa ficam sem desfoque.`;stale();later();persistLater()};
 $("sel_nobg").onclick=()=>{const t=targets();t.forEach(x=>x.bgv=0);$("selmsg").textContent=`Desfoque tirado de ${t.length} foto(s).`;stale();later();persistLater()};
 $("sel_copy").onclick=()=>{const it=list[cur];if(!it)return;LT.clip=JSON.parse(JSON.stringify({lr:it.lr||{},hsl:it.hsl||null,lm:(it.lm||[]).filter(m=>m.t!="brush"),bgv:it.bgv||0}));$("selmsg").textContent="Ajustes copiados (sem pincéis nem remoções)."};
 $("sel_paste").onclick=()=>{if(!LT.clip){$("selmsg").textContent="Copie primeiro os ajustes de uma foto.";return}const t=targets();t.forEach(x=>{const c=JSON.parse(JSON.stringify(LT.clip));x.lr=c.lr;x.hsl=c.hsl;x.lm=[...(x.lm||[]).filter(m=>m.t=="brush"),...c.lm];x.bgv=c.bgv});$("selmsg").textContent=`Ajustes colados em ${t.length} foto(s).`;syncLR();stale();later();persistLater()};
 const autoBatch=async(t,el)=>{el.textContent="Ajustando "+t.length+" foto(s)…";for(const[i,it]of t.entries()){await autoLR(it);if(i%5==4){el.textContent=`Ajustando… ${i+1}/${t.length}`;await new Promise(r=>setTimeout(r))}}el.textContent=`Automático aplicado em ${t.length} foto(s).`;syncLR();stale();later();persistLater()};
 $("sel_auto").onclick=()=>autoBatch(targets().length?targets():list,$("selmsg"));
 /* pincel e gradientes na foto */
 const cv=$("cv");let drag=null;
 const pos=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]};
 cv.addEventListener("pointerdown",e=>{const it=list[cur];if(!it||!LT.tool||cropMode)return;e.preventDefault();e.stopImmediatePropagation();cv.setPointerCapture(e.pointerId);const[nx,ny]=pos(e),[u,v]=toFrame(it,nx,ny);drag={u,v};
  const mk=(it.lm||[])[LT.mask];if(LT.tool=="heal"){if(!it.hm)it.hm=newM(it);paintM(it,it.hm,u,v,SZ(),ER(),false)}
  else if(LT.tool=="keep"||LT.tool=="more")paintM(it,LT.tool=="keep"?it.kp:it.bp,u,v,SZ(),ER(),true);
  else if(mk&&(LT.tool=="brush"||LT.tool=="shadow"))paintM(it,mk.M,u,v,SZ(),ER(),true);
  else if(mk&&LT.tool=="lin"){mk.x1=mk.x2=u;mk.y1=mk.y2=v}else if(mk&&LT.tool=="rad"){mk.cx=u;mk.cy=v;mk.rx=mk.ry=.02}
  stale();later()},true);
 cv.addEventListener("pointermove",e=>{const it=list[cur];if(!drag||!it)return;e.preventDefault();const[nx,ny]=pos(e),[u,v]=toFrame(it,nx,ny),mk=(it.lm||[])[LT.mask];
  if(LT.tool=="heal")paintM(it,it.hm,u,v,SZ(),ER(),false);
  else if(LT.tool=="keep"||LT.tool=="more")paintM(it,LT.tool=="keep"?it.kp:it.bp,u,v,SZ(),ER(),true);
  else if(mk&&(LT.tool=="brush"||LT.tool=="shadow"))paintM(it,mk.M,u,v,SZ(),ER(),true);
  else if(mk&&LT.tool=="lin"){mk.x2=u;mk.y2=v}else if(mk&&LT.tool=="rad"){mk.rx=Math.max(.02,Math.abs(u-mk.cx));mk.ry=Math.max(.02,Math.abs(v-mk.cy))}
  later()},true);
 cv.addEventListener("pointermove",e=>{const it=list[cur],t=LT.tool;if(!it||!BR.includes(t)||cropMode){ring.style.display="none";return}const r=cv.getBoundingClientRect(),R=cropRect(it.rw,it.rh,it.crop),dia=SZ()/100*Math.max(it.rw,it.rh)*(r.width/R.w);ring.style.cssText=`display:block;width:${dia}px;height:${dia}px;left:${e.clientX-dia/2}px;top:${e.clientY-dia/2}px`});
 cv.addEventListener("pointerleave",()=>ring.style.display="none");
 const up=()=>{if(drag){drag=null;persistLater()}};cv.addEventListener("pointerup",up,true);cv.addEventListener("pointercancel",up,true);
 /* restaurar */
 idbGet("meta").then(async m=>{const s=m||await idbGet("state");if(s&&(s.length||(s.items&&s.items.length))){const b=document.createElement("button");b.className="pri";b.textContent="Restaurar fotos e edições salvas";b.onclick=async()=>{b.textContent="Restaurando…";if(await restoreSaved())b.remove();else b.textContent="Não encontrei nada salvo."};$("msg").before(b)}}).catch(()=>{})}
build();syncLR();
