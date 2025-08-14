class Bullet {
    constructor(id, x, y, angle, ownerId) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.ownerId = ownerId;
        this.speed = 8;
        this.damage = 25;
        this.radius = 3;
        this.life = 3000; // 3 seconds
        this.createdAt = Date.now();

        // Calculate velocity
        this.velocityX = Math.cos(angle) * this.speed;
        this.velocityY = Math.sin(angle) * this.speed;

        // Visual effects
        this.trail = [];
        this.maxTrailLength = 8;
    }

    update(deltaTime) {
        // Update position
        this.x += this.velocityX;
        this.y += this.velocityY;

        // Add to trail
        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > this.maxTrailLength) {
            this.trail.shift();
        }

        // Check if bullet should be destroyed
        return Date.now() - this.createdAt < this.life;
    }

    getBounds() {
        return {
            x: this.x - this.radius,
            y: this.y - this.radius,
            width: this.radius * 2,
            height: this.radius * 2
        };
    }

    checkCollision(target) {
        if (target.id === this.ownerId || !target.alive) return false;

        let bounds = target.getBounds();
        return this.x >= bounds.x &&
            this.x <= bounds.x + bounds.width &&
            this.y >= bounds.y &&
            this.y <= bounds.y + bounds.height;
    }

    checkWallCollision(walls) {
        for (let wall of walls) {
            if (this.x >= wall.x &&
                this.x <= wall.x + wall.width &&
                this.y >= wall.y &&
                this.y <= wall.y + wall.height) {
                return true;
            }
        }
        return false;
    }

    render(ctx) {
        // Draw enhanced trail with gradient
        if (this.trail.length > 1) {
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            for (let i = 0; i < this.trail.length - 1; i++) {
                let alpha = (i + 1) / this.trail.length;
                let width = alpha * 3;

                ctx.globalAlpha = alpha * 0.7;
                ctx.strokeStyle = `rgba(243, 156, 18, ${alpha})`;
                ctx.lineWidth = width;

                ctx.beginPath();
                ctx.moveTo(this.trail[i].x, this.trail[i].y);
                ctx.lineTo(this.trail[i + 1].x, this.trail[i + 1].y);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }

        // Draw bullet with glow effect
        ctx.save();

        // Outer glow
        ctx.shadowColor = '#e74c3c';
        ctx.shadowBlur = 8;
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius + 1, 0, Math.PI * 2);
        ctx.fill();

        // Inner bullet
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius * 0.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

class Explosion {
    constructor(x, y, size = 30) {
        this.x = x;
        this.y = y;
        this.size = size;
        this.maxSize = size;
        this.life = 500; // 0.5 seconds
        this.createdAt = Date.now();
        this.particles = [];

        // Create particles
        for (let i = 0; i < 12; i++) {
            this.particles.push({
                x: x,
                y: y,
                velocityX: (Math.random() - 0.5) * 10,
                velocityY: (Math.random() - 0.5) * 10,
                life: Math.random() * 300 + 200,
                createdAt: Date.now()
            });
        }
    }

    update(deltaTime) {
        let elapsed = Date.now() - this.createdAt;
        let progress = elapsed / this.life;

        // Update size
        this.size = this.maxSize * (1 - progress);

        // Update particles
        this.particles.forEach(particle => {
            particle.x += particle.velocityX;
            particle.y += particle.velocityY;
            particle.velocityX *= 0.95;
            particle.velocityY *= 0.95;
        });

        return elapsed < this.life;
    }

    render(ctx) {
        let elapsed = Date.now() - this.createdAt;
        let progress = elapsed / this.life;
        let alpha = 1 - progress;

        ctx.save();

        // Draw enhanced explosion with multiple layers
        const layers = [
            { color: '#e74c3c', size: 1.0, alpha: alpha * 0.8 },
            { color: '#f39c12', size: 0.7, alpha: alpha * 0.9 },
            { color: '#fff', size: 0.4, alpha: alpha * 1.0 }
        ];

        layers.forEach(layer => {
            ctx.globalAlpha = layer.alpha;
            ctx.fillStyle = layer.color;

            // Add glow effect
            ctx.shadowColor = layer.color;
            ctx.shadowBlur = 15;

            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size * layer.size, 0, Math.PI * 2);
            ctx.fill();
        });

        // Reset shadow
        ctx.shadowBlur = 0;

        // Draw enhanced particles
        this.particles.forEach(particle => {
            let particleElapsed = Date.now() - particle.createdAt;
            if (particleElapsed < particle.life) {
                let particleAlpha = 1 - (particleElapsed / particle.life);
                let particleSize = 3 * particleAlpha;

                ctx.globalAlpha = alpha * particleAlpha * 0.8;
                ctx.fillStyle = `rgba(243, 156, 18, ${particleAlpha})`;

                ctx.beginPath();
                ctx.arc(particle.x, particle.y, particleSize, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        ctx.restore();
    }
}