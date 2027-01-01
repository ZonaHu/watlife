import {pulse} from './pulse.js'
// A lightweight 2D vignette. The WebGL campus is idle while the passport is open.
import {mulberry32} from './util.js';
const runner=`<ellipse rx="17" ry="5" fill="#133044" opacity=".24"/>
<g stroke="#263648" stroke-width="8" stroke-linecap="round"><path data-foot d="M-6-19v12"/><path data-foot d="M6-19v12"/></g>
<path d="M-15-15v-17q14-16 30 0v17z" fill="#ffd15d" stroke="#8e592e" stroke-width="2"/>
<circle cy="-42" r="13" fill="#372934"/><path d="M-14-43q0-27 28 0Z" fill="#c0484b"/><path d="M-13-44h26" stroke="#ee795d" stroke-width="6" stroke-linecap="round"/>
<rect x="-10" y="-34" width="20" height="21" rx="6" fill="#284463" stroke="#192d47" stroke-width="2"/><path d="M-7-21H7" stroke="#97adc1" stroke-width="3"/><rect x="-3" y="-31" width="6" height="5" fill="#ffd590"/>`;
const goose=`<ellipse rx="16" ry="5" fill="#143443" opacity=".25"/>
<path d="M-5-6l-4 6h5m9-6 4 6H5" stroke="#e3a439" stroke-width="3"/>
<path data-wings fill="#394450" stroke="#172731" d="M-6-20L-35-33Q-31-8-6-9H6Q31-8 35-33L6-20Z"/>
<ellipse cy="-15" rx="12" ry="14" fill="#faf1dc" stroke="#1b2c39" stroke-width="2"/>
<path d="M0-16V-34" stroke="#1c2e39" stroke-width="10"/><circle cy="-35" r="9" fill="#192932"/>
<path d="M-7-34Q-5-25-2-32L6-34" fill="white"/><path d="M6-38l9 4-8 1" fill="#fdac3a"/><circle cx="3" cy="-37" r="1.5" fill="white"/>`;
const tree=`<ellipse cy="2" rx="19" ry="6" fill="#16433b" opacity=".28"/><path d="M0 0v-33" stroke="#743f2a" stroke-width="6"/><path d="M-22-22L-16-47L-4-61L13-48L23-26L9-14H-9Z" fill="#206459"/><path d="M-22-22L-16-47L-4-61L13-48L-6-39L-9-14Z" fill="#438a62"/>`;
const cone=`<ellipse rx="20" ry="6" fill="#182d3b" opacity=".24"/><path d="M-17-2h34" stroke="#733e32" stroke-width="7"/><path d="M-13-4L-4-33H4L13-4Z" fill="#ea5a32"/><path d="M-10-13L-8-20H8L10-13Z" fill="#fff4da"/>`;
const tie=`<circle cy="-16" r="17" fill="#ffe3dc" stroke="#fff9d2" stroke-width="3"/><path fill="#e64381" d="M-7-28H7L4-21H-4ZM-3-19H3L6-8 0-4-6-8Z"/>`;
const campus=`<rect width="340" height="390" fill="#8fc281"/><path d="M0 0H340V97L0 72Z" fill="#bcdedb"/>
<path fill="#637887" d="M64 18H276V81H64Z"/><path fill="#e7cbb2" d="M60 13H280V20H60Z"/>
${Array.from({length:3},(_,i)=>`<path stroke="#263e51" stroke-width="9" stroke-dasharray="14 3" d="M68 ${30+i*15}H272"/>`).join('')}
<path fill="#e34b87" d="M158 12H182L176 26H164ZM164 27H176L180 56 170 68 160 56Z"/>
<path fill="#223440" d="M144 66H196V85H144Z"/><text x="170" y="79" font-family="sans-serif" font-weight="bold" font-size="12" fill="#fff8d7" text-anchor="middle">MC</text>
<path d="M103 84H237L324 390H16Z" fill="#ebd1a7" stroke="#f6e7c2" stroke-width="5"/>
<path stroke="#fff3d7" stroke-dasharray="10 8" stroke-width="2" d="M148 85L119 390M192 85L221 390"/>`;
export function chase({screen,find,t,day,finish,onStop,round}){
  const easy=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rng=mulberry32(381+day+round*43);
  const gates=Array.from({length:9},(_,i)=>{const lane=i===0?1:Math.floor(rng()*3);return [lane,(lane+1+Math.floor(rng()*2))%3]});
  screen('goose',`<div class="chase">
    <div class="ch-hud"><strong>SLC → MC</strong><b data-progress></b><button data-pause disabled>${t('暂停','Pause')}</button></div>
    <svg class="track" viewBox="0 0 340 390" aria-label="${t('三条跑道，点击换道','Three lanes. Tap to switch.')}">${campus}
    ${Array.from({length:8},()=>'<g data-tree>'+tree+'</g>').join('')}
    <g data-cone>${cone}</g><g data-tie>${tie}</g><g data-hero>${runner}</g><g data-bird>${goose}</g>
    <g data-honk visibility="hidden"><rect width="74" height="27" rx="12" fill="#fff9e7"/><text x="37" y="18" fill="#172d39" font-size="14" text-anchor="middle" font-weight="bold">HONK!</text></g></svg>
    <div class="ch-lanes">${[t('左','Left'),t('中','Middle'),t('右','Right')].map((l,i)=>`<button data-lane="${i}">${l}</button>`).join('')}</div>
    <div role="status">${t('点跑道或按 ← →。捡领带，撞两次路锥会被鹅追上。','Tap a lane or use ← →. Collect ties. Two cones and the goose gets you.')}</div>
    <div class="ch-controls"><label><input type="checkbox" ${easy?'checked':''}>${t('慢速','Slow')}</label><button data-start class="action">${t('跑去上课','Run to class')}</button></div></div>`);
  const root=find('.chase'),svg=find('.track'),hero=find('[data-hero]'),bird=find('[data-bird]'),honk=find('[data-honk]'),wings=find('[data-wings]'),coneEl=find('[data-cone]'),tieEl=find('[data-tie]'),feet=root.querySelectorAll('[data-foot]'),trees=root.querySelectorAll('[data-tree]');
  const slow=find('input'),pause=find('[data-pause]'),status=find('[role=status]'),start=find('[data-start]'),progress=find('[data-progress]');
  const buttons=[...root.querySelectorAll('[data-lane]')];
  let x=1,lane=1,hits=0,ties=0,index=0,phase=0,playing=false,raf=0,prev=0,checked=false,stopped=false;
  const put=(el,x,y,s=1)=>el.setAttribute('transform',`translate(${x} ${y}) scale(${s})`);
  function select(n){
    lane=Math.max(0,Math.min(2,n));if(!playing||easy)x=lane;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===lane)));
    if(!playing)paint();
  }
  function paint(){
    const step=(phase+index)*15,hop=easy?0:Math.sin(step);
    const [block,bonus]=gates[index];
    trees.forEach((el,i)=>{
      const u=((i>>1)*.25+(phase+index)*.17+(i%2)*.09)%1;
      put(el,170+(i%2?1:-1)*(91+76*u),94+u*328,.65+.7*u);
    });
    const u=phase/.79,y=98+u*193;
    put(coneEl,170+(block-1)*(45+35*u),y,.63+.5*u);
    put(tieEl,170+(bonus-1)*(45+35*u),y,.63+.5*u);
    put(hero,170+(x-1)*80,291-Math.abs(hop)*4);
    feet.forEach((e,i)=>e.setAttribute('transform','translate(0 '+(i?hop:-hop)*5+')'));
    const birdX=170+(x-1)*76;
    put(bird,birdX+hop*4,369-hits*24-Math.abs(hop)*3,1.18);
    // Beside the wings, on whichever side has room, and below the line where cones and ties are decided.
    put(honk,x>1.5?birdX-122:birdX+48,311);
    wings.setAttribute('transform','translate(0 -17) scale(1 '+(.9+hop*.4)+') translate(0 17)');
  }
  function update(){
    progress.textContent=(index+1)+'/9 · '+t('领带 ','Ties ')+ties;
    honk.setAttribute('visibility',hits?'visible':'hidden');
  }
  function tick(now){
    if(!playing||stopped)return;
    const dt=prev?Math.min(60,now-prev):0;prev=now;
    phase+=dt/((1780-index*68)*(slow.checked?1.55:1));
    x+=(lane-x)*Math.min(1,dt/65);
    if(!checked&&phase>=.79){
      checked=true;
      const [block,bonus]=gates[index];
      if(block===lane){hits++;status.textContent=t('嘎！再撞一次就被追上了。','Honk! One more cone and you’re caught.')}
      if(bonus===lane){ties++;tieEl.style.visibility='hidden'}
      update();
    }
    if(hits===2||index===8&&phase>=1){
      playing=false;
      finish('goose',hits===2?0:hits?1:2,t('收集了 '+ties+' 条粉领带。','You collected '+ties+' pink ties.'),ties);
      return;
    }
    if(phase>=1){phase-=1;index++;checked=false;tieEl.style.visibility='';update()}
    paint();raf=requestAnimationFrame(tick);
  }
  function toggle(){
    playing=!playing;prev=0;if(playing)pulse('gooseRun');
    pause.disabled=false;slow.disabled=true;start.parentElement.hidden=true;
    pause.textContent=playing?t('暂停','Pause'):t('继续','Resume');
    if(playing)raf=requestAnimationFrame(tick);else cancelAnimationFrame(raf);
  }
  const keys=e=>{
    const k=e.key.length===1?e.key.toLowerCase():e.key;if(e.ctrlKey||e.metaKey||e.altKey)return;if(['arrowleft','a'].includes(k.toLowerCase())){e.preventDefault();select(lane-1)}else if(['arrowright','d'].includes(k.toLowerCase())){e.preventDefault();select(lane+1)}
  };
  const away=()=>{if(document.hidden&&playing)toggle()};
  buttons.forEach((b,i)=>b.onclick=()=>select(i));
  svg.onpointerdown=e=>{const r=svg.getBoundingClientRect();select(Math.floor(3*(e.clientX-r.left)/r.width))};
  start.onclick=pause.onclick=toggle;
  document.addEventListener('visibilitychange',away);
  window.addEventListener('keydown',keys,true);
  onStop(()=>{stopped=true;cancelAnimationFrame(raf);window.removeEventListener('keydown',keys,true);document.removeEventListener('visibilitychange',away)});
  select(1);update();
}
