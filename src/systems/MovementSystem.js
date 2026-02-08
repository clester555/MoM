export class MovementSystem {
    constructor({
        scene,
        playerCircle,
        player,
        playerWorld,
        getEnemies,
        getTrainers,
        onTrainerContact,
        onCaveContact,
        onTownContact,
        onCombatStart,
        canStartCombat,
        isInCombat,
        isBlockedAt,
        getTileAtWorld,
        getNearbyCave,
        getNearbyTown,
        getPlayerSpeed,
        getMoveVector,
        getEquippedWeapon
    }) {
        this.scene = scene;
        this.playerCircle = playerCircle;
        this.player = player;
        this.playerWorld = playerWorld;
        this.getEnemies = getEnemies || (() => []);
        this.getTrainers = getTrainers || (() => []);
        this.onTrainerContact = onTrainerContact || (() => false);
        this.onCaveContact = onCaveContact || (() => false);
        this.onTownContact = onTownContact || (() => false);
        this.onCombatStart = onCombatStart || (() => {});
        this.canStartCombat = canStartCombat || (() => true);
        this.isInCombat = isInCombat || (() => false);
        this.isBlockedAt = isBlockedAt || null;
        this.getTileAtWorld = getTileAtWorld || null;
        this.getNearbyCave = getNearbyCave || null;
        this.getNearbyTown = getNearbyTown || null;
        this.getPlayerSpeed = getPlayerSpeed || null;
        this.getMoveVector = getMoveVector || null;
        this.getEquippedWeapon = getEquippedWeapon || null;
        this.lastCavePromptAt = -Infinity;
        this.cavePromptCooldownMs = 2000;
        this.lastTownPromptAt = -Infinity;
        this.townPromptCooldownMs = 2000;

        /** @type {{W: Phaser.Input.Keyboard.Key, A: Phaser.Input.Keyboard.Key, S: Phaser.Input.Keyboard.Key, D: Phaser.Input.Keyboard.Key} | null} */
        this.moveKeys = null;
    }

    setupKeys() {
        this.moveKeys = /** @type {{W: Phaser.Input.Keyboard.Key, A: Phaser.Input.Keyboard.Key, S: Phaser.Input.Keyboard.Key, D: Phaser.Input.Keyboard.Key}} */ (
            this.scene.input.keyboard.addKeys('W,A,S,D')
        );
    }

    update(delta) {
        this.handleMovement(delta);
        if (this.checkCaveContact()) {
            return;
        }
        if (this.checkTownContact()) {
            return;
        }
        this.handleEnemyAI(delta);
        if (this.checkTrainerContact()) {
            return;
        }
        this.checkCombatStart();
    }

    handleMovement(delta) {
        if (!this.canStartCombat()) {
            return;
        }
        let speed = this.getPlayerSpeed ? this.getPlayerSpeed() : this.player.speed;
        const now = this.scene.time?.now || 0;
        if (this.player?.speedBuffUntil && now < this.player.speedBuffUntil) {
            const bonus = typeof this.player.speedBuffPct === 'number' ? this.player.speedBuffPct : 0;
            speed *= 1 + Math.max(0, bonus);
        }
        let dx = 0;
        let dy = 0;
        if (this.moveKeys) {
            if (this.moveKeys.W.isDown) dy -= 1;
            if (this.moveKeys.S.isDown) dy += 1;
            if (this.moveKeys.A.isDown) dx -= 1;
            if (this.moveKeys.D.isDown) dx += 1;
        }
        if (this.getMoveVector) {
            const vec = this.getMoveVector() || { x: 0, y: 0 };
            dx += vec.x || 0;
            dy += vec.y || 0;
        }
        if (dx === 0 && dy === 0) {
            return;
        }
        const mag = Math.hypot(dx, dy) || 1;
        dx /= mag;
        dy /= mag;
        const nextX = (this.playerWorld ? this.playerWorld.x : this.playerCircle.x) + dx * speed * (delta / 1000);
        const nextY = (this.playerWorld ? this.playerWorld.y : this.playerCircle.y) + dy * speed * (delta / 1000);
        let tile = null;
        if (this.getTileAtWorld) {
            tile = this.getTileAtWorld(nextX, nextY);
        }
        if (this.isBlockedAt && this.isBlockedAt(nextX, nextY)) {
            const rangerCount = this.getRangerCount();
            const canSlipThroughTree = tile && tile.feature === 'tree' && rangerCount > 0;
            const canChopThroughTree = tile && tile.feature === 'tree' && this.hasAxeEquipped();
            if (!canSlipThroughTree && !canChopThroughTree) {
                return;
            }
        }
        if (this.getTileAtWorld) {
            if (tile && tile.feature === 'bush') {
                speed *= this.getBushSpeedMultiplier();
            }
            if (tile && tile.feature === 'tree') {
                const rangerCount = this.getRangerCount();
                const canSlipThroughTree = rangerCount > 0;
                const canChopThroughTree = this.hasAxeEquipped();
                if (!canSlipThroughTree && canChopThroughTree) {
                    speed *= 0.25;
                } else {
                    speed *= this.getTreeSpeedMultiplier();
                }
            }
            if (tile && tile.type === 'sand') {
                speed *= 0.8;
            }
        }
        const vx = dx * speed * (delta / 1000);
        const vy = dy * speed * (delta / 1000);
        if (this.playerWorld) {
            this.playerWorld.x += vx;
            this.playerWorld.y += vy;
        } else {
            this.playerCircle.x += vx;
            this.playerCircle.y += vy;
        }
    }

    checkCombatStart() {
        if (!this.canStartCombat()) {
            return;
        }
        const playerPos = this.playerWorld || this.playerCircle;
        const enemies = this.getEnemies();
        const playerTile = this.getTileAtWorld ? this.getTileAtWorld(playerPos.x, playerPos.y) : null;
        const playerRadius = this.getHitRadius(this.playerCircle);
        for (let i = 0; i < enemies.length; i += 1) {
            const entry = enemies[i];
            if (!entry || entry.enemy.isDefeated) {
                continue;
            }
            if (this.isPlayerHiddenFrom(entry.enemy, playerTile)) {
                continue;
            }
            const enemyPos = entry.worldPos || entry.circle;
            const dist = Phaser.Math.Distance.Between(
                playerPos.x,
                playerPos.y,
                enemyPos.x,
                enemyPos.y
            );
            const enemyRadius = this.getHitRadius(entry.circle);
            if (dist <= playerRadius + enemyRadius + 8) {
                this.onCombatStart(entry);
                return;
            }
        }
    }

    checkTrainerContact() {
        const trainers = this.getTrainers ? (this.getTrainers() || []) : [];
        if (trainers.length === 0) {
            return false;
        }
        const playerPos = this.playerWorld || this.playerCircle;
        const playerRadius = this.getHitRadius(this.playerCircle);
        const now = this.scene.time?.now || 0;
        for (let i = 0; i < trainers.length; i += 1) {
            const entry = trainers[i];
            if (!entry || !entry.circle) {
                continue;
            }
            if (now - (entry.lastContactAt || -Infinity) < 10000) {
                continue;
            }
            const trainerPos = entry.worldPos || entry.circle;
            const dist = Phaser.Math.Distance.Between(
                playerPos.x,
                playerPos.y,
                trainerPos.x,
                trainerPos.y
            );
            const trainerRadius = this.getHitRadius(entry.circle);
            if (dist <= playerRadius + trainerRadius + 8) {
                entry.lastContactAt = now;
                return this.onTrainerContact(entry) === true;
            }
        }
        return false;
    }

    checkCaveContact() {
        if (this.isInCombat() || !this.getNearbyCave) {
            return false;
        }
        const now = this.scene.time?.now || 0;
        if (now - this.lastCavePromptAt < this.cavePromptCooldownMs) {
            return false;
        }
        const playerPos = this.playerWorld || this.playerCircle;
        const cave = this.getNearbyCave(playerPos.x, playerPos.y, 0);
        if (!cave) {
            return false;
        }
        const dist = Phaser.Math.Distance.Between(playerPos.x, playerPos.y, cave.worldX, cave.worldY);
        const threshold = this.getHitRadius(this.playerCircle) + 6;
        if (dist > threshold) {
            return false;
        }
        const opened = this.onCaveContact(cave) === true;
        if (opened) {
            this.lastCavePromptAt = now;
        }
        return opened;
    }

    checkTownContact() {
        if (this.isInCombat() || !this.getNearbyTown) {
            return false;
        }
        const now = this.scene.time?.now || 0;
        if (now - this.lastTownPromptAt < this.townPromptCooldownMs) {
            return false;
        }
        const playerPos = this.playerWorld || this.playerCircle;
        const town = this.getNearbyTown(playerPos.x, playerPos.y, 0);
        if (!town) {
            return false;
        }
        const dist = Phaser.Math.Distance.Between(playerPos.x, playerPos.y, town.worldX, town.worldY);
        const threshold = this.getHitRadius(this.playerCircle) + 6;
        if (dist > threshold) {
            return false;
        }
        const opened = this.onTownContact(town) === true;
        if (opened) {
            this.lastTownPromptAt = now;
        }
        return opened;
    }

    handleEnemyAI(delta) {
        if (this.isInCombat()) {
            return;
        }
        const enemies = this.getEnemies ? (this.getEnemies() || []) : [];
        const playerPos = this.playerWorld || this.playerCircle;
        const playerTile = this.getTileAtWorld ? this.getTileAtWorld(playerPos.x, playerPos.y) : null;
        const now = this.scene.time?.now || 0;
        enemies.forEach((entry) => {
            const enemy = entry.enemy;
            if (!enemy || enemy.isDefeated) {
                return;
            }
            if (enemy.isHostile === false) {
                entry.isChasing = false;
                return;
            }
            if (this.isPlayerHiddenFrom(enemy, playerTile)) {
                entry.isChasing = false;
                return;
            }
            const vision = enemy.visionDistance || 0;
            let speed = enemy.speed || 0;
            if (enemy.slowUntil && enemy.slowUntil > now) {
                const slowPct = Math.min(0.98, Math.max(0, enemy.slowPct || 0));
                const multiplier = Math.max(0.02, 1 - slowPct);
                speed *= multiplier;
            }
            if (!enemy.spawn) {
                const enemyPos = entry.worldPos || entry.circle;
                enemy.spawn = { x: enemyPos.x, y: enemyPos.y };
            }

            const enemyPos = entry.worldPos || entry.circle;
            const distToPlayer = Phaser.Math.Distance.Between(
                enemyPos.x,
                enemyPos.y,
                playerPos.x,
                playerPos.y
            );

            if (!entry.isChasing && now < entry.nextVisionCheckAt) {
                return;
            }
            entry.nextVisionCheckAt = now + 1000;

            const distFromSpawn = Phaser.Math.Distance.Between(
                enemyPos.x,
                enemyPos.y,
                enemy.spawn.x,
                enemy.spawn.y
            );
            const leash = enemy.leashDistance || 0;

            const ignoreTerrain = !!enemy.ignoreTerrain || !!enemy.canFly;
            const allowWater = enemy.type === 'croc';
            if (leash > 0 && distFromSpawn > leash) {
                entry.isChasing = false;
                this.moveTowards(enemyPos, enemy.spawn.x, enemy.spawn.y, speed, delta, ignoreTerrain, allowWater);
                return;
            }

            if (distToPlayer <= vision) {
                entry.isChasing = true;
                this.moveTowards(enemyPos, playerPos.x, playerPos.y, speed, delta, ignoreTerrain, allowWater);
            } else {
                entry.isChasing = false;
                const distToSpawn = Phaser.Math.Distance.Between(
                    enemyPos.x,
                    enemyPos.y,
                    enemy.spawn.x,
                    enemy.spawn.y
                );
                if (distToSpawn > 2) {
                    this.moveTowards(enemyPos, enemy.spawn.x, enemy.spawn.y, speed, delta, ignoreTerrain, allowWater);
                }
            }
        });
    }

    moveTowards(circle, targetX, targetY, speed, delta, ignoreTerrain = false, allowWater = false) {
        const dx = targetX - circle.x;
        const dy = targetY - circle.y;
        const mag = Math.hypot(dx, dy) || 1;
        const vx = (dx / mag) * speed * (delta / 1000);
        const vy = (dy / mag) * speed * (delta / 1000);
        const nextX = circle.x + vx;
        const nextY = circle.y + vy;
        if (!ignoreTerrain && this.isBlockedAt && this.isBlockedAt(nextX, nextY)) {
            if (allowWater && this.getTileAtWorld) {
                const tile = this.getTileAtWorld(nextX, nextY);
                if (tile && tile.type === 'water') {
                    circle.x = nextX;
                    circle.y = nextY;
                }
            }
            return;
        }
        circle.x = nextX;
        circle.y = nextY;
    }

    getHitRadius(circle) {
        if (!circle) {
            return 0;
        }
        if (typeof circle.displayWidth === 'number' && circle.displayWidth > 0) {
            return circle.displayWidth / 2;
        }
        const scale = typeof circle.scaleX === 'number' ? circle.scaleX : 1;
        return (circle.radius || 0) * scale;
    }

    getRangerCount() {
        const professions = Array.isArray(this.player?.professions) ? this.player.professions : [];
        return professions.filter((p) => p === 'Ranger').length;
    }

    hasAxeEquipped() {
        const weapon = this.getEquippedWeapon ? this.getEquippedWeapon() : null;
        return weapon?.weaponType === 'axe';
    }

    getStealthCount() {
        const professions = Array.isArray(this.player?.professions) ? this.player.professions : [];
        return professions.filter((p) => p === 'Thief' || p === 'Ranger' || p === 'Assassin').length;
    }

    getBushSpeedMultiplier() {
        const rangerCount = this.getRangerCount();
        if (rangerCount >= 3) {
            return 1;
        }
        return Math.min(1, 0.5 + rangerCount * 0.1667);
    }

    getTreeSpeedMultiplier() {
        const rangerCount = this.getRangerCount();
        if (rangerCount >= 3) {
            return 1;
        }
        return Math.min(1, 0.7 + rangerCount * 0.1);
    }

    isPlayerHiddenFrom(enemy, playerTile) {
        if (!playerTile || playerTile.feature !== 'bush') {
            return false;
        }
        if (enemy?.isUndead) {
            return false;
        }
        return this.getStealthCount() > 0;
    }
}
