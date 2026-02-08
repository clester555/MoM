import { Noise } from "./Noise.js";
import { Chunk } from "./Chunk.js";

export class WorldSystem {
    constructor({ scene, tileSize = 32, chunkSize = 16, viewRadius = 2, seed = 1337 }) {
        this.scene = scene;
        this.tileSize = tileSize;
        this.chunkSize = chunkSize;
        this.viewRadius = viewRadius;
        this.seed = seed;
        this.noise = new Noise(seed);
        this.chunks = new Map();
        this.towns = [];
        this.spawnCooldownMs = 60000;
        this.townChance = 0.03;
        this.townRadiusTiles = 6;
        this.debugSpawnPoints = false;
        this.spawnGraphics = this.scene.add.graphics();
        this.spawnGraphics.setDepth(5);
    }

    getChunkKey(cx, cy) {
        return `${cx},${cy}`;
    }

    getTileWorldPos(cx, cy, tx, ty) {
        const x = (cx * this.chunkSize + tx) * this.tileSize;
        const y = (cy * this.chunkSize + ty) * this.tileSize;
        return { x, y };
    }

    getTileAtWorld(worldX, worldY) {
        const tileX = Math.floor(worldX / this.tileSize);
        const tileY = Math.floor(worldY / this.tileSize);
        const cx = Math.floor(tileX / this.chunkSize);
        const cy = Math.floor(tileY / this.chunkSize);
        const tx = Phaser.Math.Wrap(tileX, 0, this.chunkSize);
        const ty = Phaser.Math.Wrap(tileY, 0, this.chunkSize);
        const chunk = this.ensureChunk(cx, cy);
        return chunk.tiles?.[ty]?.[tx] || null;
    }

    getTileCoords(worldX, worldY) {
        return {
            tileX: Math.floor(worldX / this.tileSize),
            tileY: Math.floor(worldY / this.tileSize)
        };
    }

    getBiomeAtWorld(worldX, worldY) {
        const tileX = Math.floor(worldX / this.tileSize);
        const tileY = Math.floor(worldY / this.tileSize);
        const biomeNoise = this.noise.smoothValue(tileX + 5000, tileY - 5000, 120);
        return biomeNoise < 0.17
            ? 'plains'
            : biomeNoise < 0.34
                ? 'desert'
                : biomeNoise < 0.51
                    ? 'forest'
                    : biomeNoise < 0.68
                        ? 'swamp'
                        : biomeNoise < 0.85
                            ? 'wasteland'
                            : 'arctic';
    }

    getGatherableAtWorld(worldX, worldY) {
        const tile = this.getTileAtWorld(worldX, worldY);
        if (!tile || (tile.feature !== 'tree' && tile.feature !== 'bush' && tile.feature !== 'rock')) {
            return null;
        }
        const { tileX, tileY } = this.getTileCoords(worldX, worldY);
        if (!tile.gatherItem) {
            tile.gatherItem = this.createGatherItem(tile.feature, tileX, tileY);
        }
        return { tile, tileX, tileY, item: tile.gatherItem };
    }

    isBlockedAt(worldX, worldY) {
        const tile = this.getTileAtWorld(worldX, worldY);
        return tile ? tile.blocked : false;
    }

    findNearestLand(worldPos, maxRadiusTiles = 10) {
        const startTileX = Math.floor(worldPos.x / this.tileSize);
        const startTileY = Math.floor(worldPos.y / this.tileSize);
        for (let radius = 0; radius <= maxRadiusTiles; radius += 1) {
            for (let dy = -radius; dy <= radius; dy += 1) {
                for (let dx = -radius; dx <= radius; dx += 1) {
                    if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) {
                        continue;
                    }
                    const tileX = startTileX + dx;
                    const tileY = startTileY + dy;
                    const worldX = tileX * this.tileSize + this.tileSize / 2;
                    const worldY = tileY * this.tileSize + this.tileSize / 2;
                    if (!this.isBlockedAt(worldX, worldY)) {
                        return { x: worldX, y: worldY };
                    }
                }
            }
        }
        return { x: worldPos.x, y: worldPos.y };
    }

    getCaveAtWorld(worldX, worldY) {
        const tile = this.getTileAtWorld(worldX, worldY);
        if (!tile || tile.feature !== 'rock' || !tile.isCave) {
            return null;
        }
        const { tileX, tileY } = this.getTileCoords(worldX, worldY);
        const seedValue = Math.floor(this.seededRandom(tileX, tileY, this.seed) * 1000000000);
        const levels = this.pickCaveLevels(tileX, tileY);
        const biomeLevel = this.getBiomeLevel(tile.biome);
        const centerX = tileX * this.tileSize + this.tileSize / 2;
        const centerY = tileY * this.tileSize + this.tileSize / 2;
        return { tile, tileX, tileY, seed: seedValue, levels, biomeLevel, worldX: centerX, worldY: centerY };
    }

    getNearbyCave(worldX, worldY, radiusTiles = 1) {
        const { tileX, tileY } = this.getTileCoords(worldX, worldY);
        for (let dy = -radiusTiles; dy <= radiusTiles; dy += 1) {
            for (let dx = -radiusTiles; dx <= radiusTiles; dx += 1) {
                const wx = (tileX + dx) * this.tileSize + this.tileSize / 2;
                const wy = (tileY + dy) * this.tileSize + this.tileSize / 2;
                const cave = this.getCaveAtWorld(wx, wy);
                if (cave) {
                    return cave;
                }
            }
        }
        return null;
    }

    getTownAtWorld(worldX, worldY) {
        const tileX = Math.floor(worldX / this.tileSize);
        const tileY = Math.floor(worldY / this.tileSize);
        const cx = Math.floor(tileX / this.chunkSize);
        const cy = Math.floor(tileY / this.chunkSize);
        const chunk = this.ensureChunk(cx, cy);
        if (!chunk?.town) {
            return null;
        }
        const town = chunk.town;
        const dist = Phaser.Math.Distance.Between(tileX, tileY, town.tileX, town.tileY);
        if (dist > town.radiusTiles) {
            return null;
        }
        return town;
    }

    getNearbyTown(worldX, worldY, radiusTiles = 1) {
        const { tileX, tileY } = this.getTileCoords(worldX, worldY);
        const cx = Math.floor(tileX / this.chunkSize);
        const cy = Math.floor(tileY / this.chunkSize);
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                const chunk = this.ensureChunk(cx + dx, cy + dy);
                if (!chunk?.town) {
                    continue;
                }
                const town = chunk.town;
                const dist = Phaser.Math.Distance.Between(tileX, tileY, town.tileX, town.tileY);
                if (dist <= town.radiusTiles + radiusTiles) {
                    return town;
                }
            }
        }
        return null;
    }

    pickCaveLevels(tileX, tileY) {
        const roll = this.seededRandom(tileX + 19, tileY - 37, this.seed);
        const weights = [30, 20, 14, 10, 8, 6, 4, 3, 2, 1];
        const total = weights.reduce((sum, value) => sum + value, 0);
        let r = roll * total;
        for (let i = 0; i < weights.length; i += 1) {
            r -= weights[i];
            if (r <= 0) {
                return i + 1;
            }
        }
        return 1;
    }

    getBiomeLevel(biome) {
        if (biome === 'plains') {
            return 1;
        }
        if (biome === 'desert') {
            return 2;
        }
        if (biome === 'forest') {
            return 3;
        }
        if (biome === 'arctic') {
            return 3;
        }
        if (biome === 'swamp') {
            return 4;
        }
        if (biome === 'wasteland') {
            return 5;
        }
        return 1;
    }

    ensureChunk(cx, cy) {
        const key = this.getChunkKey(cx, cy);
        if (this.chunks.has(key)) {
            return this.chunks.get(key);
        }
        const chunk = new Chunk(cx, cy, this.chunkSize);
        this.generateChunk(chunk);
        chunk.graphics = this.scene.add.graphics();
        chunk.graphics.setDepth(-10);
        this.chunks.set(key, chunk);
        return chunk;
    }

    generateChunk(chunk) {
        chunk.tiles = [];
        chunk.spawnPoints = [];
        for (let y = 0; y < chunk.size; y += 1) {
            const row = [];
            for (let x = 0; x < chunk.size; x += 1) {
                const wx = chunk.cx * chunk.size + x;
                const wy = chunk.cy * chunk.size + y;
                const biomeNoise = this.noise.smoothValue(wx + 5000, wy - 5000, 120);
                const biome = biomeNoise < 0.17
                    ? 'plains'
                    : biomeNoise < 0.34
                        ? 'desert'
                        : biomeNoise < 0.51
                            ? 'forest'
                            : biomeNoise < 0.68
                                ? 'swamp'
                                : biomeNoise < 0.85
                                    ? 'wasteland'
                                    : 'arctic';
                const continent = this.noise.smoothValue(wx, wy, 80);
                const detail = this.noise.smoothValue(wx, wy, 12);
                const height = continent * 0.8 + detail * 0.2;
                let isWater = height < 0.45;
                if (biome === 'swamp') {
                    const poolNoise = this.noise.value(wx + 4000, wy + 4000);
                    if (poolNoise > 0.75) {
                        isWater = true;
                    }
                }
                const isSand = !isWater && biome === 'desert';
                const rand = this.noise.value(wx + 1000, wy - 1000);
                let hasTree = false;
                let hasRock = false;
                let hasBush = false;
                if (!isWater) {
                    if (biome === 'plains') {
                        hasTree = rand > 0.95;
                        hasRock = rand < 0.04;
                        hasBush = !hasTree && !hasRock && rand > 0.45 && rand < 0.75;
                    } else if (biome === 'desert') {
                        hasTree = false;
                        hasRock = rand < 0.08;
                        hasBush = !hasRock && rand > 0.62 && rand < 0.66;
                    } else if (biome === 'swamp') {
                        hasTree = rand > 0.96;
                        hasRock = rand < 0.03;
                        hasBush = !hasTree && !hasRock && rand > 0.35 && rand < 0.9;
                    } else if (biome === 'wasteland') {
                        hasTree = false;
                        hasBush = false;
                        hasRock = rand < 0.12;
                    } else if (biome === 'arctic') {
                        hasTree = rand > 0.9;
                        hasBush = false;
                        hasRock = rand < 0.06;
                    } else {
                        hasTree = rand > 0.7;
                        hasRock = rand < 0.05;
                        hasBush = !hasTree && !hasRock && rand > 0.5 && rand < 0.75;
                    }
                }
                const caveNoise = this.noise.value(wx + 9000, wy - 9000);
                const isCave = hasRock && caveNoise < 0.02;
                const blocked = isWater || hasTree || (hasRock && !isCave);
                row.push({
                    type: isWater ? 'water' : isSand ? 'sand' : 'land',
                    biome,
                    blocked,
                    feature: hasTree ? 'tree' : hasRock ? 'rock' : hasBush ? 'bush' : null,
                    isCave
                });

                const spawnNoise = this.noise.value(wx + 2000, wy - 2000);
                if (!isWater && !hasTree && !hasRock && spawnNoise > 0.99) {
                    const typeNoise = this.noise.value(wx - 3000, wy + 3000);
                    const isTrainer = false;
                    const enemyType = this.pickEnemyType(biome, typeNoise);
                    const spawnX = (wx * this.tileSize) + this.tileSize / 2;
                    const spawnY = (wy * this.tileSize) + this.tileSize / 2;
                    chunk.spawnPoints.push({
                        x: spawnX,
                        y: spawnY,
                        enemyType,
                        biome,
                        isTrainer,
                        trainerType: null,
                        lastKilledAt: -Infinity,
                        cooldownMs: this.spawnCooldownMs
                    });
                }
            }
            chunk.tiles.push(row);
        }
        this.maybeCreateTown(chunk);
        if (chunk.town) {
            this.pruneSpawnPointsInChunkNearTown(chunk, chunk.town, 2);
        }
        this.pruneSpawnPointsNearTowns(chunk, 2);
        if (chunk.spawnPoints.length === 0) {
            for (let ty = 0; ty < chunk.size; ty += 1) {
                for (let tx = 0; tx < chunk.size; tx += 1) {
                    const tile = chunk.tiles[ty][tx];
                    if (!tile.blocked) {
                        const spawnX = (chunk.cx * chunk.size + tx) * this.tileSize + this.tileSize / 2;
                        const spawnY = (chunk.cy * chunk.size + ty) * this.tileSize + this.tileSize / 2;
                        const typeNoise = this.noise.value((chunk.cx * chunk.size + tx) - 3000, (chunk.cy * chunk.size + ty) + 3000);
                        const isTrainer = false;
                        const enemyType = this.pickEnemyType(tile.biome, typeNoise);
                        chunk.spawnPoints.push({
                            x: spawnX,
                            y: spawnY,
                            enemyType,
                            biome: tile.biome,
                            isTrainer,
                            trainerType: null,
                            lastKilledAt: -Infinity,
                            cooldownMs: this.spawnCooldownMs
                        });
                        if (chunk.town) {
                            this.pruneSpawnPointsInChunkNearTown(chunk, chunk.town, 2);
                        }
                        this.pruneSpawnPointsNearTowns(chunk, 2);
                        return;
                    }
                }
            }
        }
    }

    pickEnemyType(biome, noiseValue) {
        const roll = typeof noiseValue === 'number' ? noiseValue : Math.random();
        const pick = (entries) => {
            const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
            let r = roll * total;
            for (let i = 0; i < entries.length; i += 1) {
                r -= entries[i].weight;
                if (r <= 0) {
                    return entries[i].type;
                }
            }
            return entries[entries.length - 1].type;
        };
        if (biome === 'desert') {
            return pick([
                { type: 'skeleton', weight: 70 },
                { type: 'scorpion', weight: 20 },
                { type: 'spider', weight: 10 }
            ]);
        }
        if (biome === 'plains') {
            return pick([
                { type: 'spider', weight: 30 },
                { type: 'bat', weight: 5 },
                { type: 'skeleton', weight: 20 },
                { type: 'warlock', weight: 15 }
            ]);
        }
        if (biome === 'forest') {
            return pick([
                { type: 'spider', weight: 30 },
                { type: 'bat', weight: 20 },
                { type: 'skeleton', weight: 5 },
                { type: 'warlock', weight: 15 }
            ]);
        }
        if (biome === 'swamp') {
            return pick([
                { type: 'croc', weight: 25 },
                { type: 'shroom', weight: 25 },
                { type: 'bat', weight: 20 },
                { type: 'spider', weight: 10 },
                { type: 'skeleton', weight: 20 }
            ]);
        }
        if (biome === 'wasteland') {
            return pick([
                { type: 'ash_golem', weight: 20 },
                { type: 'storm_imp', weight: 20 },
                { type: 'skeleton', weight: 20 },
                { type: 'scorpion', weight: 15 },
                { type: 'warlock', weight: 15 },
                { type: 'bat', weight: 5 },
                { type: 'spider', weight: 5 }
            ]);
        }
        if (biome === 'arctic') {
            return pick([
                { type: 'ice_imp', weight: 35 },
                { type: 'sabertooth', weight: 30 },
                { type: 'mammoth', weight: 20 },
                { type: 'warlock', weight: 15 }
            ]);
        }
        return 'skeleton';
    }

    pickTrainerType(noiseValue) {
        if (noiseValue < 0.2) {
            return 'Warrior';
        }
        if (noiseValue < 0.4) {
            return 'Mage';
        }
        if (noiseValue < 0.6) {
            return 'Cleric';
        }
        if (noiseValue < 0.8) {
            return 'Thief';
        }
        if (noiseValue < 0.9) {
            return 'Ranger';
        }
        return 'Assassin';
    }

    createGatherItem(feature, tileX, tileY) {
        const roll = this.seededRandom(tileX, tileY, this.seed);
        if (feature === 'bush') {
            const options = [
                { name: 'Blueberry', itemType: 'berry', healAmount: 6, desc: 'A handful of sweet berries.' },
                { name: 'Red Berry', itemType: 'berry', healAmount: 8, desc: 'Tart berries with a bright hue.' },
                { name: 'Wild Root', itemType: 'root', healAmount: 0, desc: 'A sturdy root with a bitter taste.' },
                { name: 'Ginseng Root', itemType: 'root', healAmount: 0, desc: 'A fragrant root prized by herbalists.' }
            ];
            const index = Math.floor(roll * options.length);
            return options[Math.min(index, options.length - 1)];
        }
        if (feature === 'rock') {
            const options = [
                { name: 'Copper Ore', itemType: 'ore', desc: 'Raw copper ore, ready for smelting.' },
                { name: 'Iron Ore', itemType: 'ore', desc: 'A chunk of iron ore.' },
                { name: 'Coal', itemType: 'ore', desc: 'Black coal useful for smelting.' },
                { name: 'Quartz Shard', itemType: 'gem', desc: 'A clear quartz fragment.' },
                { name: 'Ruby Chip', itemType: 'gem', desc: 'A tiny ruby glinting in the light.' },
                { name: 'Emerald Chip', itemType: 'gem', desc: 'A small green gem fragment.' }
            ];
            const index = Math.floor(roll * options.length);
            return options[Math.min(index, options.length - 1)];
        }
        const options = [
            { name: 'Oak Nut', itemType: 'nut', healAmount: 5, desc: 'A hearty nut from a tall tree.' },
            { name: 'Golden Apple', itemType: 'fruit', healAmount: 12, desc: 'A crisp fruit with a warm glow.' },
            { name: 'Sweet Pear', itemType: 'fruit', healAmount: 10, desc: 'A juicy pear with soft flesh.' },
            { name: 'Dry Leaf', itemType: 'leaf', healAmount: 0, desc: 'A brittle leaf, useful for crafts.' },
            { name: 'Sturdy Stick', itemType: 'stick', healAmount: 0, desc: 'A straight stick, good for crafting.' }
        ];
        const index = Math.floor(roll * options.length);
        return options[Math.min(index, options.length - 1)];
    }

    seededRandom(x, y, seed) {
        const value = Math.sin(x * 127.1 + y * 311.7 + seed * 17.7) * 43758.5453;
        return value - Math.floor(value);
    }

    renderChunk(chunk, playerWorld, screenCenter) {
        const g = chunk.graphics;
        g.clear();
        for (let ty = 0; ty < chunk.size; ty += 1) {
            for (let tx = 0; tx < chunk.size; tx += 1) {
                const tile = chunk.tiles[ty][tx];
                const worldPos = this.getTileWorldPos(chunk.cx, chunk.cy, tx, ty);
                const screenX = Math.round(screenCenter.x + (worldPos.x - playerWorld.x));
                const screenY = Math.round(screenCenter.y + (worldPos.y - playerWorld.y));
                const color = tile.type === 'water'
                    ? 0x2b6cb0
                    : tile.type === 'sand'
                        ? 0xd4b483
                        : tile.biome === 'swamp'
                            ? 0x2f5d50
                            : tile.biome === 'wasteland'
                                ? 0x6b7280
                                : tile.biome === 'arctic'
                                    ? 0xe5e7eb
                                    : 0x3a7d44;
                g.fillStyle(color, 1);
                g.fillRect(screenX, screenY, this.tileSize, this.tileSize);
                if (tile.feature === 'tree' && tile.biome !== 'desert') {
                    g.fillStyle(0x22543d, 1);
                    g.fillRect(screenX + 8, screenY + 6, this.tileSize - 16, this.tileSize - 16);
                } else if (tile.feature === 'rock') {
                    g.fillStyle(0x718096, 1);
                    g.fillRect(screenX + 10, screenY + 8, this.tileSize - 20, this.tileSize - 18);
                    if (tile.isCave) {
                        g.fillStyle(0x2d3748, 1);
                        g.fillRect(screenX + 14, screenY + 12, this.tileSize - 28, this.tileSize - 26);
                    }
                } else if (tile.feature === 'bush') {
                    g.fillStyle(0x4d7c0f, 1);
                    g.fillRect(screenX + 6, screenY + 10, this.tileSize - 12, this.tileSize - 14);
                }
            }
        }
        if (chunk.town) {
            const townWorldX = chunk.town.worldX;
            const townWorldY = chunk.town.worldY;
            const screenX = screenCenter.x + (townWorldX - playerWorld.x);
            const screenY = screenCenter.y + (townWorldY - playerWorld.y);
            const size = Math.max(8, this.tileSize - 16);
            const half = size / 2;
            g.fillStyle(0xfacc15, 1);
            g.fillRect(screenX - half, screenY - half + 4, size, size - 6);
            g.fillStyle(0xf59e0b, 1);
            g.beginPath();
            g.moveTo(screenX - half - 2, screenY - half + 4);
            g.lineTo(screenX, screenY - half - 6);
            g.lineTo(screenX + half + 2, screenY - half + 4);
            g.closePath();
            g.fillPath();
        }
    }

    ensureTownInChunk(cx, cy) {
        const chunk = this.ensureChunk(cx, cy);
        if (chunk.town) {
            this.registerTown(chunk.town);
            return chunk.town;
        }
        this.createTownInChunk(chunk, true);
        return chunk.town;
    }

    maybeCreateTown(chunk) {
        if (chunk.town) {
            return;
        }
        const roll = this.noise.value(chunk.cx + 12000, chunk.cy - 12000);
        if (roll > this.townChance) {
            return;
        }
        this.createTownInChunk(chunk, false);
    }

    createTownInChunk(chunk, force) {
        const candidates = [];
        for (let ty = 0; ty < chunk.size; ty += 1) {
            for (let tx = 0; tx < chunk.size; tx += 1) {
                const tile = chunk.tiles[ty][tx];
                if (tile.blocked || tile.feature) {
                    continue;
                }
                if (tile.type === 'water') {
                    continue;
                }
                candidates.push({ tx, ty, biome: tile.biome });
            }
        }
        if (candidates.length === 0) {
            return;
        }
        const pickIndex = Math.floor(this.noise.value(chunk.cx + 9000, chunk.cy + 9000) * candidates.length);
        const pick = candidates[Math.min(pickIndex, candidates.length - 1)];
        const worldX = (chunk.cx * chunk.size + pick.tx) * this.tileSize + this.tileSize / 2;
        const worldY = (chunk.cy * chunk.size + pick.ty) * this.tileSize + this.tileSize / 2;
        const town = {
            tileX: chunk.cx * chunk.size + pick.tx,
            tileY: chunk.cy * chunk.size + pick.ty,
            worldX,
            worldY,
            biome: pick.biome,
            radiusTiles: this.townRadiusTiles
        };
        chunk.town = town;
        this.registerTown(town);
        this.pruneSpawnPointsInChunkNearTown(chunk, chunk.town, 2);
        this.pruneSpawnPointsNearTown(chunk.town, 2);
        if (!force) {
            return;
        }
    }

    registerTown(town) {
        if (!town) {
            return;
        }
        const exists = this.towns.some((entry) => entry.tileX === town.tileX && entry.tileY === town.tileY);
        if (!exists) {
            this.towns.push(town);
        }
    }

    pruneSpawnPointsNearTowns(chunk, bufferTiles = 2) {
        if (!chunk?.spawnPoints || chunk.spawnPoints.length === 0) {
            return;
        }
        const towns = [];
        this.chunks.forEach((entry) => {
            if (entry?.town) {
                towns.push(entry.town);
            }
        });
        if (towns.length === 0) {
            return;
        }
        const tileSize = this.tileSize;
        const buffer = Math.max(0, bufferTiles);
        chunk.spawnPoints = chunk.spawnPoints.filter((point) => {
            const tileX = Math.floor(point.x / tileSize);
            const tileY = Math.floor(point.y / tileSize);
            for (let i = 0; i < towns.length; i += 1) {
                const town = towns[i];
                const radius = (town.radiusTiles || this.townRadiusTiles) + buffer;
                const dist = Phaser.Math.Distance.Between(tileX, tileY, town.tileX, town.tileY);
                if (dist <= radius) {
                    return false;
                }
            }
            return true;
        });
    }

    pruneSpawnPointsNearTown(town, bufferTiles = 2) {
        if (!town) {
            return;
        }
        const tileSize = this.tileSize;
        const buffer = Math.max(0, bufferTiles);
        this.chunks.forEach((chunk) => {
            if (!chunk?.spawnPoints || chunk.spawnPoints.length === 0) {
                return;
            }
            chunk.spawnPoints = chunk.spawnPoints.filter((point) => {
                const tileX = Math.floor(point.x / tileSize);
                const tileY = Math.floor(point.y / tileSize);
                const radius = (town.radiusTiles || this.townRadiusTiles) + buffer;
                const dist = Phaser.Math.Distance.Between(tileX, tileY, town.tileX, town.tileY);
                return dist > radius;
            });
        });
    }

    pruneSpawnPointsInChunkNearTown(chunk, town, bufferTiles = 2) {
        if (!chunk?.spawnPoints || chunk.spawnPoints.length === 0 || !town) {
            return;
        }
        const tileSize = this.tileSize;
        const buffer = Math.max(0, bufferTiles);
        const radius = (town.radiusTiles || this.townRadiusTiles) + buffer;
        chunk.spawnPoints = chunk.spawnPoints.filter((point) => {
            const tileX = Math.floor(point.x / tileSize);
            const tileY = Math.floor(point.y / tileSize);
            const dist = Phaser.Math.Distance.Between(tileX, tileY, town.tileX, town.tileY);
            return dist > radius;
        });
    }

    update(playerWorld) {
        const screenCenter = {
            x: this.scene.scale.width / 2,
            y: this.scene.scale.height / 2
        };
        const cx = Math.floor(playerWorld.x / (this.tileSize * this.chunkSize));
        const cy = Math.floor(playerWorld.y / (this.tileSize * this.chunkSize));

        for (let y = cy - this.viewRadius; y <= cy + this.viewRadius; y += 1) {
            for (let x = cx - this.viewRadius; x <= cx + this.viewRadius; x += 1) {
                const chunk = this.ensureChunk(x, y);
                this.renderChunk(chunk, playerWorld, screenCenter);
            }
        }

        if (this.debugSpawnPoints) {
            this.renderSpawnPoints(playerWorld, screenCenter, cx, cy);
        } else {
            this.spawnGraphics.clear();
        }
    }

    worldToScreen(worldPos, playerWorld) {
        return {
            x: this.scene.scale.width / 2 + (worldPos.x - playerWorld.x),
            y: this.scene.scale.height / 2 + (worldPos.y - playerWorld.y)
        };
    }

    setDebugSpawnPoints(enabled) {
        this.debugSpawnPoints = !!enabled;
        if (!this.debugSpawnPoints) {
            this.spawnGraphics.clear();
        }
    }

    getSpawnPointsAround(worldPos, radiusChunks = 3) {
        const cx = Math.floor(worldPos.x / (this.tileSize * this.chunkSize));
        const cy = Math.floor(worldPos.y / (this.tileSize * this.chunkSize));
        const points = [];
        for (let y = cy - radiusChunks; y <= cy + radiusChunks; y += 1) {
            for (let x = cx - radiusChunks; x <= cx + radiusChunks; x += 1) {
                const chunk = this.ensureChunk(x, y);
                if (chunk.spawnPoints && chunk.spawnPoints.length) {
                    points.push(...chunk.spawnPoints);
                }
            }
        }
        return points;
    }

    getSpawnPointNear(
        worldPos,
        { minDistance = 120, maxDistance = 320, radiusChunks = 3, preferOffscreen = true, margin = 32 } = {}
    ) {
        const now = this.scene.time?.now || 0;
        const points = this.getSpawnPointsAround(worldPos, radiusChunks);
        const ready = points.filter((point) => this.isSpawnReady(point, now));
        const eligible = ready.filter((point) => {
            const dist = Phaser.Math.Distance.Between(worldPos.x, worldPos.y, point.x, point.y);
            return dist >= minDistance && dist <= maxDistance;
        });

        const offscreenEligible = preferOffscreen ? eligible.filter((point) => this.isOffscreen(point, worldPos, margin)) : [];
        if (offscreenEligible.length > 0) {
            return Phaser.Utils.Array.GetRandom(offscreenEligible);
        }
        if (eligible.length > 0) {
            return Phaser.Utils.Array.GetRandom(eligible);
        }

        const offscreenReady = preferOffscreen ? ready.filter((point) => this.isOffscreen(point, worldPos, margin)) : [];
        if (offscreenReady.length > 0) {
            return Phaser.Utils.Array.GetRandom(offscreenReady);
        }

        if (ready.length > 0) {
            let closest = ready[0];
            let bestDist = Phaser.Math.Distance.Between(worldPos.x, worldPos.y, closest.x, closest.y);
            for (let i = 1; i < ready.length; i += 1) {
                const point = ready[i];
                const dist = Phaser.Math.Distance.Between(worldPos.x, worldPos.y, point.x, point.y);
                if (dist < bestDist) {
                    bestDist = dist;
                    closest = point;
                }
            }
            return closest;
        }

        return null;
    }

    isSpawnReady(spawnPoint, now) {
        const last = typeof spawnPoint.lastKilledAt === 'number' ? spawnPoint.lastKilledAt : -Infinity;
        const cooldown = typeof spawnPoint.cooldownMs === 'number' ? spawnPoint.cooldownMs : this.spawnCooldownMs;
        return now - last >= cooldown;
    }

    markSpawnPointKilled(spawnPoint) {
        if (!spawnPoint) {
            return;
        }
        spawnPoint.lastKilledAt = this.scene.time?.now || 0;
    }

    isOffscreen(spawnPoint, playerWorld, margin = 32) {
        const screen = this.worldToScreen(spawnPoint, playerWorld);
        return (
            screen.x < -margin ||
            screen.y < -margin ||
            screen.x > this.scene.scale.width + margin ||
            screen.y > this.scene.scale.height + margin
        );
    }

    renderSpawnPoints(playerWorld, screenCenter, cx, cy) {
        const g = this.spawnGraphics;
        g.clear();
        g.lineStyle(1, 0xf59e0b, 0.8);
        g.fillStyle(0xfbbf24, 0.8);

        for (let y = cy - this.viewRadius; y <= cy + this.viewRadius; y += 1) {
            for (let x = cx - this.viewRadius; x <= cx + this.viewRadius; x += 1) {
                const chunk = this.ensureChunk(x, y);
                if (!chunk.spawnPoints || !chunk.spawnPoints.length) {
                    continue;
                }
                chunk.spawnPoints.forEach((point) => {
                    const screenX = screenCenter.x + (point.x - playerWorld.x);
                    const screenY = screenCenter.y + (point.y - playerWorld.y);
                    g.strokeCircle(screenX, screenY, 6);
                    g.fillCircle(screenX, screenY, 3);
                });
            }
        }
    }
}
