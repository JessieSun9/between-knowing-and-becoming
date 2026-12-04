const storyCopy = document.querySelector('.story-copy');
const soundGuide = document.createElement('section');
soundGuide.className = 'archive-sound-guide';
soundGuide.innerHTML = `
  <h3>How to read the sound</h3>
  <p>Move across the installation to hear the next space. Its recordings fade in as your movement enters a new column, and stronger movement brings them forward. Move up or down to choose a collection theme and its musical voice.</p>
  <h4>Five spaces, five soundscapes</h4>
  <p>Hear the original project recordings for each space on their own. The longer sound starts first and the shorter details enter at different points, leaving room for each to be heard.</p>
  <p>A soft window-rain recording carries through the site. Adapted into a seamless loop from <a href="https://freesound.org/people/SignatureSoundsOrg/sounds/869851/">Rain Hitting Window 9 by SignatureSoundsOrg (CC0)</a>.</p>
  <div id="space-sounds" class="sound-rows"></div>
  <h4>Eleven subjects, eleven tracks</h4>
  <p>Hear each short unit on its own, or switch on layering and tap Listen on several tracks to hear how they fit together.</p>
  <p><button type="button" class="button line" id="layerThemeSounds" aria-pressed="false">Layer previews</button></p>
  <div id="theme-sounds" class="sound-rows"></div>
  <h4>A shared pulse</h4>
  <p>Each theme has its own notes or rhythm. The tracks start on a shared 108 BPM pulse, so drums, voices and melodic fragments can overlap. The seven-note scale plays once per gesture.</p>
  <p>Five twelve-second windows represent 2019 to 2023. Annual consultation counts influence trigger spacing and track volume. Local LiDAR density influences loudness and woven band width. The ambience follows movement across the spaces.</p>
  <p>The harp and fiddle use notes from the project team’s recordings. The pipes use a <a href="https://freesound.org/people/IowaSpaceWizard/sounds/527268/">Highland bagpipe chanter recording by IowaSpaceWizard (CC0)</a>. The piano, drums, chimes, dulcimer, music box and both wordless voices are synthesised in the browser.</p>`;
storyCopy.append(soundGuide);
const layerThemeSounds=document.getElementById('layerThemeSounds');
layerThemeSounds.addEventListener('click',()=>{
  const enabled=layerThemeSounds.getAttribute('aria-pressed')!=='true';
  layerThemeSounds.setAttribute('aria-pressed',String(enabled));
  layerThemeSounds.textContent=enabled?'Layer previews · on':'Layer previews';
  stopScorePlayback();
});

const spatialSounds = [
  ['Berry red','Heavy door, bell-like chime and outdoor tonal texture','A door marks the threshold between the street and the collection. The berry-red thread takes its cue from the warmth of the stone façade.'],
  ['Heather violet','Brook, taps and pipe resonance','Water suggests a space felt through echoes and movement. Violet gives the subsurface voids the cold depth of shadow.'],
  ['Paper gold','Paper handling, pencil, room tone and a reader sitting down','Small sounds bring the act of reading close. The pale-gold thread recalls the colour of a page under a lamp.'],
  ['Deep sage','Plastic trolley, a second trolley and a thin sheet turning','Trolleys suggest books being retrieved and moved. Deep sage recalls the muted finish of painted shelving.'],
  ['Slate blue','Footsteps on wood and stone','Repeating steps convey movement between levels. Slate blue echoes the cool stone underfoot.']
];
function soundRow(container, label, detail, rationale, preview, colour) {
  const row = document.createElement('article');
  row.className = 'sound-row';
  const heading = document.createElement('h5');
  heading.textContent = label;
  if (colour) {
    const swatch = document.createElement('span');
    swatch.className = 'thread-swatch';
    swatch.style.backgroundColor = colour;
    swatch.setAttribute('aria-hidden','true');
    heading.prepend(swatch);
  }
  const name = document.createElement('strong');
  name.textContent = detail;
  const copy = document.createElement('p');
  copy.textContent = rationale;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button line';
  button.textContent = 'Listen';
  button.setAttribute('aria-label','Listen to '+label);
  button.addEventListener('click',async()=>{
    if (!await startAudio()) return;
    const layered=container==='theme-sounds'&&layerThemeSounds.getAttribute('aria-pressed')==='true';
    if(!layered||playbackTimers.length)stopScorePlayback();
    preview(audio.currentTime+.03,layered);
  });
  row.append(heading,name,copy,button);
  document.getElementById(container).append(row);
}
spatialSounds.forEach(([colour,clips,reason],zone)=>{
  soundRow('space-sounds',names[zone],colour+' · '+clips,reason,at=>playEnvironment(zone,at,{isolated:true}),'rgb('+yarnColours[zone].join(',')+')');
});
themeTracks.forEach((track,subjectIndex)=>{
  soundRow('theme-sounds',track.category,track.label,track.description,
    (at,layered)=>previewInstrument(subjectIndex,at,layered));
});

const afterword = document.createElement('div');
afterword.className = 'archive-afterword';
afterword.innerHTML = '<h3>What will another reader encounter?</h3><p>A library preserves books and recordings alongside newer forms such as websites and datasets. Between Knowing and Becoming gives a fleeting gesture a form that can be kept. Replay your encounter here or download the pattern as an image.</p><p>Inspired by the exhibition’s question about what a library might collect for readers a century from now.</p>';
storyCopy.append(afterword);
document.querySelector('.score-section .section-heading > p').textContent = 'The pattern you saw on the building is your woven score. Read the repeated cloth above and follow the individual sounds in the timeline below.';
document.querySelector('.record-copy p').textContent = 'Replay an encounter that lasts beyond the moment.';

const weaveGuide = document.createElement('section');
weaveGuide.className = 'weave-guide';
weaveGuide.setAttribute('aria-labelledby','weaveGuideTitle');
weaveGuide.innerHTML = `
  <h4 id="weaveGuideTitle">How to read the tartan</h4>
  <p>Each five-second interval with recorded activity adds a band. Its colour comes from the space with the most recorded events in that interval. Its width comes from the average LiDAR point density sampled by those events. Empty intervals add no band. Charcoal and pale threads separate the coloured bands.</p>
  <dl>
    <div><dt>Warp · vertical threads</dt><dd>Read the bands from left to right in the order they were added, then in reverse. This mirrored sequence repeats across the cloth.</dd></div>
    <div><dt>Weft · horizontal threads</dt><dd>Read from top to bottom. The same colours and thread counts repeat down the cloth.</dd></div>
    <div><dt>Crossings · 2/2 twill</dt><dd>Each weft thread goes over two warp threads and under two. The next row shifts by one thread, giving the surface its diagonal texture. Crossings between different colours blend their shades.</dd></div>
  </dl>
  <p>Coloured bands so far, before mirroring <span id="weaveSequence" class="weave-sequence"></span></p>
  <p>The timeline keeps the finer detail. Read across for time and look at the eleven rows for the collection themes that triggered the tracks.</p>
  <p><a href="https://www.tartanregister.gov.uk/threadcount">Scottish Register of Tartans · threadcount and weaving</a></p>
`;
const dotKey=document.createElement('div');
dotKey.className='score-dot-key';
dotKey.innerHTML='<p id="scoreDotKeyTitle">Dot colour · LiDAR space</p><ul class="weave-colours" aria-labelledby="scoreDotKeyTitle"></ul>';
dotKey.querySelector('ul').replaceChildren(...names.map((name,index)=>{
  const item = document.createElement('li');
  const chip = document.createElement('span');
  chip.className = 'thread-swatch';
  chip.style.backgroundColor = 'rgb('+yarnColours[index].join(',')+')';
  item.append(chip,spatialSounds[index][0]+' · '+name);
  return item;
}));
document.querySelector('.score-section .score-bottom').before(dotKey);
document.querySelector('.score-section .score-card').append(weaveGuide);
drawScore();
document.fonts.load('15px "Special Elite"').then(drawScore).catch(()=>{});
