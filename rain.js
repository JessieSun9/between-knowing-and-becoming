// Keep a single autoplaying media element across every route and experience reset.
const rainAudio=document.getElementById('backgroundRain');
const rainVolume=document.getElementById('rainVolume');

function updateRainVolume() {
  const volume=Number(rainVolume.value)/100;
  rainAudio.volume=volume;
  rainAudio.muted=volume===0;
}

function startRain() {
  if(rainAudio.paused)rainAudio.play().catch(()=>{});
}

updateRainVolume();
rainVolume.addEventListener('input',updateRainVolume);
startRain();
// Where audible autoplay is blocked, any regular interaction can start the loop.
document.addEventListener('click',startRain,{capture:true});
document.addEventListener('keydown',startRain,{capture:true});
