// Repeat a mirrored thread sequence along both axes, using a two-over, two-under twill.
const yarnColours = [
  [176,57,93], [119,80,151], [206,162,94], [49,129,103], [63,115,170]
];
const charcoal = [17,19,29];
const linen = [222,205,175];
const clothTile = document.createElement('canvas');
const clothContext = clothTile.getContext('2d');
let clothRevision = 0;
let clothPixels;
let clothSignature;

function settleThreads(events) {
  const windows = Array.from({length:12}, () => []);
  for (const event of events) windows[Math.min(11,Math.floor(event.time/5))].push(event);
  const half = [[charcoal,10]];
  for (const window of windows) {
    if (!window.length) continue;
    const strengths = Array(5).fill(0);
    for (const event of window) strengths[event.zone] += 1;
    const zone = strengths.indexOf(Math.max(...strengths));
    const density = window.reduce((sum,event)=>sum+event.intensity,0)/window.length;
    const yarn = yarnColours[zone];
    const width = 8+Math.round(12*density);
    half.push([yarn,width,zone],[charcoal,2],[yarn,2],[linen,1],[charcoal,4]);
  }
  return [...half,...half.slice().reverse()];
}

function buildTwill(swatch) {
  const signature=JSON.stringify(swatch);
  if(signature===clothSignature)return;
  const yarns = swatch.flatMap(([colour,count]) => Array(count).fill(colour));
  const yarnWidth = Math.max(1,Math.min(2.35,164/yarns.length));
  const tileSize = Math.max(40,Math.round(yarns.length*yarnWidth));
  clothTile.width = clothTile.height = tileSize;
  const tile = clothContext.createImageData(tileSize,tileSize);
  for (let row=0;row<tileSize;row++) {
    const weft = row*yarns.length/tileSize;
    for (let col=0;col<tileSize;col++) {
      const warp = col*yarns.length/tileSize;
      const warpOnTop = (Math.floor(warp)+Math.floor(weft))%4<2;
      const top = yarns[Math.floor(warpOnTop?warp:weft)];
      const under = yarns[Math.floor(warpOnTop?weft:warp)];
      const fraction = (warpOnTop?warp:weft)%1;
      const fibre = .70+.28*Math.sin(Math.PI*fraction)+((row*17+col*31)%13)/140;
      const at = (row*tileSize+col)*4;
      for (let channel=0;channel<3;channel++) tile.data[at+channel]=fibre*(top[channel]*.80+under[channel]*.20);
      tile.data[at+3]=255;
    }
  }
  clothContext.putImageData(tile,0,0);
  clothPixels = tile;
  clothSignature = signature;
  clothRevision++;
}

function drawTwill(context, x, y, width, height) {
  context.save();
  context.translate(x,y);
  const repeatSize = Math.min(width/3,height*.80);
  const pattern = context.createPattern(clothTile,'repeat');
  if (pattern) {
    pattern.setTransform(new DOMMatrix().scale(repeatSize/clothTile.width));
    context.fillStyle = pattern;
    context.fillRect(0,0,width,height);
  }
  context.strokeStyle = '#e8c8a958';
  context.strokeRect(.5,.5,width-1,height-1);
  context.restore();
}

// Project from the scan's local coordinates so the weave follows the rotating building.
function cloudThreadColour(point, alpha) {
  const u = (point[0] + point[1]*.12)*2.2 + .5;
  const v = (-point[2] + point[1]*.07)*2.2 + .5;
  const column = Math.floor((u-Math.floor(u))*clothPixels.width);
  const row = Math.floor((v-Math.floor(v))*clothPixels.height);
  const offset = (row*clothPixels.width+column)*4;
  const pixels = clothPixels.data;
  const r = pixels[offset], g = pixels[offset+1], b = pixels[offset+2];
  const strength = alpha*(.40+3*Math.max(r,g,b)/255);
  return `rgba(${Math.min(255,20+r*2.2)},${Math.min(255,15+g*2.2)},${Math.min(255,28+b*2.2)},${strength})`;
}

function drawScore(){
  const c=scoreCtx, w=score.width, h=score.height;
  const left=220, right=w-45, bottom=h-35, top=bottom-subjectRowCount*22, width=right-left;
  c.fillStyle='#0c0913';
  c.fillRect(0,0,w,h);
  c.font='15px "Special Elite","Courier New",monospace';
  c.fillStyle='#d6bcbe';
  c.fillText('WOVEN SWATCH',45,30);
  const swatch = settleThreads(events);
  buildTwill(swatch);
  drawTwill(c,45,45,w-90,top-69);
  if (!events.length) {
    c.fillStyle='#100d16dd';
    c.fillRect(w/2-190,top/2-6,380,40);
    c.fillStyle='#e6cfda';
    c.textAlign='center';
    c.fillText('Your first encounter adds colour.',w/2,top/2+19);
    c.textAlign='left';
  }
  themeTracks.forEach((voice,row)=>{
    const y=top+(row+.5)*(bottom-top)/subjectRowCount;
    c.strokeStyle='#bda6c350';
    c.lineWidth=.7;
    c.beginPath();
    c.moveTo(left,y);
    c.lineTo(right,y);
    c.stroke();
    c.fillStyle='#dccbd9';
    c.fillText(voice.shortLabel,45,y+5);
  });
  for(let part=0;part<5;part++){
    const x=left+width*part/5;
    c.fillStyle='#c9b6c5';
    c.fillText(String(2019+part),x+4,h-11);
  }
  for(const event of events){
    const x=left+Math.min(1,event.time/60)*width;
    const y=top+(event.categoryIndex+.5)*(bottom-top)/subjectRowCount;
    c.fillStyle='rgb('+yarnColours[event.zone].join(',')+')';
    c.fillRect(x,y-4,1.5+event.intensity*3,8);
  }
  const weaveSequence = $('weaveSequence');
  if(weaveSequence){
    const bands = swatch.slice(0,swatch.length/2).filter(band=>band[2]!==undefined);
    weaveSequence.textContent = bands.length
      ? bands.map(([,width,zone])=>`${names[zone]} (${width} threads)`).join(' → ')
      : 'Your first grain adds the first band.';
  }
  $('eventCount').textContent=events.length+(events.length===1?' EVENT':' EVENTS');
  const t=events.length?Math.floor(events.at(-1).time):0;
  $('timer').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}
