/* Desfoque de fundo: separa as pessoas do fundo no próprio aparelho (MediaPipe) */
let segP=null;
const MPV="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MPM="https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
function initSeg(){return segP||(segP=(async()=>{const V=await import(MPV+"/vision_bundle.mjs"),fs=await V.FilesetResolver.forVisionTasks(MPV+"/wasm"),
 mk=d=>V.ImageSegmenter.createFromOptions(fs,{baseOptions:{modelAssetPath:MPM,delegate:d},runningMode:"IMAGE",outputConfidenceMasks:true,outputCategoryMask:false}),
 probe=s=>{const t=document.createElement("canvas");t.width=t.height=64;const r=s.segment(t);(r.confidenceMasks||[]).forEach(q=>q.close());r.close&&r.close()};
 let s;try{s=await mk("GPU");probe(s)}catch{try{s&&s.close()}catch{}s=await mk("CPU");probe(s)}return s})().catch(e=>{segP=null;throw e}))}
/* devolve {w,h,m}: m = chance (0 a 1) de cada ponto ser pessoa */
async function findSubject(c){const s=await initSeg(),r=s.segment(c),ms=r.confidenceMasks||[];if(!ms.length){r.close&&r.close();throw new Error("seg")}
 const L=(s.getLabels&&s.getLabels())||[],k=L.findIndex(n=>/person|foreground|selfie/i.test(n)),m=ms[k>=0&&k<ms.length?k:ms.length>1?1:0],
 o={w:m.width,h:m.height,m:Float32Array.from(m.getAsFloat32Array())};ms.forEach(q=>q.close());r.close&&r.close();return o}
function bilin(a,w,h,x,y){x=x<0?0:x>w-1.001?w-1.001:x;y=y<0?0:y>h-1.001?h-1.001:y;const X=x|0,Y=y|0,u=x-X,v=y-Y,q=Y*w+X;
 return(a[q]*(1-u)+a[q+1]*u)*(1-v)+(a[q+w]*(1-u)+a[q+w+1]*u)*v}
/* A máscara do modelo é pequena (256 px). Aqui ela é ajustada às bordas reais da foto (filtro guiado) para não "comer" cabelo e roupa. */
function refineMask(c,sg){const sc=Math.min(1,512/Math.max(c.width,c.height)),w=Math.max(8,Math.round(c.width*sc)),h=Math.max(8,Math.round(c.height*sc)),
 t=document.createElement("canvas");t.width=w;t.height=h;const g=t.getContext("2d");g.drawImage(c,0,0,w,h);const d=g.getImageData(0,0,w,h).data,I=new Float32Array(w*h),p=new Float32Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;I[i]=(.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2])/255;p[i]=bilin(sg.m,sg.w,sg.h,(x+.5)*sg.w/w-.5,(y+.5)*sg.h/h-.5)}
 const r=Math.max(2,Math.round(w/80)),bb=a=>boxBlur(a,w,h,r),mI=bb(I),mp=bb(p),cII=bb(I.map(v=>v*v)),cIp=bb(I.map((v,i)=>v*p[i])),A=new Float32Array(w*h),B=new Float32Array(w*h);
 for(let i=0;i<A.length;i++){const a=(cIp[i]-mI[i]*mp[i])/(cII[i]-mI[i]*mI[i]+.01);A[i]=a;B[i]=mp[i]-a*mI[i]}
 const mA=bb(A),mB=bb(B),m=new Float32Array(w*h);
 for(let i=0;i<m.length;i++){const q=mA[i]*I[i]+mB[i],s=Math.max(0,Math.min(1,(q-.42)/.36));m[i]=s*s*(3-2*s)}
 /* afina a máscara um pouco para não sobrar uma borda nítida do fundo em volta das pessoas */
 const e=Math.max(1,Math.round(w/170)),mn=(a,dx,dy)=>{const o=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=1;for(let k=-e;k<=e;k++){const q=a[Math.min(h-1,Math.max(0,y+k*dy))*w+Math.min(w-1,Math.max(0,x+k*dx))];if(q<v)v=q}o[y*w+x]=v}return o};
 return{w,h,m:boxBlur(mn(mn(m,1,0),0,1),w,h,1)}}
/* Desfoca só o fundo. k = 0 a 1. O fundo é calculado sem misturar a cor das pessoas (sem "brilho" em volta delas). */
function blurBg(c,sg,k,it){if(!k)return;if(!sg&&it&&it.bp)sg={w:8,h:8,m:new Float32Array(64).fill(1)};if(!sg)return;const W=c.width,H=c.height,x=c.getContext("2d"),key=W+"x"+H;
 if(sg.rk!==key){sg.r=refineMask(c,sg);sg.rk=key}const M=window.bgMask?bgMask(c,sg,it):sg.r,R=k*.035*Math.max(W,H),f=Math.max(1,Math.floor(R/4)),sw=Math.ceil(W/f),sh=Math.ceil(H/f),
 mk=(w,h)=>{const t=document.createElement("canvas");t.width=w;t.height=h;const g=t.getContext("2d");g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";return[t,g]},
 [t,g]=mk(sw,sh);g.drawImage(c,0,0,sw,sh);const im=g.getImageData(0,0,sw,sh),sd=im.data,wb=new Float32Array(sw*sh),ch=[0,1,2].map(()=>new Float32Array(sw*sh));
 for(let y=0;y<sh;y++)for(let X=0;X<sw;X++){const i=y*sw+X,m=bilin(M.m,M.w,M.h,(X+.5)*M.w/sw-.5,(y+.5)*M.h/sh-.5),b=1-Math.min(1,m*1.25);wb[i]=b;for(let q=0;q<3;q++)ch[q][i]=sd[i*4+q]*b}
 const r=Math.max(1,Math.round(R/2/f)),bl=a=>boxBlur(boxBlur(boxBlur(a,sw,sh,r),sw,sh,r),sw,sh,r),Wb=bl(wb),C=ch.map(bl);
 for(let i=0;i<wb.length;i++)if(Wb[i]>.02)for(let q=0;q<3;q++)sd[i*4+q]=C[q][i]/Wb[i];
 g.putImageData(im,0,0);
 /* fundo desfocado e máscara, ampliados pelo próprio navegador (rápido e suave) */
 const[bt,bg2]=mk(W,H);bg2.drawImage(t,0,0,W,H);const bd=bg2.getImageData(0,0,W,H).data,
 [mt,mg]=mk(M.w,M.h),mi=mg.createImageData(M.w,M.h);for(let i=0;i<M.m.length;i++){mi.data[i*4]=mi.data[i*4+1]=mi.data[i*4+2]=255;mi.data[i*4+3]=Math.round(M.m[i]*255)}mg.putImageData(mi,0,0);
 const[mb,mg2]=mk(W,H);mg2.drawImage(mt,0,0,W,H);const md=mg2.getImageData(0,0,W,H).data,out=x.getImageData(0,0,W,H),d=out.data;
 for(let i=0;i<d.length;i+=4){const m=md[i+3]/255;if(m>.995)continue;const a=1-m;d[i]=d[i]*m+bd[i]*a;d[i+1]=d[i+1]*m+bd[i+1]*a;d[i+2]=d[i+2]*m+bd[i+2]*a}
 x.putImageData(out,0,0)}
