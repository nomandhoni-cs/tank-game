class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.network = new NetworkManager();
        this.soundManager = new SoundManager();

        // Game state
        this.gameState = 'menu'; // menu, lobby, playing, gameOver
        this.players = new Map();
        this.bullets = [];
        this.explosions = [];
        this.aiPlayers = [];
        this.walls = [];
        this.localPlayer = null;
        this.isMultiplayer = false;

        // Input handling
        this.keys = {};
        this.mouseX = 0;
        this.mouseY = 0;
        this.mouseAngle = 0;
        this.shooting = false;

        // Game loop
        this.lastTime = 0;
        this.running = false;

        // UI elements
        this.setupUI();
        this.setupCanvas();
        this.setupInput();
        this.setupNetworking();

        // Start game loop
        this.start();
    }

    setupUI() {
        // Menu buttons
        document.getElementById('multiplayerBtn').onclick = () => this.showMultiplayerSetup();
        document.getElementById('soloBtn').onclick = () => this.startSoloGame();
        document.getElementById('joinGameBtn').onclick = () => this.joinMultiplayerGame();
        document.getElementById('backToMenuBtn').onclick = () => this.showMenu();
        document.getElementById('startGameBtn').onclick = () => this.startMultiplayerGame();
        document.getElementById('playAgainBtn').onclick = () => this.playAgain();
        document.getElementById('mainMenuBtn').onclick = () => this.showMenu();

        // Sound controls
        document.getElementById('soundToggle').onclick = () => this.toggleSound();

        // Player name input
        document.getElementById('playerName').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.joinMultiplayerGame();
            }
        });
    }

    setupCanvas() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    resizeCanvas() {
        this.canvas.width = Math.min(window.innerWidth - 20, 1200);
        this.canvas.height = Math.min(window.innerHeight - 100, 800);
    }

    setupInput() {
        // Keyboard input
        document.addEventListener('keydown', (e) => {
            this.keys[e.key.toLowerCase()] = true;
            this.keys[e.code] = true;

            if (e.key === ' ' || e.key === 'Spacebar') {
                e.preventDefault();
                this.shooting = true;
            }
        });

        document.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
            this.keys[e.code] = false;

            if (e.key === ' ' || e.key === 'Spacebar') {
                this.shooting = false;
            }
        });

        // Mouse input
        this.canvas.addEventListener('mousemove', (e) => {
            let rect = this.canvas.getBoundingClientRect();
            this.mouseX = e.clientX - rect.left;
            this.mouseY = e.clientY - rect.top;

            if (this.localPlayer) {
                this.mouseAngle = Math.atan2(
                    this.mouseY - this.localPlayer.y,
                    this.mouseX - this.localPlayer.x
                );
            }
        });

        this.canvas.addEventListener('mousedown', (e) => {
            if (e.button === 0) { // Left click
                this.shooting = true;
            }
        });

        this.canvas.addEventListener('mouseup', (e) => {
            if (e.button === 0) { // Left click
                this.shooting = false;
            }
        });

        // Prevent context menu
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    setupNetworking() {
        this.network.on('connected', () => {
            console.log('Connected to server');
            this.updateConnectionStatus('connected', 'Connected');
        });

        this.network.on('game-state', (gameState) => {
            this.handleServerGameState(gameState);
        });

        this.network.on('player-joined', (data) => {
            this.addKillFeedMessage(`${data.playerName} joined the game`);
        });

        this.network.on('player-left', (data) => {
            this.addKillFeedMessage(`${data.playerName} left the game`);
        });

        this.network.on('game-started', () => {
            this.gameState = 'playing';
            this.showGame();
        });

        this.network.on('game-over', (data) => {
            this.handleGameOver(data);
        });

        this.network.on('player-killed', (data) => {
            this.handlePlayerKilled(data);
        });

        this.network.on('bullet-hit', (data) => {
            this.soundManager.playBulletHit();
        });

        this.network.on('lobby-update', (data) => {
            this.updateLobby(data);
        });

        this.network.on('disconnected', (reason) => {
            this.updateConnectionStatus('disconnected', 'Disconnected');
        });

        this.network.on('reconnected', () => {
            this.updateConnectionStatus('connected', 'Reconnected');
        });

        this.network.on('reconnect_error', () => {
            this.updateConnectionStatus('disconnected', 'Connection Failed');
        });
    }

    start() {
        this.running = true;
        this.gameLoop();
    }

    gameLoop(currentTime = 0) {
        if (!this.running) return;

        let deltaTime = currentTime - this.lastTime;
        this.lastTime = currentTime;

        this.update(deltaTime);
        this.render();

        requestAnimationFrame((time) => this.gameLoop(time));
    }

    update(deltaTime) {
        if (this.gameState !== 'playing') return;

        if (this.isMultiplayer) {
            this.updateMultiplayer(deltaTime);
        } else {
            this.updateSolo(deltaTime);
        }

        // Update explosions
        this.explosions = this.explosions.filter(explosion => explosion.update(deltaTime));
    }

    updateMultiplayer(deltaTime) {
        // Send input to server
        if (this.localPlayer) {
            let input = {
                keys: this.keys,
                mouseAngle: this.mouseAngle,
                shooting: this.shooting
            };
            this.network.sendInput(input);

            // Play shoot sound for local player
            if (this.shooting && this.localPlayer.canShoot()) {
                this.soundManager.playShoot();
            }
        }

        // Update local prediction for smooth movement
        if (this.localPlayer) {
            this.localPlayer.update(this.keys, this.mouseAngle, deltaTime);
        }
    }

    updateSolo(deltaTime) {
        // Update local player
        if (this.localPlayer) {
            this.localPlayer.update(this.keys, this.mouseAngle, deltaTime);

            // Handle shooting
            if (this.shooting && this.localPlayer.canShoot()) {
                let bullet = this.localPlayer.shoot();
                if (bullet) {
                    this.bullets.push(bullet);
                    this.soundManager.playShoot();
                }
            }
        }

        // Update AI players
        this.aiPlayers.forEach(ai => {
            let bullet = ai.update([this.localPlayer, ...this.aiPlayers], this.bullets, this.walls, deltaTime);
            if (bullet) {
                this.bullets.push(bullet);
                this.soundManager.playShoot();
            }
        });

        // Update bullets
        this.bullets = this.bullets.filter(bullet => {
            if (!bullet.update(deltaTime)) return false;

            // Check wall collisions
            if (bullet.checkWallCollision(this.walls)) {
                this.createExplosion(bullet.x, bullet.y, 20);
                this.soundManager.playBulletHit();
                return false;
            }

            // Check player collisions
            let allPlayers = [this.localPlayer, ...this.aiPlayers];
            for (let player of allPlayers) {
                if (bullet.checkCollision(player)) {
                    let killed = player.takeDamage(bullet.damage);
                    this.createExplosion(bullet.x, bullet.y, 25);
                    this.soundManager.playBulletHit();

                    if (killed) {
                        this.handlePlayerDeath(player, bullet.ownerId);
                        this.soundManager.playExplosion();
                    }

                    return false;
                }
            }

            // Check canvas bounds
            return bullet.x >= 0 && bullet.x <= this.canvas.width &&
                bullet.y >= 0 && bullet.y <= this.canvas.height;
        });

        // Update UI
        this.updateUI();
    }

    handlePlayerDeath(player, killerId) {
        if (killerId === this.localPlayer.id) {
            this.localPlayer.kills++;
            this.addKillFeedMessage(`You killed ${player.name}`);
        } else {
            let killer = this.aiPlayers.find(ai => ai.id === killerId);
            if (killer) {
                killer.kills++;
                this.addKillFeedMessage(`${killer.name} killed ${player.name}`);
            }
        }

        // Respawn after delay
        setTimeout(() => {
            if (player.isAI) {
                player.respawn(
                    Math.random() * (this.canvas.width - 100) + 50,
                    Math.random() * (this.canvas.height - 100) + 50
                );
            } else {
                this.localPlayer.respawn(
                    Math.random() * (this.canvas.width - 100) + 50,
                    Math.random() * (this.canvas.height - 100) + 50
                );
            }
        }, 3000);
    }

    render() {
        // Clear canvas with smooth gradient background
        const gradient = this.ctx.createLinearGradient(0, 0, this.canvas.width, this.canvas.height);
        gradient.addColorStop(0, '#2c3e50');
        gradient.addColorStop(0.5, '#34495e');
        gradient.addColorStop(1, '#2c3e50');
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        if (this.gameState !== 'playing') return;

        // Render walls
        this.renderWalls();

        // Render players
        if (this.isMultiplayer) {
            this.players.forEach(player => player.render(this.ctx));
        } else {
            if (this.localPlayer) this.localPlayer.render(this.ctx);
            this.aiPlayers.forEach(ai => ai.render(this.ctx));
        }

        // Render bullets
        this.bullets.forEach(bullet => bullet.render(this.ctx));

        // Render explosions
        this.explosions.forEach(explosion => explosion.render(this.ctx));

        // Render minimap
        this.renderMinimap();
    }

    renderWalls() {
        this.ctx.fillStyle = '#34495e';
        this.ctx.strokeStyle = '#2c3e50';
        this.ctx.lineWidth = 2;

        this.walls.forEach(wall => {
            this.ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
            this.ctx.strokeRect(wall.x, wall.y, wall.width, wall.height);
        });
    }

    renderMinimap() {
        let minimapSize = 150;
        let minimapX = this.canvas.width - minimapSize - 10;
        let minimapY = this.canvas.height - minimapSize - 10;

        // Minimap background
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        this.ctx.fillRect(minimapX, minimapY, minimapSize, minimapSize);

        this.ctx.strokeStyle = '#fff';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(minimapX, minimapY, minimapSize, minimapSize);

        // Scale factors
        let scaleX = minimapSize / this.canvas.width;
        let scaleY = minimapSize / this.canvas.height;

        // Draw players on minimap
        let allPlayers = this.isMultiplayer ?
            Array.from(this.players.values()) :
            [this.localPlayer, ...this.aiPlayers].filter(p => p && p.alive);

        allPlayers.forEach(player => {
            if (!player || !player.alive) return;

            let x = minimapX + player.x * scaleX;
            let y = minimapY + player.y * scaleY;

            this.ctx.fillStyle = player.color;
            this.ctx.beginPath();
            this.ctx.arc(x, y, 3, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }

    // UI Management
    showMenu() {
        this.gameState = 'menu';
        document.getElementById('menu').style.display = 'flex';
        document.getElementById('lobby').style.display = 'none';
        document.getElementById('gameContainer').style.display = 'none';
        document.getElementById('gameOver').style.display = 'none';
    }

    showMultiplayerSetup() {
        document.getElementById('playerNameInput').style.display = 'block';
        document.getElementById('playerName').focus();
    }

    showLobby() {
        this.gameState = 'lobby';
        document.getElementById('menu').style.display = 'none';
        document.getElementById('lobby').style.display = 'flex';
        document.getElementById('gameContainer').style.display = 'none';
        document.getElementById('gameOver').style.display = 'none';
    }

    showGame() {
        document.getElementById('menu').style.display = 'none';
        document.getElementById('lobby').style.display = 'none';
        document.getElementById('gameContainer').style.display = 'flex';
        document.getElementById('gameOver').style.display = 'none';
    }

    showGameOver() {
        this.gameState = 'gameOver';
        document.getElementById('menu').style.display = 'none';
        document.getElementById('lobby').style.display = 'none';
        document.getElementById('gameContainer').style.display = 'none';
        document.getElementById('gameOver').style.display = 'flex';
    }

    // Game Actions
    startSoloGame() {
        this.isMultiplayer = false;
        this.gameState = 'playing';

        // Create local player
        this.localPlayer = new Tank('player', 'You',
            this.canvas.width / 2, this.canvas.height / 2, '#3498db');

        // Create AI opponents
        this.aiPlayers = [];
        let aiNames = ['Alpha', 'Beta', 'Gamma', 'Delta'];
        let difficulties = ['easy', 'medium', 'hard'];

        for (let i = 0; i < 3; i++) {
            let ai = new AITank(
                `ai_${i}`,
                aiNames[i],
                Math.random() * (this.canvas.width - 100) + 50,
                Math.random() * (this.canvas.height - 100) + 50,
                difficulties[i % difficulties.length]
            );
            this.aiPlayers.push(ai);
        }

        // Create some walls for cover
        this.createWalls();

        this.showGame();
    }

    joinMultiplayerGame() {
        let playerName = document.getElementById('playerName').value.trim();
        if (!playerName) {
            alert('Please enter your name');
            return;
        }

        this.isMultiplayer = true;
        this.network.connect();

        setTimeout(() => {
            if (this.network.isConnected()) {
                this.network.joinGame(playerName);
                this.showLobby();
            } else {
                alert('Could not connect to server');
            }
        }, 1000);
    }

    startMultiplayerGame() {
        this.network.startGame();
    }

    playAgain() {
        if (this.isMultiplayer) {
            this.showLobby();
        } else {
            this.startSoloGame();
        }
    }

    createWalls() {
        this.walls = [
            { x: 200, y: 150, width: 100, height: 20 },
            { x: 500, y: 300, width: 20, height: 100 },
            { x: 300, y: 500, width: 150, height: 20 },
            { x: 700, y: 200, width: 20, height: 120 },
            { x: 100, y: 400, width: 80, height: 20 }
        ];
    }

    createExplosion(x, y, size = 30) {
        this.explosions.push(new Explosion(x, y, size));
    }

    updateUI() {
        if (!this.localPlayer) return;

        // Update health bar
        let healthPercent = (this.localPlayer.health / this.localPlayer.maxHealth) * 100;
        document.getElementById('healthFill').style.width = healthPercent + '%';
        document.getElementById('healthText').textContent =
            `${this.localPlayer.health}/${this.localPlayer.maxHealth}`;

        // Update ammo counter
        document.getElementById('ammoCount').textContent = this.localPlayer.ammo;

        // Update scores
        this.updateScores();
    }

    updateScores() {
        let scoresDiv = document.getElementById('playerScores');
        let allPlayers = [this.localPlayer, ...this.aiPlayers].filter(p => p);

        scoresDiv.innerHTML = '<h4>Scores</h4>';
        allPlayers.forEach(player => {
            let scoreItem = document.createElement('div');
            scoreItem.className = 'score-item';
            scoreItem.innerHTML = `
                <span>${player.name}</span>
                <span>${player.kills}/${player.deaths}</span>
            `;
            scoresDiv.appendChild(scoreItem);
        });
    }

    addKillFeedMessage(message) {
        let killFeed = document.getElementById('killFeed');
        let messageDiv = document.createElement('div');
        messageDiv.className = 'kill-message';
        messageDiv.textContent = message;

        killFeed.insertBefore(messageDiv, killFeed.firstChild);

        // Remove old messages
        while (killFeed.children.length > 5) {
            killFeed.removeChild(killFeed.lastChild);
        }

        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.parentNode.removeChild(messageDiv);
            }
        }, 5000);
    }

    // Multiplayer event handlers
    handleServerGameState(gameState) {
        // Update players from server
        this.players.clear();
        gameState.players.forEach(playerData => {
            let player = new Tank(
                playerData.id,
                playerData.name,
                playerData.x,
                playerData.y,
                playerData.color
            );

            // Copy all properties
            Object.assign(player, playerData);
            this.players.set(player.id, player);

            // Set local player reference
            if (player.name === this.network.getPlayerName()) {
                this.localPlayer = player;
            }
        });

        // Update bullets
        this.bullets = gameState.bullets.map(bulletData => {
            let bullet = new Bullet(
                bulletData.id,
                bulletData.x,
                bulletData.y,
                bulletData.angle,
                bulletData.ownerId
            );
            Object.assign(bullet, bulletData);
            return bullet;
        });
    }

    handlePlayerKilled(data) {
        this.addKillFeedMessage(`${data.killerName} killed ${data.victimName}`);
        this.createExplosion(data.x, data.y, 35);
        this.soundManager.playExplosion();
    }

    handleGameOver(data) {
        document.getElementById('finalScores').innerHTML =
            '<h3>Final Scores</h3>' +
            data.scores.map(score =>
                `<div>${score.name}: ${score.kills} kills</div>`
            ).join('');

        this.showGameOver();
    }

    updateLobby(data) {
        let playerList = document.getElementById('playerList');
        playerList.innerHTML = '<h3>Players:</h3>';

        data.players.forEach(player => {
            let playerDiv = document.createElement('div');
            playerDiv.className = 'player-item';
            playerDiv.textContent = player.name;
            playerList.appendChild(playerDiv);
        });

        // Show start button if enough players
        let startBtn = document.getElementById('startGameBtn');
        if (data.players.length >= 2) {
            startBtn.style.display = 'block';
        } else {
            startBtn.style.display = 'none';
        }
    }

    toggleSound() {
        const enabled = this.soundManager.toggle();
        const soundToggle = document.getElementById('soundToggle');
        soundToggle.textContent = enabled ? '🔊' : '🔇';
        soundToggle.title = enabled ? 'Mute sounds' : 'Enable sounds';
    }

    updateConnectionStatus(status, text) {
        const statusElement = document.getElementById('connectionStatus');
        const textElement = document.getElementById('connectionText');

        if (statusElement && textElement) {
            statusElement.className = `connection-status ${status}`;
            textElement.textContent = text;
        }
    }
}

// Start the game when page loads
window.addEventListener('load', () => {
    new Game();
});