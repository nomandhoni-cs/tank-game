class SoundManager {
    constructor() {
        this.sounds = {};
        this.enabled = true;
        this.volume = 0.5;
        this.loadSounds();
    }

    loadSounds() {
        // Load bullet hit sound
        this.sounds.bulletHit = new Audio('/soundeffects/bullet-hit.mp3');
        this.sounds.bulletHit.volume = this.volume;
        this.sounds.bulletHit.preload = 'auto';

        // Create multiple instances for overlapping sounds
        this.sounds.bulletHitPool = [];
        for (let i = 0; i < 5; i++) {
            const audio = new Audio('/soundeffects/bullet-hit.mp3');
            audio.volume = this.volume * 0.8;
            audio.preload = 'auto';
            this.sounds.bulletHitPool.push(audio);
        }

        // Add error handling
        Object.values(this.sounds).forEach(sound => {
            if (sound.addEventListener) {
                sound.addEventListener('error', (e) => {
                    console.warn('Failed to load sound:', e.target.src);
                });
            }
        });

        console.log('Sound manager initialized');
    }

    playBulletHit() {
        if (!this.enabled) return;

        try {
            // Find an available audio instance from the pool
            const availableSound = this.sounds.bulletHitPool.find(sound =>
                sound.paused || sound.ended || sound.currentTime === 0
            );

            if (availableSound) {
                availableSound.currentTime = 0;
                availableSound.play().catch(e => {
                    console.warn('Failed to play bullet hit sound:', e);
                });
            }
        } catch (error) {
            console.warn('Error playing bullet hit sound:', error);
        }
    }

    playShoot() {
        if (!this.enabled) return;

        try {
            // Create a simple shoot sound using Web Audio API
            this.createShootSound();
        } catch (error) {
            console.warn('Error playing shoot sound:', error);
        }
    }

    createShootSound() {
        // Create a synthetic shoot sound using Web Audio API
        const audioContext = this.getAudioContext();
        if (!audioContext) return;

        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        // Configure the sound
        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(200, audioContext.currentTime + 0.1);

        gainNode.gain.setValueAtTime(this.volume * 0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.1);
    }

    playExplosion() {
        if (!this.enabled) return;

        try {
            // Create explosion sound using Web Audio API
            this.createExplosionSound();
        } catch (error) {
            console.warn('Error playing explosion sound:', error);
        }
    }

    createExplosionSound() {
        const audioContext = this.getAudioContext();
        if (!audioContext) return;

        // Create noise for explosion
        const bufferSize = audioContext.sampleRate * 0.3; // 0.3 seconds
        const buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
        const output = buffer.getChannelData(0);

        // Generate white noise
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }

        const whiteNoise = audioContext.createBufferSource();
        whiteNoise.buffer = buffer;

        const bandpass = audioContext.createBiquadFilter();
        bandpass.type = 'bandpass';
        bandpass.frequency.value = 300;

        const gainNode = audioContext.createGain();
        gainNode.gain.setValueAtTime(this.volume * 0.5, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);

        whiteNoise.connect(bandpass);
        bandpass.connect(gainNode);
        gainNode.connect(audioContext.destination);

        whiteNoise.start(audioContext.currentTime);
        whiteNoise.stop(audioContext.currentTime + 0.3);
    }

    getAudioContext() {
        if (!this.audioContext) {
            try {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            } catch (error) {
                console.warn('Web Audio API not supported');
                return null;
            }
        }

        // Resume context if suspended (required by some browsers)
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume().catch(e => {
                console.warn('Failed to resume audio context:', e);
            });
        }

        return this.audioContext;
    }

    setVolume(volume) {
        this.volume = Math.max(0, Math.min(1, volume));

        // Update existing sounds
        Object.values(this.sounds).forEach(sound => {
            if (sound.volume !== undefined) {
                sound.volume = this.volume;
            } else if (Array.isArray(sound)) {
                sound.forEach(s => s.volume = this.volume);
            }
        });

        if (this.sounds.bulletHitPool) {
            this.sounds.bulletHitPool.forEach(sound => {
                sound.volume = this.volume * 0.8;
            });
        }
    }

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }

    mute() {
        this.enabled = false;
    }

    unmute() {
        this.enabled = true;
    }

    isEnabled() {
        return this.enabled;
    }
}