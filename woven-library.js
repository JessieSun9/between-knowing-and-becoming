// Catalogue exemplars are independent of consultation totals and physical spaces.
const wovenCss=document.createElement('link');wovenCss.rel='stylesheet';wovenCss.href='woven-library.css?v=2';document.head.append(wovenCss);
document.querySelector('.hero .eyebrow').innerHTML='<span class="dot"></span> NATIONAL LIBRARY OF SCOTLAND';
document.querySelector('.hero-copy .actions').innerHTML='<a class="woven-begin" href="#experience">PREPARE THE EXPERIENCE <span>↗</span></a><a class="woven-story" href="#story">THE STORY</a>';
const wovenHero=document.querySelector('.hero');const canvas=document.createElement('canvas');canvas.id='wovenAtmosphere';canvas.setAttribute('aria-hidden','true');wovenHero.insertBefore(canvas,wovenHero.firstChild);const wc=canvas.getContext('2d');
const section=document.createElement('div');section.className='woven-chapter';section.innerHTML='<div class="chapter-top"><span>THE LIBRARY IN FIVE SPACES</span><span>01 — 05</span></div><div class="chapter-name" id="wovenSpace">Exterior</div><div class="chapter-caption">LIDAR · SAMPLED POINT CLOUD</div>';wovenHero.append(section);
const reveal=document.createElement('div');reveal.className='woven-reveal';reveal.innerHTML='<div class="reveal-top"><span>AN ENCOUNTER WITH THE COLLECTION</span><span id="wovenYear">2019 — 2023</span></div><div class="reveal-subject" id="wovenSubject">ELEVEN SUBJECTS · FIVE SPACES</div><div class="reveal-title" id="wovenTitle">Begin to uncover<br>the archive.</div><div class="reveal-author" id="wovenAuthor">A sound, a thread, a story waiting to be discovered.</div><div class="reveal-note" id="wovenNote"></div><div class="reveal-count" id="wovenCount">Consultation records · 2019—2023</div><div class="reveal-foot">Catalogue example · not linked to count or space · display held for reading</div>';wovenHero.append(reveal);
const weaveNote=document.createElement('a');
weaveNote.className='cloud-weave-note';
weaveNote.href='#score';
weaveNote.textContent='Read your woven score';
section.append(weaveNote);
let catalogue={};fetch('catalogue-selections.json?v=11').then(r=>r.json()).then(data=>catalogue=data).catch(()=>{});
let interaction=0;
const strokeColors=['#deabc8','#c2a3e8','#d7c092','#a7c3bb','#a8bfdc'];
const settledScanMs=10_000;
const sceneDurationMs=scanAssemblyMs+settledScanMs;
let holdSceneUntil=0, pendingVisual=null, visualTimer=null, displayKey=null, displayedZone=null;

function visualKey(event) {
  return [event.zone,event.categoryIndex,event.year].join(':');
}

function presentVisual(ev){
 interaction++;
 displayKey=visualKey(ev);
 displayedZone=ev.zone;
 holdSceneUntil=performance.now()+sceneDurationMs;
 document.getElementById('cloudSelect').value=String(ev.zone);
 document.getElementById('wovenSpace').textContent=names[ev.zone];document.getElementById('wovenYear').textContent=ev.year;document.getElementById('wovenSubject').textContent=ev.category;document.getElementById('wovenCount').textContent='SUBJECT TOTAL · '+ev.consultations.toLocaleString()+' · '+ev.year;
 const list=catalogue[ev.category]||[];
 const book=list[(interaction-1)%Math.max(1,list.length)];
 document.getElementById('wovenTitle').textContent=book?.title||ev.category;
 document.getElementById('wovenAuthor').textContent=[book?.creator,book?.date].filter(Boolean).join(' · ');
 document.getElementById('wovenNote').textContent=book?.description||book?.subject||'';
 setBookPrint(book,ev,strokeColors[ev.zone]);
 reveal.style.setProperty('--accent',strokeColors[ev.zone]);reveal.classList.remove('reveal-pulse');void reveal.offsetWidth;reveal.classList.add('reveal-pulse');
}
function advanceScene() {
  clearTimeout(visualTimer);
  visualTimer=null;
  if(!pendingVisual)return;
  const remaining=holdSceneUntil-performance.now();
  if(remaining>0){
    visualTimer=setTimeout(advanceScene,remaining);
    return;
  }
  const next=pendingVisual;
  pendingVisual=null;
  presentVisual(next);
}

window.addEventListener('library-event',({detail:event})=>{
  if(event.source==='sustain'||visualKey(event)===displayKey)return;
  if(pendingVisual && pendingVisual.zone!==displayedZone && event.zone===displayedZone)return;
  pendingVisual=event;
  advanceScene();
});
window.addEventListener('scan-loaded',({detail:zone})=>{
  if(zone!==displayedZone)return;
  holdSceneUntil=Math.max(holdSceneUntil,performance.now()+sceneDurationMs);
  advanceScene();
});
window.addEventListener('journey-start',()=>{
  clearTimeout(visualTimer);
  visualTimer=pendingVisual=displayKey=displayedZone=null;
  holdSceneUntil=0;
  setBookPrint(null);
});

const stillThreads=matchMedia('(prefers-reduced-motion: reduce)');
const punctuation=[...'.·,;:—'];
const idleLetters=[...'BetweenKnowingandBecoming'];
const rainThreads=Array.from({length:116},(_,index)=>({
  x:Math.random(),y:Math.random(),speed:.016+Math.random()*.046,
  light:.16+Math.random()*.28,
  index
}));
let fieldTime=0, revealedCloth=0, fieldRevision=-1, fieldPattern;

function drawWoven(now) {
  requestAnimationFrame(drawWoven);
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  if(canvas.width!==w||canvas.height!==h){
    canvas.width=w;
    canvas.height=h;
    fieldRevision=-1;
  }
  const elapsed=Math.min(.06,(now-fieldTime)/1000);
  fieldTime=now;
  wc.clearRect(0,0,w,h);
  const target=events.length?.31:.04;
  revealedCloth=stillThreads.matches?target:revealedCloth+(target-revealedCloth)*elapsed*.75;
  if(fieldRevision!==clothRevision){
    fieldPattern=wc.createPattern(clothTile,'repeat');
    fieldPattern?.setTransform(new DOMMatrix().scale(Math.max(205,Math.min(w,h)*.48)/clothTile.width));
    fieldRevision=clothRevision;
  }
  if(fieldPattern){
    wc.globalAlpha=revealedCloth;
    wc.fillStyle=fieldPattern;
    wc.fillRect(0,0,w,h);
    wc.globalAlpha=1;
    const veil=wc.createRadialGradient(w*.54,h*.47,h*.08,w*.54,h*.47,w*.62);
    veil.addColorStop(0,'rgba(0,0,0,.22)');
    veil.addColorStop(.60,'rgba(0,0,0,.8)');
    veil.addColorStop(1,'rgba(0,0,0,.20)');
    wc.globalCompositeOperation='destination-in';
    wc.fillStyle=veil;
    wc.fillRect(0,0,w,h);
    wc.globalCompositeOperation='source-over';
  }
  const t=stillThreads.matches?0:now*.001;
  const characters=bookPrint?.letters.length?bookPrint.letters:idleLetters;
  for(const thread of rainThreads){
    const cycle=thread.y+t*thread.speed;
    const y=(cycle%1)*h;
    const x=((thread.x+y/w*.08)%1)*w;
    const seed=thread.index+Math.floor(cycle);
    const word=thread.index%23===0&&bookPrint?.words.length;
    const glyph=word?bookPrint.words[seed%bookPrint.words.length]:
      thread.index%3===0?punctuation[seed%punctuation.length]:characters[seed%characters.length];
    wc.fillStyle=`rgba(224,178,215,${thread.light*(word?.75:1)})`;
    wc.font=(word?'12px':'11px')+' "Special Elite",monospace';
    wc.fillText(glyph,x,y);
  }
}
requestAnimationFrame(drawWoven);
const viewToggle=document.createElement('button');viewToggle.type='button';viewToggle.className='woven-view-toggle';viewToggle.textContent='VIEW SETTINGS';viewToggle.setAttribute('aria-expanded','false');document.querySelector('.home-controls').append(viewToggle);viewToggle.addEventListener('click',()=>{let panel=document.querySelector('.cloud-controls');let open=panel.classList.toggle('woven-settings-open');viewToggle.setAttribute('aria-expanded',String(open))});
