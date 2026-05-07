var audioCtx = null;

function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playSound(type) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;

    const presets = {
        hit:        { type: 'sine',     freqStart: 400 + Math.random() * 200, freqEnd: 150,  dur: 0.1,  vol: 0.3 },
        cancel:     { type: 'sine',     freqStart: 300,  freqEnd: 800,  dur: 0.15, vol: 0.4 },
        expand:     { type: 'sine',     freqStart: 500,  freqEnd: 900,  dur: 0.1,  vol: 0.25 },
        pop:        { type: 'triangle', freqStart: 600,  freqEnd: 100,  dur: 0.2,  vol: 0.4 },
        iceCrack:   { type: 'square',   freqStart: 800,  freqEnd: 100,  dur: 0.1,  vol: 0.2 },
        iceShatter: { type: 'sawtooth', freqStart: 1200, freqEnd: 200,  dur: 0.2,  vol: 0.3 },
    };

    const p = presets[type];
    if (!p) return;

    osc.type = p.type;
    osc.frequency.setValueAtTime(p.freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(p.freqEnd, now + p.dur);
    gain.gain.setValueAtTime(p.vol, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + p.dur);
    osc.start(now);
    osc.stop(now + p.dur);
}
