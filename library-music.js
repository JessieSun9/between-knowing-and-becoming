// Clip ID, entry time, maximum length and gain. IDs refer to the project team's recordings.
const environmentGroups = [
  [[8,0,9.1,.072],[9,.35,4.8,.14],[7,5.4,3.4,.092]], // Exterior
  [[12,0,9.1,.105],[11,1.6,6.9,.083],[10,4.2,3.4,.13]], // Voids
  [[15,0,9.1,.16],[13,.08,6.6,.35],[16,.65,1.2,.31],[14,.85,4.1,.33]], // Reading room
  [[21,0,8.8,.26],[20,.28,2.9,.27],[19,.8,4.2,.24]], // Stacks
  [[18,0,9.1,.27],[17,.12,1.3,.41]], // Staircase
];
const beat = 60/108;
const pulse = beat/2;
const themeTracks = [
  {
    category:'History and heritage',shortLabel:'History',label:'Vintage piano',kind:'piano',level:.17,pan:-.34,
    description:'A hushed upright-piano fragment. Its first chord falls into three uneven notes, like an old recording.',
    notes:[[0,[48,55,64],1.2,.68],[.68,67,.83],[1.37,64,.55],[2.02,60,1.36,.82]]
  },
  {
    category:'Scotland',shortLabel:'Scotland',label:'Highland bagpipe',kind:'sample',key:'pipe',attack:.085,level:.12,pan:-.46,
    description:'A short chanter call holds, lifts and settles into a lower note.',
    notes:[[0,67,1.0],[1,72,.43,.76],[1.5,67,1.35,.86]]
  },
  {
    category:'Law, politics and government',shortLabel:'Law & politics',label:'Deep bass drum',kind:'kick',level:.28,pan:0,
    description:'Three low drum strokes mark a steady pulse, with the middle one held back.',
    notes:[[0,0,.64],[1,0,.53,.57],[2.5,0,.66,.84]]
  },
  {
    category:'Art, architecture and visual culture',shortLabel:'Art & architecture',label:'Fiddle',kind:'sample',key:'violin',attack:.062,level:.20,pan:.32,
    description:'A brief bowed phrase rises, takes a breath and answers in a lower register.',
    notes:[[0,67,.72],[.75,72,.62,.87],[1.5,76,.82],[2.75,69,1.16,.76]]
  },
  {
    category:'Religion and belief',shortLabel:'Belief',label:'High hymn vocal',kind:'vocal',level:.13,pan:.16,
    vowel:[[810,1,180],[1220,.62,220],[2850,.24,390]],vibrato:23,attack:.19,
    description:'A high, wordless ah unfolds in long, connected hymn-like notes.',
    notes:[[0,79,1.45],[1.32,76,1.28,.88],[2.47,72,1.68,.77]]
  },
  {
    category:'Fiction and stories',shortLabel:'Fiction',label:'Plucked harp',kind:'sample',key:'harp',attack:.012,level:.19,pan:-.28,
    description:'An open question in plucked strings, followed by a lower answering note.',
    notes:[[0,60,.72],[.5,67,.74,.82],[1,72,1.24],[2,64,1.12,.76]]
  },
  {
    category:'Travel, geography and place',shortLabel:'Travel & place',label:'Wind chimes',kind:'chime',level:.145,pan:.48,
    description:'Three loose chime strikes ring past one another, with a different note at each strike.',
    notes:[[0,84,2.2],[.62,91,1.82,.76],[1.43,88,2.21,.67]]
  },
  {
    category:'Science, technology and medicine',shortLabel:'Science & medicine',label:'Light snare',kind:'snare',level:.29,pan:.24,
    description:'A crisp small-drum pattern leaves gaps between its onbeat and offbeat taps.',
    notes:[[.5,0,.28],[1.25,0,.19,.48],[1.75,0,.23,.68],[2.5,0,.34,.86]]
  },
  {
    category:'Poetry, ballads and verse',shortLabel:'Poetry & verse',label:'Hammered dulcimer',kind:'dulcimer',level:.15,pan:-.14,
    description:'Short hammered notes make a long–short, long–short line.',
    notes:[[0,72,.73],[.75,76,.28,.72],[1,79,.81],[1.75,76,.28,.66],[2,72,1.05,.83]]
  },
  {
    category:'Music and song',shortLabel:'Music & song',label:'Do–re–mi scale',kind:'musicBox',level:.15,pan:0,oneShot:true,
    description:'Seven quick notes ascend once per gesture: do, re, mi, fa, sol, la, si.',
    notes:[72,74,76,77,79,81,83].map((note,index)=>[index*.25,note,index===6?.4:.28])
  },
  {
    category:'Children and young people',shortLabel:'Children & youth',label:'Childlike la-la vocal',kind:'vocal',level:.135,pan:.27,
    vowel:[[530,1,170],[1750,.53,310],[3100,.13,510]],vibrato:10,attack:.075,
    description:'A light, childlike wordless la-la phrase skips up, pauses and comes back down.',
    notes:[[0,76,.49],[.5,79,.49,.85],[1,81,.67],[2,79,.45,.82],[2.5,76,.8,.76]]
  },
];
const categoryNames=themeTracks.map(track=>track.category);
const subjectRowCount=categoryNames.length;
const subjectRowAt=y=>Math.min(subjectRowCount-1,Math.max(0,Math.floor(y*subjectRowCount)));
const musicSources=new Set();
const trackEnds=Array(subjectRowCount).fill(0);
const harmonicWaves=new Map();
let noteBank=null, pulseOrigin=null, motifTail=0, drumNoise=null;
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
  pulseOrigin=null;
  motifTail=0;
  trackEnds.fill(0);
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

function playThemeUnit(track, at, strength) {
  let end=at;
  for(const [offset,pitches,length,accent=1] of track.notes) {
    const start=at+offset*beat, duration=length*beat;
    const level=track.level*strength*accent;
    end=Math.max(end,start+duration);
    if(track.kind==='kick'||track.kind==='snare') {
      playDrum(track,start,duration,level);
      continue;
    }
    const notes=[pitches].flat();
    notes.forEach(pitch=>playTunedNote(track,pitch,start,duration,level/Math.sqrt(notes.length)));
  }
  return end;
}

function scheduleThemeTrack(index,strength) {
  const earliest=audio.currentTime+.022;
  pulseOrigin??=earliest;
  const ticks=Math.max(0,Math.ceil((earliest-pulseOrigin)/pulse-.00001));
  const at=pulseOrigin+ticks*pulse;
  if(at<trackEnds[index]-.012)return false;
  trackEnds[index]=playThemeUnit(themeTracks[index],at,strength);
  motifTail=Math.max(motifTail,trackEnds[index]);
  return true;
}

function sound(event) {
  if(!audio||!soundBuffers||!noteBank)return;
  const {zone,intensity:density,usage,source='live'}=event;
  const category=event.category??categoryNames[event.categoryIndex];
  const index=categoryNames.indexOf(category);
  if(index<0)return;
  if(source==='replay'||source==='simulation')followSpace(zone,event.activity??.6);
  if(source==='sustain'&&spaceMix)followSpace(spaceMix.zone,.24);
  const track=themeTracks[index];
  if((source==='sustain'||event.continuation)&&track.oneShot)return;
  if(!scheduleThemeTrack(index,.66+.16*density+.18*usage))return;
  if(source!=='replay')document.getElementById('audioStatus').textContent=track.label+' · '+track.category;
}

function previewInstrument(subjectIndex,at,layered=false) {
  if(layered)scheduleThemeTrack(subjectIndex,.95);
  else playThemeUnit(themeTracks[subjectIndex],at,.95);
}
