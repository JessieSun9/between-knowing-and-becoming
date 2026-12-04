// The tartan is an interpretive visual score, not a named historical sett.
const tartanStyle=document.createElement('link');tartanStyle.rel='stylesheet';tartanStyle.href='tartan.css?v=camera-screen1';document.head.append(tartanStyle);
const sessionDock=document.querySelector('#experience .controls');
const sessionSettings=document.getElementById('sessionSettings');
sessionSettings.addEventListener('click',()=>{
  const expanded=sessionSettings.getAttribute('aria-expanded')==='true';
  sessionSettings.setAttribute('aria-expanded',String(!expanded));
});
new ResizeObserver(()=>{
  const height=sessionDock.offsetHeight;
  if(height) document.documentElement.style.setProperty('--session-height',height+'px');
}).observe(sessionDock);
document.querySelector('.camera-footer span:last-child').textContent=names.length+' SPACES × '+subjectRowCount+' SUBJECTS';
document.querySelector('.experience .section-heading > p').textContent='Align the camera with the installation: five columns represent the scanned spaces, and eleven rows represent collection subjects. Capture a still background, then let movement activate their intersections.';
document.querySelector('.experience .disclaimer').textContent='The grid is a design mapping. The camera detects changes in each region; hands, shadows and light can trigger it as well as sand. It does not detect individual grains.';
document.querySelector('.score-section h2').innerHTML='A tartan, <em>uniquely yours.</em>';
document.querySelector('.score-section .section-heading > p').textContent='Each sound event weaves a thread. Rows represent subjects; colour represents the scanned space; left to right follows the 60-second journey.';
document.querySelector('.score-head h3').textContent='Your woven score';
document.querySelector('.score-section .disclaimer').textContent='An interpretive tartan-inspired graphic score. Threads record detected changes and automatic continuation; they are not conventional notation or proof that a book is held in a particular space. Playback follows the recorded subjects to shift the pitch of the march.';
const playScore=document.createElement('button');playScore.className='button line';playScore.textContent='Play woven score';document.querySelector('.score-bottom > div').prepend(playScore);
let playbackTimers=[], playbackRequest=0;
function stopScorePlayback(){
 playbackRequest++;
 playbackTimers.forEach(clearTimeout);
 playbackTimers=[];
 playScore.textContent='Play woven score';
 resetMusic();
}
playScore.addEventListener('click',async()=>{
 if(playbackTimers.length){stopScorePlayback();return;}
 if(!events.length){playScore.textContent='Weave a thread first';return;}
 const request=++playbackRequest;
 if(!await startAudio() || request!==playbackRequest)return;
 resetMusic();
 const copy=events.slice(), first=copy[0].time;
 playScore.textContent='Stop playback';
 copy.forEach(event=>{
  playbackTimers.push(setTimeout(()=>sound({...event,source:'replay',continuation:event.source==='sustain'}),(event.time-first)*1000));
 });
 function finishPlayback(){
  const remaining=marchTail-audio.currentTime;
  if(pendingMarch||remaining>.04){
   playbackTimers.push(setTimeout(finishPlayback,Math.max(80,remaining*1000+80)));
   return;
  }
  playbackTimers=[];
  playScore.textContent='Play woven score';
 }
 playbackTimers.push(setTimeout(finishPlayback,(copy.at(-1).time-first)*1000+120));
});
document.getElementById('reset').addEventListener('click',stopScorePlayback);
const hint=document.createElement('div');
hint.className='tartan-hint';
hint.innerHTML='<h3 id="instrumentRowsLabel">Camera rows <span>Low to high pitch</span></h3><ol aria-labelledby="instrumentRowsLabel"></ol>';
const rowsLegend=hint.querySelector('ol');
themeTracks.forEach(track=>{
  const row=document.createElement('li');
  const title=document.createElement('span');
  title.className='pitch-row-title';
  title.textContent=track.category;
  const instrument=document.createElement('span');
  instrument.className='pitch-row-instrument';
  instrument.textContent=track.label;
  const note=document.createElement('span');
  note.className='pitch-row-note';
  note.textContent=themePitch(track);
  row.append(title,instrument,note);
  rowsLegend.append(row);
});
const columnsLegend=document.querySelector('.zone-legend');
[...columnsLegend.children].forEach((column,zone)=>column.style.setProperty('--zone-accent',colors[zone]));
function clearCameraHighlight() {
  rowsLegend.querySelector('[aria-current]')?.removeAttribute('aria-current');
  columnsLegend.querySelector('[aria-current]')?.removeAttribute('aria-current');
}
window.addEventListener('library-event',({detail:event})=>{
  clearCameraHighlight();
  columnsLegend.children[event.zone]?.setAttribute('aria-current','true');
  const row=rowsLegend.children[event.categoryIndex];
  if(!row)return;
  row.setAttribute('aria-current','true');
});
window.addEventListener('journey-start',clearCameraHighlight);
document.getElementById('reset').addEventListener('click',clearCameraHighlight);
document.querySelector('.camera-footer').before(hint);
const statusNote=document.createElement('div');statusNote.className='tartan-live';statusNote.id='tartanLive';statusNote.textContent='SPACE × SUBJECT · WAITING FOR A TRACE';document.querySelector('.hero').append(statusNote);
setInterval(()=>{if(events.length){const e=events[events.length-1];statusNote.textContent=`${names[e.zone]} × ${e.category}  ·  ${e.year}`}},200);
