const Player = require('./player');
const GameLogic = require('./gameLogic');

class GameRoom {
    constructor(id, io) {
        this.id = id;
        this.io = io;
        this.players = new Map();
        this.gameLogic = new GameLogic();
        this.gameState = 'lobby'; // lobby, playing, finished
        this.maxPlayers = 5;
        this.minPlayers = 2;
        this.gameLoop = null;
        this.tickRate = 20; // 20 updates per second
        this.lastUpdate = Date.now();
    }

    canJoin() {
        return this.players.size < this.maxPlayers && this.gameState === 'lobby';
    }

    canStart() {
        return this.players.size >= this.minPlayers && this.gameState === 'lobby';
    }

    isEmpty() {
        return this.players.size === 0;
    }

    isGameActive() {
        return this.gameState === 'playing';
    }

    addPlayer(playerData) {
        if (!this.canJoin()) {
            throw new Error('Room is full or game in progress');
        }

        const player = new Player(
            playerData.id,
            playerData.name,
            this.getSpawnPosition(),
            this.getPlayerColor()
        );

        this.players.set(playerData.id, player);

        // Notify other players
        playerData.socket.to(this.id).emit('player-joined', {
            playerId: player.id,
            playerName: player.name
        });

        console.log(`Player ${player.name} added to room ${this.id}`);
    }

    removePlayer(playerId) {
        const player = this.players.get(playerId);
        if (player) {
            this.players.delete(playerId);
            console.log(`Player ${player.name} removed from room ${this.id}`);

            // If game is active and no players left, end game
            if (this.gameState === 'playing' && this.players.size === 0) {
                this.endGame();
            }
        }
    }

    getPlayerList() {
        return Array.from(this.players.values()).map(player => ({
            id: player.id,
            name: player.name,
            color: player.color
        }));
    }

    startGame() {
        if (!this.canStart()) return;

        this.gameState = 'playing';
        this.gameLogic.initialize(Array.from(this.players.values()));

        // Start game loop
        this.gameLoop = setInterval(() => {
            this.update();
        }, 1000 / this.tickRate);

        console.log(`Game started in room ${this.id} with ${this.players.size} players`);
    }

    update() {
        if (this.gameState !== 'playing') return;

        const now = Date.now();
        const deltaTime = now - this.lastUpdate;
        this.lastUpdate = now;

        // Update game logic
        const gameState = this.gameLogic.update(deltaTime);

        // Check for game end conditions
        if (this.gameLogic.shouldEndGame()) {
            this.endGame();
            return;
        }

        // Broadcast game state to all players
        this.io.to(this.id).emit('game-state', gameState);

        // Handle game events
        const events = this.gameLogic.getEvents();
        events.forEach(event => {
            this.handleGameEvent(event);
        });
    }

    handlePlayerInput(playerId, input) {
        const player = this.players.get(playerId);
        if (player && this.gameState === 'playing') {
            this.gameLogic.handlePlayerInput(playerId, input);
        }
    }

    handlePlayerShoot(playerId, bulletData) {
        const player = this.players.get(playerId);
        if (player && this.gameState === 'playing') {
            this.gameLogic.handlePlayerShoot(playerId, bulletData);
        }
    }

    handleGameEvent(event) {
        switch (event.type) {
            case 'player-killed':
                this.io.to(this.id).emit('player-killed', {
                    victimId: event.victimId,
                    killerId: event.killerId,
                    victimName: event.victimName,
                    killerName: event.killerName,
                    x: event.x,
                    y: event.y
                });
                break;

            case 'bullet-hit':
                this.io.to(this.id).emit('bullet-hit', {
                    bulletId: event.bulletId,
                    targetId: event.targetId,
                    damage: event.damage,
                    x: event.x,
                    y: event.y
                });
                break;
        }
    }

    endGame() {
        if (this.gameLoop) {
            clearInterval(this.gameLoop);
            this.gameLoop = null;
        }

        this.gameState = 'finished';

        // Calculate final scores
        const scores = Array.from(this.players.values())
            .map(player => ({
                id: player.id,
                name: player.name,
                kills: player.kills,
                deaths: player.deaths,
                score: player.kills * 100 - player.deaths * 50
            }))
            .sort((a, b) => b.score - a.score);

        // Send game over event
        this.io.to(this.id).emit('game-over', {
            winner: scores[0],
            scores: scores
        });

        console.log(`Game ended in room ${this.id}`);

        // Reset room to lobby state after delay
        setTimeout(() => {
            this.resetToLobby();
        }, 5000);
    }

    resetToLobby() {
        this.gameState = 'lobby';
        this.gameLogic = new GameLogic();

        // Reset player stats
        this.players.forEach(player => {
            player.reset();
        });

        // Send lobby update
        this.io.to(this.id).emit('lobby-update', {
            players: this.getPlayerList(),
            roomId: this.id
        });

        console.log(`Room ${this.id} reset to lobby`);
    }

    getSpawnPosition() {
        // Simple spawn position generation
        // In a real game, you'd want to ensure spawns don't overlap
        const mapWidth = 1200;
        const mapHeight = 800;
        const margin = 100;

        return {
            x: Math.random() * (mapWidth - margin * 2) + margin,
            y: Math.random() * (mapHeight - margin * 2) + margin
        };
    }

    getPlayerColor() {
        const colors = ['#3498db', '#e74c3c', '#2ecc71', '#f39c12', '#9b59b6'];
        const usedColors = Array.from(this.players.values()).map(p => p.color);

        for (let color of colors) {
            if (!usedColors.includes(color)) {
                return color;
            }
        }

        // Fallback to random color if all are used
        return colors[Math.floor(Math.random() * colors.length)];
    }
}

module.exports = GameRoom;