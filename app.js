// app.js — Haunted Glitching Website (client-side)
// Open console (F12) for "ghost log".

/*  Features:
    - Lamp button toggles a "lamp" state.
    - After interactions, glitching starts (CSS + canvas noise).
    - Persistent curse state in localStorage: "curseLevel".
    - console messages ("whispers") that escalate.
    - Mirror (getUserMedia) with ghost overlays.
    - WebAudio synthesized crackle and subtle heart-like bass when curse grows.
*/

// ---- Utilities ----
const $ = (sel) => document.querySelector(sel);
const setClass = (cls, on) => document.documentElement.classList.toggle(cls, on);

const C = {
  cursesKey: 'haunted:curseState',
  maxCurse: 6
};

// load state
function loadState(){
  try{
    const raw = localStorage.getItem(C.cursesKey);
    if(!raw) return {level:0, last: null};
    return JSON.parse(raw);
  }catch(e){
    return {level:0,last:null};
  }
}
function saveState(s){
  localStorage.setItem(C.cursesKey, JSON.stringify(s));
}
let state = loadState();

// ---- DOM ----
const lampBtn = $('#lampBtn');
const mirrorBtn = $('#mirrorBtn');
const title = $('#title');
const subtitle = $('#subtitle');
const codeBlock = $('#codeBlock');
const main = $('#main');
const canvas = $('#spookCanvas');

let isLampOn = true;
let glitching = false;

// Helpful ghost messages
const whispers = [
  "Do you remember when we commented that line?",
  "the commit never merged.",
  "404: name not found",
  "we left a loop running",
  "it hears you",
  "it remembers your name",
  "run npm run haunt",
  "this is not a test",
  "do not push",
  "—last entry corrupted—"
];

function ghostConsole(msg){
  console.log('%c'+msg, 'color: #69f; font-weight:700; text-shadow:0 0 6px #9fe3ff');
}

// write to visible code block with subtle corruption
function appendCodeLine(line){
  codeBlock.textContent = codeBlock.textContent + '\n' + corruptText(line);
  codeBlock.scrollTop = codeBlock.scrollHeight;
}

function corruptText(s){
  // Introduce occasional char swaps / zero-width spaces
  if(Math.random() < 0.25){
    const i = Math.floor(Math.random() * s.length);
    const j = Math.floor(Math.random() * s.length);
    let arr = s.split('');
    [arr[i], arr[j]] = [arr[j], arr[i]];
    s = arr.join('');
  }
  if(Math.random() < 0.15){
    s = s.replace(/ /g, ' \u200B'); // zero-width
  }
  return s;
}

// ---- WebAudio (crackle / bass) ----
let audioCtx, noiseNode, gainNode, bassOsc;
function initAudio(){
  if(audioCtx) return;
  try{
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    gainNode = audioCtx.createGain();
    gainNode.gain.value = 0.0;
    gainNode.connect(audioCtx.destination);

    // noise buffer for crackles
    const bufferSize = audioCtx.sampleRate * 1.0;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for(let i=0;i<bufferSize;i++){
      data[i] = (Math.random()*2-1) * 0.4;
    }
    noiseNode = audioCtx.createBufferSource();
    noiseNode.buffer = buffer;
    noiseNode.loop = true;

    const noiseGain = audioCtx.createGain();
    noiseGain.gain.value = 0.0;
    noiseNode.connect(noiseGain);
    noiseGain.connect(gainNode);

    noiseNode.start();

    // bass oscillator subtle
    bassOsc = audioCtx.createOscillator();
    bassOsc.type = 'sine';
    bassOsc.frequency.value = 40;
    const bassGain = audioCtx.createGain();
    bassGain.gain.value = 0.0;
    bassOsc.connect(bassGain);
    bassGain.connect(gainNode);
    bassOsc.start();

    // store nodes knobs
    initAudio.nodes = {noiseGain, bassGain};
  }catch(e){
    console.warn("Audio init failed:", e);
  }
}
function setAudioIntensity(level){
  if(!initAudio.nodes) return;
  const {noiseGain, bassGain} = initAudio.nodes;
  // map level [0..C.maxCurse] to gains
  const g = Math.min(1, level / (C.maxCurse - 1));
  noiseGain.gain.linearRampToValueAtTime(0.06 * g, audioCtx.currentTime + 0.2);
  bassGain.gain.linearRampToValueAtTime(0.02 * g, audioCtx.currentTime + 0.2);
  gainNode.gain.linearRampToValueAtTime(Math.min(0.06, 0.03 * g + 0.01), audioCtx.currentTime + 0.2);
}

// ---- Canvas effects ----
const ctx = canvas.getContext('2d');
function resizeCanvas(){
  canvas.width = innerWidth;
  canvas.height = innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

let noiseAnim = 0;
function drawNoise(level){
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0,0,w,h);
  const density = 0.0025 + level * 0.0015;
  const nPoints = Math.floor(w*h*density);
  ctx.globalCompositeOperation = 'lighter';
  for(let i=0;i<nPoints;i++){
    const x = Math.random()*w, y=Math.random()*h;
    const a = Math.random()*0.8*level;
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.fillRect(x, y, 1, 1);
  }
  // occasional scanline
  if(Math.random() < 0.2 * level){
    ctx.fillStyle = `rgba(255,255,255,${0.01*level})`;
    const y = Math.random() * h;
    ctx.fillRect(0,y,w,1+Math.random()*2);
  }
}

// run frame loop when glitching
let rafId = null;
function startGlitchLoop(){
  if(rafId) return;
  glitching = true;
  setClass('glitching', true);
  function frame(){
    noiseAnim += 0.02;
    const lvl = Math.min(1, state.level / C.maxCurse);
    drawNoise(state.level);
    document.documentElement.style.setProperty('--glitch-offset', Math.floor(Math.sin(Date.now()/120 + state.level)*5*state.level));
    // add scan overlay occasionally
    if(Math.random() < 0.02 * (state.level+1)){
      const overlay = document.createElement('div'); overlay.className='glitch-scan';
      document.body.appendChild(overlay);
      setTimeout(()=>overlay.remove(), 700 + Math.random()*2000);
    }
    rafId = requestAnimationFrame(frame);
  }
  frame();
}
function stopGlitchLoop(){
  glitching = false;
  setClass('glitching', false);
  if(rafId) cancelAnimationFrame(rafId);
  rafId = null;
}

// ---- Speech (whispers) ----
function whisperLine(text){
  // visible + console
  appendCodeLine('[whisper] ' + text);
  ghostConsole('[whisper] ' + text);

  // speak softly if allowed
  if('speechSynthesis' in window){
    const u = new SpeechSynthesisUtterance(text);
    u.volume = 0.02 + (state.level / C.maxCurse)*0.25;
    u.rate = 0.85 - Math.random()*0.2;
    u.pitch = 0.3 + Math.random()*0.5;
    // try a whispery voice
    speechSynthesis.speak(u);
  }
}

// escalate curse
function escalateCurse(by=1){
  state.level = Math.min(C.maxCurse, state.level + by);
  state.last = Date.now();
  saveState(state);
  appendCodeLine(`// curse level => ${state.level}`);
  ghostConsole(`curse level ${state.level}`);
  try{ initAudio(); setAudioIntensity(state.level); }catch(e){}
  if(state.level >= 2) startGlitchLoop();
  if(state.level >= C.maxCurse){
    // fully cursed effect
    setClass('lamp-off', true);
    setClass('lamp-flicker', true);
    for(let i=0;i<6;i++){
      setTimeout(()=>whisperLine(whispers[Math.floor(Math.random()*whispers.length)]), i*700);
    }
    appendCodeLine('// SYSTEM: FULL CORRUPTION');
  }else{
    whisperLine(whispers[Math.floor(Math.random()*whispers.length)]);
  }
}

// ---- Interactions ----
lampBtn.addEventListener('click', () => {
  isLampOn = !isLampOn;
  if(!isLampOn) {
    setClass('lamp-off', true);
    appendCodeLine('// lamp turned off');
    // small chance the lamp triggers curse escalation
    if(Math.random() < 0.45){
      escalateCurse(1);
    }
  }else{
    setClass('lamp-off', false);
    appendCodeLine('// lamp turned on');
  }
});

document.addEventListener('keydown', (e) => {
  // pressing any key nudges the curse
  if(e.key === 'g' && e.ctrlKey){
    // secret: reset
    state = {level:0,last:null};
    saveState(state);
    appendCodeLine('// curse reset');
    stopGlitchLoop();
    setClass('lamp-off', false);
    setClass('lamp-flicker', false);
    if(audioCtx) setAudioIntensity(0);
    return;
  }
  escalateCurse( Math.random() < 0.3 ? 0 : 1 );
});

main.addEventListener('mousemove', throttle((ev)=>{
  // small chance to add whispers when moving
  if(Math.random() < 0.002 + state.level*0.003){
    whisperLine(whispers[Math.floor(Math.random()*whispers.length)]);
  }
}, 120));

// throttle util
function throttle(fn, wait=100){ let last=0; return (...a)=>{ const t=Date.now(); if(t-last>wait){ last=t; fn(...a); } }}

// ----- Initialization: read state and adjust UI -----
(function boot(){
  appendCodeLine('// booting archive viewer');
  appendCodeLine(`// stored curse level: ${state.level}`);
  if(state.level > 0){
    // small intro
    appendCodeLine('// the archive remembers...');
    startGlitchLoop();
    try{ initAudio(); setAudioIntensity(state.level); }catch(e){}
  }else{
    appendCodeLine('// archive quiet');
  }

  // small timed escalation to show the site can "infect" itself
  setTimeout(()=>{ if(Math.random()<0.6) escalateCurse(1); }, 4200 + Math.random()*3000);

  // log to console (secret)
  ghostConsole('--- BEGIN GHOST LOG ---');
  ghostConsole('If you are curious: CTRL+G to reset the curse.');
  ghostConsole('Whispers are disabled? Try allowing audio & microphone.');
  ghostConsole('--- END GHOST LOG ---');

  // periodic subtle corruption (self-modifying behavior)
  setInterval(()=>{
    // randomly mutate the "subtitle" text to appear corrupted
    if(Math.random() < 0.12 + state.level*0.06){
      subtitle.textContent = corruptText(subtitle.textContent);
    }
    // occasionally bump up curse slowly
    if(Math.random() < 0.04 * (state.level+1)){
      escalateCurse(1);
    }
  }, 4500);
})();

// ---- Mirror (webcam) + ghost overlay ----
mirrorBtn.addEventListener('click', openMirror);

let mirrorModal, videoEl, overlayEl, streamRef;
function openMirror(){
  // create modal
  if(mirrorModal) return;
  mirrorModal = document.createElement('div'); mirrorModal.id='mirrorModal';
  const box = document.createElement('div'); box.className='mirrorBox';
  const close = document.createElement('button'); close.className='closeBtn btn'; close.textContent='Close';
  close.onclick = closeMirror;
  videoEl = document.createElement('video'); videoEl.autoplay = true; videoEl.playsInline = true;
  overlayEl = document.createElement('div'); overlayEl.className='ghostOverlay';

  box.appendChild(videoEl);
  box.appendChild(close);
  box.appendChild(overlayEl);
  mirrorModal.appendChild(box);
  document.body.appendChild(mirrorModal);

  // request camera
  navigator.mediaDevices.getUserMedia({video:{facingMode:'user'}, audio:false})
    .then(s => {
      streamRef = s;
      videoEl.srcObject = s;
      // start random ghost overlays
      startGhostOverlays();
    })
    .catch(err=>{
      appendCodeLine('// camera denied or not available');
      whisperLine("I can't see you... but I know you're there.");
      // still show modal with generated ghost noise
      generateFakeMirror();
    });
}

function closeMirror(){
  if(!mirrorModal) return;
  if(streamRef){
    streamRef.getTracks().forEach(t => t.stop());
    streamRef = null;
  }
  mirrorModal.remove();
  mirrorModal = null;
  if(audioCtx) setAudioIntensity(state.level);
}

function startGhostOverlays(){
  if(!overlayEl) return;
  function loop(){
    // random show ghost
    if(Math.random() < 0.15 + 0.05*state.level){
      overlayEl.style.opacity = 1;
      // create ghost image if provided
      showGhostImage(overlayEl);
      setTimeout(()=> overlayEl.style.opacity = 0, 300 + Math.random()*1000);
    }
    // whisper occasionally
    if(Math.random() < 0.12 + 0.04*state.level){
      whisperLine("Do not turn around.");
    }
    if(mirrorModal) setTimeout(loop, 800 + Math.random()*1200);
  }
  loop();
}

function showGhostImage(el){
  // try to load assets/ghost.png
  const url = 'assets/ghost.png';
  fetch(url, {method:'HEAD'}).then(res => {
    if(res.ok){
      el.style.backgroundImage = `url(${url})`;
      el.style.backgroundSize = 'cover';
      el.style.backgroundPosition = '50% 30%';
      el.style.opacity = 0.65 + Math.random()*0.25;
    }else{
      renderProceduralGhost(el);
    }
  }).catch(()=> renderProceduralGhost(el));
}

function renderProceduralGhost(el){
  // draw semi-random translucent blobs to feel like a ghost
  el.style.background = '';
  const s = 2 + Math.floor(Math.random()*4);
  const c = document.createElement('canvas');
  c.width = el.clientWidth || 800;
  c.height = el.clientHeight || 600;
  const g = c.getContext('2d');
  g.clearRect(0,0,c.width,c.height);
  for(let i=0;i<6;i++){
    g.beginPath();
    const rx = Math.random()*c.width, ry = Math.random()*c.height*0.7;
    const r = 100 + Math.random()*220;
    const grd = g.createRadialGradient(rx,ry,10,rx,ry,r);
    grd.addColorStop(0, `rgba(255,255,255,${0.08 + Math.random()*0.2})`);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0,0,c.width,c.height);
  }
  el.style.backgroundImage = `url(${c.toDataURL()})`;
  el.style.opacity = 0.35 + Math.random()*0.5;
}

// fallback fake mirror
function generateFakeMirror(){
  if(!mirrorModal) return;
  const placeholder = document.createElement('div');
  placeholder.style.width='100%'; placeholder.style.height='100%'; placeholder.style.display='flex';
  placeholder.style.alignItems='center'; placeholder.style.justifyContent='center';
  placeholder.style.color='rgba(255,255,255,0.6)';
  placeholder.textContent = '— mirror offline —';
  mirrorModal.querySelector('.mirrorBox').appendChild(placeholder);
  startGhostOverlays();
}

// ---- small "accident" crash sequence (dramatic) ----
function dramaticCrash(){
  appendCodeLine('// SYSTEM: unexpected termination');
  whisperLine("It remembers the crash");
  // flash screen
  const flash = document.createElement('div'); flash.style.position='fixed';
  flash.style.inset='0'; flash.style.background='white'; flash.style.opacity='0.0'; flash.style.zIndex=99999;
  document.body.appendChild(flash);
  flash.style.transition='opacity 0.08s';
  flash.style.opacity='0.85';
  setTimeout(()=>{ flash.style.opacity='0.0'; setTimeout(()=>flash.remove(),180); }, 120);
  // escalate heavily
  escalateCurse(2);
}

// --- small surprise: after some time, a "crash" may happen ---
setTimeout(()=>{ if(Math.random() < 0.25) dramaticCrash(); }, 20000 + Math.random()*30000);

// ---- Small helper: periodically print to console to feel alive ----
setInterval(()=>{
  if(Math.random() < 0.1 + 0.05*state.level){
    ghostConsole(whispers[Math.floor(Math.random()*whispers.length)]);
  }
}, 7000);

// optional ensure audio resumes on user gesture (some browsers block autoplay)
['click','keydown','mousemove','touchstart'].forEach(ev=>{
  document.addEventListener(ev, () => {
    if(audioCtx && audioCtx.state === 'suspended'){ audioCtx.resume(); }
  }, {passive:true});
});

// ---- ensure the canvas is visible (z-index behind UI) ----
canvas.style.position='fixed';
canvas.style.left='0'; canvas.style.top='0';
canvas.style.width='100%';
canvas.style.height='100%';
canvas.style.pointerEvents='none';
canvas.style.zIndex='1';
document.body.appendChild(canvas);

// Expose some debugging on window
window._hauntState = () => state;
window._escalate = (n=1) => escalateCurse(n);
window._whisper = (m) => whisperLine(m);
