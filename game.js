"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const WIDTH = canvas.width;
const HEIGHT = canvas.height;

const elements = {
    garage: document.getElementById("garage"),
    race: document.getElementById("race"),
    carOptions: document.getElementById("carOptions"),
    trackOptions: document.getElementById("trackOptions"),
    missionOptions: document.getElementById("missionOptions"),
    garagePlayBtn: document.getElementById("garagePlayBtn"),
    garageBtn: document.getElementById("garageBtn"),
    garageNotice: document.getElementById("garageNotice"),
    garageHighScore: document.getElementById("garageHighScore"),
    missionCount: document.getElementById("missionCount"),
    levelBadge: document.getElementById("levelBadge"),
    score: document.getElementById("score"),
    speed: document.getElementById("speed"),
    raceLevel: document.getElementById("raceLevel"),
    highScore: document.getElementById("highScore"),
    gameStatus: document.getElementById("gameStatus"),
    raceMissionProgress: document.getElementById("raceMissionProgress"),
    effectBadges: document.getElementById("effectBadges"),
    nitroPercent: document.getElementById("nitroPercent"),
    nitroFill: document.getElementById("nitroFill"),
    nitroBtn: document.getElementById("nitroBtn"),
    leftBtn: document.getElementById("leftBtn"),
    rightBtn: document.getElementById("rightBtn"),
    pauseBtn: document.getElementById("pauseBtn"),
    restartBtn: document.getElementById("restartBtn")
};

const CARS = [
    { id: "firebolt", name: "FIREBOLT", style: "Balanced", color: "#e8433e", speed: 1, handling: 240, unlock: 1, bars: [3, 3, 3] },
    { id: "thunder", name: "THUNDER", style: "Top speed", color: "#3298db", speed: 1.18, handling: 205, unlock: 2, bars: [5, 2, 4] },
    { id: "viper", name: "VIPER", style: "Sharp handling", color: "#41c67a", speed: 0.94, handling: 310, unlock: 3, bars: [3, 5, 3] }
];

const TRACKS = [
    { id: "sunset", name: "SUNSET STRIP", detail: "Palm-lined coast", unlock: 1, grass: "#347b47", road: "#45434c", accent: "#ffd45c", sky: "#f6a15f", scenery: "palm", curve: 0.5, speed: 1 },
    { id: "desert", name: "DUST DEVIL", detail: "Red-rock desert", unlock: 2, grass: "#b46a3d", road: "#554943", accent: "#fff0a0", sky: "#ef8b55", scenery: "cactus", curve: 1.8, speed: 1.08 },
    { id: "neon", name: "NEON CITY", detail: "Midnight downtown", unlock: 3, grass: "#172d4a", road: "#303448", accent: "#4be8ff", sky: "#25366f", scenery: "neon", curve: 3.2, speed: 1.14 }
];

const MISSIONS = [
    { id: "score100", title: "ROAD WARRIOR", description: "Reach 100 race points", target: 100, unit: "PTS" },
    { id: "coins5", title: "COIN COLLECTOR", description: "Collect 5 road tokens", target: 5, unit: "TOKENS" },
    { id: "survive45", title: "ENDURANCE RUN", description: "Stay on the road for 45 sec", target: 45, unit: "SEC" }
];

const POWERUP_COLORS = {
    coin: "#ffd43b",
    nitro: "#57d9ff",
    shield: "#8effd0"
};

const profile = loadProfile();
let selectedCar = CARS.some(car => car.id === profile.car) ? profile.car : CARS[0].id;
let selectedTrack = TRACKS.some(track => track.id === profile.track) ? profile.track : TRACKS[0].id;
let selectedMission = MISSIONS.some(mission => mission.id === profile.mission) ? profile.mission : MISSIONS[0].id;

let lastTime = 0;
let roadOffset = 0;
let gameRunning = false;
let gameOver = false;
let paused = false;
let score = 0;
let elapsed = 0;
let gameSpeed = 180;
let trafficTimer = 0;
let powerupTimer = 0;
let nitro = 0;
let nitroTime = 0;
let shieldTime = 0;
let hitFlash = 0;
let traffic = [];
let powerups = [];
let raceTokens = 0;
let raceBaseLevel = 1;
let missionComplete = false;

const player = { x: 161, y: 470, width: 38, height: 75 };
const keys = { left: false, right: false };
const trafficColors = ["#3498db", "#f1c40f", "#9b59b6", "#ecf0f1", "#ff7f27"];
const MAX_TRAFFIC = 5;

function loadProfile() {
    const defaults = {
        highScore: 0,
        level: 1,
        completedMissions: [],
        car: "firebolt",
        track: "sunset",
        mission: "score100"
    };

    try {
        const saved = JSON.parse(localStorage.getItem("retroRacerProfile") || "{}");
        return {
            highScore: Number.isFinite(saved.highScore) ? Math.max(0, saved.highScore) : defaults.highScore,
            level: Number.isFinite(saved.level) ? Math.max(1, Math.floor(saved.level)) : defaults.level,
            completedMissions: Array.isArray(saved.completedMissions)
                ? saved.completedMissions.filter(id => MISSIONS.some(mission => mission.id === id))
                : defaults.completedMissions,
            car: typeof saved.car === "string" ? saved.car : defaults.car,
            track: typeof saved.track === "string" ? saved.track : defaults.track,
            mission: typeof saved.mission === "string" ? saved.mission : defaults.mission
        };
    } catch (error) {
        console.warn("Progress storage unavailable; playing without saved progress.", error);
        return defaults;
    }
}

function saveProfile() {
    try {
        localStorage.setItem("retroRacerProfile", JSON.stringify(profile));
    } catch (error) {
        console.warn("Could not save race progress.", error);
    }
}

function saveBestScore() {
    const best = Math.floor(score);
    if (best <= profile.highScore) return;
    profile.highScore = best;
    saveProfile();
    elements.garageHighScore.textContent = String(best).padStart(4, "0");
}

function currentCar() {
    return CARS.find(car => car.id === selectedCar) || CARS[0];
}

function currentTrack() {
    return TRACKS.find(track => track.id === selectedTrack) || TRACKS[0];
}

function currentMission() {
    return MISSIONS.find(mission => mission.id === selectedMission) || MISSIONS[0];
}

function isCarUnlocked(car) {
    return profile.level >= car.unlock;
}

function isTrackUnlocked(track) {
    return profile.level >= track.unlock;
}

function carSvg(color) {
    return `<svg class="car-art" viewBox="0 0 80 70" role="img" aria-label="Car preview">
        <ellipse cx="40" cy="61" rx="26" ry="5" fill="#071018" opacity=".45"/>
        <path d="M17 51V32l7-5 5-15q1-4 6-4h11q5 0 7 4l5 15 6 5v19l-5 5H22z" fill="${color}" stroke="#111820" stroke-width="2"/>
        <path d="M31 13h16l5 14H27z" fill="#b9e8f4" stroke="#1b303a" stroke-width="2"/>
        <path d="M26 32h28v12H26z" fill="#202c35"/>
        <path d="M20 33h6v12h-6m28-12h6v12h-6" fill="#151a20"/>
        <path d="M25 51h30v4H25z" fill="#f3f5f7"/>
        <circle cx="23" cy="34" r="3" fill="#fff1a8"/><circle cx="57" cy="34" r="3" fill="#fff1a8"/>
    </svg>`;
}

function renderGarage() {
    elements.carOptions.innerHTML = "";
    CARS.forEach(car => {
        const unlocked = isCarUnlocked(car);
        const button = document.createElement("button");
        button.type = "button";
        button.className = `car-option${selectedCar === car.id ? " selected" : ""}`;
        button.disabled = !unlocked;
        button.setAttribute("aria-pressed", String(selectedCar === car.id));
        button.setAttribute("aria-label", unlocked ? `${car.name}, ${car.style}` : `${car.name}, unlock at level ${car.unlock}`);
        const bars = car.bars.map((count, index) =>
            `<span class="stat-group" aria-label="${["speed", "handling", "boost"][index]} ${count} of 5">
                ${[1, 2, 3, 4, 5].map(level => `<i class="${level <= count ? "on" : ""}"></i>`).join("")}
            </span>`
        ).join("");
        button.innerHTML = `${carSvg(car.color)}
            <strong>${car.name}</strong>
            <small>${unlocked ? car.style : `LEVEL ${car.unlock} REQUIRED`}</small>
            <span class="stat-bars" aria-hidden="true">${bars}</span>
            ${unlocked ? "" : '<span class="lock-label" aria-hidden="true">🔒</span>'}`;
        button.addEventListener("click", () => {
            selectedCar = car.id;
            profile.car = selectedCar;
            saveProfile();
            renderGarage();
        });
        elements.carOptions.appendChild(button);
    });

    elements.trackOptions.innerHTML = "";
    TRACKS.forEach(track => {
        const unlocked = isTrackUnlocked(track);
        const button = document.createElement("button");
        button.type = "button";
        button.className = `track-option${selectedTrack === track.id ? " selected" : ""}`;
        button.disabled = !unlocked;
        button.setAttribute("aria-pressed", String(selectedTrack === track.id));
        button.innerHTML = `<span class="track-swatch" style="background:linear-gradient(145deg, ${track.sky} 0 45%, ${track.grass} 45% 100%)"></span>
            <span class="track-copy"><strong>${track.name}${unlocked ? "" : " 🔒"}</strong>
            <small>${unlocked ? track.detail : `Unlock at level ${track.unlock}`}</small></span>`;
        button.addEventListener("click", () => {
            selectedTrack = track.id;
            profile.track = selectedTrack;
            saveProfile();
            renderGarage();
        });
        elements.trackOptions.appendChild(button);
    });

    elements.missionOptions.innerHTML = "";
    MISSIONS.forEach(mission => {
        const completed = profile.completedMissions.includes(mission.id);
        const button = document.createElement("button");
        button.type = "button";
        button.className = `mission-option${selectedMission === mission.id ? " selected" : ""}${completed ? " completed" : ""}`;
        button.setAttribute("aria-pressed", String(selectedMission === mission.id));
        button.innerHTML = `<span class="mission-check" aria-hidden="true"></span>
            <span class="mission-copy"><strong>${mission.title}${completed ? " ✓" : ""}</strong>
            <small>${completed ? "Completed — replay for fun" : mission.description}</small></span>`;
        button.addEventListener("click", () => {
            selectedMission = mission.id;
            profile.mission = selectedMission;
            saveProfile();
            renderGarage();
        });
        elements.missionOptions.appendChild(button);
    });

    elements.levelBadge.textContent = `LEVEL ${profile.level}`;
    elements.garageHighScore.textContent = String(profile.highScore).padStart(4, "0");
    elements.missionCount.textContent = `${profile.completedMissions.length} / ${MISSIONS.length}`;
    elements.garageNotice.textContent = profile.level < 3
        ? `Complete a new mission to level up and unlock more content.`
        : "All cars and tracks unlocked. Pick a challenge!";
}

function roadCenter(y) {
    const progress = Math.max(0, Math.min(HEIGHT, y)) / HEIGHT;
    const curve = Math.sin((y + roadOffset * 0.65) / 170 + currentTrack().curve);
    return WIDTH / 2 + curve * 22 * progress;
}

function getRoadBounds(y) {
    const progress = Math.max(0, Math.min(HEIGHT, y)) / HEIGHT;
    const halfWidth = 95 + progress * 55;
    const center = roadCenter(y);
    return { left: center - halfWidth, right: center + halfWidth };
}

function getLaneX(lane, y) {
    const road = getRoadBounds(y);
    return road.left + ((road.right - road.left) / 3) * (lane + 0.5) - 19;
}

function drawBackground() {
    const track = currentTrack();
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, track.sky);
    sky.addColorStop(0.55, track.grass);
    sky.addColorStop(1, track.grass);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    if (track.id === "neon") {
        ctx.fillStyle = "rgba(255,255,255,.62)";
        for (let i = 0; i < 22; i++) {
            const x = (i * 71 + 17) % WIDTH;
            const y = (i * 97 + 13) % 205;
            ctx.fillRect(x, y, 2, 2);
        }
    } else {
        const sunX = track.id === "desert" ? 280 : 72;
        ctx.fillStyle = track.id === "desert" ? "rgba(255,239,173,.72)" : "rgba(255,224,124,.78)";
        ctx.beginPath();
        ctx.arc(sunX, 75, 28, 0, Math.PI * 2);
        ctx.fill();
    }

    drawScenery();
}

function drawScenery() {
    const track = currentTrack();
    for (let y = -40; y < HEIGHT + 50; y += 95) {
        const py = ((y + roadOffset * 0.55) % (HEIGHT + 95) + HEIGHT + 95) % (HEIGHT + 95) - 45;
        const leftRoad = getRoadBounds(py).left;
        const rightRoad = getRoadBounds(py).right;
        const size = 0.55 + py / HEIGHT * 0.65;
        drawSceneryItem(Math.max(3, leftRoad - 28 * size), py, size, track);
        drawSceneryItem(Math.min(WIDTH - 3, rightRoad + 28 * size), py, size, track);
    }
}

function drawSceneryItem(x, y, size, track) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    if (track.scenery === "cactus") {
        ctx.fillStyle = "#477344";
        ctx.fillRect(-4, -26, 8, 31);
        ctx.fillRect(-12, -16, 8, 5);
        ctx.fillRect(-12, -22, 4, 11);
        ctx.fillRect(4, -20, 8, 5);
        ctx.fillRect(8, -27, 4, 12);
    } else if (track.scenery === "neon") {
        ctx.fillStyle = "#1a2544";
        ctx.fillRect(-13, -38, 26, 40);
        ctx.fillStyle = track.accent;
        ctx.globalAlpha = 0.75;
        for (let row = 0; row < 4; row++) {
            ctx.fillRect(-8, -33 + row * 8, 4, 3);
            ctx.fillRect(3, -33 + row * 8, 4, 3);
        }
    } else {
        ctx.fillStyle = "#704c32";
        ctx.fillRect(-3, -12, 6, 14);
        ctx.fillStyle = "#176b4d";
        ctx.beginPath();
        ctx.arc(0, -20, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#21865a";
        ctx.beginPath();
        ctx.arc(-7, -16, 7, 0, Math.PI * 2);
        ctx.arc(7, -16, 7, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

function drawRoad() {
    const track = currentTrack();
    ctx.fillStyle = track.road;
    ctx.beginPath();
    for (let y = 0; y <= HEIGHT; y += 24) {
        const bounds = getRoadBounds(y);
        ctx.lineTo(bounds.left, y);
    }
    for (let y = HEIGHT; y >= 0; y -= 24) {
        const bounds = getRoadBounds(y);
        ctx.lineTo(bounds.right, y);
    }
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = "#f4f1dc";
    [0, 1].forEach(side => {
        ctx.beginPath();
        for (let y = 0; y <= HEIGHT; y += 24) {
            const bounds = getRoadBounds(y);
            ctx.lineTo(side === 0 ? bounds.left : bounds.right, y);
        }
        ctx.stroke();
    });

    for (let laneLine = 1; laneLine <= 2; laneLine++) {
        for (let y = -75; y < HEIGHT + 45; y += 92) {
            const py = y + roadOffset;
            const progress = Math.max(0, Math.min(HEIGHT, py)) / HEIGHT;
            const lineWidth = 2 + progress * 2;
            const bounds = getRoadBounds(py);
            const x = bounds.left + ((bounds.right - bounds.left) / 3) * laneLine;
            ctx.fillStyle = track.accent;
            ctx.fillRect(x - lineWidth / 2, py, lineWidth, 43 * (0.65 + progress * 0.45));
        }
    }
}

function roundedRect(x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function drawCar(x, y, color, isPlayer) {
    const flicker = isPlayer && hitFlash > 0 && Math.floor(hitFlash * 18) % 2 === 0;
    if (flicker) return;
    ctx.save();
    if (isPlayer && nitroTime > 0) {
        ctx.fillStyle = "#61e9ff";
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.moveTo(x + 9, y + 67);
        ctx.lineTo(x + 15, y + 83 + Math.random() * 7);
        ctx.lineTo(x + 21, y + 67);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + 25, y + 67);
        ctx.lineTo(x + 31, y + 83 + Math.random() * 7);
        ctx.lineTo(x + 36, y + 67);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#111318";
    roundedRect(x - 6, y + 10, 9, 20, 3); ctx.fill();
    roundedRect(x + 35, y + 10, 9, 20, 3); ctx.fill();
    roundedRect(x - 6, y + 48, 9, 20, 3); ctx.fill();
    roundedRect(x + 35, y + 48, 9, 20, 3); ctx.fill();

    ctx.fillStyle = "#101820";
    roundedRect(x + 1, y + 3, 36, 70, 10); ctx.fill();
    ctx.fillStyle = color;
    roundedRect(x + 3, y, 32, 75, 9); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.22)";
    ctx.fillRect(x + 7, y + 32, 24, 3);
    ctx.fillStyle = "#a9e3f2";
    roundedRect(x + 7, y + 11, 24, 19, 5); ctx.fill();
    ctx.fillStyle = "#24313a";
    roundedRect(x + 7, y + 48, 24, 12, 3); ctx.fill();
    ctx.fillStyle = "#fff2a6";
    ctx.fillRect(x + 5, y + 3, 8, 4);
    ctx.fillRect(x + 25, y + 3, 8, 4);
    ctx.fillStyle = "#f25453";
    ctx.fillRect(x + 5, y + 68, 7, 4);
    ctx.fillRect(x + 26, y + 68, 7, 4);
    ctx.restore();

    if (isPlayer && shieldTime > 0) {
        ctx.strokeStyle = "rgba(123,255,213,.8)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x + 19, y + 38, 29, 48, 0, 0, Math.PI * 2);
        ctx.stroke();
    }
}

function drawTraffic() {
    traffic.forEach(car => drawCar(car.x, car.y, car.color, false));
}

function drawPowerups() {
    powerups.forEach(item => {
        const pulse = 1 + Math.sin(elapsed * 7 + item.y) * 0.08;
        ctx.save();
        ctx.translate(item.x + 19, item.y + 19);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = POWERUP_COLORS[item.type];
        ctx.shadowColor = POWERUP_COLORS[item.type];
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, item.type === "coin" ? 12 : 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#16232b";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "bold 15px Arial";
        ctx.fillText(item.type === "coin" ? "$" : item.type === "nitro" ? "N" : "+", 0, 1);
        ctx.restore();
    });
}

function spawnTraffic() {
    if (traffic.length >= MAX_TRAFFIC) return;
    const lane = Math.floor(Math.random() * 3);
    if (traffic.some(car => car.lane === lane && car.y < 155)) return;
    traffic.push({
        lane,
        x: getLaneX(lane, 0),
        y: -90,
        width: 38,
        height: 75,
        color: trafficColors[Math.floor(Math.random() * trafficColors.length)],
        scored: false
    });
}

function spawnPowerup() {
    if (powerups.length >= 2) return;
    const lane = Math.floor(Math.random() * 3);
    if (traffic.some(car => car.lane === lane && car.y < 165)) return;
    const roll = Math.random();
    const type = roll < 0.55 ? "coin" : roll < 0.78 ? "nitro" : "shield";
    powerups.push({ lane, x: getLaneX(lane, 0) + 8, y: -50, type, size: 38 });
}

function rectsOverlap(a, b) {
    return a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;
}

function updateTraffic(deltaTime) {
    trafficTimer += deltaTime;
    if (trafficTimer >= Math.max(0.72, 1.55 - (raceLevel() - 1) * 0.06)) {
        spawnTraffic();
        trafficTimer = 0;
    }
    for (let i = traffic.length - 1; i >= 0; i--) {
        const car = traffic[i];
        car.y += gameSpeed * deltaTime;
        car.x = getLaneX(car.lane, car.y + car.height / 2);
        if (!car.scored && car.y > player.y + player.height) {
            score += 10;
            car.scored = true;
            saveBestScore();
            updateMission();
        }
        if (car.y > HEIGHT + 100) traffic.splice(i, 1);
    }
}

function updatePowerups(deltaTime) {
    powerupTimer += deltaTime;
    if (powerupTimer >= 4.7) {
        spawnPowerup();
        powerupTimer = 0;
    }
    for (let i = powerups.length - 1; i >= 0; i--) {
        const item = powerups[i];
        item.y += gameSpeed * deltaTime;
        item.x = getLaneX(item.lane, item.y + item.size / 2) + 8;
        if (rectsOverlap(player, { x: item.x, y: item.y, width: item.size, height: item.size })) {
            collectPowerup(item);
            powerups.splice(i, 1);
        } else if (item.y > HEIGHT + 60) {
            powerups.splice(i, 1);
        }
    }
}

function collectPowerup(item) {
    if (item.type === "coin") {
        raceTokens += 1;
        score += 20;
        saveBestScore();
        elements.gameStatus.textContent = "TOKEN COLLECTED +20";
    } else if (item.type === "nitro") {
        nitro = Math.min(100, nitro + 55);
        elements.gameStatus.textContent = "NITRO CHARGED";
    } else {
        shieldTime = Math.min(12, shieldTime + 7);
        elements.gameStatus.textContent = "SHIELD ONLINE";
    }
    updateMission();
    updateHUD();
}

function updatePlayer(deltaTime) {
    const car = currentCar();
    const steerSpeed = car.handling;
    if (keys.left) player.x -= steerSpeed * deltaTime;
    if (keys.right) player.x += steerSpeed * deltaTime;
    const road = getRoadBounds(player.y + player.height / 2);
    player.x = Math.max(road.left + 5, Math.min(road.right - player.width - 5, player.x));
}

function checkCollisions() {
    for (let i = traffic.length - 1; i >= 0; i--) {
        if (!rectsOverlap(player, traffic[i])) continue;
        if (shieldTime > 0) {
            shieldTime = 0;
            hitFlash = 0.6;
            traffic.splice(i, 1);
            elements.gameStatus.textContent = "SHIELD ABSORBED HIT";
            updateHUD();
        } else {
            endGame();
        }
        return;
    }
}

function raceLevel() {
    return raceBaseLevel + Math.floor(score / 250);
}

function missionValue(mission) {
    if (mission.id === "score100") return Math.floor(score);
    if (mission.id === "coins5") return raceTokens;
    return Math.floor(elapsed);
}

function updateMission() {
    const mission = currentMission();
    const value = missionValue(mission);
    elements.raceMissionProgress.textContent = `${mission.title}: ${Math.min(value, mission.target)}/${mission.target} ${mission.unit}`;
    if (value >= mission.target && !missionComplete) {
        missionComplete = true;
        if (!profile.completedMissions.includes(mission.id)) {
            profile.completedMissions.push(mission.id);
            profile.level += 1;
            elements.gameStatus.textContent = `MISSION COMPLETE! LEVEL ${profile.level}`;
            profile.car = selectedCar;
            profile.track = selectedTrack;
            saveProfile();
            renderGarage();
        } else {
            elements.gameStatus.textContent = "MISSION COMPLETE!";
        }
        updateHUD();
    }
}

function updateHUD() {
    elements.score.textContent = String(Math.floor(score)).padStart(4, "0");
    elements.speed.textContent = `${Math.round(gameSpeed)} KM/H`;
    elements.raceLevel.textContent = String(raceLevel());
    elements.highScore.textContent = String(Math.max(profile.highScore, Math.floor(score))).padStart(4, "0");
    elements.nitroPercent.textContent = `${Math.floor(nitro)}%`;
    elements.nitroFill.style.width = `${nitro}%`;
    elements.nitroBtn.disabled = nitro < 100 || !gameRunning;
    elements.nitroBtn.classList.toggle("ready", nitro >= 100 && gameRunning);
    const badges = [];
    if (nitroTime > 0) badges.push(`<span class="effect-badge">⚡ BOOST ${nitroTime.toFixed(1)}s</span>`);
    if (shieldTime > 0) badges.push(`<span class="effect-badge">◆ SHIELD ${shieldTime.toFixed(1)}s</span>`);
    elements.effectBadges.innerHTML = badges.join("");
}

function activateNitro() {
    if (!gameRunning || nitro < 100 || nitroTime > 0) return;
    nitro = 0;
    nitroTime = 2.8;
    updateHUD();
}

function drawOverlay() {
    ctx.fillStyle = "rgba(0,0,0,.76)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawStateOverlay(title, subtitle, color) {
    drawOverlay();
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.font = "900 34px Arial";
    ctx.fillText(title, WIDTH / 2, 255);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px Arial";
    ctx.fillText(subtitle, WIDTH / 2, 300);
    ctx.fillStyle = "#ffd43b";
    ctx.font = "bold 15px Arial";
    ctx.fillText(`SCORE ${Math.floor(score)}   ·   BEST ${profile.highScore}`, WIDTH / 2, 339);
    if (missionComplete) {
        ctx.fillStyle = "#71f0b5";
        ctx.font = "bold 13px Arial";
        ctx.fillText("MISSION COMPLETE — PROGRESS SAVED", WIDTH / 2, 374);
    }
}

function endGame() {
    gameRunning = false;
    gameOver = true;
    paused = false;
    keys.left = false;
    keys.right = false;
    saveBestScore();
    elements.pauseBtn.hidden = true;
    elements.restartBtn.hidden = false;
    elements.gameStatus.textContent = "RACE FINISHED";
    updateHUD();
}

function startGame() {
    saveBestScore();
    score = 0;
    elapsed = 0;
    traffic = [];
    powerups = [];
    player.x = 161;
    roadOffset = 0;
    trafficTimer = 0;
    powerupTimer = 2.5;
    nitro = 0;
    nitroTime = 0;
    shieldTime = 0;
    hitFlash = 0;
    raceTokens = 0;
    raceBaseLevel = profile.level;
    missionComplete = false;
    keys.left = false;
    keys.right = false;
    gameOver = false;
    paused = false;
    gameRunning = true;
    lastTime = 0;
    gameSpeed = 180 * currentCar().speed * currentTrack().speed;
    elements.garage.hidden = true;
    elements.race.hidden = false;
    document.body.classList.add("racing");
    elements.pauseBtn.hidden = false;
    elements.restartBtn.hidden = true;
    elements.pauseBtn.textContent = "PAUSE";
    elements.gameStatus.textContent = `${currentTrack().name} — GO!`;
    updateMission();
    updateHUD();
}

function togglePause() {
    if (gameOver || (!gameRunning && !paused)) return;
    paused = !paused;
    gameRunning = !paused;
    keys.left = false;
    keys.right = false;
    elements.pauseBtn.textContent = paused ? "RESUME" : "PAUSE";
    elements.gameStatus.textContent = paused ? "RACE PAUSED" : "RACE IN PROGRESS";
    lastTime = 0;
    updateHUD();
}

function returnToGarage() {
    saveBestScore();
    gameRunning = false;
    paused = false;
    gameOver = false;
    keys.left = false;
    keys.right = false;
    elements.race.hidden = true;
    elements.garage.hidden = false;
    document.body.classList.remove("racing");
    renderGarage();
}

function drawFrame() {
    drawBackground();
    drawRoad();
    drawPowerups();
    drawTraffic();
    drawCar(player.x, player.y, currentCar().color, true);

    if (paused) drawStateOverlay("PAUSED", "RESUME WHEN READY", "#ffd43b");
    if (gameOver) drawStateOverlay("RACE OVER", "BACK TO THE GARAGE", "#ff5550");
}

function gameLoop(timestamp) {
    const deltaTime = lastTime ? Math.min((timestamp - lastTime) / 1000, 0.05) : 0;
    lastTime = timestamp;

    if (gameRunning) {
        elapsed += deltaTime;
        const baseSpeed = 180 * currentCar().speed * currentTrack().speed;
        if (nitroTime > 0) nitroTime = Math.max(0, nitroTime - deltaTime);
        if (shieldTime > 0) shieldTime = Math.max(0, shieldTime - deltaTime);
        if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - deltaTime);
        gameSpeed = Math.min(baseSpeed + Math.floor(score / 100) * 8 + (nitroTime > 0 ? 105 : 0), 470);
        roadOffset = (roadOffset + gameSpeed * deltaTime) % 100;
        score += deltaTime * 1.4;

        updatePlayer(deltaTime);
        updateTraffic(deltaTime);
        updatePowerups(deltaTime);
        updateMission();
        checkCollisions();
        updateHUD();
    }

    drawFrame();
    requestAnimationFrame(gameLoop);
}

function connectTouchButton(button, direction) {
    button.addEventListener("pointerdown", event => {
        event.preventDefault();
        if (!gameRunning) return;
        keys[direction] = true;
        button.setPointerCapture(event.pointerId);
    });
    const release = () => { keys[direction] = false; };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
}

document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    if ((key === " " || key === "spacebar") && !event.repeat) {
        event.preventDefault();
        activateNitro();
    }
    if (!gameRunning) return;
    if (event.key === "ArrowLeft" || key === "a") {
        keys.left = true;
        event.preventDefault();
    }
    if (event.key === "ArrowRight" || key === "d") {
        keys.right = true;
        event.preventDefault();
    }
});

document.addEventListener("keyup", event => {
    const key = event.key.toLowerCase();
    if (event.key === "ArrowLeft" || key === "a") keys.left = false;
    if (event.key === "ArrowRight" || key === "d") keys.right = false;
});

connectTouchButton(elements.leftBtn, "left");
connectTouchButton(elements.rightBtn, "right");
elements.garagePlayBtn.addEventListener("click", startGame);
elements.garageBtn.addEventListener("click", returnToGarage);
elements.pauseBtn.addEventListener("click", togglePause);
elements.restartBtn.addEventListener("click", startGame);
elements.nitroBtn.addEventListener("click", activateNitro);

window.addEventListener("blur", () => {
    keys.left = false;
    keys.right = false;
    if (gameRunning) togglePause();
});

renderGarage();
updateHUD();
requestAnimationFrame(gameLoop);

if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("./service-worker.js").catch(error => {
            console.warn("Offline support could not be enabled.", error);
        });
    });
}
