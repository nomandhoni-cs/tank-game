class Player {
    constructor(id, name, spawnPosition, color) {
        this.id = id;
        this.name = name;
        this.x = spawnPosition.x;
        this.y = spawnPosition.y;
        this.angle = 0;
        this.turretAngle = 0;
        this.health = 100;
        this.maxHealth = 100;
        this.speed = 2;
        this.rotationSpeed = 0.05;
        this.alive = true;
        this.kills = 0;
        this.deaths = 0;
        this.color = color;
        this.width = 40;
        this.height = 30;
        this.lastShot = 0;
        this.shootCooldown = 500;
        this.ammo = 10;
        this.maxAmmo = 10;
        this.reloadTime = 2000;
        this.reloading = false;
        this.lastReload = 0;

        // Movement state
        this.velocityX = 0;
        this.velocityY = 0;
        this.friction = 0.9;

        // Input state
        this.input = {
            keys: {},
            mouseAngle: 0,
            shooting: false
        };
    }

    updateInput(input) {
        this.input = input;
    }

    update(deltaTime) {
        if (!this.alive) return;

        // Handle movement
        let acceleration = 0.3;
        let maxSpeed = this.speed;

        if (this.input.keys.w || this.input.keys.ArrowUp) {
            this.velocityX += Math.cos(this.angle) * acceleration;
            this.velocityY += Math.sin(this.angle) * acceleration;
        }
        if (this.input.keys.s || this.input.keys.ArrowDown) {
            this.velocityX -= Math.cos(this.angle) * acceleration * 0.7;
            this.velocityY -= Math.sin(this.angle) * acceleration * 0.7;
        }
        if (this.input.keys.a || this.input.keys.ArrowLeft) {
            this.angle -= this.rotationSpeed;
        }
        if (this.input.keys.d || this.input.keys.ArrowRight) {
            this.angle += this.rotationSpeed;
        }

        // Apply friction
        this.velocityX *= this.friction;
        this.velocityY *= this.friction;

        // Limit speed
        let speed = Math.sqrt(this.velocityX * this.velocityX + this.velocityY * this.velocityY);
        if (speed > maxSpeed) {
            this.velocityX = (this.velocityX / speed) * maxSpeed;
            this.velocityY = (this.velocityY / speed) * maxSpeed;
        }

        // Update position
        this.x += this.velocityX;
        this.y += this.velocityY;

        // Update turret angle
        this.turretAngle = this.input.mouseAngle;

        // Handle reloading
        if (this.reloading && Date.now() - this.lastReload > this.reloadTime) {
            this.ammo = this.maxAmmo;
            this.reloading = false;
        }

        // Boundary checking (assuming 1200x800 map)
        this.x = Math.max(20, Math.min(1180, this.x));
        this.y = Math.max(20, Math.min(780, this.y));
    }

    canShoot() {
        return this.alive &&
            this.ammo > 0 &&
            !this.reloading &&
            Date.now() - this.lastShot > this.shootCooldown;
    }

    shoot() {
        if (!this.canShoot()) return null;

        this.ammo--;
        this.lastShot = Date.now();

        if (this.ammo === 0) {
            this.reload();
        }

        // Calculate bullet spawn position at tank barrel
        let barrelLength = 25;
        let bulletX = this.x + Math.cos(this.turretAngle) * barrelLength;
        let bulletY = this.y + Math.sin(this.turretAngle) * barrelLength;

        return {
            id: 'bullet_' + Date.now() + '_' + Math.random(),
            x: bulletX,
            y: bulletY,
            angle: this.turretAngle,
            velocityX: Math.cos(this.turretAngle) * 8,
            velocityY: Math.sin(this.turretAngle) * 8,
            damage: 25,
            ownerId: this.id,
            createdAt: Date.now(),
            life: 3000
        };
    }

    reload() {
        this.reloading = true;
        this.lastReload = Date.now();
    }

    takeDamage(damage) {
        if (!this.alive) return false;

        this.health -= damage;
        if (this.health <= 0) {
            this.health = 0;
            this.alive = false;
            this.deaths++;
            return true; // Player killed
        }
        return false;
    }

    respawn(spawnPosition) {
        this.x = spawnPosition.x;
        this.y = spawnPosition.y;
        this.health = this.maxHealth;
        this.alive = true;
        this.ammo = this.maxAmmo;
        this.reloading = false;
        this.velocityX = 0;
        this.velocityY = 0;
        this.angle = 0;
        this.turretAngle = 0;
    }

    getBounds() {
        return {
            x: this.x - this.width / 2,
            y: this.y - this.height / 2,
            width: this.width,
            height: this.height
        };
    }

    reset() {
        this.kills = 0;
        this.deaths = 0;
        this.health = this.maxHealth;
        this.alive = true;
        this.ammo = this.maxAmmo;
        this.reloading = false;
        this.velocityX = 0;
        this.velocityY = 0;
    }

    // Serialize player data for network transmission
    serialize() {
        return {
            id: this.id,
            name: this.name,
            x: this.x,
            y: this.y,
            angle: this.angle,
            turretAngle: this.turretAngle,
            health: this.health,
            maxHealth: this.maxHealth,
            alive: this.alive,
            kills: this.kills,
            deaths: this.deaths,
            color: this.color,
            ammo: this.ammo,
            maxAmmo: this.maxAmmo,
            reloading: this.reloading,
            velocityX: this.velocityX,
            velocityY: this.velocityY
        };
    }
}

module.exports = Player;