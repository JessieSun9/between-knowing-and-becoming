const $ = id => document.getElementById(id);
const names = ['Exterior','Voids','Reading Room','Stacks','Staircase'];
const colors = ['#f2c3d2','#d1b3f0','#dfc99f','#abbdb3','#a9bfe7'];
const notes = [329.63,392,493.88,587.33];
let stream = null, baseline = null, active = false, audio = null, events = [], startedAt = 0, lastEvent = [0,0,0,0,0], lastFrame = 0, zoneActive = [false,false,false,false,false];
const video=$('video'), analysis=$('analysis'), context=analysis.getContext('2d',{willReadFrequently:true}), overlay=$('overlay'), score=$('scoreCanvas'), scoreCtx=score.getContext('2d');

let soundBuffers=null,soundLoading=null;
let audioMaster=null;
function ensureAudioContext() {
  if(audio)return audio;
  audio=new (window.AudioContext||window.webkitAudioContext)();
  audioMaster=audio.createGain();
  audioMaster.gain.value=Number(document.getElementById('masterVolume').value)/100;
  const limiter=audio.createDynamicsCompressor();
  limiter.threshold.value=-8;
  limiter.ratio.value=12;
  limiter.knee.value=3;
  audioMaster.connect(limiter).connect(audio.destination);
  return audio;
}

function startAudio() {
  const context=ensureAudioContext();
  if(context.state!=='running')context.resume().catch(()=>{});
  if(soundLoading)return soundLoading;
  const status=$('audioStatus');
  status.textContent='Loading your sound files…';
  soundLoading=fetch('audio-manifest.json')
    .then(response=>{
      if(!response.ok)throw Error('Sound manifest unavailable');
      return response.json();
    })
    .then(async manifest=>{
      const buffers=await Promise.all(manifest.map(async entry=>{
        const response=await fetch(entry.file);
        if(!response.ok)throw Error(entry.file);
        return context.decodeAudioData(await response.arrayBuffer());
      }));
      await loadNoteBank();
      soundBuffers=buffers;
      status.textContent=`${buffers.length} sound clips ready`;
      return true;
    })
    .catch(()=>{
      soundLoading=null;
      status.textContent='Audio unavailable · click begin to retry';
      return false;
    });
  return soundLoading;
}
const densityMaps=[];fetch('clouds.json').then(response=>response.json()).then(clouds=>{[0,1,2,3,4].forEach((cloudIndex,zone)=>{const pts=clouds[cloudIndex].points,low=[0,1].map(i=>Math.min(...pts.map(p=>p[i]))),high=[0,1].map(i=>Math.max(...pts.map(p=>p[i]))),grid=new Uint32Array(144);pts.forEach(p=>{const x=Math.min(11,Math.max(0,Math.floor((p[0]-low[0])/(high[0]-low[0])*12))),y=Math.min(11,Math.max(0,Math.floor((p[1]-low[1])/(high[1]-low[1])*12)));grid[y*12+x]++});let max=Math.max(...grid);densityMaps[zone]={grid,max}})}).catch(()=>document.getElementById('audioStatus').textContent='Point density data unavailable');
function densityAt(zone,x,y){let map=densityMaps[zone];if(!map)return 0;let column=Math.min(11,Math.max(0,Math.floor(x*12))),row=Math.min(11,Math.max(0,Math.floor((1-y)*12)));return Math.log1p(map.grid[row*12+column])/Math.log1p(map.max)}
let ambientAnchor={zone:0,x:.5,y:.5,lastMotion:0};
const lastCellEvent=Array(names.length*subjectRowCount).fill(-Infinity);
setInterval(()=>{if(active&&baseline&&journeyStart!==null&&performance.now()-ambientAnchor.lastMotion>650){addEvent(ambientAnchor.zone,.15,'sustain',ambientAnchor.x,ambientAnchor.y)}},200);
let consultationData=null;fetch('consultation-data.json?v=11').then(response=>response.json()).then(data=>{renderConsultation(data);consultationData=data}).catch(()=>document.getElementById('audioStatus').textContent='Consultation data unavailable');
function addEvent(zone,intensity,source,x=.5,y=.5) {
  const now=performance.now();
  if(journeyStart===null||now-journeyStart>=journeyDuration||!soundBuffers||!densityMaps[zone]||!consultationData)return;
  const categoryIndex=subjectRowAt(y);
  if(source==='sustain'&&themeTracks[categoryIndex].oneShot)return;
  const cell=zone*subjectRowCount+categoryIndex;
  const year=2019+Math.min(4,Math.floor((now-journeyStart)/12000));
  const category=categoryNames[categoryIndex];
  const row=consultationData.annual[year];
  const consultations=row[category]||0;
  const maximum=Math.max(...categoryNames.map(name=>row[name]||0));
  const usage=maximum?consultations/maximum:0;
  if(now-lastCellEvent[cell]<1600-usage*800)return;
  lastCellEvent[cell]=now;
  lastEvent[zone]=now;
  if(!startedAt)startedAt=now;

  const event={zone,time:(now-startedAt)/1000,intensity:densityAt(zone,x,y),activity:intensity,source,year,category,categoryIndex,x,y,usage,consultations};
  events.push(event);
  window.dispatchEvent(new CustomEvent('library-event',{detail:event}));
  if(!playbackTimers.length)sound(event);
  drawScore();
}

function stopCamera(){active=false;if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null;baseline=null;$('calibrate').disabled=true;$('cameraStatus').textContent='CAMERA OFFLINE';$('calibrationStatus').textContent='Waiting for camera';$('placeholder').classList.remove('hidden');overlay.getContext('2d').clearRect(0,0,overlay.width,overlay.height)}
async function enableCamera(){try{if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera requires HTTPS or localhost.');stopCamera();startAudio(); const selected=$('cameras').value;stream=await navigator.mediaDevices.getUserMedia({video:selected?{deviceId:{exact:selected}}:{width:{ideal:1280},height:{ideal:720}},audio:false});video.srcObject=stream;await video.play();let devices=await navigator.mediaDevices.enumerateDevices(),current=stream.getVideoTracks()[0].getSettings().deviceId;$('cameras').innerHTML='';devices.filter(d=>d.kind==='videoinput').forEach((d,i)=>{let option=document.createElement('option');option.value=d.deviceId;option.textContent=d.label||'Camera '+(i+1);option.selected=d.deviceId===current;$('cameras').append(option)});$('placeholder').classList.add('hidden');$('cameraStatus').textContent='CAMERA CONNECTED';$('calibrationStatus').textContent='Keep the scene still, then capture background';$('calibrate').disabled=false;active=true;requestAnimationFrame(loop)}catch(error){$('cameraStatus').textContent='CAMERA UNAVAILABLE';$('calibrationStatus').textContent='Camera error: '+error.message;}}
$('startCamera').addEventListener('click',enableCamera);$('cameras').addEventListener('change',()=>{if(stream)enableCamera()});$('calibrate').addEventListener('click',()=>{context.drawImage(video,0,0,320,240);baseline=new Uint8ClampedArray(context.getImageData(0,0,320,240).data);zoneActive=[false,false,false,false,false];$('calibrationStatus').textContent='Motion detection active · hold still before sprinkling';if(!startedAt) startedAt=performance.now()});$('end').addEventListener('click',stopCamera);
const cameraWidth=analysis.width;
const cameraHeight=analysis.height;
const cellWidth=cameraWidth/names.length;
const cellHeight=cameraHeight/subjectRowCount;

function drawCameraGrid(simulation=false) {
  overlay.width=cameraWidth;
  overlay.height=cameraHeight;
  const guide=overlay.getContext('2d');
  if(simulation) {
    guide.fillStyle='#171b16';
    guide.fillRect(0,0,cameraWidth,cameraHeight);
  }
  guide.strokeStyle='rgba(230,210,220,.45)';
  guide.beginPath();
  for(let zone=1;zone<names.length;zone++) {
    guide.moveTo(zone*cellWidth,0);
    guide.lineTo(zone*cellWidth,cameraHeight);
  }
  for(let row=1;row<subjectRowCount;row++) {
    guide.moveTo(0,row*cellHeight);
    guide.lineTo(cameraWidth,row*cellHeight);
  }
  guide.stroke();
  if(simulation) {
    guide.textAlign='center';
    guide.font='9px sans-serif';
    names.forEach((name,zone)=>{
      guide.fillStyle=colors[zone];
      guide.fillText(name,(zone+.5)*cellWidth,8,cellWidth-6);
    });
    guide.textAlign='left';
    guide.font='8px sans-serif';
    themeTracks.forEach((voice,row)=>{
      guide.fillStyle='#f1e5ef';
      guide.fillText(voice.shortLabel,4,row*cellHeight+17,cellWidth-8);
    });
  }
  return guide;
}

function trackCameraMotion(frame,guide,now) {
  const cells=Array.from({length:names.length*subjectRowCount},()=>({pixels:0,changed:0,x:0,y:0}));
  for(let y=0;y<cameraHeight;y+=3) {
    const row=subjectRowAt(y/cameraHeight);
    for(let x=0;x<cameraWidth;x+=3) {
      const i=(y*cameraWidth+x)*4, zone=Math.floor(x/cellWidth);
      const cell=cells[zone*subjectRowCount+row];
      cell.pixels++;
      const diff=(Math.abs(frame[i]-baseline[i])+Math.abs(frame[i+1]-baseline[i+1])+Math.abs(frame[i+2]-baseline[i+2]))/3;
      if(diff<=35)continue;
      cell.changed++;
      cell.x+=x-zone*cellWidth;
      cell.y+=y;
    }
  }
  const threshold=.015+(100-Number($('sensitivity').value))*.0015;
  let strongest=null;
  names.forEach((_,zone)=>{
    const offset=zone*subjectRowCount;
    let row=0, activity=0;
    for(let i=0;i<subjectRowCount;i++) {
      const cell=cells[offset+i];
      const score=cell.changed/cell.pixels;
      if(score>activity) {
        row=i;
        activity=score;
      }
    }
    if(activity<=threshold)return;
    const cell=cells[offset+row];
    const x=cell.x/cell.changed/cellWidth, y=cell.y/cell.changed/cameraHeight;
    addEvent(zone,Math.min(1,activity*3),'camera',x,y);
    guide.fillStyle=colors[zone]+'44';
    guide.fillRect(zone*cellWidth,row*cellHeight,cellWidth,cellHeight);
    if(!strongest||activity>strongest.activity)strongest={zone,x,y,activity};
  });
  if(strongest) {
    const {zone,x,y,activity}=strongest;
    ambientAnchor={zone,x,y,lastMotion:now};
    followCameraSpace(zone,Math.min(1,(activity-threshold)*7),now);
  }
  baseline.set(frame);
}

function loop(now) {
  if(!active)return;
  if(now-lastFrame>130&&video.readyState>=2) {
    lastFrame=now;
    context.drawImage(video,0,0,cameraWidth,cameraHeight);
    const frame=context.getImageData(0,0,cameraWidth,cameraHeight).data;
    const guide=drawCameraGrid();
    if(baseline)trackCameraMotion(frame,guide,now);
  }
  requestAnimationFrame(loop);
}

$('sensitivity').addEventListener('input',e=>$('senseValue').textContent=e.target.value);
$('demo').addEventListener('click',()=>{
  if(stream)return;
  startAudio();
  $('calibrationStatus').textContent='Simulation · choose a column and a subject row';
  $('placeholder').classList.add('hidden');
  drawCameraGrid(true);
});
overlay.addEventListener('click',async e=>{
  if(stream||!await startAudio())return;
  const bounds=overlay.getBoundingClientRect();
  const x=Math.min(.999,Math.max(0,(e.clientX-bounds.left)/bounds.width));
  const y=Math.min(.999,Math.max(0,(e.clientY-bounds.top)/bounds.height));
  const zone=Math.floor(x*names.length);
  const guide=drawCameraGrid(true);
  guide.fillStyle=colors[zone]+'55';
  guide.fillRect(zone*cellWidth,subjectRowAt(y)*cellHeight,cellWidth,cellHeight);
  addEvent(zone,.35,'simulation',(x*names.length)%1,y);
});
$('reset').addEventListener('click',()=>{events=[];startedAt=performance.now();lastEvent=[0,0,0,0,0];lastCellEvent.fill(-Infinity);drawScore()});$('download').addEventListener('click',()=>{let link=document.createElement('a');link.download='library-graphic-score.png';link.href=score.toDataURL('image/png');link.click()});window.addEventListener('beforeunload',stopCamera);drawScore();
const particleCanvas=$('particles'),pc=particleCanvas.getContext('2d'),cloud=$('cloud'),cc=cloud.getContext('2d');let motes=Array.from({length:85},()=>({x:Math.random(),y:Math.random(),s:.4+Math.random()*1.4,v:.00003+Math.random()*.00008}));let datasets=[],rotationX=-.6,rotationY=.5,zoom=1,drag=null,motionStream=null,motionLast=null;
fetch('clouds.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{datasets=data.map(item=>{let mins=[0,1,2].map(i=>Math.min(...item.points.map(p=>p[i]))),maxs=[0,1,2].map(i=>Math.max(...item.points.map(p=>p[i]))),center=mins.map((v,i)=>(v+maxs[i])/2),scale=Math.max(...maxs.map((v,i)=>v-mins[i]));return {...item,points:item.points.map(p=>p.map((v,i)=>(v-center[i])/scale))}});$('cloudStatus').textContent='12,000 sampled points · drag to rotate'}).catch(()=>$('cloudStatus').textContent='Point cloud unavailable');
cloud.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};cloud.setPointerCapture(e.pointerId)});cloud.addEventListener('pointermove',e=>{if(!drag)return;rotationY+=(e.clientX-drag.x)*.008;rotationX+=(e.clientY-drag.y)*.008;drag={x:e.clientX,y:e.clientY}});cloud.addEventListener('pointerup',()=>drag=null);cloud.addEventListener('pointercancel',()=>drag=null);cloud.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.5,Math.min(3,zoom*Math.exp(-e.deltaY*.001)))},{passive:false});
$('motionControl').addEventListener('click',async()=>{if(motionStream){motionStream.getTracks().forEach(t=>t.stop());motionStream=null;motionLast=null;$('motionControl').textContent='Enable motion control';$('motionStatus').textContent='Drag to rotate · scroll to zoom';return}try{motionStream=await navigator.mediaDevices.getUserMedia({video:true,audio:false});const v=document.createElement('video');v.srcObject=motionStream;v.muted=true;v.playsInline=true;await v.play();const c=document.createElement('canvas');c.width=64;c.height=48;const ctx=c.getContext('2d',{willReadFrequently:true});$('motionControl').textContent='Stop motion control';$('motionStatus').textContent='Experimental: move in front of camera to rotate';function track(){if(!motionStream)return;ctx.drawImage(v,0,0,64,48);let data=ctx.getImageData(0,0,64,48).data,sx=0,sy=0,count=0;if(motionLast){for(let y=0;y<48;y+=2)for(let x=0;x<64;x+=2){let i=(y*64+x)*4,d=Math.abs(data[i]-motionLast[i])+Math.abs(data[i+1]-motionLast[i+1])+Math.abs(data[i+2]-motionLast[i+2]);if(d>110){sx+=x;sy+=y;count++}}if(count>30){rotationY+=(sx/count/64-.5)*.035;rotationX+=(sy/count/48-.5)*.025}}motionLast=new Uint8ClampedArray(data);setTimeout(track,100)}track()}catch(e){$('motionStatus').textContent='Camera unavailable: '+e.message}});
const reduceCloudMotion=matchMedia('(prefers-reduced-motion: reduce)');
let lastAnimation=0;function animate(now){let delta=Math.min((now-lastAnimation)/1000||0,.05);lastAnimation=now;if(!drag&&!motionStream&&!reduceCloudMotion.matches)rotationY+=delta*.055;if(particleCanvas.width!==innerWidth||particleCanvas.height!==innerHeight){particleCanvas.width=innerWidth;particleCanvas.height=innerHeight}pc.clearRect(0,0,innerWidth,innerHeight);pc.fillStyle='#b18aff';motes.forEach(p=>{p.y-=p.v;if(p.y<0)p.y=1;pc.globalAlpha=.35;pc.beginPath();pc.arc(p.x*innerWidth,p.y*innerHeight,p.s,0,7);pc.fill()});let width=cloud.clientWidth,height=cloud.clientHeight;if(cloud.width!==width||cloud.height!==height){cloud.width=width;cloud.height=height}cc.clearRect(0,0,width,height);const showThreads=cloud.style.opacity!=='0'&&events.length>0&&clothPixels;let selected=datasets[Number($('cloudSelect').value)];if(selected){const count=Math.floor(selected.points.length*Number($('density').value)/100),brightness=Number($('glow').value)/100,cy=Math.cos(rotationY),sy=Math.sin(rotationY),cx=Math.cos(rotationX),sx=Math.sin(rotationX),size=Math.min(width*1.15,height*1.55)*zoom;cc.globalCompositeOperation='lighter';for(let i=0;i<count;i++){let p=selected.points[i],x=p[0]*cy-p[1]*sy,depth=p[0]*sy+p[1]*cy,y=p[2]*cx-depth*sx;let perspective=1/(1.7-depth*.5),px=width*.56+x*size*perspective,py=height*.5-y*size*perspective,hue=200+((p[2]+.5)*130+i*.02+360)%125,alpha=Math.min(.95,(.35+.16*Math.sin(i))*brightness),radius=Math.max(.8,(1.5+brightness)*perspective);cc.fillStyle=showThreads?cloudThreadColour(p,Math.max(.05,alpha)):`hsla(${hue},100%,70%,${Math.max(.05,alpha)})`;cc.fillRect(px,py,radius,radius);if(i%17===0){cc.fillStyle=showThreads?cloudThreadColour(p,Math.max(.015,alpha*.12)):`hsla(${hue},100%,65%,${Math.max(.015,alpha*.12)})`;cc.fillRect(px-3,py-3,7,7)}}cc.globalCompositeOperation='source-over'}requestAnimationFrame(animate)}requestAnimationFrame(animate);
