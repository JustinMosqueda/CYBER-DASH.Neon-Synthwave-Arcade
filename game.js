// ==========================================
// AUDIO ENGINE (Web Audio API Synthesizer)
// ==========================================
const AudioEngine = {
    ctx: null,

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    },

    playJump() {
        if (!this.ctx) return;
        let osc = this.ctx.createOscillator();
        let gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(150, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, this.ctx.currentTime + 0.15);

        gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.15);
    },

    playCollect() {
        if (!this.ctx) return;
        let osc = this.ctx.createOscillator();
        let gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, this.ctx.currentTime); // D5
        osc.frequency.setValueAtTime(880, this.ctx.currentTime + 0.08); // A5

        gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.25);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.25);
    },

    playHit() {
        if (!this.ctx) return;
        let osc = this.ctx.createOscillator();
        let gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(60, this.ctx.currentTime + 0.3);

        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.3);
    },

    playLevelUp() {
        if (!this.ctx) return;
        let now = this.ctx.currentTime;
        [440, 554, 659, 880].forEach((f, i) => {
            let osc = this.ctx.createOscillator();
            let gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.type = 'square';
            osc.frequency.setValueAtTime(f, now + i * 0.08);
            gain.gain.setValueAtTime(0.05, now + i * 0.08);
            gain.gain.linearRampToValueAtTime(0.001, now + i * 0.08 + 0.15);
            osc.start(now + i * 0.08);
            osc.stop(now + i * 0.08 + 0.15);
        });
    }
};

// ==========================================
// GAME SETUP & STATE
// ==========================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const COLORS = {
    bg: '#0d0116',
    pink: '#ff007f',
    cyan: '#00f0ff',
    yellow: '#fffb00',
    purple: '#9d00ff',
    grid: '#25083a'
};

let state = {
    running: false,
    score: 0,
    highScore: localStorage.getItem('cyberdash_high') || 0,
    level: 1,
    distanceToNextLevel: 500,
    baseSpeed: 6,
    currentSpeed: 6,
    lives: 3,
    invulnerableTime: 0,
    screenShake: 0,
    gridOffset: 0
};

let player;
let obstacles = [];
let items = [];
let particles = [];

const keys = {
    ArrowUp: false,
    ArrowDown: false,
    w: false,
    s: false,
    W: false,
    S: false
};

let obstacleTimer = 0;
let itemTimer = 0;

// ==========================================
// ENTITY CLASSES
// ==========================================
class Player {
    constructor() {
        this.x = 100;
        this.baseY = canvas.height - 110;
        this.y = this.baseY;
        this.w = 35;
        this.h = 50;
        this.vy = 0;
        this.gravity = 0.7;
        this.jumpForce = -14;
        this.isGrounded = true;
        this.isDucking = false;
        this.trail = [];
    }

    update() {
        // Duck logic
        if (keys.ArrowDown || keys.s || keys.S) {
            if (!this.isDucking && this.isGrounded) {
                this.isDucking = true;
                this.h = 25;
                this.y = this.baseY + 25;
            } else if (!this.isGrounded) {
                this.vy += 1.5; // Fast-fall mechanism
            }
        } else if (this.isDucking) {
            this.isDucking = false;
            this.h = 50;
            this.y = this.baseY;
        }

        // Jump logic
        if ((keys.ArrowUp || keys.w || keys.W) && this.isGrounded && !this.isDucking) {
            this.vy = this.jumpForce;
            this.isGrounded = false;
            AudioEngine.playJump();
            createParticles(this.x + this.w/2, this.y + this.h, COLORS.cyan, 8);
        }

        // Apply Physics
        if (!this.isGrounded) {
            this.vy += this.gravity;
            this.y += this.vy;

            if (this.y >= this.baseY) {
                this.y = this.baseY;
                this.vy = 0;
                this.isGrounded = true;
            }
        }

        // Motion trail updates
        this.trail.push({ x: this.x, y: this.y, h: this.h });
        if (this.trail.length > 6) this.trail.shift();
    }

    draw() {
        this.trail.forEach((t, index) => {
            ctx.fillStyle = `rgba(0, 240, 255, ${index * 0.04})`;
            ctx.fillRect(t.x, t.y, this.w, t.h);
        });

        let fillStyle = COLORS.cyan;
        if (state.invulnerableTime > 0 && Math.floor(Date.now() / 50) % 2 === 0) {
            fillStyle = 'rgba(255, 255, 255, 0.2)';
        }

        ctx.fillStyle = fillStyle;
        ctx.shadowBlur = 15;
        ctx.shadowColor = COLORS.cyan;
        ctx.fillRect(this.x, this.y, this.w, this.h);
        
        ctx.fillStyle = COLORS.bg;
        ctx.fillRect(this.x + 5, this.y + 5, this.w - 10, 4);
        ctx.shadowBlur = 0;
    }
}

class Obstacle {
    constructor(type) {
        this.type = type; 
        this.x = canvas.width + 50;
        this.w = 30 + Math.random() * 20;
        
        if (type === 'low') {
            this.h = 35 + Math.random() * 25;
            this.y = canvas.height - 60 - this.h;
        } else {
            this.h = 50;
            this.y = canvas.height - 145;
        }
        this.markedForRemoval = false;
    }

    update() {
        this.x -= state.currentSpeed;
        if (this.x + this.w < 0) this.markedForRemoval = true;
    }

    draw() {
        ctx.fillStyle = COLORS.pink;
        ctx.shadowBlur = 15;
        ctx.shadowColor = COLORS.pink;
        ctx.fillRect(this.x, this.y, this.w, this.h);
        
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(this.x, this.y + 2, this.w, 3);
        ctx.shadowBlur = 0;
    }
}

class DataItem {
    constructor() {
        this.x = canvas.width + 50;
        this.y = canvas.height - 100 - (Math.random() * 80);
        this.size = 16;
        this.pulseTimer = 0;
        this.markedForRemoval = false;
    }

    update() {
        this.x -= state.currentSpeed;
        this.pulseTimer += 0.1;
        if (this.x + this.size < 0) this.markedForRemoval = true;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x + this.size/2, this.y + this.size/2);
        ctx.rotate(this.pulseTimer);
        ctx.fillStyle = COLORS.yellow;
        ctx.shadowBlur = 12;
        ctx.shadowColor = COLORS.yellow;
        ctx.fillRect(-this.size/2, -this.size/2, this.size, this.size);
        ctx.restore();
        ctx.shadowBlur = 0;
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = (Math.random() - 0.5) * 8;
        this.vy = (Math.random() - 0.5) * 8;
        this.alpha = 1;
        this.decay = 0.02 + Math.random() * 0.02;
        this.size = 2 + Math.random() * 4;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.alpha -= this.decay;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.restore();
    }
}

// ==========================================
// UTILITY FUNCTIONS
// ==========================================
function createParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function triggerScreenShake(magnitude) {
    state.screenShake = magnitude;
}

function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.w &&
           rect1.x + rect1.w > rect2.x &&
           rect1.y < rect2.y + rect2.h &&
           rect1.y + rect1.h > rect2.y;
}

// ==========================================
// RENDERING & INTERFACE
// ==========================================
function drawBackgroundGrid() {
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;

    state.gridOffset = (state.gridOffset - state.currentSpeed) % 40;

    ctx.fillStyle = '#110220';
    ctx.fillRect(0, canvas.height - 60, canvas.width, 60);

    ctx.strokeStyle = COLORS.purple;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height - 60);
    ctx.lineTo(canvas.width, canvas.height - 60);
    ctx.stroke();

    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    for (let y = canvas.height - 60; y < canvas.height; y += 15) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    for (let x = state.gridOffset; x < canvas.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, canvas.height - 60);
        ctx.lineTo(x - 50, canvas.height);
        ctx.stroke();
    }

    let gradient = ctx.createLinearGradient(0, 50, 0, 250);
    gradient.addColorStop(0, 'rgba(255, 0, 127, 0.15)');
    gradient.addColorStop(1, 'rgba(13, 1, 22, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height - 60, 140, Math.PI, 0);
    ctx.fill();
}

function drawHUD() {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE: ${String(state.score).padStart(6, '0')}`, 20, 35);

    ctx.fillStyle = COLORS.cyan;
    ctx.fillText(`LEVEL: ${state.level}`, 20, 60);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`SYSTEM INTEGRITY: `, canvas.width - 90, 35);
    
    for (let i = 0; i < 3; i++) {
        ctx.fillStyle = (i < state.lives) ? COLORS.pink : 'rgba(255, 255, 255, 0.1)';
        ctx.shadowBlur = (i < state.lives) ? 8 : 0;
        ctx.shadowColor = COLORS.pink;
        ctx.fillRect(canvas.width - 80 + (i * 20), 22, 12, 14);
    }
    ctx.shadowBlur = 0;
}

// ==========================================
// CORE ENGINE ENGINE ENGINE LOOPS
// ==========================================
function resetGame() {
    state.score = 0;
    state.level = 1;
    state.lives = 3;
    state.baseSpeed = 6;
    state.currentSpeed = 6;
    state.distanceToNextLevel = 500;
    state.invulnerableTime = 0;
    state.screenShake = 0;
    
    player = new Player();
    obstacles = [];
    items = [];
    particles = [];
    
    obstacleTimer = 0;
    itemTimer = 0;
}

function updateGame() {
    if (state.invulnerableTime > 0) state.invulnerableTime--;
    if (state.screenShake > 0) state.screenShake *= 0.9;
    if (state.screenShake < 0.2) state.screenShake = 0;

    state.score += 1;
    state.distanceToNextLevel -= 1;

    if (state.distanceToNextLevel <= 0) {
        state.level++;
        state.baseSpeed += 1;
        state.distanceToNextLevel = 500 + (state.level * 150);
        AudioEngine.playLevelUp();
        createParticles(canvas.width / 2, canvas.height / 3, COLORS.yellow, 25);
    }

    state.currentSpeed = state.baseSpeed + (state.score * 0.0002);
    player.update();

    obstacleTimer--;
    if (obstacleTimer <= 0) {
        let type = Math.random() > 0.4 ? 'low' : 'high';
        obstacles.push(new Obstacle(type));
        obstacleTimer = Math.max(40, 80 - (state.currentSpeed * 2) + Math.random() * 40);
    }

    itemTimer--;
    if (itemTimer <= 0) {
        items.push(new DataItem());
        itemTimer = 100 + Math.random() * 120;
    }

    obstacles.forEach(obs => {
        obs.update();
        if (checkCollision(player, obs)) {
            if (state.invulnerableTime <= 0) {
                state.lives--;
                state.invulnerableTime = 60; 
                triggerScreenShake(12);
                AudioEngine.playHit();
                createParticles(player.x + player.w/2, player.y + player.h/2, COLORS.pink, 20);

                if (state.lives <= 0) {
                    endGame();
                }
            }
        }
    });

    items.forEach(item => {
        item.update();
        if (checkCollision(player, { x: item.x, y: item.y, w: item.size, h: item.size })) {
            item.markedForRemoval = true;
            state.score += 250;
            AudioEngine.playCollect();
            createParticles(item.x, item.y, COLORS.yellow, 12);
        }
    });

    particles.forEach(p => p.update());

    obstacles = obstacles.filter(o => !o.markedForRemoval);
    items = items.filter(i => !i.markedForRemoval);
    particles = particles.filter(p => p.alpha > 0);
}

function drawGame() {
    ctx.save();
    if (state.screenShake > 0) {
        let dx = (Math.random() - 0.5) * state.screenShake;
        let dy = (Math.random() - 0.5) * state.screenShake;
        ctx.translate(dx, dy);
    }

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawBackgroundGrid();
    items.forEach(i => i.draw());
    obstacles.forEach(o => o.draw());
    player.draw();
    particles.forEach(p => p.draw());
    drawHUD();

    ctx.restore();
}

function gameLoop() {
    if (!state.running) return;
    updateGame();
    drawGame();
    requestAnimationFrame(gameLoop);
}

function endGame() {
    state.running = false;
    if (state.score > state.highScore) {
        state.highScore = state.score;
        localStorage.setItem('cyberdash_high', state.score);
    }

    document.getElementById('final-score').innerText = state.score;
    document.getElementById('final-level').innerText = state.level;
    document.getElementById('high-score').innerText = state.highScore;
    document.getElementById('game-over-screen').classList.remove('hidden');
}

// ==========================================
// INPUT REGISTER INTERRUPTS
// ==========================================
window.addEventListener('keydown', (e) => {
    if (e.key in keys) {
        keys[e.key] = true;
    }
});

window.addEventListener('keyup', (e) => {
    if (e.key in keys) {
        keys[e.key] = false;
    }
});

document.getElementById('start-btn').addEventListener('click', () => {
    AudioEngine.init();
    document.getElementById('start-screen').classList.add('hidden');
    resetGame();
    state.running = true;
    gameLoop();
});

document.getElementById('restart-btn').addEventListener('click', () => {
    document.getElementById('game-over-screen').classList.add('hidden');
    resetGame();
    state.running = true;
    gameLoop();
});

// Touch Device Support Check
if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    document.getElementById('touch-controls').style.display = 'flex';
    
    const jumpBtn = document.getElementById('touch-jump');
    const duckBtn = document.getElementById('touch-duck');

    jumpBtn.addEventListener('touchstart', (e) => { e.preventDefault(); keys.ArrowUp = true; });
    jumpBtn.addEventListener('touchend', (e) => { e.preventDefault(); keys.ArrowUp = false; });
    
    duckBtn.addEventListener('touchstart', (e) => { e.preventDefault(); keys.ArrowDown = true; });
    duckBtn.addEventListener('touchend', (e) => { e.preventDefault(); keys.ArrowDown = false; });
}