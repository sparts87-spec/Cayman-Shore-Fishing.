// The moving water in the tide chart, with the glowing fish: the same picture as in Cayman ShoreCast, in this page's own colours.
// Decoration only: without WebGL2, or if anything here fails, the page keeps its plain drawing. One shader draws the water, and one instanced draw call each makes the fish and the plankton.
// The number of fish is always read from the plain drawing, so it keeps its meaning: 3, 6, 9 or 14 for 0 to 3 bite signs.
const f={fish:'#8FF0E4',dust:'#7FE0D4',n:36,glow:.55};
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const colours=()=>{f.deep=css('--deep');f.lit=css('--ground');f.line=css('--sea');f.sun=css('--sun')};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const HEAD=`#version 300 es
precision highp float;uniform vec2 R;uniform float T,S,G;uniform float H[37];uniform vec4 L;uniform vec3 cA,cB,cL,cS,cF;uniform vec2 N;
float surf(float x){float f=clamp(x/R.x,0.,1.)*36.;int i=int(min(floor(f),35.));return mix(H[i],H[i+1],f-float(i))*S;}
float quiet(vec2 p){vec2 q=abs(p-L.xy)-L.zw;return smoothstep(0.,16.,length(max(q,0.)));}
`;
const FULL=`#version 300 es
in vec2 q;void main(){gl_Position=vec4(q,0,1);}`;
const WATER=HEAD+`uniform float k;out vec4 o;
float caus(vec2 uv){vec2 p=mod(uv*6.2832,6.2832)-250.;vec2 i=p;float c=1.;for(int n=0;n<4;n++){float t=T*.45*(1.-3.5/float(n+1));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}c=1.17-pow(c/4.,1.4);return clamp(pow(abs(c),8.),0.,1.);}
void main(){vec2 p=vec2(gl_FragCoord.x/k,R.y-gl_FragCoord.y/k);
float d=p.y-surf(p.x),depth=clamp(d/(R.y-surf(p.x)),0.,1.);float in_=smoothstep(-.7,.7,d);vec3 c;
{float ca=caus(p/150.)*(1.-depth)*mix(.35,1.,quiet(p));float ray=pow(.5+.5*sin(p.x*.03+p.y*.018+T*.2)*sin(p.x*.013-T*.13),3.)*(1.-depth);c=mix(cA,cB,clamp(ca+ray*.55+.25*(1.-depth),0.,1.));}
vec4 r=vec4(c*in_,in_);
float g=exp(-abs(d)/(5.+5.*G))*.5*G;if(d>0.)g*=quiet(p);r=mix(r,vec4(cL,1),g*.8);
float s=length(p-N);float b=exp(-s/12.)*.5*G;r=mix(r,vec4(cS,1),clamp(b,0.,.7));o=r;}`;
const IV=HEAD+`in vec2 q;in vec4 s;uniform float K;out vec2 v;out float br;out float ph;
void main(){float z;vec2 c;ph=s.w*6.28;
if(K<.5){float sp=(9.+s.y*7.);float x=mod(s.x*(R.x+60.)+T*sp,R.x+60.)-30.;float top=surf(x)+13.,bot=R.y-47.;float y=mix(top,max(top,bot),s.z)+sin(T*.6+ph)*2.5;c=vec2(x,y);z=22.;br=mix(.1,1.,quiet(c));}
else{float x=mod(s.x*R.x+T*(1.+s.y*3.)+sin(T*.3+ph)*6.,R.x);float t0=surf(x)+4.;c=vec2(x,mix(t0,R.y-4.,s.z)+sin(T*.4+ph*3.)*2.);z=2.+s.y*5.;float tw=.5+.5*sin(T*(.5+s.y)+ph);br=tw*tw*mix(.05,1.,quiet(c))*(1.-smoothstep(R.y-41.,R.y-32.,c.y));}
v=q;vec2 p=c+q*z;gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1);}`;
const IF=HEAD+`uniform float K;in vec2 v;in float br;in float ph;out vec4 o;
void main(){if(K>.5){float r=length(v);float g=exp(-r*r*7.)+.0;o=vec4(cF*g*br*(1.-smoothstep(.8,1.,r)),0.);return;}
vec2 p=v*22.;p.y+=sin(p.x*.35-T*5.+ph)*.7*smoothstep(4.,-9.,p.x);
float body=length(vec2((p.x-1.)/6.2,p.y/(2.7*sqrt(max(.05,1.-abs(p.x-1.)/9.)))))-1.;
float tail=max(max(-8.6-p.x,p.x+3.6),abs(p.y)-(-p.x-3.2)*.72);
float d=min(body*2.7,tail);float m=1.-smoothstep(-.35,.45,d);
float glow=exp(-max(d,0.)*.33)*.42*G*(1.-smoothstep(15.,21.,length(p)));
vec3 c=cF*(.82+.18*smoothstep(2.,-2.,p.y));o=vec4(c*m*br+cF*glow*br*(1.-m),m*br);}`;
function water(cv){
 const gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'low-power'});if(!gl)return null;
 const prog=(a,b)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.bindAttribLocation(p,0,'q');gl.bindAttribLocation(p,1,'s');gl.linkProgram(p);const u={};return{p,u:n=>u[n]??=gl.getUniformLocation(p,n)}};
 const W=prog(FULL,WATER),I=prog(IV,IF);
 const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 const panel=cv.closest('.tidewrap'),svg=panel.querySelector('svg');let fishN=0,h=null,dot=[0,0];const M=200,seed=new Float32Array(M*4),inst=gl.createBuffer();
 // Read the plain drawing again after every redraw: 73 points of the curve, the fish and the dot. Returns false when there is no curve to follow.
 const read=()=>{const curve=svg.querySelector('.curve'),c=svg.querySelector('.dot');if(!curve||!c)return false;const n=curve.getAttribute('d').match(/-?[\d.]+/g).map(Number);if(n.length!==146)return false;
 colours();fishN=svg.querySelectorAll('.fish').length;h=Float32Array.from({length:37},(_,i)=>n[i*4+1]);dot=[+c.getAttribute('cx'),+c.getAttribute('cy')];
 let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<M*4;i++)seed[i]=rnd();
 // Spread the few fish evenly, so a school of three never hides in one corner.
 for(let i=0;i<fishN;i++){seed[i*4]=(i+.3*seed[i*4])/fishN;seed[i*4+2]=((i*2)%fishN+.5)/fishN}
 gl.bindBuffer(gl.ARRAY_BUFFER,inst);gl.bufferData(gl.ARRAY_BUFFER,seed,gl.STATIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(1,1);cv.dataset.fish=fishN;return true};
 return{read,close(){gl.getExtension('WEBGL_lose_context')?.loseContext()},draw(t){const r=cv.getBoundingClientRect();if(!r.width)return;const k=Math.min(2,devicePixelRatio||1),w=Math.round(r.width*k),hh=Math.round(r.height*k);if(cv.width!==w||cv.height!==hh){cv.width=w;cv.height=hh}gl.viewport(0,0,w,hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 let lab=[-999,-999,0,0];{const e=panel.querySelector('.dn');if(e){const b=e.getBoundingClientRect();lab=[b.x-r.x+b.width/2,b.y-r.y+b.height/2,b.width/2+2,b.height/2]}}
 const set=P=>{gl.useProgram(P.p);const u=P.u,c=(n,v)=>gl.uniform3fv(u(n),hex(v));gl.uniform1f(u('T'),t);gl.uniform1f(u('G'),f.glow);gl.uniform1fv(u('H'),h);gl.uniform4fv(u('L'),lab);c('cL',f.line);c('cS',f.sun);const z=r.width/360;gl.uniform2f(u('N'),dot[0]*z,dot[1]*z);gl.uniform1f(u('S'),z);c('cA',f.deep);c('cB',f.lit)};
 // The water shader works in CSS pixels too, so scale its fragment coordinates.
 set(W);gl.uniform2f(W.u('R'),r.width,r.height);gl.uniform1f(W.u('k'),k);gl.disable(gl.BLEND);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);set(I);gl.uniform2f(I.u('R'),r.width,r.height);for(const[K,n,c]of[[1,fishN?f.n:0,f.dust],[0,fishN,f.fish]]){if(!n)continue;gl.uniform1f(I.u('K'),K);gl.uniform3fv(I.u('cF'),hex(c));gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n)}}}}

// Call after every redraw of the page. Keeps a picture while its panel stays, and lets go of it when the panel is replaced.
const still=matchMedia('(prefers-reduced-motion: reduce)'),pools=new Map(),seen=new Set();let raf=0,last=0,clock=12;
const io=new IntersectionObserver(es=>{for(const e of es)e.isIntersecting?seen.add(e.target):seen.delete(e.target);run()});
const paint=()=>{for(const[p,w]of pools)if(seen.has(p))w.draw(still.matches?12:clock)};
// About 30 frames a second, only for panels on screen. A phone set to reduce motion gets one still picture instead.
function tick(t){raf=0;if(still.matches||document.hidden||![...pools.keys()].some(p=>seen.has(p)))return;if(t-last>=32){clock+=Math.min(.1,(t-last)/1e3);last=t;paint()}raf=requestAnimationFrame(tick)}
function run(){if(!raf&&pools.size){paint();raf=requestAnimationFrame(tick)}}
function drop(p){const w=pools.get(p);pools.delete(p);seen.delete(p);io.unobserve(p);p.classList.remove('fx');p.querySelector('canvas')?.remove();w?.close()}
// A canvas already let go still reports its lost context, a little late: only the one in use counts.
export function fx(){
 for(const p of[...pools.keys()])if(!p.isConnected)drop(p);
 for(const p of document.querySelectorAll('.tidewrap')){
  try{let w=pools.get(p);if(!w){if(p.dataset.plain||!p.querySelector('.curve'))continue;const c=document.createElement('canvas');c.setAttribute('aria-hidden','true');p.prepend(c);w=water(c);if(!w)throw Error('no WebGL2');const mine=w;pools.set(p,w);c.addEventListener('webglcontextlost',()=>{if(pools.get(p)===mine){p.dataset.plain=1;drop(p)}});io.observe(p)}
   if(w.read())p.classList.add('fx');else drop(p)}
  catch{p.dataset.plain=1;drop(p)}}
 run();
}
still.addEventListener('change',run);matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{colours();paint()});addEventListener('resize',paint);document.addEventListener('visibilitychange',run);
