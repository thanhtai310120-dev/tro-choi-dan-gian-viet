// @ts-nocheck
/**
 * Hiệu ứng quà theo công thức: mỗi món một tổ hợp riêng (nền × cách xuất hiện × loại hạt × màn kết), không món nào trùng.
 * Món càng đắt cảnh càng lớn và dài. Chỉ hiện món quà và tổng xu nhận được.
 */
import { GIFTS } from './gifts'
const tier = (p) => (p >= 1e9 ? 6 : p >= 12e6 ? 5 : p >= 4e6 ? 4 : p >= 6e5 ? 3 : p >= 6e4 ? 2 : 1)
const BG=['dim','stars','rays','aurora','sunset','ocean','pink','nebula','fire','ice','jade','royal'];
const ENTER=['pop','drop','flyLR','rocket','spiral','zoom','swing','rise','orbit','grow','flash','wave','flyRL','bounce3','tumble'];
const PART=['coin','petal','heart','star','spark','confetti','emoji','bubble','snow','ember','note','diamond','leaf','ring','bolt'];
const FIN=['shells','rain','shock','flash','burst','pillars','galaxy','rainbow','fountain','spiralOut','meteor','crown'];
const used=new Set(), RECIPE=GIFTS.map((g,i)=>({...g,i})).map(g=>{let k=g.i*37+11,r;do{r=[k%12,(k*7+g.i)%15,(k*11+3)%15,(k*5+g.i*3)%12];k+=97}while(used.has(r.join()));used.add(r.join());return r});
const BGCSS={dim:'#000b',stars:'radial-gradient(120% 90% at 50% 100%,#1c0a3a,#05020d)',rays:'repeating-conic-gradient(from 0deg at 50% 45%,#ffd56a22 0 8deg,#0000 8deg 20deg),#000a',aurora:'linear-gradient(160deg,#04162a,#0a3a3a 40%,#1d6b52 60%,#04162a)',sunset:'linear-gradient(#2a0a3a,#c8102e 60%,#ffb347)',ocean:'linear-gradient(#021a3a,#04507a)',pink:'radial-gradient(100% 80% at 50% 50%,#6b1a3a,#1d0310)',nebula:'radial-gradient(40% 40% at 30% 30%,#6b2fa088,#0000),radial-gradient(40% 40% at 70% 60%,#1a5fc888,#0000),#05020d',fire:'radial-gradient(90% 60% at 50% 100%,#ff6a0088,#2a0400)',ice:'linear-gradient(#0a2a4a,#9fd8ff)',jade:'radial-gradient(90% 70% at 50% 50%,#0d5a45,#021a12)',royal:'radial-gradient(90% 70% at 50% 40%,#5a1a8a,#14031f)'};
const COL={coin:['#ffd56a'],petal:['#ffb3c7','#ffcf2e'],heart:['#ff4d6d','#ff9ad5'],star:['#fff2b8','#ffd56a'],spark:['#ffd56a','#fff','#ff9a3c'],confetti:['#ff4d6d','#ffd56a','#7ee2a8','#6fb6ff','#d78bff'],emoji:[],bubble:['#bfe9ff'],snow:['#ffffff'],ember:['#ff6a00','#ffb347'],note:['#d0162e','#2f8f5a'],diamond:['#a8e6ff','#ffffff'],leaf:['#2f7d32','#66bb6a'],ring:['#ffd56a','#a8e6ff'],bolt:['#fff6a8','#a8e6ff']};
let stage,cv,ctx,hero,amt,bgEl;
let parts=[],raf=0,timers=[],W,H,shakeT=0,curG=null,curType='coin',alive=false;
const R=(a,b)=>a+Math.random()*(b-a), later=(ms,f)=>timers.push(setTimeout(f,ms));
function P(o){parts.push(Object.assign({x:W/2,y:H*.42,vx:0,vy:0,g:0,dr:1,life:1,dec:.01,rot:0,vr:0,s:10,t:curType,c:'#ffd56a',sw:0,k:0},o))}
function col(t){const c=COL[t];return c.length?c[Math.floor(Math.random()*c.length)]:'#fff'}
function spray(n,x,y,t=curType,sp=[3,9]){for(let i=0;i<n;i++){const a=R(0,6.28),v=R(sp[0],sp[1]);P({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-2,g:.2,dr:.985,rot:R(0,6),vr:R(-.2,.2),s:R(6,13),t,c:col(t),dec:R(.006,.012)})}}
function rainP(n,dur,t=curType){for(let i=0;i<n;i++)later(R(0,dur),()=>P({x:R(0,W),y:-20,vx:R(-.6,.6),vy:R(2,5),g:.08,rot:R(0,6),vr:R(-.1,.1),sw:t==='petal'||t==='snow'||t==='leaf'?R(.4,1.2):0,s:R(7,14),t,c:col(t),dec:.0035}))}
function drawP(p){ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,p.life*1.6));ctx.translate(p.x,p.y);ctx.rotate(p.rot);const s=p.s;
 switch(p.t){case'coin':ctx.scale(Math.abs(Math.cos(p.rot*2))*.8+.2,1);ctx.fillStyle='#e0a42c';ctx.beginPath();ctx.arc(0,0,s,0,7);ctx.fill();ctx.fillStyle='#ffd56a';ctx.beginPath();ctx.arc(0,0,s*.78,0,7);ctx.fill();break;
 case'petal':for(let i=0;i<5;i++){ctx.rotate(1.2566);ctx.fillStyle=p.c;ctx.beginPath();ctx.ellipse(0,-s*.55,s*.32,s*.55,0,0,7);ctx.fill()}break;
 case'heart':ctx.fillStyle=p.c;ctx.beginPath();ctx.moveTo(0,s*.35);ctx.bezierCurveTo(s,-s*.4,s*.4,-s,0,-s*.35);ctx.bezierCurveTo(-s*.4,-s,-s,-s*.4,0,s*.35);ctx.fill();break;
 case'star':ctx.fillStyle=p.c;ctx.beginPath();for(let i=0;i<10;i++){const r=i%2?s*.45:s;ctx.lineTo(Math.cos(i*.628)*r,Math.sin(i*.628)*r)}ctx.fill();break;
 case'spark':case'ember':ctx.globalCompositeOperation='lighter';ctx.fillStyle=p.c;ctx.shadowColor=p.c;ctx.shadowBlur=12;ctx.beginPath();ctx.arc(0,0,s*.25,0,7);ctx.fill();break;
 case'confetti':ctx.fillStyle=p.c;ctx.fillRect(-s*.5,-s*.25,s,s*.5);break;
 case'emoji':ctx.font=s*2+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(curG.e,0,0);break;
 case'bubble':ctx.strokeStyle='#bfe9ffcc';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,s,0,7);ctx.stroke();ctx.fillStyle='#ffffff55';ctx.beginPath();ctx.arc(-s*.35,-s*.35,s*.25,0,7);ctx.fill();break;
 case'snow':ctx.strokeStyle='#fff';ctx.lineWidth=1.4;for(let i=0;i<3;i++){ctx.rotate(1.047);ctx.beginPath();ctx.moveTo(-s*.6,0);ctx.lineTo(s*.6,0);ctx.stroke()}break;
 case'note':ctx.fillStyle=p.c;ctx.fillRect(-s,-s*.5,s*2,s);ctx.strokeStyle='#fff6';ctx.strokeRect(-s*.8,-s*.3,s*1.6,s*.6);break;
 case'diamond':ctx.fillStyle=p.c;ctx.beginPath();ctx.moveTo(0,-s);ctx.lineTo(s*.7,0);ctx.lineTo(0,s);ctx.lineTo(-s*.7,0);ctx.fill();break;
 case'leaf':ctx.fillStyle=p.c;ctx.beginPath();ctx.ellipse(0,0,s*.4,s,0,0,7);ctx.fill();break;
 case'ring':ctx.strokeStyle=p.c;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,s*(2-p.life)*1.4,0,7);ctx.stroke();break;
 case'bolt':ctx.strokeStyle=p.c;ctx.lineWidth=2.5;ctx.shadowColor=p.c;ctx.shadowBlur=10;ctx.beginPath();ctx.moveTo(0,-s*1.4);ctx.lineTo(s*.4,-s*.2);ctx.lineTo(-s*.3,s*.1);ctx.lineTo(0,s*1.4);ctx.stroke();break;
 case'shell':ctx.globalCompositeOperation='lighter';ctx.fillStyle='#fff2b8';ctx.shadowColor='#ffd56a';ctx.shadowBlur=14;ctx.beginPath();ctx.arc(0,0,3,0,7);ctx.fill();if(p.vy>-1&&!p.k){p.k=1;p.life=0;spray(50,p.x,p.y,'spark',[2,5]);if(Math.random()<.6)spray(8,p.x,p.y)}break;
 case'shock':ctx.strokeStyle=p.c;ctx.globalAlpha=p.life;ctx.lineWidth=6*p.life;ctx.beginPath();ctx.arc(0,0,(1-p.life)*Math.max(W,H)*.7,0,7);ctx.stroke();break;
 case'pillar':ctx.globalCompositeOperation='lighter';const gr=ctx.createLinearGradient(0,-H,0,0);gr.addColorStop(0,'#0000');gr.addColorStop(1,p.c);ctx.fillStyle=gr;ctx.globalAlpha=p.life*.7;ctx.fillRect(-s,-H,s*2,H*1.2);break;
 case'arc':ctx.globalAlpha=Math.min(1,p.life);['#ff4d6d','#ff9a3c','#ffd56a','#7ee2a8','#6fb6ff','#d78bff'].forEach((c,i)=>{ctx.strokeStyle=c;ctx.lineWidth=8;ctx.beginPath();ctx.arc(0,0,W*.45-i*9,Math.PI,0);ctx.stroke()});break;
 }ctx.restore()}
function loop(){if(!alive)return;ctx.clearRect(0,0,W,H);parts=parts.filter(p=>p.life>0&&p.y<H+80);for(const p of parts){p.vx*=p.dr;p.vy=p.vy*p.dr+p.g;p.x+=p.vx+(p.sw?Math.sin(p.life*30+p.s)*p.sw:0);p.y+=p.vy;p.rot+=p.vr;p.life-=p.dec;drawP(p)}
 if(shakeT>0){shakeT--;stage.style.transform=`translate(${R(-5,5)}px,${R(-5,5)}px)`}else stage.style.transform='';raf=requestAnimationFrame(loop)}
function heroAt(x,y,sc=1,rot=0){hero.style.transform=`translate(${x-60}px,${y-60}px) scale(${sc}) rotate(${rot}deg)`}
function animate(dur,f,done){const t0=performance.now();const st=n=>{if(!alive)return;const q=Math.min(1,(n-t0)/dur);f(q);if(q<1)requestAnimationFrame(st);else done&&done()};requestAnimationFrame(st)}
const ease=q=>1-Math.pow(1-q,3);
function enter(kind,dur,done){const cx=W/2,cy=H*.42;hero.style.opacity=1;
 const m={pop:q=>heroAt(cx,cy,ease(q)*1.0+.001),drop:q=>heroAt(cx,-120+(cy+120)*(q<.7?(q/.7)**2:1-Math.sin((q-.7)/.3*Math.PI)*.12)),flyLR:q=>heroAt(-140+(cx+140)*ease(q),cy+Math.sin(q*9)*20,1,Math.sin(q*9)*8),flyRL:q=>heroAt(W+140-(W/2+140)*ease(q),cy-Math.sin(q*6)*30,1,-Math.sin(q*6)*10),
 rocket:q=>heroAt(cx+Math.sin(q*20)*(1-q)*20,H+120-(H+120-cy)*ease(q),1,0),spiral:q=>{const a=(1-q)*12,r=(1-ease(q))*Math.min(W,H)*.45;heroAt(cx+Math.cos(a)*r,cy+Math.sin(a)*r,.3+.7*q,a*30)},zoom:q=>heroAt(cx,cy,.05+ease(q)*.95,0),
 swing:q=>heroAt(cx+Math.sin(q*12)*(1-q)*80,-100+(cy+100)*ease(q),1,Math.sin(q*12)*(1-q)*30),rise:q=>heroAt(cx,H+100-(H+100-cy)*q,1),orbit:q=>{const a=q*Math.PI*4;heroAt(cx+Math.cos(a)*(1-q)*140,cy+Math.sin(a)*(1-q)*80,1)},
 grow:q=>heroAt(cx+(q<.8?R(-4,4):0),cy,.2+q*.8),flash:q=>{heroAt(cx,cy,q<.5?0.001:1);if(q>.5&&q<.56)bgEl.style.filter='brightness(3)';else bgEl.style.filter=''},wave:q=>heroAt(-120+(cx+120)*q,cy+Math.sin(q*Math.PI*3)*H*.12,1),
 bounce3:q=>heroAt(cx,cy-Math.abs(Math.sin(q*Math.PI*3))*(1-q)*H*.3),tumble:q=>heroAt(cx-(1-ease(q))*W*.6,cy-(1-ease(q))*H*.3,1,(1-q)*720)}[kind];
 animate(dur,m,done)}
function finale(kind,big){const cx=W/2,cy=H*.42,n=big?2:1;
 ({shells:()=>{for(let i=0;i<4*n;i++)later(i*300,()=>P({x:R(W*.15,W*.85),y:H+10,vy:-R(H/75,H/60),vx:R(-.8,.8),g:.2,t:'shell',dec:0}))},rain:()=>rainP(60*n,1800,'coin'),shock:()=>{for(let i=0;i<n+1;i++)later(i*250,()=>P({x:cx,y:cy,t:'shock',c:'#ffd56a',dec:.02}))},flash:()=>{bgEl.style.filter='brightness(2.5)';later(120,()=>bgEl.style.filter='');spray(40*n,cx,cy,'spark')},
 burst:()=>spray(30*n,cx,cy,'emoji',[4,11]),pillars:()=>{for(let i=0;i<5;i++)P({x:W*(.1+i*.2),y:H,t:'pillar',s:R(14,26),c:['#ffd56a','#a8e6ff','#ff9ad5'][i%3],dec:.008})},galaxy:()=>{for(let i=0;i<120*n;i++){const a=i*.35,r=i*1.6;P({x:cx,y:cy,vx:Math.cos(a)*r/40,vy:Math.sin(a)*r/40,t:'spark',c:col('spark'),s:R(6,12),dec:.008,dr:.99})}},
 rainbow:()=>P({x:cx,y:H*.78,t:'arc',dec:.006}),fountain:()=>{for(let i=0;i<70*n;i++)later(R(0,1200),()=>P({x:cx,y:H,vx:R(-3,3),vy:-R(12,18),g:.3,t:curType,c:col(curType),s:R(7,13),dec:.006}))},spiralOut:()=>{for(let i=0;i<60*n;i++){const a=i*.5;P({x:cx,y:cy,vx:Math.cos(a)*(2+i/20),vy:Math.sin(a)*(2+i/20),t:curType,c:col(curType),s:R(6,12),dec:.01,dr:.99})}},
 meteor:()=>{for(let i=0;i<8*n;i++)later(i*160,()=>{const x=R(0,W);for(let k=0;k<14;k++)P({x:x-k*6,y:-20-k*6,vx:5,vy:6,t:'spark',c:'#fff2b8',s:12-k*.6,dec:.012})})},crown:()=>{spray(24*n,cx,cy-70,'star',[2,6]);P({x:cx,y:cy,t:'shock',c:'#fff2b8',dec:.015})}})[kind]()}

/** Chạy hiệu ứng của món `k` trong `root`. Trả về hàm dọn dẹp. Gọi `done` khi xong. */
export function runFx(root, k, amount, qty, done) {
  const idx = GIFTS.findIndex((x) => x.k === k); if (idx < 0) { done(); return () => {} }
  const g = GIFTS[idx]
  root.innerHTML = '<div style="position:absolute;inset:0;transition:filter .1s"></div><canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas><div style="position:absolute;left:0;top:0;line-height:1;will-change:transform;filter:drop-shadow(0 6px 18px #000a);opacity:0"></div><div class="fx-amt"></div><b class="fx-qty"></b>'
  stage = root; bgEl = root.children[0]; cv = root.children[1]; ctx = cv.getContext('2d'); hero = root.children[2]; amt = root.children[3]
  const [b, e, p, f] = RECIPE[idx], t = tier(g.p), big = t >= 5, giant = t === 6
  curG = g; curType = PART[p]; alive = true; parts = []; timers = []; shakeT = 0
  W = innerWidth; H = innerHeight; const dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  bgEl.style.background = BGCSS[BG[b]]; hero.textContent = g.e; hero.style.fontSize = (giant ? 170 : big ? 145 : t >= 3 ? 120 : 100) + 'px'
  amt.textContent = '+' + Number(amount).toLocaleString('vi-VN') + ' xu'
  if (qty > 1) root.children[4].textContent = '×' + qty
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const dur = reduce ? 10 : t >= 5 ? 1700 : t >= 3 ? 1300 : 1000
  loop()
  if (!reduce) rainP(t * 10, dur + 1500)
  enter(ENTER[e], dur, () => {
    if (!reduce) { finale(FIN[f], big); if (big) { shakeT = 30; later(500, () => finale(FIN[(f + 5) % 12], giant)) } if (giant) later(1100, () => finale(FIN[(f + 8) % 12], true)); spray(16 + t * 6, W / 2, H * .42, curType) }
    later(350, () => { amt.classList.add('on'); root.children[4].classList.add('on') })
  })
  later(dur + (giant ? 5200 : big ? 4200 : 3200), done)
  return () => { alive = false; cancelAnimationFrame(raf); timers.forEach(clearTimeout); parts = []; stage.style.transform = '' }
}
