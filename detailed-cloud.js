// Draw the high-density LiDAR samples with a stable camera and a gradual scene transition.
const detailCanvas = document.createElement('canvas');
detailCanvas.id = 'detailedCloud';
detailCanvas.setAttribute('aria-hidden','true');
document.querySelector('.hero-visual').append(detailCanvas);
const scanAssemblyMs = 3600;
const titleStopWords=new Set(['the','and','for','with','from','into']);
let bookPrint=null;

function setBookPrint(book,event,colour) {
  if(!book?.title){
    bookPrint=null;
    return;
  }
  const letters=[...book.title].filter(letter=>/[\p{L}\p{N}]/u.test(letter));
  const words=[...new Set(book.title.match(/[\p{L}\p{N}]+/gu)||[])]
    .filter(word=>word.length>2&&!titleStopWords.has(word.toLowerCase()));
  bookPrint={letters,words,zone:event.zone,x:event.x,y:event.y,colour};
}

const gl = detailCanvas.getContext('webgl',{alpha:true,antialias:false});
if(gl) {
  const printCanvas=document.createElement('canvas');
  printCanvas.id='bookCloud';
  printCanvas.setAttribute('aria-hidden','true');
  detailCanvas.after(printCanvas);
  const print=printCanvas.getContext('2d');

  const vertexSource = `
    attribute vec3 p;
    attribute float letterPoint;
    uniform float ry, rx, z, assembly, gain, pixelRatio, lettersVisible;
    uniform vec2 aspect;
    varying mediump float glow, pointVisible;
    varying mediump vec2 threadUV;
    void main() {
      float seed = fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);
      vec3 drift = vec3(sin(seed*83.0),cos(seed*53.0),sin(seed*101.0))*.29;
      vec3 formed = mix(p*1.22+drift,p,assembly);
      float cy = cos(ry), sy = sin(ry), cx = cos(rx), sx = sin(rx);
      float x = formed.x*cy-formed.y*sy;
      float depth = formed.x*sy+formed.y*cy;
      float y = formed.z*cx-depth*sx;
      float perspective = 1.0/(1.7-depth*.5);
      gl_Position = vec4(x*perspective*5.9*z*aspect.x,y*perspective*5.9*z*aspect.y-.09,0.,1.);
      gl_PointSize = (1.75+seed*.55)*pixelRatio;
      glow = clamp((.44+.48*p.z)*gain,0.0,1.0);
      pointVisible = 1.0-letterPoint*lettersVisible;
      threadUV = vec2(p.x + p.y*.12, -p.z + p.y*.07)*2.2 + .5;
    }`;
  const fragmentSource = `
    precision mediump float;
    uniform sampler2D oldSett, newSett;
    uniform float settMix, weave, visibility;
    varying mediump float glow, pointVisible;
    varying mediump vec2 threadUV;
    void main() {
      vec3 scan = mix(vec3(.37,.43,.94),vec3(1.,.77,.92),glow);
      vec2 uv = fract(threadUV);
      vec3 fibre = mix(texture2D(oldSett,uv).rgb,texture2D(newSett,uv).rgb,settMix);
      vec3 dyed = vec3(.09,.08,.15) + fibre*1.65;
      float yarnLight = max(fibre.r,max(fibre.g,fibre.b));
      float opacity = (.095+glow*.12)*mix(1.0,.40+3.0*yarnLight,weave);
      float pointEdge = 1.0-smoothstep(.22,.51,length(gl_PointCoord-.5));
      gl_FragColor = vec4(mix(scan,dyed,weave),opacity*pointEdge*visibility*pointVisible);
    }`;

  function compileShader(type,source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program,compileShader(gl.VERTEX_SHADER,vertexSource));
  gl.attachShader(program,compileShader(gl.FRAGMENT_SHADER,fragmentSource));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const position = gl.getAttribLocation(program,'p');
  const letterPoint = gl.getAttribLocation(program,'letterPoint');
  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(letterPoint);
  const locations = Object.fromEntries(
    ['ry','rx','z','assembly','gain','pixelRatio','aspect','weave','oldSett','newSett','settMix','visibility','lettersVisible']
      .map(name=>[name,gl.getUniformLocation(program,name)])
  );
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);

  const clothTextures = [0,1].map(unit=>{
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return texture;
  });
  const textureFadeMs = 680;
  let clothUnit = 0, uploadedCloth = -1, clothChangedAt = -Infinity, weaveAmount = 0;
  let manifest = null, requested = -1, serial = 0, current = null, previous = null, previousFrame = 0;
  let printPainted=false;

  function smoothProgress(value) {
    const progress = Math.min(1,Math.max(0,value));
    return progress*progress*(3-2*progress);
  }

  function uploadCloth(unit) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,clothTextures[unit]);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,clothTile);
  }

  function updateWeave(now,elapsed) {
    if(uploadedCloth===-1) {
      uploadCloth(0);
      uploadCloth(1);
      uploadedCloth=clothRevision;
    } else if(clothRevision!==uploadedCloth&&(reduceCloudMotion.matches||now-clothChangedAt>=textureFadeMs)) {
      clothUnit=1-clothUnit;
      uploadCloth(clothUnit);
      uploadedCloth=clothRevision;
      clothChangedAt=now;
    }
    const target=events.length?.94:0;
    weaveAmount=reduceCloudMotion.matches?target:weaveAmount+(target-weaveAmount)*(1-Math.exp(-elapsed/420));
    gl.uniform1i(locations.oldSett,1-clothUnit);
    gl.uniform1i(locations.newSett,clothUnit);
    gl.uniform1f(locations.settMix,reduceCloudMotion.matches?1:smoothProgress((now-clothChangedAt)/textureFadeMs));
    gl.uniform1f(locations.weave,weaveAmount);
  }

  // Use the same camera as the scan. Letters travel with their original LiDAR coordinates.
  function pointProjector(w,h) {
    const cy=Math.cos(rotationY),sy=Math.sin(rotationY);
    const cx=Math.cos(rotationX),sx=Math.sin(rotationX);
    const scale=5.9*Math.min(1.35,zoom);
    const sw=Math.min(1,h/w)*scale*w*.5;
    const sh=Math.min(1,w/h)*scale*h*.5;
    return (data,index)=>{
      const x=data[index*3],y=data[index*3+1],z=data[index*3+2];
      const depth=x*sy+y*cy;
      const perspective=1/(1.7-depth*.5);
      return {x:w*.5+(x*cy-y*sy)*perspective*sw,y:h*.545-(z*cx-depth*sx)*perspective*sh};
    };
  }

  function selectLetters(scan,project,w,h,visibleCount) {
    const mask=new Uint8Array(scan.count);
    const markX=w*(.43+.16*bookPrint.x);
    const markY=h*(.38+.27*bookPrint.y);
    const radius=Math.min(112,w*.18,h*.22);
    const candidates=[];
    for(let index=0;index<visibleCount;index+=23){
      const {x,y}=project(scan.data,index);
      const distance=Math.hypot(x-markX,y-markY);
      if(x>w*.25&&x<w*.78&&y>h*.14&&y<h*.83)candidates.push({x,y,index,distance});
    }
    candidates.sort((a,b)=>a.distance-b.distance);
    const used=[];
    const extent=Math.max(radius,(candidates[0]?.distance||0)+radius*.58);
    for(const point of candidates){
      if(point.distance>extent)break;
      if(used.some(other=>Math.hypot(point.x-other.x,point.y-other.y)<18))continue;
      used.push(point);
      if(used.length===17)break;
    }
    const wordLimit=Math.min(w<650?1:3,bookPrint.words.length,Math.floor(used.length/3));
    const wordAnchors=[];
    scan.letters=used.map(({index,y},i)=>{
      mask[index]=1;
      const word=wordAnchors.length<wordLimit&&wordAnchors.every(bottom=>Math.abs(bottom-y)>=21);
      if(word)wordAnchors.push(y);
      return {index,word,text:word?bookPrint.words[wordAnchors.length-1]:bookPrint.letters[i%bookPrint.letters.length]};
    });
    scan.print=bookPrint;
    scan.printWidth=w;
    scan.printCount=visibleCount;
    scan.printedAt=performance.now();
    gl.bindBuffer(gl.ARRAY_BUFFER,scan.letterMask);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,mask);
  }

  function paintLetters(scan,project,opacity) {
    print.textAlign='center';
    print.textBaseline='middle';
    print.shadowColor='#07040e';
    print.shadowBlur=8;
    for(const letter of scan.letters){
      const point=project(scan.data,letter.index);
      print.font=(letter.word?'16px':'12px')+' "Special Elite",monospace';
      print.globalAlpha=opacity*(letter.word?.97:.66);
      print.fillStyle=letter.word?'#f5e6ef':bookPrint.colour;
      print.fillText(letter.text,point.x,point.y);
    }
    print.globalAlpha=1;
  }

  function deleteScan(scan) {
    gl.deleteBuffer(scan.buffer);
    gl.deleteBuffer(scan.letterMask);
  }

  fetch('detailed-clouds-manifest.json')
    .then(response=>{
      if(!response.ok)throw Error('Manifest unavailable');
      return response.json();
    })
    .then(data=>manifest=data)
    .catch(()=>{$('cloudStatus').textContent='Detailed cloud unavailable · showing standard sample'});

  async function loadDetail(index) {
    requested=index;
    const ticket=++serial;
    if(current?.index===index)return;
    $('cloudStatus').textContent=names[index]+' · loading detailed sample…';
    try {
      const response=await fetch(manifest[index].file);
      if(!response.ok)throw Error('Scan unavailable');
      const data=new Float32Array(await response.arrayBuffer());
      if(ticket!==serial)return;

      const buffer=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      const letterMask=gl.createBuffer();
      const count=data.length/3;
      gl.bindBuffer(gl.ARRAY_BUFFER,letterMask);
      gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(count),gl.DYNAMIC_DRAW);
      if(previous)deleteScan(previous);
      previous=current;
      current={index,buffer,count,data,letterMask,loadedAt:performance.now()};
      $('cloudStatus').textContent=names[index]+' · '+current.count.toLocaleString()+' sampled / '+Number(manifest[index].total).toLocaleString()+' original points';
      cloud.style.opacity='0';
      document.body.classList.add('detail-active');
      window.dispatchEvent(new CustomEvent('scan-loaded',{detail:index}));
    } catch {
      if(ticket!==serial)return;
      if(current)deleteScan(current);
      if(previous)deleteScan(previous);
      current=previous=null;
      $('cloudStatus').textContent='Detailed cloud unavailable · showing standard sample';
      cloud.style.opacity='1';
    }
  }

  function drawScan(scan,density,assembly,visibility,lettersVisible=0) {
    gl.bindBuffer(gl.ARRAY_BUFFER,scan.buffer);
    gl.vertexAttribPointer(position,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,scan.letterMask);
    gl.vertexAttribPointer(letterPoint,1,gl.UNSIGNED_BYTE,false,0,0);
    gl.uniform1f(locations.assembly,assembly);
    gl.uniform1f(locations.visibility,visibility);
    gl.uniform1f(locations.lettersVisible,lettersVisible);
    gl.drawArrays(gl.POINTS,0,Math.floor(scan.count*density));
  }

  function detailFrame(now) {
    requestAnimationFrame(detailFrame);
    const elapsed=Math.max(0,now-previousFrame);
    previousFrame=now;
    const w=detailCanvas.clientWidth,h=detailCanvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(1.6,devicePixelRatio||1);
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(detailCanvas.width!==width||detailCanvas.height!==height) {
      detailCanvas.width=width;
      detailCanvas.height=height;
    }
    if(printCanvas.width!==width||printCanvas.height!==height){
      printCanvas.width=width;
      printCanvas.height=height;
    }
    if(printPainted){
      print.clearRect(0,0,w,h);
      printPainted=false;
    }
    gl.viewport(0,0,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const index=Number($('cloudSelect').value);
    if(manifest&&index!==requested)loadDetail(index);
    if(!current)return;

    gl.useProgram(program);
    updateWeave(now,elapsed);
    gl.uniform1f(locations.gain,Number($('glow').value)/100);
    gl.uniform1f(locations.ry,rotationY);
    gl.uniform1f(locations.rx,rotationX);
    gl.uniform1f(locations.z,Math.min(1.35,zoom));
    gl.uniform1f(locations.pixelRatio,ratio);
    gl.uniform2f(locations.aspect,Math.min(1,h/w),Math.min(1,w/h));

    const density=Number($('density').value)/100;
    const assembly=reduceCloudMotion.matches?1:smoothProgress((now-current.loadedAt)/scanAssemblyMs);
    const arrival=reduceCloudMotion.matches?1:smoothProgress((now-current.loadedAt)/(scanAssemblyMs*.66));
    if(previous) {
      if(arrival<1)drawScan(previous,density,1,1-arrival);
      else {
        deleteScan(previous);
        previous=null;
      }
    }
    let lettersVisible=0;
    if(bookPrint?.zone===current.index&&bookPrint.letters.length&&assembly>=.99){
      const project=pointProjector(w,h);
      const visibleCount=Math.floor(current.count*density);
      if(current.print!==bookPrint||current.printWidth!==w||current.printCount!==visibleCount){
        selectLetters(current,project,w,h,visibleCount);
      }
      lettersVisible=reduceCloudMotion.matches?1:smoothProgress((now-current.printedAt)/850);
      print.setTransform(ratio,0,0,ratio,0,0);
      paintLetters(current,project,lettersVisible);
      printPainted=true;
    }
    drawScan(current,density,assembly,arrival,lettersVisible);
  }
  requestAnimationFrame(detailFrame);
}
