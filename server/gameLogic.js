class GameLogic {
    constructor() {
        this.players = new Map();
        this.bullets = [];
        this.walls = [];
        this.events = [];
        this.gameStartTime = 0;
        this.mapWidth = 1200;
        this.mapHeight = 800;

        // Initialize walls
        this.initializeWalls();
    }

    initialize(players) {
        this.players.clear();
        this.bullets = [];
        this.events = [];
        this.gameStartTime = Date.now();

        // Add players to the game
        players.forEach(player => {
            this.players.set(player.id, player);
        });

        console.log(`Game initialized with ${players.length} players`);
    }

    initializeWalls() {
        this.walls = [
            { x: 200, y: 150, width: 100, height: 20 },
            { x: 500, y: 300, width: 20, height: 100 },
            { x: 300, y: 500, width: 150, height: 20 },
            { x: 700, y: 200, width: 20, height: 120 },
            { x: 100, y: 400, width: 80, height: 20 },
            { x: 900, y: 100, width: 100, height: 20 },
            { x: 50, y: 200, width: 20, height: 100 },
            { x: 600, y: 600, width: 120, height: 20 }
        ];
    }

    update(deltaTime) {
        // Update all players
        this.players.forEach(player => {
            player.update(deltaTime);
        });

        // Update bullets
        this.updateBullets(deltaTime);

        // Check collisions
        this.checkCollisions();

        // Return current game state
        return this.getGameState();
    }

    updateBullets(deltaTime) {
        this.bullets = this.bullets.filter(bullet => {
            // Update bullet position
            bullet.x += bullet.velocityX;
            bullet.y += bullet.velocityY;

            // Check if bullet is still alive
            let age = Date.now() - bullet.createdAt;
            if (age > bullet.life) {
                return false;
            }

            // Check map boundaries
            if (bullet.x < 0 || bullet.x > this.mapWidth ||
                bullet.y < 0 || bullet.y > this.mapHeight) {
                return false;
            }

            // Check wall collisions
            if (this.checkBulletWallCollision(bullet)) {
                return false;
            }

            return true;
        });
    }

    checkCollisions() {
        // Check bullet-player collisions
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            let bullet = this.bullets[i];
            let hit = false;

            this.players.forEach(player => {
                if (player.id !== bullet.ownerId && player.alive) {
                    if (this.checkBulletPlayerCollision(bullet, player)) {
                        // Player hit
                        let killed = player.takeDamage(bullet.damage);

                        // Add hit event
                        this.events.push({
                            type: 'bullet-hit',
                            bulletId: bullet.id,
                            targetId: player.id,
                            damage: bullet.damage,
                            x: bullet.x,
                            y: bullet.y
                        });

                        if (killed) {
                            // Player killed
                            let killer = this.players.get(bullet.ownerId);
                            if (killer) {
                                killer.kills++;
                            }

                            this.events.push({
                                type: 'player-killed',
                                victimId: player.id,
                                killerId: bullet.ownerId,
                                victimName: player.name,
                                killerName: killer ? killer.name : 'Unknown',
                                x: player.x,
                                y: player.y
                            });

                            // Schedule respawn
                            setTimeout(() => {
                                if (this.players.has(player.id)) {
                                    let spawnPos = this.getSpawnPosition();
                                    player.respawn(spawnPos);
                                }
                            }, 3000);
                        }

                        hit = true;
                    }
                }
            });

            if (hit) {
                this.bullets.splice(i, 1);
            }
        }
    }

    checkBulletPlayerCollision(bullet, player) {
        let playerBounds = player.getBounds();
        return bullet.x >= playerBounds.x &&
            bullet.x <= playerBounds.x + playerBounds.width &&
            bullet.y >= playerBounds.y &&
            bullet.y <= playerBounds.y + playerBounds.height;
    }

    checkBulletWallCollision(bullet) {
        for (let wall of this.walls) {
            if (bullet.x >= wall.x &&
                bullet.x <= wall.x + wall.width &&
                bullet.y >= wall.y &&
                bullet.y <= wall.y + wall.height) {
                return true;
            }
        }
        return false;
    }

    handlePlayerInput(playerId, input) {
        let player = this.players.get(playerId);
        if (player && player.alive) {
            player.updateInput(input);

            // Handle shooting
            if (input.shooting && player.canShoot()) {
                let bullet = player.shoot();
                if (bullet) {
                    this.bullets.push(bullet);
                }
            }
        }
    }

    handlePlayerShoot(playerId, bulletData) {
        let player = this.players.get(playerId);
        if (player && player.alive && player.canShoot()) {
            let bullet = player.shoot();
            if (bullet) {
                this.bullets.push(bullet);
            }
        }
    }

    shouldEndGame() {
        // Game ends when only one player is alive or after 10 minutes
        let alivePlayers = Array.from(this.players.values()).filter(p => p.alive);
        let gameTime = Date.now() - this.gameStartTime;

        return alivePlayers.length <= 1 || gameTime > 600000; // 10 minutes
    }

    getGameState() {
        return {
            players: Array.from(this.players.values()).map(p => p.serialize()),
            bullets: this.bullets.map(bullet => ({
                id: bullet.id,
                x: bullet.x,
                y: bullet.y,
                angle: bullet.angle,
                ownerId: bullet.ownerId
            })),
            walls: this.walls,
            gameTime: Date.now() - this.gameStartTime
        };
    }

    getEvents() {
        let events = [...this.events];
        this.events = []; // Clear events after getting them
        return events;
    }

    getSpawnPosition() {
        let attempts = 0;
        let maxAttempts = 50;

        while (attempts < maxAttempts) {
            let x = Math.random() * (this.mapWidth - 100) + 50;
            let y = Math.random() * (this.mapHeight - 100) + 50;

            // Check if spawn position is clear
            if (this.isSpawnPositionClear(x, y)) {
                return { x, y };
            }

            attempts++;
        }

        // Fallback to center if no clear position found
        return { x: this.mapWidth / 2, y: this.mapHeight / 2 };
    }

    isSpawnPositionClear(x, y) {
        let spawnRadius = 50;

        // Check walls
        for (let wall of this.walls) {
            if (x + spawnRadius > wall.x && x - spawnRadius < wall.x + wall.width &&
                y + spawnRadius > wall.y && y - spawnRadius < wall.y + wall.height) {
                return false;
            }
        }

        // Check other players
        for (let player of this.players.values()) {
            if (player.alive) {
                let distance = Math.sqrt((x - player.x) ** 2 + (y - player.y) ** 2);
                if (distance < spawnRadius * 2) {
                    return false;
                }
            }
        }

        return true;
    }

    getLeaderboard() {
        return Array.from(this.players.values())
            .map(player => ({
                id: player.id,
                name: player.name,
                kills: player.kills,
                deaths: player.deaths,
                score: player.kills * 100 - player.deaths * 50
            }))
            .sort((a, b) => b.score - a.score);
    }

    reset() {
        this.players.clear();
        this.bullets = [];
        this.events = [];
        this.gameStartTime = 0;
    }
}

module.exports = GameLogic;