// The tartan is an interpretive visual score, not a named historical sett.
const tartanStyle=document.createElement('link');tartanStyle.rel='stylesheet';tartanStyle.href='tartan.css';document.head.append(tartanStyle);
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
hint.innerHTML='<p id="instrumentRowsLabel">CAMERA ROWS · LOW TO HIGH PITCH</p><ul aria-labelledby="instrumentRowsLabel"></ul>';
const rowsLegend=hint.querySelector('ul');
themeTracks.forEach((voice,index)=>{
  const row=document.createElement('li');
  row.textContent=(index+1)+'. '+voice.category+' — '+themePitch(voice)+' · '+voice.label;
  rowsLegend.append(row);
});
window.addEventListener('library-event',({detail:event})=>{
  const previous=rowsLegend.querySelector('[aria-current]');
  previous?.removeAttribute('aria-current');
  rowsLegend.children[event.categoryIndex]?.setAttribute('aria-current','true');
});
window.addEventListener('journey-start',()=>rowsLegend.querySelector('[aria-current]')?.removeAttribute('aria-current'));
document.querySelector('.controls').append(hint);
const statusNote=document.createElement('div');statusNote.className='tartan-live';statusNote.id='tartanLive';statusNote.textContent='SPACE × SUBJECT · WAITING FOR A TRACE';document.querySelector('.hero').append(statusNote);
setInterval(()=>{if(events.length){const e=events[events.length-1];statusNote.textContent=`${names[e.zone]} × ${e.category}  ·  ${e.year}`}},200);
