const hero = document.querySelector('.hero');
const homePanel = document.createElement('div');
homePanel.className = 'home-controls';
homePanel.innerHTML = '<button class="button" id="homeCamera">Connect camera</button><button class="button" id="homeCalibrate" disabled>Capture still background</button><button class="button" id="beginJourney">Begin 60s journey</button><button class="button" id="homeDemo">Test a grain</button><video id="homeVideo" autoplay muted playsinline hidden></video><span class="status" id="homeStatus">Connect camera, then capture still background</span><span class="status" id="journeyStatus">Ready · 60 seconds</span><span class="status" id="audioStatus">Audio loads when journey begins</span>';
hero.append(homePanel);

const journeyDuration = 60_000;
const journeyButton = document.getElementById('beginJourney');
const journeyStatus = document.getElementById('journeyStatus');
let journeyStart = null;
let journeyStatusTimer;

function updateJourneyStatus() {
  const elapsed = Math.min(journeyDuration, performance.now() - journeyStart);
  const elapsedSeconds = Math.floor(elapsed / 1000);
  journeyStatus.textContent = elapsed >= journeyDuration
    ? 'Complete · 60 / 60 seconds'
    : `In progress · ${elapsedSeconds} / 60 seconds`;
  if (elapsed < journeyDuration) {
    journeyStatusTimer = setTimeout(updateJourneyStatus, 1000 - elapsed % 1000);
  }
}

journeyButton.addEventListener('click', async () => {
  journeyButton.disabled = true;
  let ready;
  try {
    ready = await startAudio();
  } finally {
    journeyButton.disabled = false;
  }
  if (!ready) return;
  if (densityMaps.length < 5 || !consultationData) {
    document.getElementById('audioStatus').textContent = 'Data is still loading; try again';
    return;
  }

  clearTimeout(journeyStatusTimer);
  events = [];
  stopScorePlayback();
  lastEvent = [0, 0, 0, 0, 0];
  lastCellEvent.fill(-Infinity);
  journeyStart = performance.now();
  startedAt = journeyStart;
  ambientAnchor = {zone: 0, x: .5, y: .5, lastMotion: 0};
  drawScore();
  window.dispatchEvent(new Event('journey-start'));
  updateJourneyStatus();
  journeyButton.textContent = 'Restart 60s journey';
});
const mixControls=document.createElement('div');
mixControls.className='home-mix';
mixControls.innerHTML=`
  <label class="volume-control">SOUND <input id="masterVolume" type="range" min="0" max="100" value="70" aria-label="Music and space sounds volume"></label>
  <label class="volume-control">RAIN <input id="rainVolume" type="range" min="0" max="100" value="70" aria-label="Rain volume"></label>
`;
homePanel.append(mixControls);
document.getElementById('masterVolume').addEventListener('input',event=>{
  if(audioMaster)audioMaster.gain.setTargetAtTime(Number(event.target.value)/100,audio.currentTime,.04);
});
const soundLabels=['Exterior','Voids','Reading Room','Stacks','Staircase'];
const legend=document.querySelector('.zone-legend');const fifthZone=document.createElement('div');fifthZone.innerHTML='<b>05</b><span>STAIRCASE<small></small></span>';legend.append(fifthZone);
document.querySelectorAll('.zone-legend span').forEach((element,index)=>{element.textContent=soundLabels[index].toUpperCase();const small=document.createElement('small');small.textContent='vertical space';element.append(small)});
function route(){const page=location.hash.slice(1)||'top';document.body.classList.toggle('home-mode',page==='top');document.body.dataset.page=page;window.scrollTo(0,0)}
function renderConsultation(data) {
  const section=document.createElement('div');
  section.className='consultation-summary';
  const years=Object.keys(data.annual);
  const format=value=>value.toLocaleString();
  function tableRow(label,counts) {
    return `<tr><th scope="row">${label}</th>${counts.map(value=>`<td>${format(value)}</td>`).join('')}<td>${format(counts.reduce((total,value)=>total+value,0))}</td></tr>`;
  }
  const themeRows=categoryNames.map(name=>tableRow(name,years.map(year=>data.annual[year][name]))).join('');
  const coverageRows=[
    ['Blank subject','blank'],
    ['Subject present, no keyword match','unmatched'],
  ].map(([label,key])=>tableRow(label,years.map(year=>data.annual_coverage[year][key]))).join('');
  section.innerHTML=`
    <h3>Listening to consultation data</h3>
    <p>${format(data.records)} records · ${format(data.loans)} consultations · ${format(data.unique_bibliographic_ids)} bibliographic IDs · ${format(data.unique_barcodes)} item barcodes</p>
    <p>The 60-second journey spends 12 seconds in each year. A row sets the pitch and instrument for the next bar of Scotland the Brave. More consultations for the theme narrow the interval between events and raise its volume.</p>
    <div class="data-table" tabindex="0" aria-label="Annual consultation counts"><table>
      <thead><tr><th scope="col">Theme</th>${years.map(year=>`<th scope="col">${year}</th>`).join('')}<th scope="col">Total</th></tr></thead>
      <tbody>${tableRow('All consultations',years.map(year=>data.annual_coverage[year].loans))}${themeRows}</tbody>
      <tbody class="coverage-rows">${coverageRows}</tbody>
    </table></div>
    <p>These are the same eleven keyword themes used in our catalogue comparison. Each consultation contributes to every theme it matches. Theme counts can overlap. Blank and unmatched subjects are shown separately.</p>
    <p><a href="https://doi.org/10.34812/yqqg-d273">National Library of Scotland: collections consultation data (2019–2023)</a></p>`;
  document.querySelector('.story-copy').append(section);
}
window.addEventListener('hashchange',route);route();
document.getElementById('homeCamera').addEventListener('click',()=>document.getElementById('startCamera').click());
document.getElementById('homeCalibrate').addEventListener('click',()=>document.getElementById('calibrate').click());
document.getElementById('homeDemo').addEventListener('click',()=>{startAudio();addEvent(Math.floor(Math.random()*names.length),.5,'simulation',Math.random(),Math.random())});
setInterval(()=>{const preview=document.getElementById('homeVideo');if(preview.srcObject!==stream){preview.srcObject=stream;preview.hidden=!stream}document.getElementById('homeCalibrate').disabled=!stream;document.getElementById('homeStatus').textContent=document.getElementById('calibrationStatus').textContent},300);
