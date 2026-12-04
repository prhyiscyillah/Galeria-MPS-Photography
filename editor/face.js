/* Retoque de rosto: detecção no próprio aparelho */
let ready=null;
function script(src){return new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no(new Error(src))};document.head.append(s)})}
function initFaces(){return ready||(ready=(async()=>{await script("https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.js");await script("models.js");
 const t=faceapi.tf;try{await t.setBackend("webgl")}catch{await t.setBackend("cpu")}await t.ready();
 for(const[net,m]of[[faceapi.nets.tinyFaceDetector,FM.det],[faceapi.nets.faceLandmark68Net,FM.lm]]){const u=Uint8Array.from(atob(m.b),c=>c.charCodeAt(0));net.loadFromWeightMap(t.io.decodeWeights(u.buffer,m.w))}})().catch(e=>{ready=null;throw e}))}
async function findFaces(c){await initFaces();const r=await faceapi.detectAllFaces(c,new faceapi.TinyFaceDetectorOptions({inputSize:608,scoreThreshold:.4})).withFaceLandmarks();
 return r.map(f=>f.landmarks.positions.map(p=>[p.x/c.width,p.y/c.height]))}
function boxBlur(src,w,h,r){const tmp=new Float32Array(w*h),out=new Float32Array(w*h);
 for(let y=0;y<h;y++){let s=0;const q=y*w;for(let k=-r;k<=r;k++)s+=src[q+Math.min(w-1,Math.max(0,k))];for(let x=0;x<w;x++){tmp[q+x]=s/(2*r+1);s+=src[q+Math.min(w-1,x+r+1)]-src[q+Math.max(0,x-r)]}}
 for(let x=0;x<w;x++){let s=0;for(let k=-r;k<=r;k++)s+=tmp[Math.min(h-1,Math.max(0,k))*w+x];for(let y=0;y<h;y++){out[y*w+x]=s/(2*r+1);s+=tmp[Math.min(h-1,y+r+1)*w+x]-tmp[Math.max(0,y-r)*w+x]}}return out}
function retouch(c,faces,o){if(!faces||!faces.length||!(o.skin||o.dark||o.blush||o.lip||o.eye||o.teeth))return;const x=c.getContext("2d");
 for(const f of faces){const p=f.map(q=>[q[0]*c.width,q[1]*c.height]),mean=ids=>ids.reduce((a,i)=>[a[0]+p[i][0]/ids.length,a[1]+p[i][1]/ids.length],[0,0]),
  range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
  const eyes=[range(36,41),range(42,47)],E=eyes.map(mean),ex=E[1][0]-E[0][0],ey=E[1][1]-E[0][1],D=Math.hypot(ex,ey),ang=Math.atan2(ey,ex),dn=[-Math.sin(ang),Math.cos(ang)];
  if(D<12)continue;
  const brow=range(17,26).reverse().map(i=>[p[i][0]-dn[0]*D*.62,p[i][1]-dn[1]*D*.62]),oval=[...range(0,16).map(i=>p[i]),...brow];
  const xs=oval.map(q=>q[0]),ys=oval.map(q=>q[1]),X=Math.max(0,Math.floor(Math.min(...xs)-D*.2)),Y=Math.max(0,Math.floor(Math.min(...ys)-D*.2)),
   W=Math.min(c.width,Math.ceil(Math.max(...xs)+D*.2))-X,H=Math.min(c.height,Math.ceil(Math.max(...ys)+D*.2))-Y;if(W<20||H<20)continue;
  /* máscaras suaves, desenhadas pequenas e ampliadas */
  const mask=(paint,soft)=>{const s=Math.min(1,soft/D),a=document.createElement("canvas");a.width=Math.max(4,Math.round(W*s));a.height=Math.max(4,Math.round(H*s));const g=a.getContext("2d");g.scale(a.width/W,a.height/H);g.translate(-X,-Y);paint(g);
   const b=document.createElement("canvas");b.width=W;b.height=H;const h=b.getContext("2d");h.imageSmoothingQuality="high";h.drawImage(a,0,0,W,H);const d=h.getImageData(0,0,W,H).data,m=new Float32Array(W*H);for(let i=0;i<m.length;i++)m[i]=d[i*4+3]/255;
   const r=Math.max(1,Math.round(.5/s));return boxBlur(boxBlur(m,W,H,r),W,H,r)};
  const poly=(g,pts)=>{g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fill()};
  const oy=(cx,cy,rx,ry)=>g=>{g.beginPath();g.ellipse(cx,cy,rx,ry,ang,0,7);g.fill()};
  const skin=mask(g=>{poly(g,oval);g.globalCompositeOperation="destination-out";g.lineJoin="round";g.lineWidth=D*.12;g.strokeStyle="#000";
    for(const ids of[...eyes,range(48,59)]){const pts=ids.map(i=>p[i]);poly(g,pts);g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.stroke()}
    for(const[a,b]of[[17,21],[22,26]]){g.beginPath();range(a,b).forEach((i,k)=>k?g.lineTo(...p[i]):g.moveTo(...p[i]));g.stroke()}},45);
  const under=E.map(e=>[e[0]+dn[0]*D*.26,e[1]+dn[1]*D*.26]),cheek=[[2,31],[14,35]].map(([j,n])=>[p[j][0]*.62+p[n][0]*.38,p[j][1]*.62+p[n][1]*.38]);
  const dark=mask(g=>{under.forEach(u=>oy(u[0],u[1],D*.32,D*.165)(g));g.globalCompositeOperation="destination-out";eyes.forEach(ids=>poly(g,ids.map(i=>p[i])))},30);
  const teeth=mask(g=>poly(g,range(60,67).map(i=>p[i])),110);
  const blush=mask(g=>cheek.forEach(u=>oy(u[0],u[1],D*.23,D*.15)(g)),9);
  const lips=mask(g=>{poly(g,range(48,59).map(i=>p[i]));g.globalCompositeOperation="destination-out";poly(g,range(60,67).map(i=>p[i]))},90);
  const eye=mask(g=>eyes.forEach(ids=>poly(g,ids.map(i=>p[i]))),90);
  const im=x.getImageData(X,Y,W,H),d=im.data,ch=[0,1,2].map(k=>{const a=new Float32Array(W*H);for(let i=0;i<a.length;i++)a[i]=d[i*4+k];return a});
  /* cor de referência da pele: bochechas */
  const ref=[0,0,0];let n=0;for(const u of cheek)for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){const px=Math.round(u[0]-X+a*D*.025),py=Math.round(u[1]-Y+b*D*.02);if(px<0||py<0||px>=W||py>=H)continue;for(let k=0;k<3;k++)ref[k]+=ch[k][py*W+px];n++}
  if(!n)continue;ref.forEach((v,k)=>ref[k]=v/n);const lum=(r,g,b)=>.299*r+.587*g+.114*b,rl=lum(...ref),cb=v=>-.169*v[0]-.331*v[1]+.5*v[2],cr=v=>.5*v[0]-.419*v[1]-.081*v[2];
  const r1=Math.max(1,Math.round(D*.045)),sm=ch.map(a=>boxBlur(boxBlur(a,W,H,r1),W,H,r1)),big=ch.map(a=>boxBlur(a,W,H,Math.max(2,Math.round(D*.09))));
  for(let i=0;i<W*H;i++){const v=[ch[0][i],ch[1][i],ch[2][i]],dist=Math.hypot(cb(v)-cb(ref),cr(v)-cr(ref)),like=Math.max(0,Math.min(1,(32-dist)/14))*Math.max(0,Math.min(1,(lum(...v)-rl*.3)/(rl*.2+1)));
   const sk=skin[i]*like;
   if(o.skin&&sk){const diff=lum(...v)-lum(sm[0][i],sm[1][i],sm[2][i]),keep=Math.exp(-((diff/28)**2)),a=sk*o.skin*keep*.75;for(let k=0;k<3;k++)v[k]+=(sm[k][i]-v[k])*a}
   if(o.dark&&dark[i]){const a=Math.min(1,dark[i]*1.25)*o.dark*like,sl=lum(sm[0][i],sm[1][i],sm[2][i]),bl=lum(big[0][i],big[1][i],big[2][i]),low=Math.min(sl,bl),lift=Math.max(0,rl*1.07-low)*1.05*a;for(let k=0;k<3;k++){v[k]+=(sm[k][i]-v[k])*.55*a;v[k]+=lift;v[k]+=(ref[k]*lum(...v)/rl-v[k])*.7*a}}
   if(o.blush&&blush[i]){const a=blush[i]*o.blush*sk*.6;v[0]+=7*a;v[1]-=13*a;v[2]-=5*a}
   if(o.lip&&lips[i]){const a=lips[i]*o.lip*.55,l=lum(...v);v[0]+=((v[0]-l)*.08+3)*a;v[1]+=((v[1]-l)*.08-17)*a;v[2]+=((v[2]-l)*.08+1)*a}
   if(o.teeth&&teeth[i]){const l=lum(...v),M=Math.max(...v),sat=M?(M-Math.min(...v))/M:0,t=Math.min(1,teeth[i]*1.3)*o.teeth*Math.max(0,Math.min(1,(l-rl*.45)/(rl*.25+1)))*Math.max(0,Math.min(1,(.62-sat)/.2));
    if(t){const nl=l+(255-l)*.22*t;for(let k=0;k<3;k++)v[k]=nl+(v[k]-l)*(1-.75*t);v[2]+=4*t}}
   if(o.eye&&eye[i]){const a=eye[i]*o.eye;for(let k=0;k<3;k++)v[k]+=((v[k]-110)*.14+4)*a}
   for(let k=0;k<3;k++)d[i*4+k]=v[k]}
  x.putImageData(im,X,Y)}}
