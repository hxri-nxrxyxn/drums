// Audio Context Setup
const AudioContext = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioContext();

// --- METRONOME ENGINE ---
let metronomeWorker = null;
let isMetronomeOn = false;
let bpm = 100;
let nextNoteTime = 0.0;
let lastBeatTime = 0.0; // Time of the last metronome tick
let noteLength = 0.05;
let scheduleAheadTime = 0.1;
let lookahead = 25.0;
let timerID;

function nextNote() {
    const secondsPerBeat = 60.0 / bpm;
    nextNoteTime += secondsPerBeat;
}

function scheduleNote(time) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.frequency.value = 1000;
    osc.type = 'square';
    
    gain.gain.setValueAtTime(0.05, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    
    osc.start(time);
    osc.stop(time + 0.05);
    
    // Update global beat time for scoring
    // We use setTimeout to sync this var roughly with audio time for JS logic
    const delay = (time - audioCtx.currentTime) * 1000;
    setTimeout(() => {
        lastBeatTime = audioCtx.currentTime;
        triggerVisualFlash();
    }, delay);
}

function triggerVisualFlash() {
    const visuals = document.getElementById('visuals');
    visuals.style.opacity = '1';
    setTimeout(() => visuals.style.opacity = '0', 50);
}

function scheduler() {
    while (nextNoteTime < audioCtx.currentTime + scheduleAheadTime) {
        scheduleNote(nextNoteTime);
        nextNote();
    }
    timerID = setTimeout(scheduler, lookahead);
}

function toggleMetronome() {
    isMetronomeOn = !isMetronomeOn;
    const indicator = document.getElementById('metro-ind');
    
    if (isMetronomeOn) {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        nextNoteTime = audioCtx.currentTime;
        scheduler();
        indicator.textContent = 'on';
        indicator.classList.add('active');
        document.getElementById('score-display').style.opacity = '1';
    } else {
        clearTimeout(timerID);
        indicator.textContent = 'off';
        indicator.classList.remove('active');
        document.getElementById('score-display').style.opacity = '0';
    }
}

function updateBPM(val) {
    bpm = parseInt(val);
    if (bpm < 60) bpm = 60;
    if (bpm > 200) bpm = 200;
    
    // Update UI
    const slider = document.getElementById('bpm-slider');
    const display = document.getElementById('bpm-val');
    if (slider) slider.value = bpm;
    if (display) display.textContent = bpm;
}

// --- SCORING SYSTEM ---
function checkTiming() {
    if (!isMetronomeOn) return;

    const currentTime = audioCtx.currentTime;
    const secondsPerBeat = 60.0 / bpm;
    
    // Distance to the closest beat (could be the last one or the next one)
    // We calculated lastBeatTime in scheduleNote, but we can also infer next
    const deltaPast = Math.abs(currentTime - lastBeatTime);
    const deltaFuture = Math.abs(currentTime - (lastBeatTime + secondsPerBeat));
    
    const diff = Math.min(deltaPast, deltaFuture);
    
    // Thresholds (in seconds)
    let rating = '';
    let color = '';
    
    if (diff < 0.04) { // 40ms window
        rating = 'PERFECT';
        color = '#00ffcc';
    } else if (diff < 0.1) { // 100ms window
        rating = 'GOOD';
        color = '#ffc600';
    } else {
        // Only show BAD if they are hitting main accents (Kick/Snare) to avoid spamming on hi-hat fills
        // But for now, let's just not show anything for misses to keep it clean
        // or show a subtle "..."
        return; 
    }
    
    showScorePopup(rating, color);
}

function showScorePopup(text, color) {
    const container = document.getElementById('score-display');
    const popup = document.createElement('div');
    popup.textContent = text;
    popup.style.color = color;
    popup.className = 'score-pop';
    
    // Add random slight position jitter
    const jitter = Math.random() * 40 - 20;
    popup.style.transform = `translateX(${jitter}px)`;
    
    container.appendChild(popup);
    
    setTimeout(() => {
        popup.remove();
    }, 800);
}


// --- SOUND ENGINE ---
const drumSounds = {
    kick: (time, intensity = 1) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        const randomPitch = Math.random() * 4 - 2;
        osc.frequency.setValueAtTime(180 + randomPitch, time); 
        osc.frequency.exponentialRampToValueAtTime(40, time + 0.15);
        gain.gain.setValueAtTime(1.2 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.3);
        osc.start(time);
        osc.stop(time + 0.3);
    },
    snare: (time, intensity = 1) => {
        const bufferSize = audioCtx.sampleRate * 0.5;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        const noiseFilter = audioCtx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.value = 1500;
        const noiseGain = audioCtx.createGain();
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(audioCtx.destination);
        noiseGain.gain.setValueAtTime(1.0 * intensity, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);
        noise.start(time);

        const osc = audioCtx.createOscillator();
        const oscGain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.connect(oscGain);
        oscGain.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(180, time);
        oscGain.gain.setValueAtTime(0.8 * intensity, time);
        oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.1);
        osc.start(time);
        osc.stop(time + 0.2);
    },
    hihatClosed: (time, intensity = 1) => {
        const bufferSize = audioCtx.sampleRate * 0.5;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        const bandpass = audioCtx.createBiquadFilter();
        bandpass.type = 'highpass';
        bandpass.frequency.value = 8000;
        const gain = audioCtx.createGain();
        noise.connect(bandpass);
        bandpass.connect(gain);
        gain.connect(audioCtx.destination);
        gain.gain.setValueAtTime(0.5 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
        noise.start(time);
    },
    hihatOpen: (time, intensity = 1) => {
        const bufferSize = audioCtx.sampleRate * 1.0;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        const bandpass = audioCtx.createBiquadFilter();
        bandpass.type = 'highpass';
        bandpass.frequency.value = 7000;
        const gain = audioCtx.createGain();
        noise.connect(bandpass);
        bandpass.connect(gain);
        gain.connect(audioCtx.destination);
        gain.gain.setValueAtTime(0.4 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.3); 
        noise.start(time);
    },
    tomLow: (time, intensity = 1) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(100, time);
        osc.frequency.exponentialRampToValueAtTime(40, time + 0.3);
        gain.gain.setValueAtTime(0.8 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.3);
        osc.start(time);
        osc.stop(time + 0.3);
    },
    tomHi: (time, intensity = 1) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(160, time);
        osc.frequency.exponentialRampToValueAtTime(80, time + 0.25);
        gain.gain.setValueAtTime(0.8 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.25);
        osc.start(time);
        osc.stop(time + 0.25);
    },
    ride: (time, intensity = 1) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const mod = audioCtx.createOscillator();
        const modGain = audioCtx.createGain();
        mod.type = 'square';
        mod.frequency.value = 587;
        mod.connect(modGain);
        modGain.connect(osc.frequency);
        osc.type = 'sine';
        osc.frequency.value = 587; 
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        modGain.gain.setValueAtTime(300, time);
        modGain.gain.exponentialRampToValueAtTime(1, time + 0.5);
        gain.gain.setValueAtTime(0.3 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 1.2);
        osc.start(time);
        mod.start(time);
        osc.stop(time + 1.2);
        mod.stop(time + 1.2);
    },
    crash: (time, intensity = 1) => {
        const bufferSize = audioCtx.sampleRate * 2;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        const highpass = audioCtx.createBiquadFilter();
        highpass.type = 'highpass';
        highpass.frequency.value = 5000;
        const gain = audioCtx.createGain();
        noise.connect(highpass);
        gain.connect(audioCtx.destination);
        gain.gain.setValueAtTime(0.6 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 1.5);
        noise.start(time);
    }
};

const keyMap = {
    'a': 'tomHi', 'r': 'tomLow', 's': 'kick', 't': 'snare',
    'n': 'hihatClosed', 'e': 'hihatOpen', 'i': 'ride', 'o': 'crash'
};

let isSpacePressed = false;
let isAltGrPressed = false;

function updateModeVisuals() {
    const body = document.body;
    const accentMod = document.getElementById('accent-mod');
    const ghostMod = document.getElementById('ghost-mod');
    if (isSpacePressed) {
        body.classList.add('accent-mode');
        if(accentMod) accentMod.classList.add('active');
    } else {
        body.classList.remove('accent-mode');
        if(accentMod) accentMod.classList.remove('active');
    }
    if (isAltGrPressed) {
        body.classList.add('ghost-mode');
        if(ghostMod) ghostMod.classList.add('active');
    } else {
        body.classList.remove('ghost-mode');
        if(ghostMod) ghostMod.classList.remove('active');
    }
}

function playSound(key) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const soundName = keyMap[key.toLowerCase()];
    if (!soundName) return;

    let intensity = 1.0;
    if (isSpacePressed) intensity = 1.5;
    if (isAltGrPressed) intensity = 0.3;
    intensity *= (Math.random() * 0.2) + 0.9;

    const drumFunction = drumSounds[soundName];
    if (drumFunction) {
        drumFunction(audioCtx.currentTime, intensity);
        animateKey(key.toLowerCase(), intensity);
        checkTiming(); // Check if hit was on beat
    }
}

function animateKey(key, intensity) {
    const keyElement = document.querySelector(`.key[data-key="${key}"]`);
    if (!keyElement) return;
    
    // Clear existing timeout to prevent "stuck" keys
    if (keyElement.dataset.timeoutId) {
        clearTimeout(parseInt(keyElement.dataset.timeoutId));
    }
    
    // Reset class to force reflow if needed (though usually just adding is enough if we clear timeout)
    keyElement.classList.remove('playing');
    void keyElement.offsetWidth; // Force reflow
    keyElement.classList.add('playing');
    
    // Set new timeout
    const timeoutId = setTimeout(() => {
        keyElement.classList.remove('playing');
        delete keyElement.dataset.timeoutId;
    }, 100);
    
    keyElement.dataset.timeoutId = timeoutId;
}

window.addEventListener('keydown', (e) => {
    // 1. Metronome Toggle (ENTER)
    if (e.code === 'Enter') {
        toggleMetronome();
        e.preventDefault();
        return;
    }

    // 2. BPM Control (Arrows)
    if (e.code === 'ArrowUp') {
        updateBPM(bpm + 5);
        e.preventDefault();
        return;
    }
    if (e.code === 'ArrowDown') {
        updateBPM(bpm - 5);
        e.preventDefault();
        return;
    }

    // 3. Modifiers
    if (e.code === 'Space') {
        if (!isSpacePressed) { isSpacePressed = true; updateModeVisuals(); }
        e.preventDefault(); return;
    }
    if (e.code === 'AltRight') {
        if (!isAltGrPressed) { isAltGrPressed = true; updateModeVisuals(); }
        e.preventDefault(); return;
    }

    if (e.repeat) return;
    playSound(e.key);
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') { isSpacePressed = false; updateModeVisuals(); }
    if (e.code === 'AltRight') { isAltGrPressed = false; updateModeVisuals(); }
});

const keys = document.querySelectorAll('.key');
keys.forEach(key => {
    key.addEventListener('mousedown', () => {
        playSound(key.getAttribute('data-key'));
    });
});