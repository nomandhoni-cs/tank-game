class Tank {
    constructor(id, name, x, y, color = '#3498db') {
        this.id = id;
        this.name = name;
        this.x = x;
        this.y = y;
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
    }

    update(keys, mouseAngle, deltaTime) {
        if (!this.alive) return;

        // Smooth deltaTime for consistent movement
        const dt = Math.min(deltaTime / 16.67, 2); // Normalize to 60fps, cap at 2x

        // Handle movement with smooth acceleration
        let acceleration = 0.3 * dt;
        let maxSpeed = this.speed;

        if (keys.w || keys.ArrowUp) {
            this.velocityX += Math.cos(this.angle) * acceleration;
            this.velocityY += Math.sin(this.angle) * acceleration;
        }
        if (keys.s || keys.ArrowDown) {
            this.velocityX -= Math.cos(this.angle) * acceleration * 0.7;
            this.velocityY -= Math.sin(this.angle) * acceleration * 0.7;
        }
        if (keys.a || keys.ArrowLeft) {
            this.angle -= this.rotationSpeed * dt;
        }
        if (keys.d || keys.ArrowRight) {
            this.angle += this.rotationSpeed * dt;
        }

        // Apply smooth friction
        this.velocityX *= Math.pow(this.friction, dt);
        this.velocityY *= Math.pow(this.friction, dt);

        // Limit speed
        let speed = Math.sqrt(this.velocityX * this.velocityX + this.velocityY * this.velocityY);
        if (speed > maxSpeed) {
            this.velocityX = (this.velocityX / speed) * maxSpeed;
            this.velocityY = (this.velocityY / speed) * maxSpeed;
        }

        // Update position with smooth movement
        this.x += this.velocityX * dt;
        this.y += this.velocityY * dt;

        // Smooth turret angle interpolation
        let angleDiff = mouseAngle - this.turretAngle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        this.turretAngle += angleDiff * 0.2 * dt;

        // Handle reloading
        if (this.reloading && Date.now() - this.lastReload > this.reloadTime) {
            this.ammo = this.maxAmmo;
            this.reloading = false;
        }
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
            ownerId: this.id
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
            return true; // Tank destroyed
        }
        return false;
    }

    respawn(x, y) {
        this.x = x;
        this.y = y;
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

    render(ctx) {
        if (!this.alive) return;

        ctx.save();

        // Draw tank body with smooth rendering
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        // Tank body with gradient
        const gradient = ctx.createLinearGradient(-this.width / 2, -this.height / 2, this.width / 2, this.height / 2);
        gradient.addColorStop(0, this.color);
        gradient.addColorStop(0.5, this.lightenColor(this.color, 20));
        gradient.addColorStop(1, this.darkenColor(this.color, 20));

        ctx.fillStyle = gradient;
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);

        // Tank outline with smooth edges
        ctx.strokeStyle = '#2c3e50';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);

        // Add tank details
        ctx.fillStyle = this.darkenColor(this.color, 30);
        ctx.fillRect(-this.width / 4, -this.height / 4, this.width / 2, this.height / 2);

        ctx.restore();

        // Draw turret
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.turretAngle);

        // Turret barrel
        ctx.fillStyle = '#34495e';
        ctx.fillRect(0, -3, 25, 6);

        ctx.restore();

        // Draw turret base
        ctx.fillStyle = '#2c3e50';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 8, 0, Math.PI * 2);
        ctx.fill();

        // Draw health bar
        if (this.health < this.maxHealth) {
            let barWidth = 40;
            let barHeight = 6;
            let barX = this.x - barWidth / 2;
            let barY = this.y - 30;

            // Background
            ctx.fillStyle = '#e74c3c';
            ctx.fillRect(barX, barY, barWidth, barHeight);

            // Health
            ctx.fillStyle = '#27ae60';
            let healthWidth = (this.health / this.maxHealth) * barWidth;
            ctx.fillRect(barX, barY, healthWidth, barHeight);

            // Border
            ctx.strokeStyle = '#2c3e50';
            ctx.lineWidth = 1;
            ctx.strokeRect(barX, barY, barWidth, barHeight);
        }

        // Draw name
        ctx.fillStyle = 'white';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(this.name, this.x, this.y - 40);

        // Draw reload indicator
        if (this.reloading) {
            let progress = (Date.now() - this.lastReload) / this.reloadTime;
            let barWidth = 30;
            let barHeight = 4;
            let barX = this.x - barWidth / 2;
            let barY = this.y + 25;

            ctx.fillStyle = '#f39c12';
            ctx.fillRect(barX, barY, barWidth * progress, barHeight);

            ctx.strokeStyle = '#e67e22';
            ctx.lineWidth = 1;
            ctx.strokeRect(barX, barY, barWidth, barHeight);
        }
    }

    // Color utility methods for smooth rendering
    lightenColor(color, percent) {
        const num = parseInt(color.replace("#", ""), 16);
        const amt = Math.round(2.55 * percent);
        const R = (num >> 16) + amt;
        const G = (num >> 8 & 0x00FF) + amt;
        const B = (num & 0x0000FF) + amt;
        return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
            (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
            (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
    }

    darkenColor(color, percent) {
        const num = parseInt(color.replace("#", ""), 16);
        const amt = Math.round(2.55 * percent);
        const R = (num >> 16) - amt;
        const G = (num >> 8 & 0x00FF) - amt;
        const B = (num & 0x0000FF) - amt;
        return "#" + (0x1000000 + (R > 255 ? 255 : R < 0 ? 0 : R) * 0x10000 +
            (G > 255 ? 255 : G < 0 ? 0 : G) * 0x100 +
            (B > 255 ? 255 : B < 0 ? 0 : B)).toString(16).slice(1);
    }
}