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


// --- AUDIO SETUP ENHANCEMENT ---
const masterBus = audioCtx.createGain();
const masterDelay = audioCtx.createDelay();
const delayFeedback = audioCtx.createGain();
const delayFilter = audioCtx.createBiquadFilter();

masterBus.connect(audioCtx.destination);

// Simple Reverb/Delay Loop for "Fading" effect
masterDelay.delayTime.value = 0.15; // Short enough for resonance, long enough for "fade"
delayFeedback.gain.value = 0.35;    // Controls how much it "fades out"
delayFilter.type = 'lowpass';
delayFilter.frequency.value = 2000;

masterBus.connect(masterDelay);
masterDelay.connect(delayFilter);
delayFilter.connect(delayFeedback);
delayFeedback.connect(masterDelay);
delayFeedback.connect(audioCtx.destination);

// --- SOUND ENGINE (YAMAHA ABSOLUTE HYBRID MAPLE PROFILE) ---
const drumSounds = {
    kick: (time, intensity = 1) => {
        // 1. The Shell (Maple Resonance) - Deep & Warm
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(masterBus);
        
        osc.frequency.setValueAtTime(120, time); 
        osc.frequency.exponentialRampToValueAtTime(50, time + 0.15);
        gain.gain.setValueAtTime(1.0 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.8); // Premium sustain

        // 2. The Beater (Attack) - Defined "Click"
        const clickOsc = audioCtx.createOscillator();
        const clickGain = audioCtx.createGain();
        clickOsc.connect(clickGain);
        clickGain.connect(masterBus);
        
        clickOsc.type = 'square';
        clickOsc.frequency.setValueAtTime(1200, time);
        clickOsc.frequency.exponentialRampToValueAtTime(100, time + 0.03);
        
        clickGain.gain.setValueAtTime(0.5 * intensity, time);
        clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.03);

        osc.start(time);
        osc.stop(time + 0.8);
        clickOsc.start(time);
        clickOsc.stop(time + 0.03);
    },

    snare: (time, intensity = 1) => {
        // 1. The Snares (Wires) - Crisp & Detailed
        const bufferSize = audioCtx.sampleRate * 0.5;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        const noiseFilter = audioCtx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.value = 2000;
        
        const noiseGain = audioCtx.createGain();
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(masterBus);
        
        noiseGain.gain.setValueAtTime(0.8 * intensity, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
        noise.start(time);

        // 2. The Shell (Body) - Woody & Responsive
        const osc = audioCtx.createOscillator();
        const oscGain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.connect(oscGain);
        oscGain.connect(masterBus);
        
        osc.frequency.setValueAtTime(280, time);
        osc.frequency.exponentialRampToValueAtTime(160, time + 0.15);
        
        oscGain.gain.setValueAtTime(0.5 * intensity, time);
        oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
        
        osc.start(time);
        osc.stop(time + 0.25);
    },

    hihatClosed: (time, intensity = 1) => {
        // Metallic synthesis using high-pitched square waves cluster
        const ratios = [2, 3, 4.16, 5.43, 6.79, 8.21];
        const bandpass = audioCtx.createBiquadFilter();
        bandpass.type = 'bandpass';
        bandpass.frequency.value = 10000;
        bandpass.Q.value = 1;

        const mainGain = audioCtx.createGain();
        mainGain.gain.setValueAtTime(0.2 * intensity, time);
        mainGain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
        
        bandpass.connect(mainGain);
        mainGain.connect(masterBus);

        ratios.forEach(ratio => {
            const osc = audioCtx.createOscillator();
            osc.type = 'square';
            osc.frequency.value = 150 + (ratio * 100); // Higher base pitch
            osc.connect(bandpass);
            osc.start(time);
            osc.stop(time + 0.06);
        });
        
        // Add a tiny bit of noise for texture
        const bufferSize = audioCtx.sampleRate * 0.1;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        const noiseFilter = audioCtx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.value = 8000;
        const noiseGain = audioCtx.createGain();
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(masterBus);
        noiseGain.gain.setValueAtTime(0.3 * intensity, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
        noise.start(time);
    },

    hihatOpen: (time, intensity = 1) => {
        // Longer metallic sizzle
        const ratios = [2, 3, 4.16, 5.43, 6.79, 8.21];
        const bandpass = audioCtx.createBiquadFilter();
        bandpass.type = 'bandpass';
        bandpass.frequency.value = 9000;
        bandpass.Q.value = 1;

        const mainGain = audioCtx.createGain();
        mainGain.gain.setValueAtTime(0.15 * intensity, time);
        mainGain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
        
        bandpass.connect(mainGain);
        mainGain.connect(masterBus);

        ratios.forEach(ratio => {
            const osc = audioCtx.createOscillator();
            osc.type = 'square';
            osc.frequency.value = 150 + (ratio * 100);
            osc.connect(bandpass);
            osc.start(time);
            osc.stop(time + 0.5);
        });

        // Noise wash
        const bufferSize = audioCtx.sampleRate * 0.5;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        const noiseFilter = audioCtx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.value = 6000;
        const noiseGain = audioCtx.createGain();
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(masterBus);
        noiseGain.gain.setValueAtTime(0.3 * intensity, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
        noise.start(time);
    },

    tomLow: (time, intensity = 1) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(masterBus);
        
        // Pitch Drop
        osc.frequency.setValueAtTime(140, time);
        osc.frequency.exponentialRampToValueAtTime(80, time + 0.4);
        
        // Warm Sustain
        gain.gain.setValueAtTime(0.8 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.6);

        // Stick Attack
        const clickOsc = audioCtx.createOscillator();
        const clickGain = audioCtx.createGain();
        clickOsc.type = 'square';
        clickOsc.frequency.value = 150;
        clickOsc.connect(clickGain);
        clickGain.connect(masterBus);
        clickGain.gain.setValueAtTime(0.2 * intensity, time);
        clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.02);

        osc.start(time);
        osc.stop(time + 0.6);
        clickOsc.start(time);
        clickOsc.stop(time + 0.02);
    },

    tomHi: (time, intensity = 1) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(masterBus);
        
        osc.frequency.setValueAtTime(220, time);
        osc.frequency.exponentialRampToValueAtTime(130, time + 0.3);
        
        gain.gain.setValueAtTime(0.8 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);

        // Stick Attack
        const clickOsc = audioCtx.createOscillator();
        const clickGain = audioCtx.createGain();
        clickOsc.type = 'square';
        clickOsc.frequency.value = 200;
        clickOsc.connect(clickGain);
        clickGain.connect(masterBus);
        clickGain.gain.setValueAtTime(0.2 * intensity, time);
        clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.02);

        osc.start(time);
        osc.stop(time + 0.5);
        clickOsc.start(time);
        clickOsc.stop(time + 0.02);
    },

    ride: (time, intensity = 1) => {
        // Complex FM synthesis for bell-like quality
        const fundamental = 450;
        const ratios = [1, 1.45]; // Simple bell ratios
        
        const mainGain = audioCtx.createGain();
        mainGain.connect(masterBus);
        mainGain.gain.setValueAtTime(0.4 * intensity, time);
        mainGain.gain.exponentialRampToValueAtTime(0.001, time + 2.0);

        ratios.forEach(ratio => {
            const osc = audioCtx.createOscillator();
            const oscGain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.value = fundamental * ratio;
            osc.connect(oscGain);
            oscGain.connect(mainGain);
            osc.start(time);
            osc.stop(time + 2.0);
        });

        // Ping Attack
        const ping = audioCtx.createOscillator();
        const pingGain = audioCtx.createGain();
        ping.type = 'triangle';
        ping.frequency.value = 2500;
        ping.connect(pingGain);
        pingGain.connect(masterBus);
        pingGain.gain.setValueAtTime(0.2 * intensity, time);
        pingGain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
        ping.start(time);
        ping.stop(time + 0.05);
    },

    crash: (time, intensity = 1) => {
        // Multi-layered noise burst
        const bufferSize = audioCtx.sampleRate * 2.0;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        
        // Highpass for shimmer
        const highpass = audioCtx.createBiquadFilter();
        highpass.type = 'highpass';
        highpass.frequency.value = 3000;
        
        const gain = audioCtx.createGain();
        noise.connect(highpass);
        highpass.connect(gain);
        gain.connect(masterBus);
        
        gain.gain.setValueAtTime(0.7 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 2.5);
        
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