// Clip ID, entry time, maximum length and gain. IDs refer to the project team's recordings.
const environmentGroups = [
  [[8,0,9.1,.072],[9,.35,4.8,.14],[7,5.4,3.4,.092]], // Exterior
  [[12,0,9.1,.105],[11,1.6,6.9,.083],[10,4.2,3.4,.13]], // Voids
  [[15,0,9.1,.16],[13,.08,6.6,.35],[16,.65,1.2,.31],[14,.85,4.1,.33]], // Reading room
  [[21,0,8.8,.26],[20,.28,2.9,.27],[19,.8,4.2,.24]], // Stacks
  [[18,0,9.1,.27],[17,.12,1.3,.41]], // Staircase
];
const beat=60/108;
const eighth=beat/2;
const barDuration=4*beat;
const marchRoot=69;
const themeTracks=[
  {category:'History and heritage',shortLabel:'History',label:'Vintage piano',kind:'piano',level:.17,pan:-.34},
  {category:'Scotland',shortLabel:'Scotland',label:'Highland bagpipe',kind:'sample',key:'pipe',attack:.048,level:.15,pan:-.36},
  {
    category:'Law, politics and government',shortLabel:'Law & politics',label:'Piano and bass drum',kind:'piano',level:.16,pan:0,
    percussion:{kind:'kick',pan:0,level:.16,beats:[0,2.5]},
  },
  {category:'Art, architecture and visual culture',shortLabel:'Art & architecture',label:'Fiddle',kind:'sample',key:'violin',attack:.040,level:.22,pan:.30},
  {
    category:'Religion and belief',shortLabel:'Belief',label:'High hymn vocal',kind:'vocal',level:.13,pan:.16,
    vowel:[[810,1,180],[1220,.62,220],[2850,.24,390]],vibrato:23,attack:.19,
  },
  {category:'Fiction and stories',shortLabel:'Fiction',label:'Plucked harp',kind:'sample',key:'harp',attack:.012,level:.19,pan:-.28},
  {category:'Travel, geography and place',shortLabel:'Travel & place',label:'Wind chimes',kind:'chime',level:.13,pan:.40},
  {
    category:'Science, technology and medicine',shortLabel:'Science & medicine',label:'Dulcimer and snare',kind:'dulcimer',level:.15,pan:.18,
    percussion:{kind:'snare',pan:.27,level:.17,beats:[.5,1.75,2.5,3.5]},
  },
  {category:'Poetry, ballads and verse',shortLabel:'Poetry & verse',label:'Hammered dulcimer',kind:'dulcimer',level:.15,pan:-.14},
  {category:'Music and song',shortLabel:'Music & song',label:'Music box',kind:'musicBox',level:.15,pan:0},
  {
    category:'Children and young people',shortLabel:'Children & youth',label:'Childlike la-la vocal',kind:'vocal',level:.135,pan:.27,
    vowel:[[530,1,170],[1750,.53,310],[3100,.13,510]],vibrato:10,attack:.075,
  },
].map((theme,index)=>({...theme,root:marchRoot+index-5}));

const noteNames=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const themePitch=track=>noteNames[track.root%12]+(Math.floor(track.root/12)-1);
const categoryNames=themeTracks.map(track=>track.category);
const subjectRowCount=categoryNames.length;
const subjectRowAt=y=>Math.min(subjectRowCount-1,Math.max(0,Math.floor(y*subjectRowCount)));

// Scotland the Brave, traditional march. Intervals from A and lengths in eighth notes.
// Melody from John Chambers' bagpipe collection, with grace notes omitted.
const marchOpening = [
  [0,2],[0,1.5],[2,.5],[4,1],[0,1],[4,1],[7,1],
  [12,2],[12,2],[12,1],[7,1],[4,1],[0,1],
  [5,2],[9,1.5],[5,.5],[4,1],[7,1],[4,1],[0,1]
];
const marchPhrases = [
  [...marchOpening,[2,2],[7,2],[7,1.5],[9,.5],[7,.5],[5,.5],[4,.5],[2,.5]],
  [...marchOpening,[2,2],[0,1.5],[2,.5],[0,2],[4,1],[7,1]],
  [[12,2],[12,2],[12,1],[7,1],[4,1],[0,1],
   [12,2],[12,2],[12,1],[7,1],[4,1],[7,1],
   [12,2],[12,1.5],[10,.5],[9,2],[12,1.5],[10,.5],
   [9,1],[12,1],[10,1],[9,1],[7,1],[5,1],[4,1],[2,1]],
  [...marchOpening,[2,2],[0,1.5],[2,.5],[0,4]]
];
const marchBars=marchPhrases.flatMap(phrase=>{
  const bars=Array.from({length:4},()=>[]);
  let elapsed=0;
  for(const note of phrase) {
    bars[Math.floor(elapsed/8)].push(note);
    elapsed+=note[1];
  }
  return bars;
});

const musicSources=new Set();
const harmonicWaves=new Map();
let noteBank=null, drumNoise=null;
let marchIndex=0, marchTail=0, marchPickup=true, pendingMarch=null, marchTimer=null;
let spaceMix=null, cameraSpaceCandidate=null;

async function loadNoteBank() {
  const manifestResponse = await fetch('notes-manifest.json');
  if (!manifestResponse.ok) throw Error('Instrument manifest unavailable');
  const manifest = await manifestResponse.json();
  const entries = await Promise.all(Object.entries(manifest).filter(([name])=>themeTracks.some(track=>track.key===name)).map(async ([name,samples]) => {
    const notes = await Promise.all(samples.map(async sample=>{
      const response = await fetch(sample.file);
      if(!response.ok) throw Error(sample.file);
      return {...sample,buffer:await audio.decodeAudioData(await response.arrayBuffer())};
    }));
    return [name,notes];
  }));
  noteBank = Object.fromEntries(entries);
}

function trackMusic(node, at, stopAt, offset=0) {
  musicSources.add(node);
  node.onended = () => musicSources.delete(node);
  node.start(at,offset);
  node.stop(stopAt);
}

function resetMusic() {
  clearTimeout(marchTimer);
  pendingMarch=marchTimer=null;
  marchIndex=marchTail=0;
  marchPickup=true;
  spaceMix=cameraSpaceCandidate=null;
  for (const source of musicSources) source.stop();
  musicSources.clear();
}

function connectMix(gain,pan,destination=audioMaster) {
  if(pan&&audio.createStereoPanner) {
    const placement=audio.createStereoPanner();
    placement.pan.value=pan;
    gain.connect(placement).connect(destination);
  } else gain.connect(destination);
}

function sampledNote(voice,midi,at,length,level,pan) {
  const hz=440 * 2**((midi-69)/12);
  const sample=noteBank[voice.key].reduce((a,b)=>
    Math.abs(Math.log(hz/a.hz))<=Math.abs(Math.log(hz/b.hz))?a:b);
  const source=audio.createBufferSource(), gain=audio.createGain();
  source.buffer=sample.buffer;
  const rate=hz/sample.hz;
  source.playbackRate.value=rate;
  const naturalDuration=sample.buffer.duration/rate;
  const loopSustain=voice.key!=='harp' && sample.buffer.duration>.1 && length>naturalDuration;
  if(loopSustain) {
    source.loop=true;
    source.loopStart=.04;
    source.loopEnd=.04+Math.floor((sample.buffer.duration-.08)*sample.hz)/sample.hz;
  }
  const duration=loopSustain?length:Math.min(length,naturalDuration);
  const attack=Math.min(voice.attack,duration*.25);
  gain.gain.setValueAtTime(0,at);
  gain.gain.linearRampToValueAtTime(level,at+attack);
  gain.gain.linearRampToValueAtTime(level*.84,at+duration*.80);
  gain.gain.linearRampToValueAtTime(0,at+duration);
  source.connect(gain);
  connectMix(gain,pan);
  trackMusic(source,at,at+duration);
}

function playEnvironment(zone,at,{isolated=false,destination=audioMaster}={}) {
  const group=environmentGroups[zone];
  const sources=[];
  let endsAt=at;
  group.forEach(([index,entry,length,gainLevel],layer)=>{
    const buffer=soundBuffers[index];
    if (!buffer) return;
    const source=audio.createBufferSource(),gain=audio.createGain();
    const start=at+entry;
    const duration=Math.min(buffer.duration,length);
    if(duration<=0)return;
    const level=isolated?Math.min(.52,gainLevel*1.65):gainLevel;
    source.buffer=buffer;
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(level,start+Math.min(layer===0?.26:.085,duration*.18));
    gain.gain.linearRampToValueAtTime(level*.85,start+duration*.80);
    gain.gain.linearRampToValueAtTime(0,start+duration);
    source.connect(gain);
    connectMix(gain,[-.12,.32,-.31,.18][layer],destination);
    trackMusic(source,start,start+duration);
    sources.push(source);
    endsAt=Math.max(endsAt,start+duration);
  });
  return {sources,endsAt};
}

function followSpace(zone,strength){
  const at=audio.currentTime+.018;
  const level=.68+Math.min(1,Math.max(0,strength))*.50;
  if(spaceMix?.zone===zone&&at<spaceMix.endsAt-.18){
    spaceMix.bus.gain.setTargetAtTime(level,at,.11);
    return;
  }
  if(spaceMix){
    spaceMix.bus.gain.setTargetAtTime(0,at,.08);
    for(const source of spaceMix.sources){
      if(musicSources.has(source))source.stop(at+.33);
    }
  }
  const bus=audio.createGain();
  bus.gain.setValueAtTime(0,at);
  bus.gain.linearRampToValueAtTime(level,at+.22);
  bus.connect(audioMaster);
  const clips=playEnvironment(zone,at,{destination:bus});
  let remaining=clips.sources.length;
  for(const source of clips.sources){
    const onEnded=source.onended;
    source.onended=()=>{
      onEnded();
      if(--remaining===0)bus.disconnect();
    };
  }
  spaceMix={zone,bus,...clips};
}

function followCameraSpace(zone,strength,now){
  if(!soundBuffers||journeyStart===null||now-journeyStart>=journeyDuration||playbackTimers.length)return;
  if(spaceMix&&spaceMix.zone!==zone&&(cameraSpaceCandidate?.zone!==zone||now-cameraSpaceCandidate.time>310)){
    cameraSpaceCandidate={zone,time:now};
    return;
  }
  cameraSpaceCandidate=null;
  followSpace(zone,strength);
}

function oscillator(at, duration, hz, wave, output, vibrato=0) {
  const source=audio.createOscillator();
  if(typeof wave==='string')source.type=wave;
  else source.setPeriodicWave(wave);
  source.frequency.setValueAtTime(hz,at);
  if(vibrato) {
    const lfo=audio.createOscillator(), depth=audio.createGain();
    lfo.frequency.value=5.1;
    depth.gain.setValueAtTime(vibrato*.25,at);
    depth.gain.linearRampToValueAtTime(vibrato,at+duration*.45);
    lfo.connect(depth).connect(source.detune);
    trackMusic(lfo,at,at+duration);
  }
  source.connect(output);
  trackMusic(source,at,at+duration);
  return source;
}

function shapeNote(output, at, duration, level, attack, sustain) {
  const peak=at+Math.min(attack,duration*.27);
  const release=at+duration*.76;
  output.gain.setValueAtTime(0,at);
  output.gain.linearRampToValueAtTime(level,peak);
  output.gain.setTargetAtTime(level*sustain,peak,Math.max(.009,duration*.17));
  output.gain.setTargetAtTime(0,release,Math.max(.005,duration*.035));
}

function vowelWave(track, hz) {
  const key=track.category+':'+hz;
  if(!harmonicWaves.has(key)) {
    const count=1+Math.floor(Math.min(5700,audio.sampleRate/2)/hz);
    const harmonics=new Float32Array(count);
    for(let i=1;i<count;i++) {
      const formants=track.vowel.reduce((sum,[center,level,width])=>
        sum+level*Math.exp(-.5*((i*hz-center)/width)**2),0);
      harmonics[i]=(.15+formants)/i**.85;
    }
    harmonicWaves.set(key,audio.createPeriodicWave(new Float32Array(count),harmonics));
  }
  return harmonicWaves.get(key);
}

const struckTones = {
  piano:{partials:[1,1.004,2.003,3.01,4.026],levels:[.62,.35,.26,.13,.08],sustains:[.24,.22,.10,.06,.04],attack:.009},
  chime:{partials:[1,2.76,5.40],levels:[.66,.42,.19],sustains:[.55,.34,.11],attack:.003},
  dulcimer:{partials:[1,2.004,3.006,4.14],levels:[.64,.40,.24,.15],sustains:[.23,.11,.08,.04],attack:.005},
  musicBox:{partials:[1,2.01,3.99],levels:[.74,.24,.10],sustains:[.37,.18,.08],attack:.004},
};

function playTunedNote(track, midi, at, duration, level) {
  if(track.kind==='sample') {
    sampledNote(track,midi,at,duration,level,track.pan);
    return;
  }
  const hz=440*2**((midi-69)/12);
  if(track.kind==='vocal') {
    const output=audio.createGain();
    shapeNote(output,at,duration,level,track.attack,.80);
    connectMix(output,track.pan);
    oscillator(at,duration,hz,vowelWave(track,hz),output,track.vibrato);
    return;
  }
  const tone=struckTones[track.kind];
  tone.partials.forEach((partial,i)=>{
    const output=audio.createGain();
    shapeNote(output,at,duration,level*tone.levels[i],tone.attack,tone.sustains[i]);
    connectMix(output,track.pan);
    oscillator(at,duration,hz*partial,'sine',output);
  });
}

function playDrum(track, at, duration, level) {
  const output=audio.createGain();
  shapeNote(output,at,duration,level,.006,track.kind==='kick'?.035:.15);
  connectMix(output,track.pan);
  if(track.kind==='kick') {
    const body=oscillator(at,duration,145,'triangle',output);
    body.frequency.exponentialRampToValueAtTime(45,at+.085);
    return;
  }
  if(!drumNoise) {
    drumNoise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.45),audio.sampleRate);
    const samples=drumNoise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  }
  const source=audio.createBufferSource(), filter=audio.createBiquadFilter();
  source.buffer=drumNoise;
  filter.type='bandpass';
  filter.frequency.value=2150;
  filter.Q.value=.72;
  source.connect(filter).connect(output);
  trackMusic(source,at,at+duration);
  const body=audio.createGain();
  shapeNote(body,at,duration*.65,level*.18,.004,.04);
  connectMix(body,track.pan);
  oscillator(at,duration*.65,174,'sine',body);
}

function playMarchBar(track, index, at, strength, pickup=false) {
  const notes=marchBars[index];
  let start=at;
  const level=track.level*strength;
  if(pickup) {
    playTunedNote(track,track.root+7,at,eighth*.88,level*.76);
    start+=eighth;
  }
  let elapsed=0;
  for(const [interval,length] of notes) {
    const accent=elapsed%4===0?1:.84;
    playTunedNote(track,track.root+interval,start+elapsed*eighth,length*eighth*.93,level*accent);
    elapsed+=length;
  }
  if(track.percussion) {
    for(const offset of track.percussion.beats) {
      const duration=Math.min(.31,(4-offset)*beat);
      playDrum(track.percussion,start+offset*beat,duration,track.percussion.level*strength);
    }
  }
  return start+barDuration;
}

function advanceMarch(next, at) {
  const track=themeTracks[next.index];
  marchTail=playMarchBar(track,marchIndex,at,next.strength,marchPickup);
  marchPickup=false;
  marchIndex=(marchIndex+1)%marchBars.length;
  if(next.source!=='replay')document.getElementById('audioStatus').textContent=themePitch(track)+' · '+track.label+' · '+track.category;
}

function sound(event) {
  if(!audio||!soundBuffers||!noteBank)return;
  const {zone,intensity:density=0,usage=0,source='live'}=event;
  const category=event.category??categoryNames[event.categoryIndex];
  const index=categoryNames.indexOf(category);
  if(index<0)return;
  if(source==='replay'||source==='simulation')followSpace(zone,event.activity??.6);
  if(source==='sustain'&&spaceMix)followSpace(spaceMix.zone,.24);

  const continuation=source==='sustain'||event.continuation;
  const next={index,source,continuation,strength:.66+.16*density+.18*usage};
  const earliest=audio.currentTime+.025;
  if(marchTimer===null&&marchTail<=earliest) {
    advanceMarch(next,earliest);
    return;
  }
  // A real gesture takes precedence over the automatic continuation at this bar line.
  if(!pendingMarch||!continuation||pendingMarch.continuation)pendingMarch=next;
  if(marchTimer!==null)return;
  marchTimer=setTimeout(()=>{
    const queued=pendingMarch;
    pendingMarch=marchTimer=null;
    if(!queued)return;
    const journeyEnded=journeyStart===null||performance.now()-journeyStart>=journeyDuration;
    if(queued.source==='replay'||!journeyEnded)advanceMarch(queued,Math.max(marchTail,audio.currentTime+.018));
  },Math.max(0,(marchTail-earliest)*1000));
}

function previewInstrument(subjectIndex,at) {
  playMarchBar(themeTracks[subjectIndex],0,at,.95,true);
}
