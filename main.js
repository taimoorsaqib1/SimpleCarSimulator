// Simple 2D car simulator
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize(){
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// Car state
const car = {
  x: 0, y: 0,
  angle: 0, // radians
  speed: 0,
  length: 60,
  width: 30,
  maxSpeed: 3.0, // increased top speed per user request
  accel: 0.12,   // gentler acceleration
  brake: 0.25,   // gentler braking
  steerAngle: 0,
  maxSteer: Math.PI/6,
  friction: 0.03, // slightly higher friction for quicker slow-down
};

// Controls
const keys = { ArrowUp:false, ArrowDown:false, ArrowLeft:false, ArrowRight:false, KeyW:false, KeyS:false, KeyA:false, KeyD:false };
window.addEventListener('keydown', e=>{ if(keys[e.code]!==undefined) keys[e.code]=true; if(e.code==='KeyR') reset(); });
window.addEventListener('keyup', e=>{ if(keys[e.code]!==undefined) keys[e.code]=false; });
// start audio on first user interaction
let audioStarted = false;
function playBeep(){
  if(!audioCtx) return;
  const t = audioCtx.currentTime;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(900, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(t); o.stop(t + 0.23);
}

function initAudioOnInteraction(){
  function start(){
    if(audioStarted) return;
    audioStarted = true;
    ensureAudio();
    if(audioCtx){
      // Resume if suspended (required in many browsers)
      if(audioCtx.state === 'suspended'){
        audioCtx.resume().then(()=>{
          if(engineGain) engineGain.gain.setValueAtTime(0.02, audioCtx.currentTime);
          playBeep();
        }).catch(()=>{ /* ignore */ });
      } else {
        if(engineGain) engineGain.gain.setValueAtTime(0.02, audioCtx.currentTime);
        playBeep();
      }
    }
    window.removeEventListener('keydown', start);
    window.removeEventListener('pointerdown', start);
  }
  window.addEventListener('keydown', start, {passive:true});
  window.addEventListener('pointerdown', start, {passive:true});
}
initAudioOnInteraction();

// Track (simple grid + obstacles)
const track = { gridSize: 200 };
// obstacles will be generated randomly each run
let obstacles = [];

function randomRange(a,b){ return a + Math.random()*(b-a); }

function generateObstacles(count = 12){
  obstacles = [];
  const spawnRadius = 200; // keep area around origin clear
  for(let i=0;i<count;i++){
    // place randomly but outside spawnRadius
    let x,y;
    do{
      x = Math.floor(randomRange(-1400, 1400));
      y = Math.floor(randomRange(-1400, 1400));
    } while(Math.hypot(x, y) < spawnRadius + 100);

    const w = Math.floor(randomRange(40, 360));
    const h = Math.floor(randomRange(30, 300));
    const moving = Math.random() < 0.28; // ~28% move a little
    const o = { x, y, w, h };
    if(moving){
      // small axis movement
      o.moving = { ax: Math.random()>0.5? randomRange(0.4,1.5):0, ay: Math.random()>0.5? randomRange(0.4,1.5):0, phase: Math.random() };
      o.ox = o.x; o.oy = o.y;
    }
    obstacles.push(o);
  }
}

// Camera
const cam = { x:0, y:0, shake:0 };
// Explosion/particles state
let particles = [];
let exploding = false;
let explodeTimer = 0;
// Audio
let audioCtx = null;
let engineGain = null;
let engineOsc = null;
let engineOsc2 = null;

function ensureAudio(){
  if(audioCtx) return;
  try{
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }catch(e){ console.warn('WebAudio not supported'); return; }

  // engine: oscillator + low noise for rumble
  engineGain = audioCtx.createGain(); engineGain.gain.value = 0; engineGain.connect(audioCtx.destination);
  engineOsc = audioCtx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 80;
  const oscGain = audioCtx.createGain(); oscGain.gain.value = 0.02; engineOsc.connect(oscGain); oscGain.connect(engineGain);

  // secondary oscillator for low rumble
  engineOsc2 = audioCtx.createOscillator(); engineOsc2.type = 'triangle'; engineOsc2.frequency.value = 40;
  const osc2Gain = audioCtx.createGain(); osc2Gain.gain.value = 0.03; engineOsc2.connect(osc2Gain); osc2Gain.connect(engineGain);

  engineOsc.start(); engineOsc2.start();
}

function updateEngineSound(){
  if(!audioCtx) return;
  // set gain/pitch based on speed
  const speedNorm = Math.min(1, Math.abs(car.speed) / car.maxSpeed);
  const targetGain = 0.02 + speedNorm*0.14;
  engineGain.gain.linearRampToValueAtTime(targetGain, audioCtx.currentTime + 0.05);
  engineOsc.frequency.linearRampToValueAtTime(60 + speedNorm*260, audioCtx.currentTime + 0.05);
  if(engineOsc2) engineOsc2.frequency.linearRampToValueAtTime(30 + speedNorm*80, audioCtx.currentTime + 0.05);
}

function playExplosionSound(){
  if(!audioCtx) return;
  const t0 = audioCtx.currentTime;
  const bufferSize = Math.floor(audioCtx.sampleRate * 0.35);
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for(let i=0;i<bufferSize;i++) data[i] = (Math.random()*2-1) * (1 - i/bufferSize) * 1.2;
  const src = audioCtx.createBufferSource(); src.buffer = buffer;
  const g = audioCtx.createGain(); g.gain.setValueAtTime(0.9, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.6);
  // randomize playbackRate slightly for variety
  src.playbackRate.value = 1.3 + Math.random()*0.7;
  src.connect(g); g.connect(audioCtx.destination);
  src.start(t0);
}

function reset(){
  car.x = 0; car.y = 0; car.angle = 0; car.speed = 0;
  generateObstacles();
}

// initial obstacles
generateObstacles();

function update(){
  // animate moving obstacles slightly
  const t = performance.now() * 0.001;
  for(const o of obstacles){
    if(o.moving){
      o.x = o.ox + Math.sin(t*o.moving.ay + o.moving.phase) * 40 * (o.moving.ay || 0);
      o.y = o.oy + Math.sin(t*o.moving.ax + o.moving.phase) * 40 * (o.moving.ax || 0);
    }
  }

  // Input
  const forward = keys.KeyW || keys.ArrowUp;
  const backward = keys.KeyS || keys.ArrowDown;
  const left = keys.KeyA || keys.ArrowLeft;
  const right = keys.KeyD || keys.ArrowRight;

  if(forward){ car.speed += car.accel; }
  if(backward){ car.speed -= car.brake; }

  // clamp speed
  if(car.speed > car.maxSpeed) car.speed = car.maxSpeed;
  if(car.speed < -car.maxSpeed/2) car.speed = -car.maxSpeed/2;

  // friction
  if(!forward && !backward){
    if(car.speed>0) car.speed = Math.max(0, car.speed - car.friction);
    if(car.speed<0) car.speed = Math.min(0, car.speed + car.friction);
  }

  // steering scales with speed
  const steerInput = (left? -1:0) + (right? 1:0);
  car.steerAngle = steerInput * car.maxSteer * Math.min(1, Math.abs(car.speed)/car.maxSpeed);

  // simple bicycle model: update orientation based on steering and speed
  const turningRadius = 1; // small simplification
  car.angle += (car.speed / car.length) * Math.tan(car.steerAngle);

  // position update
  car.x += Math.cos(car.angle) * car.speed * 2; // scale speed -> pixels
  car.y += Math.sin(car.angle) * car.speed * 2;

  // collisions with obstacles (AABB)
  for(const o of obstacles){
    if(!exploding && car.x > o.x && car.x < o.x + o.w && car.y > o.y && car.y < o.y + o.h){
      // trigger explosion: spawn particles and start timer
      triggerExplosion();
    }
  }

  // camera follow
  cam.x += (car.x - cam.x) * 0.12;
  cam.y += (car.y - cam.y) * 0.12;
  cam.shake *= 0.9;
}

function triggerExplosion(){
  exploding = true; explodeTimer = 0; cam.shake = 18; particles = [];
  // spawn particles at car position
  for(let i=0;i<60;i++){
    const a = Math.random()*Math.PI*2;
    const s = 2 + Math.random()*6;
    particles.push({ x: car.x, y: car.y, vx: Math.cos(a)*s, vy: Math.sin(a)*s, life: 60 + Math.random()*30, color: (Math.random()>0.5? '#ffb347' : '#ff4d4d') });
  }
  // stop the car immediately
  car.speed = 0;
  // play explosion sound
  ensureAudio(); playExplosionSound();
}

function updateParticles(){
  for(const p of particles){
    p.x += p.vx; p.y += p.vy; p.vx *= 0.98; p.vy *= 0.98; p.vy += 0.08; p.life -= 1;
  }
  // remove dead
  particles = particles.filter(p=>p.life>0);
}

function drawGrid(){
  const size = track.gridSize;
  ctx.strokeStyle = '#2f2f2f'; ctx.lineWidth = 1;
  // find range
  const startX = Math.floor((cam.x - canvas.width/2)/size)*size;
  const endX = Math.floor((cam.x + canvas.width/2)/size)*size;
  const startY = Math.floor((cam.y - canvas.height/2)/size)*size;
  const endY = Math.floor((cam.y + canvas.height/2)/size)*size;
  for(let x=startX;x<=endX;x+=size){
    const sx = x - cam.x + canvas.width/2;
    ctx.beginPath(); ctx.moveTo(sx,0); ctx.lineTo(sx,canvas.height); ctx.stroke();
  }
  for(let y=startY;y<=endY;y+=size){
    const sy = y - cam.y + canvas.height/2;
    ctx.beginPath(); ctx.moveTo(0,sy); ctx.lineTo(canvas.width,sy); ctx.stroke();
  }
}

function drawObstacles(){
  ctx.fillStyle = '#6b2e2e';
  for(const o of obstacles){
    const sx = o.x - cam.x + canvas.width/2;
    const sy = o.y - cam.y + canvas.height/2;
    ctx.fillRect(sx, sy, o.w, o.h);
  }
}

function drawCar(){
  if(exploding) return; // hide car while exploding
  const cx = canvas.width/2;
  const cy = canvas.height/2;
  ctx.save();
  const shakeX = (Math.random()-0.5)*cam.shake;
  const shakeY = (Math.random()-0.5)*cam.shake;
  ctx.translate(cx + shakeX, cy + shakeY);
  ctx.rotate(car.angle);
  // car body
  ctx.fillStyle = '#ff4d4d';
  ctx.fillRect(-car.length/2, -car.width/2, car.length, car.width);
  // wheels
  ctx.fillStyle = '#111';
  const wheelW = 10, wheelH = 18;
  ctx.fillRect(-car.length/2 + 6, -car.width/2 - 4, wheelH, wheelW);
  ctx.fillRect(-car.length/2 + 6, car.width/2 - 6, wheelH, wheelW);
  ctx.fillRect(car.length/2 - 24, -car.width/2 - 4, wheelH, wheelW);
  ctx.fillRect(car.length/2 - 24, car.width/2 - 6, wheelH, wheelW);
  ctx.restore();
}

function drawHUD(){
  document.getElementById('speed').textContent = 'Speed: ' + Math.round(Math.abs(car.speed*10)) + ' px/s';
}

function loop(){
  update();
  updateEngineSound();
  if(exploding){
    explodeTimer += 1;
    updateParticles();
    if(explodeTimer > 90 && particles.length === 0){
      // done exploding, reset game
      exploding = false; explodeTimer = 0; particles = [];
      reset();
    }
  }
  // clear
  ctx.clearRect(0,0,canvas.width, canvas.height);
  // background gradient
  const g = ctx.createLinearGradient(0,0,0,canvas.height);
  g.addColorStop(0,'#4a4a4a'); g.addColorStop(1,'#2a2a2a');
  ctx.fillStyle = g; ctx.fillRect(0,0,canvas.width,canvas.height);

  drawGrid();
  drawObstacles();
  
  // draw particles (convert world -> screen coords)
  if(particles.length){
    for(const p of particles){
      const sx = p.x - cam.x + canvas.width/2;
      const sy = p.y - cam.y + canvas.height/2;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(1, p.life/10), 0, Math.PI*2); ctx.fill();
    }
  }
  drawCar();
  drawHUD();

  requestAnimationFrame(loop);
}

loop();

// Print helpful note
console.log('Car simulator ready — open index.html in a browser and use W/A/S/D or arrow keys. Press R to reset.');
