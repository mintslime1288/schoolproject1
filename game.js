const canvas=document.querySelector('#view');
let ctx=canvas.getContext('2d',{alpha:false});
const $=s=>document.querySelector(s), W=400,H=225;
// Connected school wings; 1 is a wall and 0 is walkable floor.
const map=[
'1111111111111111111111111',
'1000000010000000100000001',
'1011100010111100100100101',
'1000100000100000000100101',
'1000101110101110100000001',
'1000001000001000000100101',
'1011101011101010100100101',
'1000000000000000000000001',
'1110111101111011111101111',
'1000000000000000000000001',
'1000001000001000001000001',
'1000001000001000001000001',
'1000001000001000001000001',
'1000000000000000000000001',
'1111111111111111111111111'];
const exhibits=[
 {x:3.5,y:1.18,name:'복도 시계',normal:'시곗바늘이 멈춰 있다.',odd:'초침이 반대 방향으로 움직인다.',bad:true,kind:'clock'},
 {x:6.5,y:3.5,name:'교실 의자',normal:'의자의 다리가 바닥에 닿아 있다.',odd:'의자가 바닥에서 떠 있다.',bad:true,kind:'chair'},
 {x:9.5,y:1.18,name:'안내 방송기',normal:'방송기는 꺼져 있다.',odd:'전원이 꺼진 방송기에서 잡음이 나온다.',bad:true,kind:'speaker'},
 {x:20.5,y:1.18,name:'특별실 학생 초상화',normal:'학생의 얼굴이 초상화에 그려져 있다.',odd:'초상화의 얼굴이 지워져 있다.',bad:true,kind:'portrait'},
 {x:10.5,y:13.78,name:'별관 붉은 사물함',normal:'사물함 문틈에 빛이 없다.',odd:'사물함 문틈에서 붉은 빛이 새어 나온다.',bad:true,kind:'locker'},
 {x:3.5,y:7.5,name:'분실물 상자',normal:'먼지가 쌓인 상자다.',odd:'',bad:false,kind:'box'},
 {x:8.5,y:5.5,name:'화분',normal:'시든 화분이 놓여 있다.',odd:'',bad:false,kind:'plant'},
 {x:15.3,y:5.5,name:'청소 도구',normal:'빗자루가 벽에 기대어 있다.',odd:'',bad:false,kind:'broom'},
 {x:18.5,y:3.5,name:'특별실 물품 상자',normal:'닫힌 상자에 먼지가 쌓여 있다.',odd:'',bad:false,kind:'box'},
 {x:22.5,y:7.5,name:'동쪽 복도 화분',normal:'시든 화분이 놓여 있다.',odd:'',bad:false,kind:'plant'},
 {x:4.5,y:11.5,name:'별관 청소 도구',normal:'빗자루가 벽에 기대어 있다.',odd:'',bad:false,kind:'broom'},
 {x:15.5,y:11.5,name:'별관 분실물 상자',normal:'먼지 쌓인 물품 상자다.',odd:'',bad:false,kind:'box'}];
const hiding=[{x:2.18,y:3.5,name:'청소함'},{x:5.5,y:5.18,name:'교탁 아래'},{x:10.5,y:7.82,name:'사물함'},{x:14.5,y:1.18,name:'보관함'},{x:18.5,y:7.5,name:'특별실 사물함'},{x:3.5,y:12.5,name:'별관 청소함'},{x:15.5,y:13.5,name:'별관 보관함'},{x:22.5,y:11.5,name:'별관 사물함'}];
let state, last=0, flash=0, audio; const keys={};
const preferences={sound:true,scare:true};
function init(){state={x:1.7,y:1.7,a:0,time:480,reported:0,errors:0,records:[],mode:'title',target:null,phase:'observe',observe:45,selected:[],radio:null,radioQueue:[],responding:null,captionQueue:[],caption:null,radioEvents:[],elapsed:0,decoys:2,decoyCooldown:0,exit:{x:1.22,y:1.22},hidden:false,hideTarget:null,hideSpot:null,hideAngle:null,light:true,battery:100,batteryWarned:false,noise:0,step:0,scareTime:0,escapeTime:0,monster:{x:14.5,y:7.5,goal:null,search:0,path:[],repath:0,linger:0,patrol:0,foot:0,lured:0,mode:'idle'}};exhibits.forEach(o=>{o.seen=false;o.done=false;o.changed=false;o.canReport=true;o.baseline=false});state.selected=[];$('#broadcastCaption').hidden=true;$('#broadcastText').textContent='';$('#broadcastAnnouncement').textContent='';state.radioEvents=[{at:65,real:true,sent:false},{at:125,real:false,sent:false},{at:200,real:true,sent:false}];}
function wall(x,y){return map[Math.floor(y)]?.[Math.floor(x)]!=='0'}
// Traverse every intersected grid cell, including both cells at a corner.
function clearSight(x1,y1,x2,y2){
  let x=Math.floor(x1),y=Math.floor(y1),endX=Math.floor(x2),endY=Math.floor(y2);
  if(wall(x1,y1)||wall(x2,y2))return false;
  let dx=x2-x1,dy=y2-y1,stepX=Math.sign(dx),stepY=Math.sign(dy);
  let deltaX=dx===0?Infinity:Math.abs(1/dx),deltaY=dy===0?Infinity:Math.abs(1/dy);
  let nextX=dx===0?Infinity:((stepX>0?x+1:x)-x1)/dx;
  let nextY=dy===0?Infinity:((stepY>0?y+1:y)-y1)/dy;
  while(x!==endX||y!==endY){
    if(Math.abs(nextX-nextY)<1e-10){
      if(wall(x+stepX+.5,y+.5)||wall(x+.5,y+stepY+.5))return false;
      x+=stepX;y+=stepY;nextX+=deltaX;nextY+=deltaY;
    }else if(nextX<nextY){x+=stepX;nextX+=deltaX}else{y+=stepY;nextY+=deltaY}
    if(wall(x+.5,y+.5))return false;
  }
  return true;
}
function say(s){$('#message').textContent=s;flash=4}
function tone(f=130,d=.2){if(!preferences.sound)return;try{audio=audio||new AudioContext();let o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.025,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+d);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+d)}catch{}}
function panel(title,sub,body,buttons){Object.keys(keys).forEach(k=>keys[k]=false);$('#title').textContent=title;$('#subtitle').textContent=sub;$('#body').innerHTML=body;$('#actions').innerHTML='';buttons.forEach(([label,fn])=>{let b=document.createElement('button');b.textContent=label;b.onclick=fn;$('#actions').appendChild(b)});$('#overlay').hidden=false;document.exitPointerLock?.();$('#actions').querySelector('button')?.focus()}
function intro(){panel('야간 점검','교내 방송이 당신을 부르고 있다.',`<div class="brief"><strong>임무</strong><br>넓어진 학교를 순찰합니다. M으로 교내 안내도를 확인하세요.<br>45초 동안 조사 대상의 정상 상태를 E로 기록하세요. 세 곳이 변합니다.<br>기록부에서 조사한 대상의 원래 모습을 확인할 수 있습니다.<br>변한 물건을 E로 기록하고 R 기록부에서 보고한 뒤, 시작 지점의 출구로 돌아오세요.<br>정식 방송 신호는 <strong>띵동 · 띵동</strong>입니다. 다른 신호는 가짜입니다.<br>오보고 3회 또는 괴물에게 붙잡히면 종료됩니다.<br>괴물에게 잡히면 짧은 점프스케어와 소리가 재생됩니다. 시작 전 아래에서 끌 수 있습니다.</div><p class="muted">WASD 이동 · 마우스 / ← → 시점 · E 조사/탈출 · R 기록부 · M 안내도 · B 방송 응답(선택)<br>Shift 달리기 · Ctrl 웅크리기 · F 손전등 · Q 은신/나오기<br>손전등은 켜 둔 동안 배터리가 소모됩니다. 발소리가 클수록 더 멀리 들립니다.<br>G 소리 유인 (2회) · T 점검 조기 시작 (3곳 이상 조사 후)</p>`,[['점검 시작',start],[`소리: ${preferences.sound?'켜짐':'꺼짐'}`,()=>{preferences.sound=!preferences.sound;intro()}],[`점프스케어: ${preferences.scare?'켜짐':'꺼짐'}`,()=>{preferences.scare=!preferences.scare;intro()}]])}
function requestLookLock(){try{const request=canvas.requestPointerLock?.();if(request&&typeof request.catch==='function')request.catch(()=>{});}catch{}}
function start(){init();Object.keys(keys).forEach(k=>keys[k]=false);state.mode='play';$('#overlay').hidden=true;$('#hud').hidden=false;if(matchMedia('(pointer:coarse)').matches)$('#mobile').hidden=false;else requestLookLock();say('기록 장비 작동 중. 주변을 조사하세요.');tone()}
function resume(){Object.keys(keys).forEach(k=>keys[k]=false);state.mode='play';$('#overlay').hidden=true;if(!matchMedia('(pointer:coarse)').matches)requestLookLock()}
function journal(){if(state.mode!=='play')return;state.mode='journal';let list=state.records.length?state.records.map((o,i)=>`<div class="entry"><div><strong>${o.name}</strong><small>정상 기록: ${o.baseline?o.normal:'현장 기준표: '+o.normal}${!o.canReport?' · 다시 조사해야 재보고 가능':''}</small></div>${o.done?'보고 완료':o.canReport?`<button data-report="${i}">이상 보고</button>`:'재조사 필요'}</div>`).join(''):'<p class="muted">E로 조사한 대상이 여기에 기록됩니다.</p>';panel('현장 기록부','정상 상태와 비교해 바뀐 대상만 보고하세요.',`<div class="list">${list}</div><p class="muted">관찰 시간에는 보고할 수 없습니다. 오보고 3회 시 종료.</p>`,[['순찰 계속',resume]]);document.querySelectorAll('[data-report]').forEach(b=>b.onclick=()=>report(+b.dataset.report))}
function report(i){let o=state.records[i];if(!o||o.done||!o.canReport)return;if(state.phase==='observe'){say('정상 상태 관찰 중입니다.');state.mode='play';journal();return}if(o.changed){o.done=true;state.reported++;tone(440);say('이상 보고 접수: '+o.name)}else{o.canReport=false;state.errors++;tone(75,.5);say('오보고: '+o.name+' · 다시 조사해야 보고할 수 있습니다.');}if(state.errors>=3)return end(false,'오보고가 3회 누적되었습니다.');if(state.reported>=3){state.phase='escape';state.mode='play';say('보고 완료. M 안내도의 ◆ 출구로 돌아가세요!');return resume()}state.mode='play';journal()}
function speakerStatic(){
  if(!preferences.sound)return;
  try{audio=audio||new AudioContext();const now=audio.currentTime;
    const o=audio.createOscillator(),g=audio.createGain();o.type='sawtooth';o.frequency.setValueAtTime(140,now);o.frequency.linearRampToValueAtTime(230,now+.16);o.frequency.linearRampToValueAtTime(110,now+.32);
    g.gain.setValueAtTime(.001,now);g.gain.linearRampToValueAtTime(.018,now+.03);g.gain.exponentialRampToValueAtTime(.001,now+.4);o.connect(g).connect(audio.destination);o.start(now);o.stop(now+.41)
  }catch{}
}
function scareSound(){
  if(!preferences.sound)return;
  try{audio=audio||new AudioContext();const now=audio.currentTime;
    for(const [freq,vol,type] of [[88,.035,'sawtooth'],[145,.018,'triangle']]){
      let o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(freq*.48,now+.7);
      g.gain.setValueAtTime(.001,now);g.gain.linearRampToValueAtTime(vol,now+.04);g.gain.exponentialRampToValueAtTime(.001,now+.8);o.connect(g).connect(audio.destination);o.start(now);o.stop(now+.81);
    }
  }catch{}
}
function beginScare(){
  if(state.mode!=='play'||state.hidden)return;
  if(!preferences.scare){end(false,'발소리를 따라온 무언가에게 붙잡혔습니다.');return}
  state.mode='scare';state.scareTime=1.15;Object.keys(keys).forEach(k=>keys[k]=false);
  $('#mobile').hidden=true;$('#hud').hidden=true;scareSound();
}
function end(win,reason){
  state.mode='end';$('#mobile').hidden=true;
  const used=Math.max(0,Math.floor(state.elapsed)),duration=String(Math.floor(used/60)).padStart(2,'0')+':'+String(used%60).padStart(2,'0');
  panel(win?'무사 탈출':'점검 종료',win?'기록을 가지고 학교를 빠져나왔습니다.':'본부가 조사를 중단했습니다.',`<div class="brief">${win?'새벽 공기가 차갑게 스며듭니다. 문이 닫히고, 본부가 당신의 귀환을 확인합니다.':reason||'제한 시간이 지났습니다.'}<br><br>이상 보고 ${state.reported} / 3　·　오보고 ${state.errors} / 3<br>점검 시간 ${duration}</div>`,[['다시 시작',start]])
}
function canEscape(){return state.phase==='escape'&&!state.hidden&&Math.hypot(state.x-state.exit.x,state.y-state.exit.y)<1.1&&clearSight(state.x,state.y,state.exit.x,state.exit.y)}
function beginEscape(){
  if(state.mode!=='play'||!canEscape())return;
  state.mode='escapeSequence';state.escapeTime=1.6;Object.keys(keys).forEach(k=>keys[k]=false);
  $('#mobile').hidden=true;$('#broadcastCaption').hidden=true;say('출구를 통과하고 있습니다.');tone(310,.35)
}
function inspect(){if(state.hidden){say('은신 중에는 조사할 수 없습니다.');return}if(canEscape())return beginEscape();let o=state.target;if(!o){say('가까운 조사 대상이 없습니다.');return}if(!o.seen){o.seen=true;state.records.push(o)}o.canReport=true;if(state.phase==='observe'){o.baseline=true;say(o.name+' 정상 상태 기록: '+o.normal)}else if(o.kind==='speaker'&&o.changed){say('방송기에서 정체 모를 잡음이 들립니다. [R] 기록부');speakerStatic()}else say(o.name+' 조사 완료. 기록부의 정상 상태와 비교하세요. [R]');tone(250)}
function openMap(){
  if(state.mode!=='play')return;
  state.mode='map';
  const px=Math.floor(state.x),py=Math.floor(state.y),ex=Math.floor(state.exit.x),ey=Math.floor(state.exit.y);
  const rows=map.map((row,y)=>[...row].map((cell,x)=>{
    if(x===px&&y===py)return '<span class="map-player">●</span>';
    if(x===ex&&y===ey)return '<span class="map-exit">◆</span>';
    if(cell==='1')return '<span class="map-wall">■</span>';
    return '<span class="map-floor">·</span>';
  }).join('')).join('<br>');
  panel('교내 안내도','본관 · 동쪽 특별실 복도 · 남쪽 별관',`<div class="school-map" aria-label="교내 안내도">${rows}</div><p class="muted">● 현재 위치　◆ 시작 지점 / 탈출구<br>오른쪽: 특별실 복도　아래쪽: 별관</p>`,[['순찰 계속',resume]]);
}
function startSearch(){if(state.phase!=='observe')return;let candidates=exhibits.filter(o=>o.bad);for(let i=candidates.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]]}state.selected=candidates.slice(0,3);state.phase='search';state.selected.forEach(o=>o.changed=true);say('정상 점검 종료. 세 곳이 변했습니다.');tone(190,.5)}
// The battery lasts six minutes of active use; menus pause its consumption.
function toggleLight(){
  if(state.mode!=='play')return;
  if(!state.light&&state.battery<=0){say('손전등 배터리가 다 닳았습니다.');return}
  state.light=!state.light;say(state.light?'손전등 켜짐':'손전등 꺼짐');
}
function updateMeters(){
  const battery=Math.max(0,Math.min(100,state.battery));
  const sound=Math.max(0,Math.min(7,state.noise));
  const label=state.hidden?'은신 중':sound===0?'없음':sound<=1.6?'작음':sound<=3.8?'보통':'큼';
  $('#batteryBar').value=battery;$('#batteryValue').textContent=Math.ceil(battery)+'%';
  $('#batteryMeter').classList.toggle('low',battery<=20);
  $('#noiseBar').value=sound;$('#noiseValue').textContent=label;
  $('#soundMeter').classList.toggle('loud',sound>3.8);
}
function distract(){if(state.mode!=='play'||state.hidden)return;if(state.phase==='observe'){say('정상 관찰이 끝난 뒤 사용할 수 있습니다.');return}if(!state.decoys){say('유인 장치가 없습니다.');return}if(state.decoyCooldown>0){say('유인 장치를 준비 중입니다.');return}let x=state.x,y=state.y;for(let i=0;i<40;i++){let nx=x+Math.cos(state.a)*.08,ny=y+Math.sin(state.a)*.08;if(wall(nx,ny))break;x=nx;y=ny}state.decoys--;state.decoyCooldown=4;let m=state.monster;m.goal={x,y};m.mode='lure';m.lured=3;m.path=monsterRoute(m.x,m.y,x,y);m.repath=.7;m.search=8;m.patrol=0;tone(580,.22);say('유인 장치 작동. 괴물이 소리 쪽으로 향합니다.')}
function openRadio(){
  if(state.mode!=='play')return;
  // Respond to the caption currently on screen; otherwise use the oldest unread one.
  let msg=state.caption?.message||state.radio;
  if(!msg){say('새로운 방송이 없습니다.');return}
  if(msg.handled){say('현재 표시된 방송에는 이미 응답했습니다.');return}
  state.responding=msg;state.mode='radio';
  panel('교내 방송',msg.real?'신호: 띵동 · 띵동':'신호: 띵동 · 딩',`<div class="brief">${msg.text}</div><p class="muted">정식 방송 신호는 띵동 · 띵동입니다. 가짜 방송을 따르면 소음이 발생합니다.</p>`,[['지시 따르기',()=>answerRadio(true)],['무시하기',()=>answerRadio(false)]])
}
function answerRadio(follow){
  let msg=state.responding||state.radio;if(!msg||msg.handled)return;
  msg.handled=true;state.responding=null;
  if(msg===state.radio)state.radio=state.radioQueue.shift()||null;
  else state.radioQueue=state.radioQueue.filter(queued=>queued!==msg);
  if(follow&&!msg.real){state.monster.goal={x:state.x,y:state.y};state.monster.mode='hunt';state.monster.search=8;state.monster.repath=0;say('가짜 방송이 경보를 울렸다. 무언가 다가온다!');tone(80,.6)}
  else if(follow)say('본부: '+msg.hint);else say(msg.real?'정식 방송을 무시했다.':'수상한 방송을 무시했다.');
  resume();
}
// Caption playback is separate from the decision queue: receiving another
// broadcast never discards an unread decision or interrupts a caption.
function showNextCaption(){
  if(state.caption||!state.captionQueue.length)return;
  let msg=state.captionQueue.shift();
  state.caption={message:msg,characters:0,hold:5,announced:false};
  $('#broadcastSignal').textContent=msg.real?'띵동 · 띵동':'띵동 · 딩';
  $('#broadcastText').textContent='';$('#broadcastCaption').hidden=false;
}
function updateBroadcastCaption(dt){
  showNextCaption();const current=state.caption;if(!current)return;
  const text=current.message.text;
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  current.characters=reduceMotion?text.length:Math.min(text.length,current.characters+dt*18);
  $('#broadcastText').textContent=Array.from(text).slice(0,Math.floor(current.characters)).join('');
  if(current.characters>=text.length){
    if(!current.announced){$('#broadcastAnnouncement').textContent='교내 방송. '+(current.message.real?'띵동 띵동. ':'띵동 딩. ')+text;current.announced=true}
    current.hold-=dt;
    if(current.hold<=0){state.caption=null;$('#broadcastCaption').hidden=true;showNextCaption()}
  }
}
function sendRadio(event){let unreported=state.selected.filter(o=>!o.done),target=unreported[0];let incoming=event.real?{real:true,text:target?'본부입니다. '+target.name+' 주변에서 이상 신호가 감지되었습니다. 확인하세요.':'본부입니다. 보고를 마치고 시작 지점의 출구로 이동하세요.',hint:target?'변화 가능 지점: '+target.name:'시작 지점의 출구로 이동하세요.'}:{real:false,text:'지금 당장 방송기의 경보를 켜세요. 이곳은 안전합니다.'};if(state.radio)state.radioQueue.push(incoming);else state.radio=incoming;state.captionQueue.push(incoming);showNextCaption();say('교내 방송이 수신되었습니다.');tone(event.real?400:260,.25)}
function route(sx,sy,gx,gy){let start=[Math.floor(sx),Math.floor(sy)], goal=[Math.floor(gx),Math.floor(gy)], q=[start], prev=new Map([[start.join(','),null]]);for(let i=0;i<q.length;i++){let [x,y]=q[i];if(x===goal[0]&&y===goal[1])break;for(let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){let nx=x+dx,ny=y+dy,k=nx+','+ny;if(!wall(nx+.5,ny+.5)&&!prev.has(k)){prev.set(k,[x,y]);q.push([nx,ny])}}}let k=goal.join(',');if(!prev.has(k))return [];let out=[];while(prev.get(k)){let [x,y]=k.split(',').map(Number);out.unshift({x:x+.5,y:y+.5});k=prev.get(k).join(',')}return out}
// A route starts at cell centres, but a moving monster can be between centres
// when a new sound changes its target. Return to the current centre if needed.
function monsterRoute(x,y,gx,gy){
  const path=route(x,y,gx,gy);
  if(path.length&&!clearSight(x,y,path[0].x,path[0].y))path.unshift({x:Math.floor(x)+.5,y:Math.floor(y)+.5});
  return path;
}
function toggleHide(){
  if(state.hidden){state.hidden=false;state.hideSpot=null;if(state.hideAngle!==null)state.a=state.hideAngle;state.hideAngle=null;say('은신처에서 나왔습니다.');return}
  if(!state.hideTarget){say('근처에 은신처가 없습니다.');return}
  state.hideSpot=state.hideTarget;state.hideAngle=state.a;
  if(state.hideSpot.name!=='교탁 아래'){
    const dx=state.x-state.hideSpot.x,dy=state.y-state.hideSpot.y;
    const box=cabinetBounds(state.hideSpot);
    state.a=box.againstSide?(dx>=0?0:Math.PI):(dy>=0?Math.PI/2:-Math.PI/2);
  }
  state.hidden=true;state.noise=0;say(state.hideSpot.name+'에 숨었습니다. Q로 나오기');tone(160)
}
function update(dt,clockDt=dt){if(state.mode==='escapeSequence'){state.escapeTime-=clockDt;if(state.escapeTime<=0)end(true);return}if(state.mode==='scare'){state.scareTime-=clockDt;if(state.scareTime<=0)end(false,'발소리를 따라온 무언가에게 붙잡혔습니다.');return}if(state.mode!=='play')return;if(state.light){let previous=state.battery;state.battery=Math.max(0,state.battery-clockDt*100/360);if(previous>20&&state.battery<=20&&!state.batteryWarned){state.batteryWarned=true;say('손전등 배터리가 부족합니다.')}if(state.battery<=0){state.light=false;say('손전등 배터리가 다 닳았습니다.')}}state.time-=clockDt;state.elapsed+=clockDt;if(state.phase==='observe'){state.observe-=clockDt;if(state.observe<=0)startSearch()}for(const event of state.radioEvents)if(!event.sent&&state.elapsed>=event.at){event.sent=true;sendRadio(event)}updateBroadcastCaption(clockDt);if(state.time<=0){state.time=0;end(false);return}state.decoyCooldown=Math.max(0,state.decoyCooldown-dt);let crouch=keys.control||keys.c,run=keys.shift&&!crouch,speed=(crouch?1.05:run?3.5:2.1)*dt,dx=0,dy=0;if(!state.hidden){if(keys.w){dx+=Math.cos(state.a)*speed;dy+=Math.sin(state.a)*speed}if(keys.s){dx-=Math.cos(state.a)*speed;dy-=Math.sin(state.a)*speed}if(keys.a){dx+=Math.sin(state.a)*speed;dy-=Math.cos(state.a)*speed}if(keys.d){dx-=Math.sin(state.a)*speed;dy+=Math.cos(state.a)*speed}}if(!state.hidden||state.hideSpot?.name==='교탁 아래'){if(keys.arrowleft)state.a-=1.7*dt;if(keys.arrowright)state.a+=1.7*dt;}let ox=state.x,oy=state.y,nx=ox+dx,ny=oy+dy,r=.18;if(!wall(nx+Math.sign(dx)*r,state.y))state.x=nx;if(!wall(state.x,ny+Math.sign(dy)*r))state.y=ny;let moving=Math.hypot(state.x-ox,state.y-oy)>.0001;state.noise=moving?(crouch?1.6:run?7:3.8):0;if(moving){state.step-=dt;if(state.step<=0){footstep(run?0.09:crouch?0.012:0.045);state.step=crouch?.72:run?.27:.46}}else state.step=0;updateMeters();
let m=state.monster,dist=Math.hypot(m.x-state.x,m.y-state.y);m.lured=Math.max(0,m.lured-dt);if(state.phase!=='observe'&&state.noise&&dist<state.noise&&(!m.lured||dist<1.5)){m.mode='hunt';m.goal={x:state.x,y:state.y};m.search=5;m.repath-=dt;if(m.repath<=0){m.path=monsterRoute(m.x,m.y,m.goal.x,m.goal.y);m.repath=.6}}else if(m.goal){m.search-=dt;if(m.search<=0){m.goal=null;m.path=[]}}if(state.phase!=='observe'&&!m.goal){m.patrol-=dt;if(m.patrol<=0){let points=[[14.5,7.5],[10.5,7.5],[5.5,5.5],[3.5,7.5],[5.5,1.5],[18.5,3.5],[22.5,7.5],[3.5,11.5],[10.5,13.5],[20.5,11.5]];let options=points.filter(p=>Math.hypot(p[0]-m.x,p[1]-m.y)>2),pick=options[Math.floor(Math.random()*options.length)];m.mode='patrol';m.goal={x:pick[0],y:pick[1]};m.path=monsterRoute(m.x,m.y,pick[0],pick[1]);m.search=28;m.repath=1;m.patrol=6}}if(m.goal){m.repath-=dt;if(m.repath<=0){m.path=monsterRoute(m.x,m.y,m.goal.x,m.goal.y);m.repath=.8}let next=m.path[0]||m.goal,dd=Math.hypot(next.x-m.x,next.y-m.y);if(dd<.08){if(m.path.length)m.path.shift();else m.goal=null}else{let step=Math.min(dd,1.55*dt),nx=m.x+(next.x-m.x)/dd*step,ny=m.y+(next.y-m.y)/dd*step;if(wall(nx,ny)){m.path.unshift({x:Math.floor(m.x)+.5,y:Math.floor(m.y)+.5});m.repath=.8}else{m.x=nx;m.y=ny}}}dist=Math.hypot(m.x-state.x,m.y-state.y);if(state.phase!=='observe'&&m.goal&&dist<6){m.foot-=dt;if(m.foot<=0){footstep(Math.min(.045,Math.max(.008,(6-dist)*.009)));m.foot=dist<2?.48:.78}}if(state.hidden&&dist<1.2){m.linger+=dt;if(m.linger>2){m.mode='retreat';m.goal={x:14.5,y:7.5};m.path=monsterRoute(m.x,m.y,14.5,7.5);m.repath=3;m.search=12;m.linger=0;say('발소리가 멀어진다.')}}else m.linger=0;if(state.phase!=='observe'&&!state.hidden&&dist<.48&&clearSight(state.x,state.y,m.x,m.y)){beginScare();return}
state.target=null;state.hideTarget=null;let best=1.35;for(let o of exhibits){let d=Math.hypot(o.x-state.x,o.y-state.y),ang=Math.atan2(o.y-state.y,o.x-state.x)-state.a;ang=Math.atan2(Math.sin(ang),Math.cos(ang));if(d<best&&Math.abs(ang)<.55&&clearSight(state.x,state.y,o.x,o.y)){best=d;state.target=o}}let hideDistance=1.05;for(let h of hiding){let distance=Math.hypot(h.x-state.x,h.y-state.y);if(distance<hideDistance&&clearSight(state.x,state.y,h.x,h.y)){hideDistance=distance;state.hideTarget=h}}$('#prompt').textContent=state.hidden?'은신 중 · [ Q ] 나오기':canEscape()?'[ E ] 학교 밖으로 탈출':state.hideTarget?`[ Q ] ${state.hideTarget.name}에 숨기` :state.target?`[ E ] ${state.target.name} 조사`:'';$('#lightStatus').textContent=state.light?'손전등 켜짐 [F]':'손전등 꺼짐 [F]';$('#area').textContent=state.y>=9?'남쪽 별관':state.x>=17?'동쪽 특별실':'본관';$('#score').textContent=state.phase==='observe'?`정상 관찰 ${Math.ceil(state.observe)}초` :state.phase==='escape'?'◆ 시작 지점으로 탈출 [M]':`이상 보고 ${state.reported} / 3`;$('#mistakes').textContent=`오보고 ${state.errors} / 3`;$('#decoys').textContent=`유인 ${state.decoys}회 [G]`;$('#radioStatus').textContent=state.radio?'● 방송 응답 가능 [B]':'○ 방송 대기';$('#noise').textContent=state.hidden?'은신 중':state.noise===0?'소음 없음':crouch?'소음 작음':run?'소음 큼':'소음 보통';$('#threat').textContent=dist<3?'● 무언가 가까이 있다':m.goal&&m.mode==='hunt'?'● 발소리에 반응함':m.goal&&m.mode==='lure'?'● 유인 장치 작동 중':'○ 주변 조용함';let t=Math.ceil(state.time);$('#clock').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');if(flash>0){flash-=dt;if(flash<=0)$('#message').textContent=''}}
function footstep(volume){if(!preferences.sound)return;try{audio=audio||new AudioContext();let o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(95,audio.currentTime);o.frequency.exponentialRampToValueAtTime(45,audio.currentTime+.1);g.gain.setValueAtTime(volume,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.12);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.13)}catch{}}
// The world remains a small ray-cast map; these silhouettes are view-only.
function drawObject(o,sx,ground,size){
  const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(sx+x*size,ground+y*size,w*size,h*size)};
  const poly=(color,points)=>{ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(sx+x*size,ground+y*size):ctx.moveTo(sx+x*size,ground+y*size));ctx.closePath();ctx.fill()};
  if(o.kind==='exit'){if(state.phase==='escape'){rect('#bad3ac',-.35,-1.2,.7,.12);rect('#dce8bd',-.26,-1.17,.52,.05)}rect('#859b82',-.4,-1,.8,1);rect('#293b31',-.33,-.92,.66,.92);rect('#d6c996',.2,-.47,.06,.07);rect('#b7c8a0',-.27,-1.12,.54,.1);}
  else if(o.kind==='clock'){
    // A round wall clock with an animated counter-clockwise second hand.
    const cy=ground-size*.68,r=size*.26;ctx.fillStyle='#242b26';ctx.beginPath();ctx.arc(sx,cy,r*1.15,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d1c9a4';ctx.beginPath();ctx.arc(sx,cy,r,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#303934';ctx.lineWidth=Math.max(1,size*.018);for(let n=0;n<12;n++){let a=n*Math.PI/6;ctx.beginPath();ctx.moveTo(sx+Math.sin(a)*r*.78,cy-Math.cos(a)*r*.78);ctx.lineTo(sx+Math.sin(a)*r*.94,cy-Math.cos(a)*r*.94);ctx.stroke()}
    ctx.beginPath();ctx.moveTo(sx-r*.32,cy-r*.1);ctx.lineTo(sx,cy);ctx.lineTo(sx+r*.08,cy-r*.5);ctx.stroke();let a=o.changed?-performance.now()/1000*Math.PI/6:0;ctx.strokeStyle='#9e5e4f';ctx.beginPath();ctx.moveTo(sx,cy);ctx.lineTo(sx+Math.sin(a)*r*.78,cy-Math.cos(a)*r*.78);ctx.stroke();
  }else if(o.kind==='chair'){
    // Seat, back, and four legs float above a faint floor shadow.
    rect('rgba(0,0,0,.35)',-.3,-.04,.6,.04);if(o.changed)ground-=size*.12;else ground+=size*.11;rect('#817052',-.27,-.67,.54,.32);rect('#a6926a',-.22,-.63,.44,.23);rect('#463e31',-.31,-.36,.62,.09);rect('#a08c65',-.29,-.4,.58,.06);rect('#554b39',-.26,-.31,.055,.2);rect('#554b39',.2,-.31,.055,.2);rect('#77694d',-.17,-.31,.035,.15);rect('#77694d',.14,-.31,.035,.15);
  }else if(o.kind==='speaker'){
    rect('#28312d',-.32,-.78,.64,.38);rect('#849080',-.28,-.74,.56,.3);for(let n=0;n<5;n++)rect('#414e47',-.22,-.69+n*.045,.44,.016);rect('#6c776b',-.06,-.83,.12,.05);if(o.changed){rect('#d6b181',.34,-.71,.08,.06);rect('#d6b181',.44,-.76,.04,.16)}
  }else if(o.kind==='portrait'){
    rect('#40372b',-.29,-.86,.58,.69);rect('#a79770',-.24,-.81,.48,.59);rect('#5d6353',-.2,-.77,.4,.51);poly('#343a33',[[-.16,-.3],[-.11,-.48],[0,-.53],[.11,-.48],[.16,-.3]]);if(!o.changed){rect('#b0a88c',-.08,-.67,.16,.18);rect('#303b33',-.05,-.61,.03,.02);rect('#303b33',.03,-.61,.03,.02)}
  }else if(o.kind==='hiding'&&o.name==='교탁 아래'){
    rect('#352e27',-.42,-.58,.84,.12);rect('#70634f',-.38,-.55,.76,.08);rect('#514c3d',-.33,-.47,.66,.43);rect('#292f28',-.27,-.39,.54,.33);rect('#5d5846',-.39,-.05,.1,.05);rect('#5d5846',.29,-.05,.1,.05);
  }else if(o.kind==='locker'||o.kind==='hiding'){
    rect('#202b27',-.32,-.91,.64,.91);rect(o.kind==='locker'?'#665348':'#657469',-.28,-.86,.56,.84);rect('#38463f',-.025,-.82,.025,.75);for(let n=0;n<3;n++){rect('#29352e',-.21,-.76+n*.04,.13,.015);rect('#29352e',.07,-.76+n*.04,.13,.015)}rect(o.kind==='locker'?'#d46c53':'#b3c2a3',.18,-.53,.035,.09);if(o.kind==='locker'&&o.changed)rect('#ba5344',.27,-.76,.035,.61);
  }else if(o.kind==='box'){
    poly('#655b49',[[-.33,-.28],[-.24,-.39],[.31,-.39],[.36,-.29]]);rect('#93805d',-.33,-.28,.69,.28);rect('#675943',-.04,-.28,.08,.28);
  }else if(o.kind==='plant'){
    poly('#765e4b',[[-.2,-.27],[.2,-.27],[.13,0],[-.13,0]]);rect('#9b8061',-.23,-.31,.46,.06);rect('#697b58',-.025,-.68,.05,.4);poly('#607b55',[[0,-.46],[-.28,-.62],[-.23,-.71],[-.04,-.62]]);poly('#789165',[[0,-.48],[.25,-.69],[.3,-.6],[.05,-.4]]);
  }else if(o.kind==='broom'){
    rect('#a0885f',-.015,-.85,.035,.66);poly('#88775a',[[-.12,-.24],[.12,-.24],[.2,0],[-.2,0]]);rect('#4a4538',-.13,-.24,.26,.045);
  }else if(o.kind==='monster'){
    // Tall, irregular silhouette with a pale, featureless face and long arms.
    poly('#101512',[[-.25,0],[-.17,-.43],[-.34,-.28],[-.43,-.12],[-.47,-.15],[-.36,-.5],[-.28,-.76],[-.14,-.84],[-.11,-1.02],[.1,-1.02],[.15,-.84],[.29,-.76],[.39,-.49],[.47,-.16],[.43,-.13],[.31,-.34],[.18,-.45],[.24,0],[.06,0],[0,-.39],[-.07,0]]);
    poly('#777d6b',[[-.09,-.98],[-.11,-.9],[-.05,-.83],[.06,-.83],[.11,-.91],[.08,-.98]]);rect('#0a100d',-.075,-.94,.05,.032);rect('#0a100d',.025,-.94,.05,.032);rect('#29312a',-.022,-.87,.044,.018);
  }
}
// Wall-mounted props use wall-space textures rather than camera-facing billboards.
const wallKinds=new Set(['clock','speaker','portrait']);
const wallTextures=new Map();
function makeWallTexture(object){
  let texture=wallTextures.get(object.kind);
  if(!texture){texture=document.createElement('canvas');texture.width=128;texture.height=128;wallTextures.set(object.kind,texture)}
  const main=ctx;ctx=texture.getContext('2d');ctx.clearRect(0,0,128,128);drawObject(object,64,110,100);ctx=main;
  return texture;
}
function wallPropAt(wx,wy,nearX,nearY){
  if(nearY>=nearX)return null;
  for(const object of exhibits){
    if(!wallKinds.has(object.kind))continue;
    const wallY=Math.floor(object.y),offset=wx-object.x;
    if(Math.abs(wy-wallY)<.06&&Math.abs(offset)<.39)return {object,textureX:(offset/.78+.5)*128};
  }
  return null;
}
// Project the floor and ceiling into world space so surface details move with the camera.
function surfaceLight(x,y){
  let lx=Math.round((x-1.5)/3)*3+1.5,ly=Math.round((y-1.5)/3)*3+1.5;
  let distance=Math.hypot(x-lx,y-ly);return Math.max(0,1-distance/2.1);
}
function drawSurfaces(){
  const forwardX=Math.cos(state.a),forwardY=Math.sin(state.a),sideX=-forwardY,sideY=forwardX;
  for(let sy=2;sy<H/2;sy+=3){
    let distance=62.5/(H/2-sy),fade=Math.max(.25,1-distance*.075);
    for(let sx=0;sx<W;sx+=4){
      let side=(sx/W-.5)*1.35*distance,wx=state.x+forwardX*distance+sideX*side,wy=state.y+forwardY*distance+sideY*side;
      let light=surfaceLight(wx,wy),fx=wx-Math.floor(wx),fy=wy-Math.floor(wy),seam=fx<.035||fy<.035;
      let noise=((Math.floor(wx*9)*17+Math.floor(wy*9)*13)&7)-3;
      let floor=(seam?24:43+noise)*fade+light*18;
      ctx.fillStyle=`rgb(${floor*.88|0},${floor*.97|0},${floor*.86|0})`;ctx.fillRect(sx,H-sy-3,4,3);
      let ceiling=(seam?20:29+noise*.5)*fade+light*16;
      ctx.fillStyle=`rgb(${ceiling*.98|0},${ceiling*.98|0},${ceiling*.87|0})`;ctx.fillRect(sx,sy,4,3);
      // Sparse fluorescent tubes sit in the ceiling plane, surrounded by a subdued warm pool.
      let cx=Math.abs(wx-(Math.round((wx-1.5)/3)*3+1.5)),cy=Math.abs(wy-(Math.round((wy-1.5)/3)*3+1.5));
      if(cx<.28&&cy<.055&&distance<8){let b=Math.min(200,(100+100*light)*fade);ctx.fillStyle=`rgb(${b|0},${b*.92|0},${b*.7|0})`;ctx.fillRect(sx,sy,4,3)}
    }
  }
}
function drawEquipment(){
  // Original equipment silhouette; no copied interface or characters.
  ctx.fillStyle='rgba(3,6,5,.7)';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(W,0);ctx.lineTo(W,18);ctx.quadraticCurveTo(W/2,4,0,18);ctx.closePath();ctx.fill();
  ctx.fillStyle='#111712';ctx.beginPath();ctx.moveTo(285,225);ctx.lineTo(304,199);ctx.lineTo(329,188);ctx.lineTo(344,195);ctx.lineTo(353,214);ctx.lineTo(400,225);ctx.closePath();ctx.fill();
  ctx.fillStyle='#333a2b';ctx.beginPath();ctx.moveTo(312,208);ctx.lineTo(329,194);ctx.lineTo(345,198);ctx.lineTo(359,216);ctx.lineTo(347,225);ctx.closePath();ctx.fill();
  ctx.fillStyle='#252a22';ctx.fillRect(291,192,55,13);ctx.fillStyle='#465040';ctx.fillRect(290,192,11,13);ctx.fillStyle='#161c17';ctx.fillRect(337,190,12,17);
  if(state.light){ctx.fillStyle='rgba(223,209,148,.38)';ctx.fillRect(290,195,3,6)}
}
// Cabinet volumes are fixed in world space. Each ray intersects the actual sides,
// so the silhouette changes as the player moves instead of facing the camera.
function cabinetBounds(o){
  const againstSide=wall(o.x-.35,o.y)||wall(o.x+.35,o.y);
  const halfX=againstSide?.18:.34, halfY=againstSide?.34:.18;
  return {minX:o.x-halfX,maxX:o.x+halfX,minY:o.y-halfY,maxY:o.y+halfY,againstSide};
}
function hitCabinet(ox,oy,dx,dy,o){
  const box=cabinetBounds(o);let enter=-Infinity,exit=Infinity,face='';
  for(const [origin,direction,min,max,axis] of [[ox,dx,box.minX,box.maxX,'x'],[oy,dy,box.minY,box.maxY,'y']]){
    if(Math.abs(direction)<1e-9){if(origin<min||origin>max)return null;continue}
    let a=(min-origin)/direction,b=(max-origin)/direction;if(a>b)[a,b]=[b,a];
    if(a>enter){enter=a;face=axis}exit=Math.min(exit,b);if(enter>exit)return null;
  }
  if(enter<.04||exit<.04)return null;
  const x=ox+dx*enter,y=oy+dy*enter;
  const u=face==='x'?(y-box.minY)/(box.maxY-box.minY):(x-box.minX)/(box.maxX-box.minX);
  return {distance:enter,face,u,front:box.againstSide?face==='x':face==='y',object:o};
}
function drawCabinetColumn(hit,x,angle){
  const d=hit.distance*Math.cos(angle-state.a),wallHeight=125/d;
  const bottom=H/2+wallHeight*.5, top=bottom-wallHeight*.73,height=bottom-top;
  const fade=Math.max(.35,Math.min(1,1.12-d*.12)),base=(hit.front?104:68)*fade;
  ctx.fillStyle=`rgb(${base*.75|0},${base*.86|0},${base*.77|0})`;ctx.fillRect(x,top,2,height);
  ctx.fillStyle='rgba(8,14,11,.48)';ctx.fillRect(x,bottom-height*.04,2,Math.max(1,height*.04));
  if(hit.front){
    if(hit.u<.045||hit.u>.955||Math.abs(hit.u-.5)<.018){ctx.fillStyle='rgba(8,16,12,.58)';ctx.fillRect(x,top,2,height)}
    if((hit.u>.10&&hit.u<.39)||(hit.u>.60&&hit.u<.89)){ctx.fillStyle='rgba(8,16,12,.58)';for(let n=0;n<3;n++)ctx.fillRect(x,top+height*(.16+n*.045),2,Math.max(1,height*.014))}
    if(hit.u>.78&&hit.u<.83){ctx.fillStyle='#a2ad91';ctx.fillRect(x,top+height*.43,2,Math.max(2,height*.09))}
  }else{ctx.fillStyle='rgba(8,14,11,.25)';ctx.fillRect(x,top,2,Math.max(1,height*.03))}
}
function renderScare(){
  const progress=1-Math.max(0,state.scareTime)/1.15;
  ctx.fillStyle='#090d0a';ctx.fillRect(0,0,W,H);
  const rise=Math.min(1,progress*4),size=100+rise*125,sx=W/2,top=H*.53-size*.55;
  ctx.fillStyle='#161c17';ctx.beginPath();ctx.moveTo(sx-size*.7,H);ctx.lineTo(sx-size*.5,top+size*.55);ctx.lineTo(sx-size*.28,top+size*.42);ctx.lineTo(sx+size*.28,top+size*.42);ctx.lineTo(sx+size*.5,top+size*.55);ctx.lineTo(sx+size*.7,H);ctx.closePath();ctx.fill();
  ctx.fillStyle='#858b78';ctx.beginPath();ctx.moveTo(sx-size*.31,top+size*.05);ctx.lineTo(sx-size*.24,top-size*.1);ctx.lineTo(sx+size*.21,top-size*.1);ctx.lineTo(sx+size*.31,top+size*.05);ctx.lineTo(sx+size*.25,top+size*.36);ctx.lineTo(sx,top+size*.51);ctx.lineTo(sx-size*.25,top+size*.36);ctx.closePath();ctx.fill();
  ctx.fillStyle='#101713';ctx.fillRect(sx-size*.23,top+size*.08,size*.16,size*.105);ctx.fillRect(sx+size*.07,top+size*.08,size*.16,size*.105);ctx.fillRect(sx-size*.07,top+size*.31,size*.14,size*.032);
  ctx.fillStyle='rgba(0,0,0,.16)';ctx.fillRect(0,0,W,H);
}
function render(){
  if(state.mode==='scare'){renderScare();return}
  const cabinetView=state.hidden&&state.hideSpot&&state.hideSpot.name!=='교탁 아래';
  const playerX=state.x,playerY=state.y;
  if(cabinetView){state.x=state.hideSpot.x;state.y=state.hideSpot.y}
  ctx.fillStyle='#18221e';ctx.fillRect(0,0,W,H/2);ctx.fillStyle='#303830';ctx.fillRect(0,H/2,W,H/2);
  drawSurfaces();
  let depth=[];
  const cabinets=hiding.filter(o=>o.name!=='교탁 아래'&&(!cabinetView||o!==state.hideSpot));
  const mounted=exhibits.filter(o=>wallKinds.has(o.kind));
  for(const object of mounted)makeWallTexture(object);
  for(let x=0;x<W;x+=2){
    let ray=state.a+Math.atan((x/W-.5)*1.35),cs=Math.cos(ray),sn=Math.sin(ray),d=.02;
    while(d<Math.hypot(map[0].length,map.length)+2&&!wall(state.x+cs*d,state.y+sn*d))d+=.035;
    let corrected=d*Math.cos(ray-state.a);depth[x/2]=corrected;
    let h=Math.min(H*2,125/corrected),shade=Math.max(19,Math.min(105,105-corrected*13));
    let wx=state.x+cs*d,wy=state.y+sn*d,fx=wx-Math.floor(wx),fy=wy-Math.floor(wy),nearX=Math.min(fx,1-fx),nearY=Math.min(fy,1-fy),u=nearX<nearY?fy:fx;
    let wallTop=(H-h)/2,cellX=Math.floor(wx),cellY=Math.floor(wy),variant=(cellX*11+cellY*7)%5;
    let lit=surfaceLight(wx,wy);shade=shade*.76+lit*25;let grit=((Math.floor(u*40)*7+cellX*13+cellY*23)&7)-3;shade+=grit;if(Math.min(nearX,nearY)<.035)shade*=.78;
    ctx.fillStyle=`rgb(${shade*.79|0},${shade*.91|0},${shade*.81|0})`;ctx.fillRect(x,wallTop,2,h);
    // School walls: lower painted band, skirting, and occasional classroom doors or windows.
    ctx.fillStyle=`rgba(19,28,23,${Math.min(.48,.18+corrected*.025)})`;ctx.fillRect(x,wallTop+h*.68,2,h*.32);
    ctx.fillStyle='#28332d';ctx.fillRect(x,wallTop+h*.68,2,Math.max(1,h*.025));ctx.fillRect(x,wallTop+h*.94,2,Math.max(1,h*.035));
    if(h>12&&u>.14&&u<.86){
      if(variant===0||variant===3){ctx.fillStyle='#34443b';ctx.fillRect(x,wallTop+h*.16,2,h*.76);if(u>.2&&u<.8){ctx.fillStyle='#556458';ctx.fillRect(x,wallTop+h*.19,2,h*.72)}if(u>.3&&u<.7){ctx.fillStyle='#172723';ctx.fillRect(x,wallTop+h*.27,2,h*.22)}if(u>.71&&u<.76){ctx.fillStyle='#b0a379';ctx.fillRect(x,wallTop+h*.55,2,Math.max(1,h*.04))}}
      else if(variant===1&&u>.2&&u<.8){ctx.fillStyle='#536158';ctx.fillRect(x,wallTop+h*.22,2,h*.32);if(u>.25&&u<.75){ctx.fillStyle='#1a2c29';ctx.fillRect(x,wallTop+h*.25,2,h*.26)}if(u>.48&&u<.52){ctx.fillStyle='#637267';ctx.fillRect(x,wallTop+h*.25,2,h*.26)}}
      else if(variant===2&&u>.25&&u<.75){ctx.fillStyle='#6b7460';ctx.fillRect(x,wallTop+h*.27,2,h*.23);ctx.fillStyle='#9a9b7f';ctx.fillRect(x,wallTop+h*.29,2,h*.19);if(u>.31&&u<.69){ctx.fillStyle='#687362';ctx.fillRect(x,wallTop+h*.34,2,h*.012);ctx.fillRect(x,wallTop+h*.39,2,h*.012)}}
      if(u>.04&&u<.96){ctx.fillStyle='rgba(11,17,14,.18)';ctx.fillRect(x,wallTop+h*.57,2,Math.max(1,h*.012));ctx.fillRect(x,wallTop+h*.61,2,Math.max(1,h*.012));}
    }    // Sample a narrow vertical strip from the wall-aligned texture at each ray hit.
    const mountedProp=wallPropAt(wx,wy,nearX,nearY);
    if(mountedProp){let tx=Math.max(0,Math.min(127,Math.floor(mountedProp.textureX)));ctx.drawImage(wallTextures.get(mountedProp.object.kind),tx,0,1,128,x,wallTop+h*.13,2,h*.76)}
    let nearest=null;for(const cabinet of cabinets){let hit=hitCabinet(state.x,state.y,cs,sn,cabinet);if(hit&&hit.distance<d&&(!nearest||hit.distance<nearest.distance))nearest=hit}
    if(nearest){drawCabinetColumn(nearest,x,ray);depth[x/2]=nearest.distance*Math.cos(ray-state.a)}
  }
  let sorted=[...exhibits.filter(o=>!wallKinds.has(o.kind)),{...state.exit,kind:'exit'},...hiding.filter(h=>h.name==='교탁 아래').map(h=>({...h,kind:'hiding'})),{...state.monster,kind:'monster'}].map(o=>{let dx=o.x-state.x,dy=o.y-state.y;return{o,d:Math.hypot(dx,dy),a:Math.atan2(Math.sin(Math.atan2(dy,dx)-state.a),Math.cos(Math.atan2(dy,dx)-state.a))}}).filter(v=>Math.abs(v.a)<.85&&v.d>.15).sort((a,b)=>b.d-a.d);
  for(let v of sorted){let perpendicular=v.d*Math.cos(v.a),sx=(.5+Math.tan(v.a)/1.35)*W;
    let wallHeight=125/perpendicular,ground=H/2+wallHeight*.5;
    let scale={exit:1,monster:.9,hiding:.77,locker:.77,chair:.57,box:.42,plant:.48,broom:.65,clock:.62,speaker:.55,portrait:.58}[v.o.kind]||.6;
    let sz=wallHeight*scale, left=Math.max(0,Math.floor((sx-sz*.6)/2)), right=Math.min(depth.length-1,Math.ceil((sx+sz*.6)/2));
    if(right<left)continue;
    // Clip each sprite to the wall depth buffer so it cannot appear through a wall.
    ctx.save();ctx.beginPath();let visible=false;for(let i=left;i<=right;i++)if(perpendicular<=depth[i]+.05){ctx.rect(i*2,0,2,H);visible=true}if(!visible){ctx.restore();continue}ctx.clip();
    if(['chair','box','plant','broom','locker','hiding','monster'].includes(v.o.kind)){ctx.fillStyle='rgba(5,10,7,.32)';ctx.beginPath();ctx.ellipse(sx,ground,Math.max(1,sz*.32),Math.max(1,sz*.045),0,0,Math.PI*2);ctx.fill()}
    drawObject(v.o,sx,ground,sz);
    ctx.restore();}
  // Darkness is present everywhere; F opens a focused light cone.
  let darkness=ctx.createRadialGradient(W/2,H/2,3,W/2,H/2,state.light?82:70);
  darkness.addColorStop(0,state.light?'rgba(0,0,0,.48)':'rgba(0,0,0,.88)');
  darkness.addColorStop(.5,state.light?'rgba(0,0,0,.66)':'rgba(0,0,0,.93)');
  darkness.addColorStop(1,state.light?'rgba(0,0,0,.93)':'rgba(0,0,0,.97)');
  ctx.fillStyle=darkness;ctx.fillRect(0,0,W,H);
  if(!state.hidden)drawEquipment();
  if(state.mode==='escapeSequence'){
    const progress=1-Math.max(0,state.escapeTime)/1.6;
    ctx.fillStyle=`rgba(207,218,193,${Math.min(.78,progress*.78)})`;ctx.fillRect(0,0,W,H);
  }
  if(cabinetView){
    // Only the ventilation gaps reveal the school outside the cabinet.
    ctx.fillStyle='#080c0a';ctx.fillRect(0,0,W,68);ctx.fillRect(0,157,W,H-157);ctx.fillRect(0,68,40,89);ctx.fillRect(360,68,40,89);ctx.fillRect(190,68,20,89);
    ctx.fillStyle='#1a2620';ctx.fillRect(35,68,6,89);ctx.fillRect(359,68,6,89);ctx.fillRect(190,68,3,89);ctx.fillRect(207,68,3,89);
    for(let y=68;y<157;y+=22){ctx.fillStyle='#101914';ctx.fillRect(40,y,320,8);ctx.fillStyle='#29382e';ctx.fillRect(40,y,320,2)}
    ctx.fillStyle='rgba(5,9,7,.26)';ctx.fillRect(40,68,320,89);
  }else if(state.hidden){ctx.fillStyle='rgba(0,0,0,.30)';ctx.fillRect(0,0,W,H);ctx.fillStyle='rgba(0,0,0,.82)';ctx.fillRect(0,0,W,75);ctx.fillRect(0,150,W,75)}
  state.x=playerX;state.y=playerY;
}
function loop(t){let elapsed=last?Math.max(0,(t-last)/1000):0;last=t;update(Math.min(elapsed,.05),elapsed);render();requestAnimationFrame(loop)}
document.addEventListener('keydown',e=>{let k=e.key.toLowerCase();if(state.mode==='play'){keys[k]=true;if(['arrowleft','arrowright',' '].includes(k))e.preventDefault()}if(e.repeat)return;if(k==='e'&&state.mode==='play')inspect();if(k==='q'&&state.mode==='play')toggleHide();if(k==='f'&&state.mode==='play')toggleLight();if(k==='r'&&state.mode==='play')journal();if(k==='m'&&state.mode==='play')openMap();if(k==='b'&&state.mode==='play')openRadio();if(k==='g'&&state.mode==='play')distract();if(k==='t'&&state.mode==='play'&&state.phase==='observe'){if(exhibits.filter(o=>o.baseline).length>=3)startSearch();else say('대상 3곳 이상을 먼저 조사하세요.');}if(k==='escape'&&state.mode==='play'){state.mode='pause';panel('일시정지','현장 기록이 잠시 중단되었습니다.','',[['순찰 계속',resume],['처음부터',start]])}});document.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
function clearInput(){Object.keys(keys).forEach(k=>keys[k]=false)}
function pauseIfPlaying(){clearInput();if(state.mode==='play'){state.mode='pause';panel('일시정지','화면을 벗어나 조사를 일시정지했습니다.','',[['순찰 계속',resume],['처음부터',start]])}}
window.addEventListener('blur',pauseIfPlaying);document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseIfPlaying();else last=0});document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas&&state.mode==='play'&&(!state.hidden||state.hideSpot?.name==='교탁 아래'))state.a+=e.movementX*.0025});canvas.addEventListener('click',()=>{if(state.mode==='play')requestLookLock()});document.querySelectorAll('[data-key]').forEach(b=>{let k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();keys[k]=true;b.setPointerCapture(e.pointerId)});b.addEventListener('pointerup',()=>keys[k]=false);b.addEventListener('pointercancel',()=>keys[k]=false)});$('#lookL').onclick=()=>{if(!state.hidden||state.hideSpot?.name==='교탁 아래')state.a-=.35};$('#lookR').onclick=()=>{if(!state.hidden||state.hideSpot?.name==='교탁 아래')state.a+=.35};$('#interact').onclick=inspect;$('#journal').onclick=journal;$('#radio').onclick=openRadio;$('#mapButton').onclick=openMap;$('#decoy').onclick=distract;$('#ready').onclick=()=>{if(state.mode==='play'&&state.phase==='observe'){if(exhibits.filter(o=>o.baseline).length>=3)startSearch();else say('대상 3곳 이상을 먼저 조사하세요.')}};$('#hide').onclick=toggleHide;$('#flashlight').onclick=toggleLight;init();intro();requestAnimationFrame(loop);
