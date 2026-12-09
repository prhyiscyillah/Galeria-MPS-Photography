/* Remoção de objetos: preenche a área pintada com textura vinda do entorno (PatchMatch, no próprio aparelho) */
let hseed=12345;const hrnd=()=>{hseed=(Math.imul(hseed,1664525)+1013904223)>>>0;return hseed/4294967296};
/* rgb: Float32Array(w*h*3) 0..255, hole: Uint8Array(w*h). Altera rgb nos pontos do buraco. Devolve false se não houver de onde copiar. */
function inpaintRegion(rgb,W,H,hole){const P=2;let bx0=W,by0=H,bx1=-1,by1=-1;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(hole[y*W+x]){if(x<bx0)bx0=x;if(x>bx1)bx1=x;if(y<by0)by0=y;if(y>by1)by1=y}
 if(bx1<0)return true;const hb=Math.max(bx1-bx0,by1-by0)+1,levels=Math.max(1,Math.min(7,Math.ceil(Math.log2(hb/6))+1,Math.floor(Math.log2(Math.min(W,H)/12))+1)),pyr=[{w:W,h:H,c:rgb,m:hole}];
 for(let l=1;l<levels;l++){const a=pyr[l-1],w=Math.max(8,a.w>>1),h=Math.max(8,a.h>>1),c=new Float32Array(w*h*3),m=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let n=0,r=0,g=0,b=0,hm=0;for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){const sx=Math.min(a.w-1,x*2+dx),sy=Math.min(a.h-1,y*2+dy),j=sy*a.w+sx;if(a.m[j])hm=1;else{r+=a.c[j*3];g+=a.c[j*3+1];b+=a.c[j*3+2];n++}}
   const i=y*w+x;m[i]=hm;if(n){c[i*3]=r/n;c[i*3+1]=g/n;c[i*3+2]=b/n}}pyr.push({w,h,c,m})}
 /* começo: preenche o menor nível suavemente a partir das bordas */
 const T=pyr[levels-1];{let n=0,r=0,g=0,b=0;for(let i=0;i<T.m.length;i++)if(!T.m[i]){r+=T.c[i*3];g+=T.c[i*3+1];b+=T.c[i*3+2];n++}if(!n)return false;
  for(let i=0;i<T.m.length;i++)if(T.m[i]){T.c[i*3]=r/n;T.c[i*3+1]=g/n;T.c[i*3+2]=b/n}
  for(let it=0;it<80;it++)for(let y=0;y<T.h;y++)for(let x=0;x<T.w;x++){const i=y*T.w+x;if(!T.m[i])continue;for(let k=0;k<3;k++){const u=T.c[(Math.max(0,y-1)*T.w+x)*3+k],d=T.c[(Math.min(T.h-1,y+1)*T.w+x)*3+k],l=T.c[(y*T.w+Math.max(0,x-1))*3+k],r2=T.c[(y*T.w+Math.min(T.w-1,x+1))*3+k];T.c[i*3+k]=(u+d+l+r2)/4}}}
 let prevN=null;for(let l=levels-1;l>=0;l--){const L=pyr[l];
  if(l<levels-1){const U=pyr[l+1];for(let y=0;y<L.h;y++)for(let x=0;x<L.w;x++){const i=y*L.w+x;if(!L.m[i])continue;for(let k=0;k<3;k++){const fx=Math.max(0,Math.min(U.w-1.001,(x+.5)/2-.5)),fy=Math.max(0,Math.min(U.h-1.001,(y+.5)/2-.5)),X=fx|0,Y=fy|0,a=fx-X,b=fy-Y,q=(Y*U.w+X)*3+k;
   L.c[i*3+k]=(U.c[q]*(1-a)+U.c[q+3]*a)*(1-b)+(U.c[q+U.w*3]*(1-a)+U.c[q+U.w*3+3]*a)*b}}}
  const r=patchEM(L,P,l==0?4:6,l==0,prevN);if(!r)return false;prevN=r}
 return true}
function patchEM(L,P,iters,sharp,prev){const{w,h,c,m}=L,S=(w+1)*(h+1),ps=new Int32Array(S);
 for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){row+=m[y*w+x];ps[(y+1)*(w+1)+x+1]=ps[y*(w+1)+x+1]+row}}
 const cnt=(x,y)=>{const x0=x-P,y0=y-P,x1=x+P+1,y1=y+P+1;return ps[y1*(w+1)+x1]-ps[y0*(w+1)+x1]-ps[y1*(w+1)+x0]+ps[y0*(w+1)+x0]};
 const valid=new Uint8Array(w*h),V=[],tg=[];
 for(let y=P;y<h-P;y++)for(let x=P;x<w-P;x++){const i=y*w+x;if(cnt(x,y)==0){valid[i]=1;V.push(i)}else tg.push(i)}
 if(!V.length)return false;if(!tg.length)return{nx:new Int32Array(w*h),ny:new Int32Array(w*h),w};
 const nx=new Int32Array(w*h),ny=new Int32Array(w*h),cost=new Float32Array(w*h).fill(1e30),isT=new Uint8Array(w*h);for(const i of tg)isT[i]=1;
 const dist=(qx,qy,sx,sy,best)=>{let s=0;for(let dy=-P;dy<=P;dy++){const a=((qy+dy)*w+qx-P)*3,b=((sy+dy)*w+sx-P)*3;for(let k=0;k<(2*P+1)*3;k++){const e=c[a+k]-c[b+k];s+=e*e}if(s>=best)return s}return s};
 for(const i of tg){const qx=i%w,qy=(i/w)|0;let sx=-1,sy=-1;
  if(prev){const pi=(qy>>1)*prev.w+(qx>>1);sx=prev.nx[pi]*2+(qx&1);sy=prev.ny[pi]*2+(qy&1)}
  if(sx<P||sy<P||sx>=w-P||sy>=h-P||!valid[sy*w+sx]){const s=V[(hrnd()*V.length)|0];sx=s%w;sy=(s/w)|0}
  nx[i]=sx;ny[i]=sy;cost[i]=dist(qx,qy,sx,sy,1e30)}
 const tryS=(i,qx,qy,sx,sy)=>{if(sx<P||sy<P||sx>=w-P||sy>=h-P||!valid[sy*w+sx])return;const d=dist(qx,qy,sx,sy,cost[i]);if(d<cost[i]){cost[i]=d;nx[i]=sx;ny[i]=sy}};
 for(let it=0;it<iters;it++){
  for(let pass=0;pass<2;pass++){const fwd=pass==0,n=tg.length;
   for(let t=0;t<n;t++){const i=tg[fwd?t:n-1-t],qx=i%w,qy=(i/w)|0,o=fwd?-1:1;
    if(isT[i+o]){tryS(i,qx,qy,nx[i+o]-o,ny[i+o])}
    if(isT[i+o*w]){tryS(i,qx,qy,nx[i+o*w],ny[i+o*w]-o)}
    for(let r=Math.max(w,h);r>=1;r>>=1){tryS(i,qx,qy,nx[i]+(((hrnd()*2-1)*r)|0),ny[i]+(((hrnd()*2-1)*r)|0))}}}
  /* votação: cada ponto do buraco recebe a média das cópias que o cobrem */
  const acc=new Float32Array(w*h*3),wt=new Float32Array(w*h);
  for(const i of tg){const qx=i%w,qy=(i/w)|0,sx=nx[i],sy=ny[i];for(let dy=-P;dy<=P;dy++)for(let dx=-P;dx<=P;dx++){const j=(qy+dy)*w+qx+dx;if(!m[j])continue;const s=((sy+dy)*w+sx+dx)*3;acc[j*3]+=c[s];acc[j*3+1]+=c[s+1];acc[j*3+2]+=c[s+2];wt[j]++}}
  for(let j=0;j<w*h;j++)if(m[j]&&wt[j]){c[j*3]=acc[j*3]/wt[j];c[j*3+1]=acc[j*3+1]/wt[j];c[j*3+2]=acc[j*3+2]/wt[j]}
  /* último passo no nível final: copia o ponto central da melhor correspondência (mantém a textura nítida) */
  if(sharp&&it==iters-1)for(const i of tg)if(m[i]){const s=(ny[i]*w+nx[i])*3;c[i*3]=c[s];c[i*3+1]=c[s+1];c[i*3+2]=c[s+2]}}
 return{nx,ny,w}}
/* Acabamento: iguala a cor da borda (sem "mancha") e devolve o grão/ruído que a foto tem em volta */
function healFinish(rgb,orig,w,h,m){const n=w*h,corr=new Float32Array(n*3),bd=new Uint8Array(n),nb=[[1,0],[-1,0],[0,1],[0,-1]];let sr=[0,0,0],cn=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!m[i])continue;let c=0,a=[0,0,0];for(const[dx,dy]of nb){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=w||Y>=h)continue;const j=Y*w+X;if(!m[j]){c++;for(let k=0;k<3;k++)a[k]+=orig[j*3+k]-rgb[i*3+k]}}
  if(c){bd[i]=1;for(let k=0;k<3;k++){corr[i*3+k]=a[k]/c;sr[k]+=a[k]/c}cn++}}
 if(cn){for(let i=0;i<n;i++)if(m[i]&&!bd[i])for(let k=0;k<3;k++)corr[i*3+k]=sr[k]/cn;
  for(let it=0;it<200;it++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!m[i]||bd[i])continue;for(let k=0;k<3;k++){corr[i*3+k]=(corr[(Math.max(0,y-1)*w+x)*3+k]+corr[(Math.min(h-1,y+1)*w+x)*3+k]+corr[(y*w+Math.max(0,x-1))*3+k]+corr[(y*w+Math.min(w-1,x+1))*3+k])/4}}
  for(let i=0;i<n;i++)if(m[i])for(let k=0;k<3;k++)rgb[i*3+k]+=corr[i*3+k]}
 /* grão: desvio do alto-contraste fino nos pontos conhecidos perto do buraco */
 const L=new Float32Array(n);for(let i=0;i<n;i++)L[i]=.299*orig[i*3]+.587*orig[i*3+1]+.114*orig[i*3+2];const B=boxBlur(L,w,h,1);let s2=0,c2=0;
 for(let i=0;i<n;i++)if(!m[i]){const e=L[i]-B[i];if(Math.abs(e)<18){s2+=e*e;c2++}}
 const sd=c2?Math.min(10,Math.sqrt(s2/c2)*.8):0;if(sd<.4)return;const nz=new Float32Array(n);for(let i=0;i<n;i++)nz[i]=(hrnd()+hrnd()+hrnd()+hrnd()-2)*1.73*sd;
 const nzb=boxBlur(nz,w,h,1);for(let i=0;i<n;i++)if(m[i]){const v=nz[i]*.7+nzb[i]*1.1;rgb[i*3]+=v;rgb[i*3+1]+=v;rgb[i*3+2]+=v}}
/* Aplica as remoções (it.ha = máscara pintada, em coordenadas da foto inteira) na imagem c, qualquer tamanho */
function healImg(c,it){const A=it&&it.ha;if(!A)return;const W=c.width,H=c.height,f=frameMap(c,it),hole=new Uint8Array(W*H);let x0=W,y0=H,x1=-1,y1=-1;
 for(let y=0;y<H;y++){const fy=f.ay+f.by*y;for(let x=0;x<W;x++){if(bilin(A.m,A.mw,A.mh,(f.ax+f.bx*x)*A.mw-.5,fy*A.mh-.5)>115){hole[y*W+x]=1;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}}
 if(x1<0)return;const g=Math.max(2,Math.round(Math.max(W,H)/450)),dil=new Uint8Array(W*H);
 for(let y=y0-g;y<=y1+g;y++)for(let x=x0-g;x<=x1+g;x++){if(x<0||y<0||x>=W||y>=H)continue;let hit=0;for(let dy=-g;dy<=g&&!hit;dy+=Math.max(1,g>>1))for(let dx=-g;dx<=g;dx+=Math.max(1,g>>1)){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<W&&Y<H&&hole[Y*W+X]){hit=1;break}}dil[y*W+x]=hit}
 x0=Math.max(0,x0-g);y0=Math.max(0,y0-g);x1=Math.min(W-1,x1+g);y1=Math.min(H-1,y1+g);
 const pad=Math.max(40,Math.round(Math.max(x1-x0,y1-y0)*.7)),rx=Math.max(0,x0-pad),ry=Math.max(0,y0-pad),rw=Math.min(W,x1+pad+1)-rx,rh=Math.min(H,y1+pad+1)-ry,s=Math.min(1,900/Math.max(rw,rh)),w=Math.max(16,Math.round(rw*s)),h=Math.max(16,Math.round(rh*s)),
  x=c.getContext("2d"),t=document.createElement("canvas");t.width=w;t.height=h;const tg=t.getContext("2d");tg.imageSmoothingQuality="high";tg.drawImage(c,rx,ry,rw,rh,0,0,w,h);
 const im=tg.getImageData(0,0,w,h).data,rgb=new Float32Array(w*h*3),hm=new Uint8Array(w*h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i,sx=Math.min(rw-1,Math.floor((i+.5)/s)),sy=Math.min(rh-1,Math.floor((j+.5)/s));rgb[k*3]=im[k*4];rgb[k*3+1]=im[k*4+1];rgb[k*3+2]=im[k*4+2];hm[k]=dil[(ry+sy)*W+rx+sx]}
 hseed=12345;const org=rgb.slice();if(!inpaintRegion(rgb,w,h,hm))return;healFinish(rgb,org,w,h,hm);
 const out=tg.createImageData(w,h);for(let k=0;k<w*h;k++){out.data[k*4]=rgb[k*3];out.data[k*4+1]=rgb[k*3+1];out.data[k*4+2]=rgb[k*3+2];out.data[k*4+3]=255}tg.putImageData(out,0,0);
 let fill=t;if(s<1){fill=document.createElement("canvas");fill.width=rw;fill.height=rh;const fg=fill.getContext("2d");fg.imageSmoothingQuality="high";fg.drawImage(t,0,0,rw,rh)}
 const fd=fill.getContext("2d").getImageData(0,0,rw,rh).data,orig=x.getImageData(rx,ry,rw,rh),od=orig.data,al=new Float32Array(rw*rh);
 for(let j=0;j<rh;j++)for(let i=0;i<rw;i++)al[j*rw+i]=dil[(ry+j)*W+rx+i];
 const bl=boxBlur(boxBlur(al,rw,rh,Math.max(1,g)),rw,rh,Math.max(1,g));
 for(let k=0;k<rw*rh;k++){const a=Math.min(1,bl[k]*1.5);if(a<=0)continue;od[k*4]=od[k*4]*(1-a)+fd[k*4]*a;od[k*4+1]=od[k*4+1]*(1-a)+fd[k*4+1]*a;od[k*4+2]=od[k*4+2]*(1-a)+fd[k*4+2]*a}
 x.putImageData(orig,rx,ry)}
