document.addEventListener('DOMContentLoaded', () => {
    // DOM Element References
    const stemController = document.getElementById('stem-controller');
    const volumeSlider = document.getElementById('volume-slider');
    const octaveSelect = document.getElementById('octave-select');
    const waveformSelect = document.getElementById('waveform-select');

    // Web Audio API Setup
    let audioContext;
    let oscillator;
    let gainNode;
    let filterNode;

    // State
    let isPlaying = false;
    let currentOctave = 3;

    // --- Audio Initialization ---
    function initAudio() {
        if (audioContext) return; // Initialize only once

        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();

            // 1. Oscillator -> For generating the sound wave
            oscillator = audioContext.createOscillator();
            oscillator.type = waveformSelect.value;

            // 2. BiquadFilter -> For the 'wah-wah' mouth effect
            filterNode = audioContext.createBiquadFilter();
            filterNode.type = 'lowpass'; // A lowpass filter is great for wah effects
            filterNode.frequency.value = 2000; // Start with a high cutoff

            // 3. GainNode -> For controlling the volume
            gainNode = audioContext.createGain();
            gainNode.gain.setValueAtTime(0, audioContext.currentTime); // Start silent

            // 4. Connect the nodes: Oscillator -> Filter -> Gain -> Speakers
            oscillator.connect(filterNode);
            filterNode.connect(gainNode);
            gainNode.connect(audioContext.destination);

            oscillator.start(); // Start the oscillator, it will be silent until gain is > 0
        } catch (e) {
            console.error("Web Audio API is not supported in this browser", e);
            alert("Sorry, your browser doesn't support the Web Audio API needed for this to work!");
        }
    }

    // --- Event Handlers ---

    function startSound(event) {
        initAudio(); // Ensure audio is ready
        isPlaying = true;
        
        // Smoothly ramp up the volume
        gainNode.gain.cancelScheduledValues(audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(parseFloat(volumeSlider.value), audioContext.currentTime + 0.1);

        // Immediately update pitch and filter based on position
        updateSound(event);
    }

    function stopSound() {
        if (!isPlaying) return;
        isPlaying = false;

        // Smoothly ramp down the volume to avoid clicks
        gainNode.gain.cancelScheduledValues(audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.2);
    }

    function updateSound(event) {
        if (!isPlaying || !audioContext) return;
        event.preventDefault();

        const rect = stemController.getBoundingClientRect();
        const touch = event.touches ? event.touches[0] : event;

        // --- Y-Axis for Pitch (Frequency) ---
        // Map vertical position (0% at top, 100% at bottom) to a frequency range
        const yRatio = 1 - ((touch.clientY - rect.top) / rect.height);
        const baseFrequency = 110; // A4 note, but 2 octaves lower
        const noteRange = 24; // 2 octaves in semitones
        const semitone = Math.pow(2, 1 / 12);
        const frequency = baseFrequency * Math.pow(semitone, yRatio * noteRange) * Math.pow(2, currentOctave - 1);
        
        if (oscillator) {
            oscillator.frequency.linearRampToValueAtTime(frequency, audioContext.currentTime + 0.05);
        }

        // --- X-Axis for Filter ('Wah-Wah' Effect) ---
        // Map horizontal position (0% at left, 100% at right) to filter frequency and Q
        const xRatio = (touch.clientX - rect.left) / rect.width;
        const minFilterFreq = 350;
        const maxFilterFreq = 5000;
        const filterFreq = minFilterFreq + xRatio * (maxFilterFreq - minFilterFreq);
        
        // Q (Resonance) makes the 'wah' more pronounced
        const minQ = 0.5;
        const maxQ = 15;
        const filterQ = minQ + xRatio * (maxQ - minQ);

        if (filterNode) {
            filterNode.frequency.linearRampToValueAtTime(filterFreq, audioContext.currentTime + 0.05);
            filterNode.Q.linearRampToValueAtTime(filterQ, audioContext.currentTime + 0.05);
        }
    }

    // --- Control Panel Listeners ---

    volumeSlider.addEventListener('input', (e) => {
        if (gainNode && isPlaying) {
            gainNode.gain.linearRampToValueAtTime(parseFloat(e.target.value), audioContext.currentTime + 0.05);
        }
    });

    octaveSelect.addEventListener('change', (e) => {
        currentOctave = parseInt(e.target.value, 10);
    });

    waveformSelect.addEventListener('change', (e) => {
        if (oscillator) {
            oscillator.type = e.target.value;
        }
    });

    // --- Main Interaction Listeners ---

    // For Mouse
    stemController.addEventListener('mousedown', startSound);
    stemController.addEventListener('mousemove', updateSound);
    window.addEventListener('mouseup', stopSound); // Listen on window to catch mouseup outside the stem
    stemController.addEventListener('mouseleave', stopSound);

    // For Touch
    stemController.addEventListener('touchstart', startSound);
    stemController.addEventListener('touchmove', updateSound);
    window.addEventListener('touchend', stopSound);
});