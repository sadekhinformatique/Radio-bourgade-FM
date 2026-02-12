// Radio Burkina FM Player Logic
class RadioPlayer {
    constructor() {
        this.audio = document.getElementById('audio-player');
        this.playBtn = document.getElementById('play-btn');
        this.playIcon = document.getElementById('play-icon');
        this.volumeSlider = document.getElementById('volume-slider');
        this.volumeBar = document.getElementById('volume-bar');
        this.volumeIcon = document.getElementById('volume-icon');
        this.volumeText = document.getElementById('volume-text');
        this.muteBtn = document.getElementById('mute-btn');
        this.statusText = document.getElementById('status-text');
        this.statusDot = document.getElementById('status-dot');
        this.logo = document.getElementById('station-logo');
        this.canvas = document.getElementById('visualizer');
        this.ctx = this.canvas.getContext('2d');
        
        this.isPlaying = false;
        this.isMuted = false;
        this.previousVolume = 100;
        this.audioContext = null;
        this.analyser = null;
        this.dataArray = null;
        this.animationId = null;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupCanvas();
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    setupEventListeners() {
        // Play/Pause button
        this.playBtn.addEventListener('click', () => this.togglePlay());

        // Volume slider
        this.volumeSlider.addEventListener('input', (e) => {
            this.setVolume(e.target.value);
        });

        // Mute button
        this.muteBtn.addEventListener('click', () => this.toggleMute());

        // Audio events
        this.audio.addEventListener('play', () => this.onPlay());
        this.audio.addEventListener('pause', () => this.onPause());
        this.audio.addEventListener('waiting', () => this.onBuffering());
        this.audio.addEventListener('canplay', () => this.onReady());
        this.audio.addEventListener('error', () => this.onError());
        this.audio.addEventListener('volumechange', () => this.updateVolumeIcon());
    }

    setupCanvas() {
        // Set canvas size
        this.canvas.width = this.canvas.offsetWidth;
        this.canvas.height = this.canvas.offsetHeight;
    }

    resizeCanvas() {
        this.canvas.width = this.canvas.offsetWidth;
        this.canvas.height = this.canvas.offsetHeight;
    }

    async togglePlay() {
        if (this.isPlaying) {
            this.audio.pause();
        } else {
            try {
                // Initialize audio context on first play (browser requirement)
                if (!this.audioContext) {
                    this.initAudioContext();
                }
                await this.audio.play();
            } catch (error) {
                console.error('Playback failed:', error);
                this.statusText.textContent = 'Erreur de lecture';
                this.statusDot.className = 'w-2 h-2 rounded-full bg-red-500';
            }
        }
    }

    initAudioContext() {
        try {
            // Check if audio context already exists
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            
            // Check if already connected to avoid multiple connections
            if (this.analyser) return;
            
            const source = this.audioContext.createMediaElementSource(this.audio);
            this.analyser = this.audioContext.createAnalyser();
            
            this.analyser.fftSize = 256;
            this.analyser.smoothingTimeConstant = 0.8;
            
            source.connect(this.analyser);
            this.analyser.connect(this.audioContext.destination);
            
            const bufferLength = this.analyser.frequencyBinCount;
            this.dataArray = new Uint8Array(bufferLength);
            
            this.drawVisualizer();
        } catch (e) {
            console.error('Web Audio API error:', e);
            // Continue without visualizer if it fails
            this.analyser = null;
            this.dataArray = null;
        }
    }

    drawVisualizer() {
        if (!this.isPlaying || !this.analyser || !this.dataArray) {
            // Clear canvas when not playing or not ready
            if (this.ctx) {
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            }
            return;
        }

        this.animationId = requestAnimationFrame(() => this.drawVisualizer());
        
        try {
            this.analyser.getByteFrequencyData(this.dataArray);
            
            const width = this.canvas.width;
            const height = this.canvas.height;
            const barWidth = (width / this.dataArray.length) * 2.5;
            let barHeight;
            let x = 0;

            this.ctx.clearRect(0, 0, width, height);

            for (let i = 0; i < this.dataArray.length; i++) {
                barHeight = (this.dataArray[i] / 255) * height * 0.8;
                
                // Gradient colors based on logo (Red, Yellow, Green)
                const gradient = this.ctx.createLinearGradient(0, height, 0, height - barHeight);
                gradient.addColorStop(0, '#22c55e');  // Green
                gradient.addColorStop(0.5, '#eab308'); // Yellow
                gradient.addColorStop(1, '#ef4444');   // Red
                
                this.ctx.fillStyle = gradient;
                
                // Rounded bars
                this.ctx.beginPath();
                this.ctx.roundRect(x, height - barHeight, barWidth - 1, barHeight, 4);
                this.ctx.fill();
                
                x += barWidth + 1;
            }
        } catch (e) {
            console.error('Visualizer error:', e);
        }
    }

    onPlay() {
        this.isPlaying = true;
        this.playIcon.setAttribute('data-lucide', 'pause');
        lucide.createIcons();
        this.statusText.textContent = 'En direct';
        this.statusDot.className = 'w-2 h-2 rounded-full bg-green-500 animate-pulse';
        this.logo.classList.add('animate-spin-slow');
        
        // Restart visualizer if needed
        if (this.audioContext && this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        if (this.analyser && !this.animationId) {
            this.drawVisualizer();
        }
    }

    onPause() {
        this.isPlaying = false;
        this.playIcon.setAttribute('data-lucide', 'play');
        lucide.createIcons();
        this.statusText.textContent = 'En pause';
        this.statusDot.className = 'w-2 h-2 rounded-full bg-yellow-500';
        this.logo.classList.remove('animate-spin-slow');
        
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }

    onBuffering() {
        this.statusText.textContent = 'Chargement...';
        this.statusDot.className = 'w-2 h-2 rounded-full bg-yellow-500 animate-ping';
    }

    onReady() {
        if (this.isPlaying) {
            this.statusText.textContent = 'En direct';
            this.statusDot.className = 'w-2 h-2 rounded-full bg-green-500 animate-pulse';
        }
    }

    onError() {
        this.statusText.textContent = 'Erreur de connexion';
        this.statusDot.className = 'w-2 h-2 rounded-full bg-red-500';
        this.isPlaying = false;
        this.playIcon.setAttribute('data-lucide', 'play');
        lucide.createIcons();
        this.logo.classList.remove('animate-spin-slow');
    }

    setVolume(value) {
        const volume = value / 100;
        this.audio.volume = volume;
        this.volumeBar.style.width = value + '%';
        this.volumeText.textContent = value + '%';
        
        if (volume > 0 && this.isMuted) {
            this.isMuted = false;
            this.audio.muted = false;
        }
        
        this.updateVolumeIcon();
    }

    toggleMute() {
        if (this.isMuted) {
            this.audio.muted = false;
            this.isMuted = false;
            this.volumeSlider.value = this.previousVolume;
            this.setVolume(this.previousVolume);
        } else {
            this.previousVolume = this.volumeSlider.value;
            this.audio.muted = true;
            this.isMuted = true;
            this.volumeBar.style.width = '0%';
            this.volumeText.textContent = '0%';
        }
        this.updateVolumeIcon();
    }

    updateVolumeIcon() {
        const volume = this.audio.volume;
        const muted = this.audio.muted || volume === 0;
        
        let iconName = 'volume-2';
        if (muted || volume === 0) {
            iconName = 'volume-x';
        } else if (volume < 0.5) {
            iconName = 'volume-1';
        }
        
        this.volumeIcon.setAttribute('data-lucide', iconName);
        lucide.createIcons();
    }
}

// Initialize player when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new RadioPlayer();
});

// Prevent sleep/screen lock on mobile (if supported)
if ('wakeLock' in navigator) {
    let wakeLock = null;
    
    const requestWakeLock = async () => {
        try {
            wakeLock = await navigator.wakeLock.request('screen');
        } catch (err) {
            console.log('Wake Lock not granted:', err);
        }
    };
    
    document.addEventListener('click', () => {
        if (!wakeLock) requestWakeLock();
    }, { once: true });
}