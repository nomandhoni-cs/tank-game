class AITank extends Tank {
    constructor(id, name, x, y, difficulty = 'medium') {
        super(id, name, x, y, '#e74c3c');
        this.isAI = true;
        this.difficulty = difficulty;
        this.state = 'patrol';
        this.target = null;
        this.lastStateChange = Date.now();
        this.patrolTarget = { x: x, y: y };
        this.lastShot = 0;
        this.reactionTime = this.getReactionTime();
        this.accuracy = this.getAccuracy();
        this.aggressiveness = this.getAggressiveness();
        this.lastDecision = Date.now();
        this.decisionInterval = this.getDecisionInterval();

        // Pathfinding
        this.path = [];
        this.currentPathIndex = 0;

        // Memory of player positions
        this.playerMemory = new Map();
        this.memoryDuration = 3000; // Remember player positions for 3 seconds
    }

    getReactionTime() {
        switch (this.difficulty) {
            case 'easy': return 800;
            case 'medium': return 400;
            case 'hard': return 150;
            default: return 400;
        }
    }

    getAccuracy() {
        switch (this.difficulty) {
            case 'easy': return 0.6;
            case 'medium': return 0.8;
            case 'hard': return 0.95;
            default: return 0.8;
        }
    }

    getAggressiveness() {
        switch (this.difficulty) {
            case 'easy': return 0.3;
            case 'medium': return 0.6;
            case 'hard': return 0.9;
            default: return 0.6;
        }
    }

    getDecisionInterval() {
        switch (this.difficulty) {
            case 'easy': return 1000;
            case 'medium': return 500;
            case 'hard': return 200;
            default: return 500;
        }
    }

    update(players, bullets, walls, deltaTime) {
        if (!this.alive) return;

        // Update player memory
        this.updatePlayerMemory(players);

        // Make decisions at intervals
        if (Date.now() - this.lastDecision > this.decisionInterval) {
            this.makeDecision(players, bullets, walls);
            this.lastDecision = Date.now();
        }

        // Execute current behavior
        let keys = { w: false, s: false, a: false, d: false };
        let mouseAngle = this.turretAngle;
        let shouldShoot = false;

        switch (this.state) {
            case 'patrol':
                ({ keys, mouseAngle } = this.patrol(walls));
                break;
            case 'seek':
                ({ keys, mouseAngle, shouldShoot } = this.seekTarget(players, walls));
                break;
            case 'attack':
                ({ keys, mouseAngle, shouldShoot } = this.attackTarget(players, walls));
                break;
            case 'flee':
                ({ keys, mouseAngle } = this.flee(players, walls));
                break;
        }

        // Apply movement
        super.update(keys, mouseAngle, deltaTime);

        // Handle shooting
        if (shouldShoot && this.canShoot()) {
            return this.shoot();
        }

        return null;
    }

    updatePlayerMemory(players) {
        let now = Date.now();
        players.forEach(player => {
            if (player.id !== this.id && player.alive) {
                if (this.canSeePlayer(player)) {
                    this.playerMemory.set(player.id, {
                        x: player.x,
                        y: player.y,
                        lastSeen: now,
                        player: player
                    });
                }
            }
        });

        // Clean old memories
        for (let [playerId, memory] of this.playerMemory) {
            if (now - memory.lastSeen > this.memoryDuration) {
                this.playerMemory.delete(playerId);
            }
        }
    }

    canSeePlayer(player) {
        let distance = this.getDistance(player);
        let maxSightRange = 300;

        if (distance > maxSightRange) return false;

        // Simple line of sight check (could be improved with wall collision)
        return true;
    }

    makeDecision(players, bullets, walls) {
        let nearbyPlayers = this.getNearbyPlayers(players);
        let nearbyBullets = this.getNearbyBullets(bullets);

        // Check for immediate threats
        if (nearbyBullets.length > 0 || this.health < 30) {
            this.setState('flee');
            return;
        }

        // Find closest target
        let closestPlayer = this.findClosestTarget(nearbyPlayers);

        if (closestPlayer) {
            let distance = this.getDistance(closestPlayer);

            if (distance < 150 && this.canSeePlayer(closestPlayer)) {
                this.target = closestPlayer;
                this.setState('attack');
            } else if (distance < 250) {
                this.target = closestPlayer;
                this.setState('seek');
            } else {
                this.setState('patrol');
            }
        } else {
            // Check memory for last known positions
            let memoryTarget = this.findMemoryTarget();
            if (memoryTarget) {
                this.target = memoryTarget.player;
                this.setState('seek');
            } else {
                this.setState('patrol');
            }
        }
    }

    setState(newState) {
        if (this.state !== newState) {
            this.state = newState;
            this.lastStateChange = Date.now();
        }
    }

    patrol(walls) {
        // Move towards patrol target
        if (this.getDistance(this.patrolTarget) < 50) {
            // Choose new patrol target
            this.patrolTarget = this.getRandomPatrolPoint(walls);
        }

        let angle = Math.atan2(
            this.patrolTarget.y - this.y,
            this.patrolTarget.x - this.x
        );

        return this.moveTowardsAngle(angle);
    }

    seekTarget(players, walls) {
        if (!this.target || !this.target.alive) {
            this.target = null;
            return { keys: { w: false, s: false, a: false, d: false }, mouseAngle: this.turretAngle };
        }

        let targetAngle = Math.atan2(
            this.target.y - this.y,
            this.target.x - this.x
        );

        let movement = this.moveTowardsAngle(targetAngle);

        // Aim at target
        let aimAngle = this.calculateAimAngle(this.target);

        return {
            keys: movement.keys,
            mouseAngle: aimAngle,
            shouldShoot: false
        };
    }

    attackTarget(players, walls) {
        if (!this.target || !this.target.alive) {
            this.target = null;
            return { keys: { w: false, s: false, a: false, d: false }, mouseAngle: this.turretAngle };
        }

        let distance = this.getDistance(this.target);
        let optimalDistance = 120;

        let keys = { w: false, s: false, a: false, d: false };

        // Maintain optimal distance
        if (distance > optimalDistance + 20) {
            // Move closer
            let angle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
            let movement = this.moveTowardsAngle(angle);
            keys = movement.keys;
        } else if (distance < optimalDistance - 20) {
            // Move away
            let angle = Math.atan2(this.y - this.target.y, this.x - this.target.x);
            let movement = this.moveTowardsAngle(angle);
            keys = movement.keys;
        } else {
            // Strafe around target
            let strafeAngle = Math.atan2(this.target.y - this.y, this.target.x - this.x) + Math.PI / 2;
            if (Math.random() > 0.5) strafeAngle += Math.PI;

            let movement = this.moveTowardsAngle(strafeAngle);
            keys = movement.keys;
        }

        // Aim and shoot
        let aimAngle = this.calculateAimAngle(this.target);
        let shouldShoot = this.shouldShootAtTarget(this.target);

        return {
            keys: keys,
            mouseAngle: aimAngle,
            shouldShoot: shouldShoot
        };
    }

    flee(players, walls) {
        // Find safest direction (away from threats)
        let threats = this.getNearbyPlayers(players);
        let fleeAngle = 0;

        if (threats.length > 0) {
            // Calculate average threat position
            let avgX = threats.reduce((sum, p) => sum + p.x, 0) / threats.length;
            let avgY = threats.reduce((sum, p) => sum + p.y, 0) / threats.length;

            // Flee in opposite direction
            fleeAngle = Math.atan2(this.y - avgY, this.x - avgX);
        } else {
            // Random direction
            fleeAngle = Math.random() * Math.PI * 2;
        }

        return this.moveTowardsAngle(fleeAngle);
    }

    moveTowardsAngle(targetAngle) {
        let keys = { w: false, s: false, a: false, d: false };

        // Calculate angle difference
        let angleDiff = targetAngle - this.angle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        // Turn towards target
        if (Math.abs(angleDiff) > 0.1) {
            if (angleDiff > 0) {
                keys.d = true;
            } else {
                keys.a = true;
            }
        }

        // Move forward if roughly facing target
        if (Math.abs(angleDiff) < Math.PI / 3) {
            keys.w = true;
        }

        return { keys, mouseAngle: this.turretAngle };
    }

    calculateAimAngle(target) {
        if (!target) return this.turretAngle;

        // Lead the target based on its velocity
        let distance = this.getDistance(target);
        let bulletSpeed = 8;
        let timeToTarget = distance / bulletSpeed;

        // Predict target position
        let predictedX = target.x + (target.velocityX || 0) * timeToTarget;
        let predictedY = target.y + (target.velocityY || 0) * timeToTarget;

        // Add some inaccuracy based on difficulty
        let inaccuracy = (1 - this.accuracy) * 0.5;
        predictedX += (Math.random() - 0.5) * inaccuracy * distance;
        predictedY += (Math.random() - 0.5) * inaccuracy * distance;

        return Math.atan2(predictedY - this.y, predictedX - this.x);
    }

    shouldShootAtTarget(target) {
        if (!target || !this.canShoot()) return false;

        let distance = this.getDistance(target);
        let maxRange = 250;

        if (distance > maxRange) return false;

        // Check if we're roughly aimed at target
        let targetAngle = Math.atan2(target.y - this.y, target.x - this.x);
        let angleDiff = Math.abs(targetAngle - this.turretAngle);
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        angleDiff = Math.abs(angleDiff);

        let aimTolerance = 0.2 + (1 - this.accuracy) * 0.3;

        return angleDiff < aimTolerance && Math.random() < this.aggressiveness;
    }

    getNearbyPlayers(players) {
        return players.filter(player =>
            player.id !== this.id &&
            player.alive &&
            this.getDistance(player) < 300
        );
    }

    getNearbyBullets(bullets) {
        return bullets.filter(bullet =>
            bullet.ownerId !== this.id &&
            this.getDistance(bullet) < 100
        );
    }

    findClosestTarget(players) {
        let closest = null;
        let closestDistance = Infinity;

        players.forEach(player => {
            if (player.id !== this.id && player.alive) {
                let distance = this.getDistance(player);
                if (distance < closestDistance) {
                    closest = player;
                    closestDistance = distance;
                }
            }
        });

        return closest;
    }

    findMemoryTarget() {
        let bestMemory = null;
        let mostRecent = 0;

        for (let memory of this.playerMemory.values()) {
            if (memory.lastSeen > mostRecent) {
                bestMemory = memory;
                mostRecent = memory.lastSeen;
            }
        }

        return bestMemory;
    }

    getRandomPatrolPoint(walls) {
        // Simple random point generation (could be improved with proper map bounds)
        return {
            x: Math.random() * 800 + 100,
            y: Math.random() * 600 + 100
        };
    }

    getDistance(target) {
        let dx = target.x - this.x;
        let dy = target.y - this.y;
        return Math.sqrt(dx * dx + dy * dy);
    }
}