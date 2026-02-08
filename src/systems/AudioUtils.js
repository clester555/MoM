export function playWrongTranslationSfx(scene) {
    const AudioContextRef = typeof window !== 'undefined'
        ? (window.AudioContext || window.webkitAudioContext)
        : null;
    if (!AudioContextRef) {
        return;
    }
    const target = scene || null;
    const context = target?.__sfxAudioContext || new AudioContextRef();
    if (target && !target.__sfxAudioContext) {
        target.__sfxAudioContext = context;
    }
    if (context.state === 'suspended') {
        context.resume();
    }

    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    gain.connect(context.destination);

    const beep = (time, frequency, duration) => {
        const osc = context.createOscillator();
        osc.type = 'square';
        osc.frequency.value = frequency;
        osc.connect(gain);
        osc.start(time);
        osc.stop(time + duration);
    };

    beep(now, 200, 0.08);
    beep(now + 0.12, 160, 0.1);
}
