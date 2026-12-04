const dreamCss=document.createElement('link');dreamCss.rel='stylesheet';dreamCss.href='dreamscape.css';document.head.append(dreamCss);
// A shared, screen-sized particle field continues across the site's pages.
const dreamCanvas=document.createElement('canvas');dreamCanvas.id='dreamField';dreamCanvas.setAttribute('aria-hidden','true');document.body.prepend(dreamCanvas);const dreamCtx=dreamCanvas.getContext('2d');
const dust=Array.from({length:900},(_,i)=>({x:Math.random(),y:Math.random(),depth:.3+Math.random(),phase:Math.random()*7,size:Math.random()*1.3+.3}));
function dreamFrame(ms){const w=innerWidth,h=innerHeight;if(dreamCanvas.width!==w||dreamCanvas.height!==h){dreamCanvas.width=w;dreamCanvas.height=h}dreamCtx.clearRect(0,0,w,h);let t=ms*.00012;for(const p of dust){let x=((p.x+t*p.depth*.15)%1)*w,y=((p.y+.018*Math.sin(t*4+p.phase))%1)*h;let a=.13+.26*(.5+.5*Math.sin(t*5+p.phase));dreamCtx.fillStyle=`rgba(218,185,226,${a})`;dreamCtx.fillRect(x,y,p.size,p.size)}dreamCtx.lineWidth=.6;for(let k=0;k<17;k++){dreamCtx.beginPath();for(let i=0;i<=50;i++){let x=w*i/50,y=h*(.50+(k-8)*.009)+Math.sin(i*.18+t*3+k*.23)*h*.06;if(!i)dreamCtx.moveTo(x,y);else dreamCtx.lineTo(x,y)}dreamCtx.strokeStyle=`rgba(200,157,203,${.028+(k%4)*.006})`;dreamCtx.stroke()}requestAnimationFrame(dreamFrame)}requestAnimationFrame(dreamFrame);
// The stylus is an interactive replay control: the scan follows actual recorded events.
const scoreCard=document.querySelector('.score-card');const gram=document.createElement('div');gram.className='gramophone';gram.innerHTML='<button class="record-button" aria-label="Play or stop the woven score"><span class="record-disc"><span class="record-label">THE LIBRARY<br><small>WOVEN RECORD</small></span></span><span class="record-arm"></span></button><div class="record-copy"><span>THE ARCHIVE AS A RECORD</span><strong>Place the needle<br><em>on a memory.</em></strong><p>Play the threads of your encounter.</p><small>Interpretive graphic score · replay</small></div>';scoreCard.prepend(gram);
const disc=gram.querySelector('button');disc.setAttribute('aria-pressed','false');disc.addEventListener('click',()=>document.querySelector('.score-bottom .button.line').click());
const playButton=document.querySelector('.score-bottom .button.line');
new MutationObserver(()=>{
 const playing=playButton.textContent==='Stop playback';
 gram.classList.toggle('is-playing',playing);
 disc.setAttribute('aria-pressed',String(playing));
}).observe(playButton,{childList:true,subtree:true,characterData:true});
