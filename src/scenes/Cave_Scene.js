import { CombatWindow } from "../windows/CombatWindow.js";
import { LootWindow } from "../windows/LootWindow.js";
import { InventoryWindow } from "../windows/InventoryWindow.js";
import { MessageWindow } from "../windows/MessageWindow.js";
import { StatusWindow } from "../windows/StatusWindow.js";
import { CombatSystem } from "../systems/CombatSystem.js";
import { LootSystem } from "../systems/LootSystem.js";
import { Item } from "../items/Item.js";
import { Weapon } from "../items/Weapon.js";
import { Armor } from "../items/Armor.js";
import { DATA_STORE } from "../data/DataStore.js";
import { computeBaseStats, computeCritCap, computeDodgeCap, computeNpcCritSkill, computeNpcDodgeSkill, formatNpcName, getRaceDefinition } from "../systems/StatsSystem.js";
import { createWeapon } from "../systems/WeaponFactory.js";
import { createArmor } from "../systems/ArmorFactory.js";
import { createRing, createNecklace, createRandomJewelry } from "../systems/JewelryFactory.js";
import { getLeftPanelLayout } from "../ui/layout.js";
import { playWrongTranslationSfx } from "../systems/AudioUtils.js";

export class Cave_Scene extends Phaser.Scene {
    constructor() {
        super({ key: 'cave-scene' });
        this.caveData = null;
    }

    init(data) {
        this.caveData = data || {};
    }

    create() {
        this.cameras.main.setBackgroundColor('#0b0f1a');

        this.tileSize = 26;
        this.mazeSize = 31;
        const seed = Number.isFinite(this.caveData?.seed) ? this.caveData.seed : 1337;
        this.seed = seed;
        this.maxLevels = Math.max(1, Math.min(10, this.caveData?.levels || 1));
        this.currentLevel = 1;
        this.biomeLevel = Math.max(1, this.caveData?.biomeLevel || 1);
        this.inCombat = false;
        this.currentEnemy = null;
        this.playerRef = this.caveData?.player || null;
        this.inventorySystem = this.caveData?.inventorySystem || null;
        this.lootPool = Array.isArray(this.caveData?.lootPool) ? this.caveData.lootPool : [];
        this.dragState = null;
        this.joystick = null;
        this.joystickEnabled = !!this.caveData?.joystickEnabled;
        this.spellHotbarSpells = Array.isArray(this.caveData?.spellHotbar) ? this.caveData.spellHotbar : [];

        this.buildLevel(this.currentLevel);

        this.graphics = this.add.graphics();
        this.renderMaze();

        const spawn = this.getSpawnNearStairs();
        const centerX = spawn.x;
        const centerY = spawn.y;
        this.player = this.add.circle(centerX, centerY, 8, 0x4ea1ff);
        this.player.setDepth(5);

        this.infoText = this.add.text(12, 12, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '14px',
            color: '#e2e8f0'
        });
        this.updateInfoText();

        const panelLayout = getLeftPanelLayout(this);

        this.messageWindow = new MessageWindow(this, {
            x: panelLayout.message.x,
            y: panelLayout.message.y,
            width: panelLayout.message.width,
            height: panelLayout.message.height,
            title: 'Messages',
            maxLines: 7,
            historyLimit: 20
        });
        this.messageWindow.container.setDepth(20);
        this.messageWindow.setVisible(true);

        this.statusWindow = new StatusWindow(this, {
            x: panelLayout.status.x,
            y: panelLayout.status.y,
            width: panelLayout.status.width,
            height: panelLayout.status.height,
            title: 'Player Status'
        });
        this.statusWindow.container.setDepth(20);
        this.statusWindow.setVisible(true);
        this.statusWindow.setCloseHandler(() => this.statusWindow.setVisible(false));

        this.enemies = [];
        this.lastHitAt = -Infinity;
        this.spawnEnemiesForLevel();

        const inventoryWidth = Math.floor(this.scale.width * 0.6);
        this.inventoryWindow = new InventoryWindow(this, {
            x: this.scale.width - (inventoryWidth / 2) - 20,
            y: 430,
            width: inventoryWidth,
            height: 440,
            title: '',
            inventorySize: this.inventorySystem?.inventorySize || 20
        });
        this.inventoryWindow.container.setDepth(20);
        this.inventoryWindow.setVisible(true);
        this.inventoryWindow.setCloseHandler(() => this.inventoryWindow.setVisible(false));

        this.buildCursorItem();

        this.hijackInventorySystem();
        this.buildSpellHotbar();

        const words = Array.isArray(this.caveData?.words) ? this.caveData.words : [];
        const pinyinMode = this.caveData?.pinyinMode || 'chars';
        const choiceCount = this.caveData?.choiceCount || 4;
        this.combatWindow = new CombatWindow(this, {
            x: this.scale.width / 2,
            y: this.scale.height / 2,
            width: 520,
            height: 260,
            title: 'Cave Combat',
            showClose: false,
            choiceCount
        });
        this.combatWindow.container.setDepth(30);
        this.combatWindow.setVisible(false);
        this.combatSystem = new CombatSystem({
            combatWindow: this.combatWindow,
            words,
            pinyinMode,
            choiceCount,
            onSpeakPrompt: () => {}
        });
        this.combatWindow.setChoiceHandler((choiceText) => this.handleCombatChoice(choiceText));

        this.lootWindow = new LootWindow(this, {
            x: this.scale.width / 2,
            y: this.scale.height / 2 + 40,
            width: 420,
            height: 260,
            title: 'Cave Loot'
        });
        this.lootWindow.container.setDepth(35);
        this.lootWindow.setVisible(false);
        const inventorySystem = this.inventorySystem || {
            addItemToInventory: () => false,
            hasSpace: () => false,
            addItemsBulk: () => [],
            updateUI: () => {}
        };
        this.lootSystem = new LootSystem({
            lootWindow: this.lootWindow,
            inventorySystem,
            onItemInfo: (item) => this.showMessage(item ? item.name : ''),
            onFeedback: (message) => this.showMessage(message)
        });
        this.lootSystem.setLootPool(this.lootPool);

        this.enemyAttackEvent = this.time.addEvent({
            delay: 2000,
            loop: true,
            callback: () => {
                if (this.inCombat && this.currentEnemy) {
                    this.enemyAttack(this.currentEnemy);
                }
            }
        });
        this.enemyAttackEvent.paused = true;

        this.keys = /** @type {{W: Phaser.Input.Keyboard.Key, A: Phaser.Input.Keyboard.Key, S: Phaser.Input.Keyboard.Key, D: Phaser.Input.Keyboard.Key, E: Phaser.Input.Keyboard.Key}} */ (
            this.input.keyboard.addKeys('W,A,S,D,E')
        );
        this.input.keyboard.on('keydown-I', () => this.toggleWindow(this.inventoryWindow));
        this.input.keyboard.on('keydown-M', () => this.toggleWindow(this.messageWindow));
        this.input.keyboard.on('keydown-P', () => this.toggleWindow(this.statusWindow));

        this.regenEvent = this.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () => this.applyRegen()
        });

        this.input.on('pointerup', () => {
            this.dragState = null;
            this.handleJoystickPointerUp();
        });
        this.input.on('pointerdown', (pointer) => {
            this.handleJoystickPointerDown(pointer);
        });
        this.input.on('pointermove', (pointer) => {
            this.handleWindowDrag(pointer);
            this.handleJoystickPointerMove(pointer);
        });
        this.input.on('pointermove', (pointer) => this.updateCursorItemPosition(pointer));

        this.registerWindowDrag(this.inventoryWindow);
        this.registerWindowDrag(this.messageWindow);
        this.registerWindowDrag(this.statusWindow);
        this.registerWindowDrag(this.lootWindow);
        this.registerWindowDrag(this.combatWindow);

        this.buildVirtualJoystick();
        this.setVirtualJoystickEnabled(this.joystickEnabled);
    }

    update(_, delta) {
        this.handleMovement(delta);
        this.updateEnemies(delta);
        this.checkStairs();
        this.updateStatusWindow();
        if (this.keys.E.isDown) {
            this.exitCave();
        }
    }

    exitCave() {
        if (this.lootWindow) {
            this.lootWindow.setVisible(false);
        }
        if (this.enemyAttackEvent) {
            this.enemyAttackEvent.paused = true;
        }
        this.restoreInventorySystem();
        const returnScene = this.caveData?.returnScene || 'game-scene';
        this.scene.resume(returnScene);
        this.scene.stop();
    }

    handleMovement(delta) {
        if (this.inCombat) {
            return;
        }
        const speed = 120;
        let dx = 0;
        let dy = 0;
        if (this.keys.W.isDown) dy -= 1;
        if (this.keys.S.isDown) dy += 1;
        if (this.keys.A.isDown) dx -= 1;
        if (this.keys.D.isDown) dx += 1;
        const joystick = this.getJoystickVector();
        dx += joystick.x || 0;
        dy += joystick.y || 0;
        if (dx === 0 && dy === 0) {
            return;
        }
        const mag = Math.hypot(dx, dy) || 1;
        const nx = dx / mag;
        const ny = dy / mag;
        const vx = nx * speed * (delta / 1000);
        const vy = ny * speed * (delta / 1000);

        const nextX = this.player.x + vx;
        const nextY = this.player.y + vy;
        if (this.isWalkable(nextX, nextY)) {
            this.player.x = nextX;
            this.player.y = nextY;
        }
    }

    buildVirtualJoystick() {
        const radius = 60;
        const knobRadius = 22;
        const base = this.add.circle(0, 0, radius, 0x0f172a, 0.6);
        base.setStrokeStyle(2, 0x334155, 0.9);
        const knob = this.add.circle(0, 0, knobRadius, 0x94a3b8, 0.8);
        base.setScrollFactor(0);
        knob.setScrollFactor(0);
        base.setDepth(50);
        knob.setDepth(51);

        this.joystick = {
            active: false,
            pointerId: null,
            baseX: 0,
            baseY: 0,
            radius,
            knobRadius,
            base,
            knob,
            vector: { x: 0, y: 0 }
        };
        this.layoutVirtualJoystick();
        this.scale.on('resize', () => this.layoutVirtualJoystick());
    }

    setVirtualJoystickEnabled(enabled) {
        this.joystickEnabled = !!enabled;
        if (!this.joystick) {
            return;
        }
        const visible = this.joystickEnabled;
        this.joystick.base.setVisible(visible);
        this.joystick.knob.setVisible(visible);
        if (!visible) {
            this.handleJoystickPointerUp();
        }
    }

    layoutVirtualJoystick() {
        if (!this.joystick) {
            return;
        }
        const margin = 80;
        const baseX = margin;
        const baseY = this.scale.height - margin - 20;
        this.joystick.baseX = baseX;
        this.joystick.baseY = baseY;
        this.joystick.base.x = baseX;
        this.joystick.base.y = baseY;
        this.joystick.knob.x = baseX;
        this.joystick.knob.y = baseY;
    }

    handleJoystickPointerDown(pointer) {
        if (!this.joystick || !this.joystickEnabled) {
            return false;
        }
        const x = Number.isFinite(pointer.x) ? pointer.x : pointer.worldX;
        const y = Number.isFinite(pointer.y) ? pointer.y : pointer.worldY;
        const dx = x - this.joystick.baseX;
        const dy = y - this.joystick.baseY;
        const dist = Math.hypot(dx, dy);
        if (dist > this.joystick.radius * 1.25) {
            return false;
        }
        if (this.isPointerOverWindow(pointer)) {
            return false;
        }
        this.joystick.active = true;
        this.joystick.pointerId = pointer.id;
        this.updateJoystickFromPointer(x, y);
        return true;
    }

    handleJoystickPointerMove(pointer) {
        if (!this.joystick?.active || !this.joystickEnabled) {
            return;
        }
        if (this.joystick.pointerId !== null && pointer.id !== this.joystick.pointerId) {
            return;
        }
        const x = Number.isFinite(pointer.x) ? pointer.x : pointer.worldX;
        const y = Number.isFinite(pointer.y) ? pointer.y : pointer.worldY;
        this.updateJoystickFromPointer(x, y);
    }

    handleJoystickPointerUp() {
        if (!this.joystick) {
            return;
        }
        this.joystick.active = false;
        this.joystick.pointerId = null;
        this.joystick.vector = { x: 0, y: 0 };
        this.joystick.knob.x = this.joystick.baseX;
        this.joystick.knob.y = this.joystick.baseY;
    }

    updateJoystickFromPointer(x, y) {
        const dx = x - this.joystick.baseX;
        const dy = y - this.joystick.baseY;
        const dist = Math.hypot(dx, dy);
        const max = this.joystick.radius;
        const clamped = dist > max ? max / dist : 1;
        const nx = dx * clamped;
        const ny = dy * clamped;
        this.joystick.knob.x = this.joystick.baseX + nx;
        this.joystick.knob.y = this.joystick.baseY + ny;
        this.joystick.vector = {
            x: max > 0 ? nx / max : 0,
            y: max > 0 ? ny / max : 0
        };
    }

    getJoystickVector() {
        if (!this.joystickEnabled) {
            return { x: 0, y: 0 };
        }
        return this.joystick?.active ? this.joystick.vector : { x: 0, y: 0 };
    }

    isPointerOverWindow(pointer) {
        const x = Number.isFinite(pointer.worldX) ? pointer.worldX : pointer.x;
        const y = Number.isFinite(pointer.worldY) ? pointer.worldY : pointer.y;
        const windows = [
            this.inventoryWindow,
            this.messageWindow,
            this.statusWindow,
            this.lootWindow,
            this.combatWindow
        ].filter(Boolean);
        for (let i = 0; i < windows.length; i += 1) {
            const win = windows[i];
            if (!win?.container?.visible || !win?.bg) {
                continue;
            }
            const left = win.container.x - win.bg.width / 2;
            const right = win.container.x + win.bg.width / 2;
            const top = win.container.y - win.bg.height / 2;
            const bottom = win.container.y + win.bg.height / 2;
            if (x >= left && x <= right && y >= top && y <= bottom) {
                return true;
            }
        }
        return false;
    }

    updateEnemies(delta) {
        if (!this.enemies.length) {
            return;
        }
        if (this.inCombat) {
            return;
        }
        const speedScale = 60;
        this.enemies.forEach((enemy) => {
            const dx = this.player.x - enemy.x;
            const dy = this.player.y - enemy.y;
            const dist = Math.hypot(dx, dy) || 1;
            if (dist < 16) {
                this.startCombat(enemy);
                return;
            }
            const vx = (dx / dist) * enemy.speed * (delta / 1000);
            const vy = (dy / dist) * enemy.speed * (delta / 1000);
            const nextX = enemy.x + vx;
            const nextY = enemy.y + vy;
            if (this.isWalkable(nextX, nextY)) {
                enemy.x = nextX;
                enemy.y = nextY;
                enemy.circle.x = nextX;
                enemy.circle.y = nextY;
                enemy.nameText.x = nextX;
                enemy.nameText.y = nextY - enemy.circle.radius - 4;
            }
        });
    }

    isWalkable(screenX, screenY) {
        const mazeWidth = this.mazeSize * this.tileSize;
        const mazeHeight = this.mazeSize * this.tileSize;
        const originX = (this.scale.width - mazeWidth) / 2;
        const originY = (this.scale.height - mazeHeight) / 2;
        const localX = screenX - originX;
        const localY = screenY - originY;
        const tx = Math.floor(localX / this.tileSize);
        const ty = Math.floor(localY / this.tileSize);
        if (tx < 0 || ty < 0 || tx >= this.mazeSize || ty >= this.mazeSize) {
            return false;
        }
        return this.maze[ty][tx] === 0;
    }

    renderMaze() {
        const g = this.graphics;
        const tile = this.tileSize;
        const mazeWidth = this.mazeSize * tile;
        const mazeHeight = this.mazeSize * tile;
        const originX = (this.scale.width - mazeWidth) / 2;
        const originY = (this.scale.height - mazeHeight) / 2;
        g.clear();
        for (let y = 0; y < this.mazeSize; y += 1) {
            for (let x = 0; x < this.mazeSize; x += 1) {
                const isWall = this.maze[y][x] === 1;
                g.fillStyle(isWall ? 0x1f2937 : 0x334155, 1);
                g.fillRect(originX + x * tile, originY + y * tile, tile, tile);
            }
        }
        if (this.stairs) {
            g.fillStyle(0xfbbf24, 1);
            g.fillRect(
                originX + this.stairs.x * tile + 4,
                originY + this.stairs.y * tile + 4,
                tile - 8,
                tile - 8
            );
        }
    }

    generateMaze(width, height, seed) {
        const maze = Array.from({ length: height }, () => Array.from({ length: width }, () => 1));
        const rand = this.seededRandom(seed);

        const carveRoom = (x, y, w, h) => {
            for (let ry = y; ry < y + h; ry += 1) {
                for (let rx = x; rx < x + w; rx += 1) {
                    if (rx > 0 && ry > 0 && rx < width - 1 && ry < height - 1) {
                        maze[ry][rx] = 0;
                    }
                }
            }
        };

        const roomCount = 5 + Math.floor(rand() * 5);
        for (let i = 0; i < roomCount; i += 1) {
            const rw = 4 + Math.floor(rand() * 5);
            const rh = 4 + Math.floor(rand() * 5);
            const rx = 1 + Math.floor(rand() * (width - rw - 2));
            const ry = 1 + Math.floor(rand() * (height - rh - 2));
            carveRoom(rx, ry, rw, rh);
        }

        const carve = (x, y) => {
            maze[y][x] = 0;
            const dirs = [
                [0, -2],
                [2, 0],
                [0, 2],
                [-2, 0]
            ];
            for (let i = dirs.length - 1; i > 0; i -= 1) {
                const j = Math.floor(rand() * (i + 1));
                [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
            }
            dirs.forEach(([dx, dy]) => {
                const nx = x + dx;
                const ny = y + dy;
                if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && maze[ny][nx] === 1) {
                    maze[y + dy / 2][x + dx / 2] = 0;
                    carve(nx, ny);
                }
            });
        };

        carve(1, 1);
        maze[1][1] = 0;
        maze[height - 2][width - 2] = 0;
        return maze;
    }

    seededRandom(seed) {
        let value = seed % 2147483647;
        if (value <= 0) value += 2147483646;
        return () => {
            value = (value * 16807) % 2147483647;
            return (value - 1) / 2147483646;
        };
    }

    buildLevel(levelIndex) {
        const levelSeed = this.seed + levelIndex * 97;
        this.maze = this.generateMaze(this.mazeSize, this.mazeSize, levelSeed);
        this.stairs = this.pickStairs(levelSeed + 13);
        this.spawnEnemiesForLevel();
    }

    getSpawnNearStairs() {
        if (!this.stairs || !this.maze) {
            return { x: this.scale.width / 2, y: this.scale.height / 2 };
        }
        const mazeWidth = this.mazeSize * this.tileSize;
        const mazeHeight = this.mazeSize * this.tileSize;
        const originX = (this.scale.width - mazeWidth) / 2;
        const originY = (this.scale.height - mazeHeight) / 2;
        const candidates = [
            { dx: 1, dy: 0 },
            { dx: -1, dy: 0 },
            { dx: 0, dy: 1 },
            { dx: 0, dy: -1 },
            { dx: 1, dy: 1 },
            { dx: -1, dy: 1 },
            { dx: 1, dy: -1 },
            { dx: -1, dy: -1 }
        ];
        for (const candidate of candidates) {
            const tx = this.stairs.x + candidate.dx;
            const ty = this.stairs.y + candidate.dy;
            if (ty >= 0 && ty < this.maze.length && tx >= 0 && tx < this.maze[ty].length) {
                if (this.maze[ty][tx] === 0) {
                    return {
                        x: originX + tx * this.tileSize + this.tileSize / 2,
                        y: originY + ty * this.tileSize + this.tileSize / 2
                    };
                }
            }
        }
        return {
            x: originX + this.stairs.x * this.tileSize + this.tileSize / 2,
            y: originY + this.stairs.y * this.tileSize + this.tileSize / 2
        };
    }

    buildSpellHotbar() {
        if (!this.inventoryWindow?.getActiveSpells) {
            return;
        }
        const active = this.inventoryWindow.getActiveSpells();
        if (Array.isArray(active) && active.length) {
            this.spellHotbarSpells = active;
        }

        const slotSize = 40;
        const gap = 8;
        const totalWidth = slotSize * 5 + gap * 4;
        const startX = (this.scale.width - totalWidth) / 2;
        const y = this.scale.height - 60;

        this.spellHotbar = this.add.container(0, 0);
        this.spellHotbar.setDepth(25);
        this.spellHotbarSlots = [];
        this.spellHotbarLabels = [];
        this.spellHotbarKeys = [];

        for (let i = 0; i < 5; i += 1) {
            const x = startX + i * (slotSize + gap);
            const box = this.add.rectangle(x, y, slotSize, slotSize, 0x111827, 0.95).setOrigin(0, 0);
            box.setStrokeStyle(1, 0x334155);
            const keyLabel = this.add.text(x + 4, y + 4, `${i + 1}`, {
                fontFamily: 'Georgia, serif',
                fontSize: '10px',
                color: '#94a3b8'
            }).setOrigin(0, 0);
            const spellLabel = this.add.text(x + 4, y + 18, '', {
                fontFamily: 'Georgia, serif',
                fontSize: '11px',
                color: '#e2e8f0',
                wordWrap: { width: slotSize - 8 }
            }).setOrigin(0, 0);
            this.spellHotbar.add([box, keyLabel, spellLabel]);
            this.spellHotbarSlots.push(box);
            this.spellHotbarKeys.push(keyLabel);
            this.spellHotbarLabels.push(spellLabel);
        }
        this.updateSpellHotbar();
        this.inventoryWindow.setSpellCallbacks({
            onSpellsChange: (spells) => {
                this.spellHotbarSpells = Array.isArray(spells) ? spells : [];
                this.updateSpellHotbar();
            }
        });
    }

    updateSpellHotbar() {
        if (!this.spellHotbarLabels) {
            return;
        }
        const list = Array.isArray(this.spellHotbarSpells) ? this.spellHotbarSpells : [];
        this.spellHotbarLabels.forEach((label, index) => {
            const spell = list[index];
            label.setText(spell ? spell.name : '');
        });
    }

    pickStairs(seed) {
        const rand = this.seededRandom(seed);
        for (let tries = 0; tries < 200; tries += 1) {
            const x = 1 + Math.floor(rand() * (this.mazeSize - 2));
            const y = 1 + Math.floor(rand() * (this.mazeSize - 2));
            if (this.maze[y][x] === 0) {
                return { x, y };
            }
        }
        return { x: this.mazeSize - 2, y: this.mazeSize - 2 };
    }

    checkStairs() {
        if (!this.stairs) {
            return;
        }
        const mazeWidth = this.mazeSize * this.tileSize;
        const mazeHeight = this.mazeSize * this.tileSize;
        const originX = (this.scale.width - mazeWidth) / 2;
        const originY = (this.scale.height - mazeHeight) / 2;
        const tx = Math.floor((this.player.x - originX) / this.tileSize);
        const ty = Math.floor((this.player.y - originY) / this.tileSize);
        if (tx === this.stairs.x && ty === this.stairs.y) {
            if (this.currentLevel < this.maxLevels) {
                this.currentLevel += 1;
                this.buildLevel(this.currentLevel);
                this.renderMaze();
                const spawn = this.getSpawnNearStairs();
                this.player.x = spawn.x;
                this.player.y = spawn.y;
                this.updateInfoText();
            } else {
                this.exitCave();
            }
        }
    }

    updateInfoText() {
        const lines = [
            `Cave level ${this.currentLevel} of ${this.maxLevels} (biome +${this.biomeLevel}).`,
            'Press E to leave the cave.'
        ];
        this.infoText.setText(lines.join('\n'));
    }

    getEffectiveLevel() {
        return Math.max(1, this.currentLevel + this.biomeLevel);
    }

    spawnEnemiesForLevel() {
        this.clearEnemies();
        this.inCombat = false;
        this.currentEnemy = null;
        if (this.combatWindow) {
            this.combatWindow.setVisible(false);
        }
        if (this.enemyAttackEvent) {
            this.enemyAttackEvent.paused = true;
        }
        this.clearChests();
        this.clearCorpses();
        const rand = this.seededRandom(this.seed + this.currentLevel * 31);
        const count = 3 + Math.floor(rand() * 4);
        for (let i = 0; i < count; i += 1) {
            const enemy = this.createCaveEnemy(rand);
            if (enemy) {
                this.enemies.push(enemy);
            }
        }
        this.spawnChestsForLevel(rand);
    }

    clearEnemies() {
        if (!this.enemies) {
            this.enemies = [];
            return;
        }
        this.enemies.forEach((enemy) => {
            enemy.circle.destroy();
            enemy.nameText.destroy();
        });
        this.enemies = [];
    }

    clearCorpses() {
        if (!this.corpses) {
            this.corpses = [];
            return;
        }
        this.corpses.forEach((corpse) => {
            corpse.circle.destroy();
            corpse.nameText.destroy();
        });
        this.corpses = [];
    }

    clearChests() {
        if (!this.chests) {
            this.chests = [];
            return;
        }
        this.chests.forEach((chest) => {
            chest.circle.destroy();
            chest.nameText.destroy();
        });
        this.chests = [];
    }

    createCaveEnemy(rand) {
        const type = this.pickEnemyType(rand());
        const color = this.getEnemyColor(type);
        const pos = this.findOpenTile(rand, this.tileSize * 6);
        if (!pos) {
            return null;
        }
        const circle = this.add.circle(pos.x, pos.y, 9, color);
        circle.setDepth(6);
        circle.setInteractive({ useHandCursor: true });
        const raceKey = type || 'skeleton';
        const race = getRaceDefinition(raceKey);
        const profession = this.pickCaveProfession(raceKey, race, rand);
        const level = this.getEffectiveLevel();
        const derived = computeBaseStats({
            raceKey,
            professions: profession ? [profession] : [],
            level
        });
        const name = formatNpcName({ baseName: race?.name || 'Skeleton', professions: profession ? [profession] : [], level });
        const nameText = this.add.text(pos.x, pos.y - 14, name, {
            fontFamily: 'Georgia, serif',
            fontSize: '11px',
            color: '#fef3c7'
        }).setOrigin(0.5, 1);
        nameText.setDepth(6);
        const haste = typeof derived.haste === 'number' ? derived.haste : 3;
        const equipment = this.generateHumanoidEquipment(rand, level, 2, type, profession ? [profession] : []);
        const enemy = {
            type,
            name,
            race: raceKey,
            professions: profession ? [profession] : [],
            level,
            speed: derived.speed,
            haste,
            hp: derived.maxHp,
            maxHp: derived.maxHp,
            attack: derived.attack,
            dodgeSkill: computeNpcDodgeSkill({
                raceKey,
                professions: profession ? [profession] : [],
                level
            }),
            critSkill: computeNpcCritSkill({
                raceKey,
                professions: profession ? [profession] : [],
                level
            }),
            defense: (derived.defense || 0) + equipment.defense,
            unarmedDamage: derived.unarmedDamage || 0,
            resist: { ...derived.resist },
            damage: { physical: derived.attack, poison: 0, acid: 0 },
            weaponDamage: equipment.weaponDamage,
            weaponElementalType: equipment.weaponElementalType,
            weaponElementalDamage: equipment.weaponElementalDamage,
            dodgeChancePct: 0,
            critChancePct: 0,
            critDamagePct: 0,
            equipment: equipment.items.map((item) => item.name),
            x: pos.x,
            y: pos.y,
            circle,
            nameText
        };
        circle.on('pointerdown', () => {
            this.targetEnemy = enemy;
            this.updateStatusWindow();
        });
        equipment.items.forEach((item) => this.applyItemStatsToEnemy(enemy, item));
        return enemy;
    }

    pickEnemyType(roll) {
        if (roll < 0.35) {
            return 'goblin';
        }
        if (roll < 0.7) {
            return 'skeleton';
        }
        return 'warlock';
    }

    getEnemyColor(type) {
        return 0xff6b6b;
    }

    pickCaveProfession(raceKey, race, rand) {
        const roll = rand();
        if (raceKey === 'skeleton') {
            if (roll < 0.35) {
                return 'Warrior';
            }
            if (roll < 0.6) {
                return 'Assassin';
            }
            return null;
        }
        const allowed = race?.allowedProfessions || [];
        if (!allowed.length) {
            return null;
        }
        if (roll < 0.25) {
            return null;
        }
        return allowed[Math.floor(rand() * allowed.length)];
    }


    findOpenTile(rand, minDistance = 0) {
        const mazeWidth = this.mazeSize * this.tileSize;
        const mazeHeight = this.mazeSize * this.tileSize;
        const originX = (this.scale.width - mazeWidth) / 2;
        const originY = (this.scale.height - mazeHeight) / 2;
        const avoidX = this.player ? this.player.x : this.scale.width / 2;
        const avoidY = this.player ? this.player.y : this.scale.height / 2;
        for (let tries = 0; tries < 200; tries += 1) {
            const tx = 1 + Math.floor(rand() * (this.mazeSize - 2));
            const ty = 1 + Math.floor(rand() * (this.mazeSize - 2));
            if (this.maze[ty][tx] === 0) {
                const px = originX + tx * this.tileSize + this.tileSize / 2;
                const py = originY + ty * this.tileSize + this.tileSize / 2;
                if (minDistance > 0) {
                    const dist = Phaser.Math.Distance.Between(px, py, avoidX, avoidY);
                    if (dist < minDistance) {
                        continue;
                    }
                }
                return {
                    x: px,
                    y: py
                };
            }
        }
        return null;
    }

    spawnChestsForLevel(rand) {
        const chestCount = Math.floor(rand() * 3);
        this.chests = this.chests || [];
        for (let i = 0; i < chestCount; i += 1) {
            const pos = this.findOpenTile(rand);
            if (!pos) {
                continue;
            }
            const circle = this.add.circle(pos.x, pos.y, 10, 0x8b5cf6);
            circle.setDepth(5);
            const nameText = this.add.text(pos.x, pos.y - 14, 'Chest', {
                fontFamily: 'Georgia, serif',
                fontSize: '11px',
                color: '#fef3c7'
            }).setOrigin(0.5, 1);
            nameText.setDepth(5);
            const lootItems = this.createChestLoot(rand);
            const chest = { circle, nameText, lootItems };
            circle.setInteractive({ useHandCursor: true });
            circle.on('pointerdown', () => this.openChestLoot(chest));
            this.chests.push(chest);
        }
    }

    createChestLoot(rand) {
        const level = this.getEffectiveLevel();
        const count = 1 + Math.floor(rand() * 3);
        const items = [];
        for (let i = 0; i < count; i += 1) {
            if (rand() < 0.33) {
                const amount = 5 + Math.floor(rand() * 21);
                items.push(new Item({ name: `${amount} Gold`, itemType: 'gold', goldAmount: amount }));
            } else {
                const roll = rand();
                if (roll < 0.4) {
                    items.push(this.createWeaponForLevel(level, 3));
                } else if (roll < 0.7) {
                    items.push(this.createArmorForLevel(level));
                } else if (roll < 0.9) {
                    items.push(createRing({ level, rand }));
                } else {
                    items.push(createNecklace({ level, rand }));
                }
            }
        }
        return items;
    }

    openChestLoot(chest) {
        if (!chest || !this.lootSystem) {
            return;
        }
        const source = {
            lootItems: chest.lootItems,
            onEmptied: () => this.removeChest(chest)
        };
        this.lootSystem.openLootWithItems(chest.lootItems, 0, source);
    }

    removeChest(chest) {
        const index = (this.chests || []).indexOf(chest);
        if (index !== -1) {
            this.chests.splice(index, 1);
        }
        chest.circle.destroy();
        chest.nameText.destroy();
    }

    showMessage(text, color) {
        if (this.messageWindow) {
            this.messageWindow.pushMessage(text, { color: color || '#fef08a' });
            return;
        }
    }

    updateStatusWindow() {
        if (!this.statusWindow || !this.playerRef) {
            return;
        }
        const effective = this.inventorySystem?.getPlayerEffectiveStats
            ? this.inventorySystem.getPlayerEffectiveStats(this.playerRef)
            : this.playerRef;
        if (effective) {
            const weapon = this.inventorySystem?.getEquippedWeapon?.();
            effective.displayDamage = weapon?.damage ?? this.playerRef.unarmedDamage ?? this.playerRef.attack ?? 0;
            this.playerRef.dodgeChancePct = effective.dodgeChancePct || 0;
            this.playerRef.critChancePct = effective.critChancePct || 0;
            this.playerRef.critDamagePct = effective.critDamagePct || 0;
            effective.title = this.playerRef.getProfessionTitle ? this.playerRef.getProfessionTitle() : 'Adventurer';
        }
        const target = this.currentEnemy || this.targetEnemy || null;
        this.statusWindow.update({ player: effective || this.playerRef, enemy: null, target, gatherInfo: null });
        if (this.combatWindow?.setHealth) {
            this.combatWindow.setHealth(this.playerRef, this.currentEnemy);
        }
        if (this.combatWindow?.setEnemyAttackCooldown && this.enemyAttackEvent) {
            const total = this.enemyAttackEvent.delay || 0;
            const remaining = Math.max(0, total - (this.enemyAttackEvent.elapsed || 0));
            this.combatWindow.setEnemyAttackCooldown(remaining, total);
        }
    }

    applyRegen() {
        if (!this.playerRef) {
            return;
        }
        const now = this.time?.now || 0;
        const effective = this.inventorySystem?.getPlayerEffectiveStats
            ? this.inventorySystem.getPlayerEffectiveStats(this.playerRef)
            : this.playerRef;
        const regen = effective?.regen ?? this.playerRef.regen ?? 0;
        if (this.playerRef.hp >= this.playerRef.maxHp || regen <= 0) {
            return;
        }
        if (this.playerRef.regenBuffUntil && now < this.playerRef.regenBuffUntil) {
            return;
        }
        this.playerRef.hp = Math.min(this.playerRef.maxHp, this.playerRef.hp + regen);
        this.updateStatusWindow();
    }

    buildCursorItem() {
        this.cursorItemContainer = this.add.container(0, 0);
        this.cursorItemContainer.setDepth(100);
        const bg = this.add.rectangle(0, 0, 90, 28, 0x1f2937, 0.95).setOrigin(0.5);
        bg.setStrokeStyle(1, 0x94a3b8);
        const label = this.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0.5);
        this.cursorItemContainer.add([bg, label]);
        this.cursorItemContainer.setVisible(false);
        this.cursorItemLabel = label;
    }

    updateCursorDisplay(item) {
        if (item) {
            this.cursorItemLabel.setText(item.name || '');
            this.cursorItemContainer.setVisible(true);
        } else {
            this.cursorItemContainer.setVisible(false);
        }
    }

    updateCursorItemPosition(pointer) {
        if (!this.cursorItemContainer || !this.cursorItemContainer.visible) {
            return;
        }
        this.cursorItemContainer.x = pointer.worldX + 12;
        this.cursorItemContainer.y = pointer.worldY + 12;
    }

    hijackInventorySystem() {
        if (!this.inventorySystem || !this.inventoryWindow) {
            return;
        }
        this.inventorySystemOriginal = {
            inventoryWindow: this.inventorySystem.inventoryWindow,
            onCursorChange: this.inventorySystem.onCursorChange,
            onUpdate: this.inventorySystem.onUpdate
        };

        this.inventorySystem.inventoryWindow = this.inventoryWindow;
        this.inventorySystem.onCursorChange = (item) => this.updateCursorDisplay(item);
        this.inventorySystem.onUpdate = () => this.updateStatusWindow();

        this.inventoryWindow.setCallbacks({
            onSlotClick: (index) => this.inventorySystem.handleSlotClick(index),
            onSlotHover: (index) => this.inventorySystem.handleSlotHover(index)
        });
        this.inventoryWindow.setEquipCallbacks({
            onEquipClick: (slotKey) => this.inventorySystem.handleEquipClick(slotKey),
            onEquipHover: (slotKey) => this.inventorySystem.handleEquipHover(slotKey)
        });
        this.inventoryWindow.setContextCallbacks({
            onSlotRightClick: (index) => this.inventorySystem.openItemInfoFromInventory(index),
            onEquipRightClick: (slotKey) => this.inventorySystem.openItemInfoFromEquip(slotKey)
        });
        this.inventoryWindow.setReadCallback(() => this.inventorySystem.handleReadClick());
        this.inventoryWindow.setTrashCallback(() => this.inventorySystem.destroyCursorItem());

        this.inventorySystem.updateUI(this.playerRef, this.time.now);
        this.updateCursorDisplay(this.inventorySystem.cursorItem);

        if (Array.isArray(this.spellHotbarSpells) && this.inventoryWindow.setActiveSpells) {
            this.inventoryWindow.setActiveSpells(this.spellHotbarSpells);
        }
    }

    restoreInventorySystem() {
        if (!this.inventorySystemOriginal || !this.inventorySystem) {
            return;
        }
        this.inventorySystem.inventoryWindow = this.inventorySystemOriginal.inventoryWindow;
        this.inventorySystem.onCursorChange = this.inventorySystemOriginal.onCursorChange || (() => {});
        this.inventorySystem.onUpdate = this.inventorySystemOriginal.onUpdate || (() => {});
        this.inventorySystemOriginal = null;
        if (this.cursorItemContainer) {
            this.cursorItemContainer.destroy();
        }
    }

    startCombat(enemy) {
        if (!enemy || this.inCombat) {
            return;
        }
        this.inCombat = true;
        this.currentEnemy = enemy;
        this.targetEnemy = enemy;
        this.combatWindow.setMode('choices');
        this.combatWindow.setFeedback('', '#ffffff');
        this.combatWindow.setVisible(true);
        this.combatSystem.startRound();
        if (this.enemyAttackEvent) {
            const haste = typeof enemy.haste === 'number' ? enemy.haste : 3;
            const delay = Math.max(500, haste * 1000);
            this.enemyAttackEvent.remove(false);
            this.enemyAttackEvent = this.time.addEvent({
                delay,
                loop: true,
                callback: () => {
                    if (this.inCombat && this.currentEnemy) {
                        this.enemyAttack(this.currentEnemy);
                    }
                }
            });
            this.enemyAttackEvent.paused = false;
        }
    }

    handleCombatChoice(choiceText) {
        if (!this.inCombat || !this.currentEnemy) {
            return;
        }
        const isCorrect = this.combatSystem.isCorrect(choiceText);
        this.combatSystem.recordResult(isCorrect);
        if (isCorrect) {
            if (this.tryDodge(this.currentEnemy, this.playerRef, false)) {
                const name = this.getDisplayName(this.currentEnemy);
                this.showMessage(`${name} dodged the attack!`, '#93c5fd');
                this.combatSystem.nextPrompt();
                this.updateStatusWindow();
                return;
            }
            const weapon = this.getPlayerDamage();
            const result = this.calculateAttackDamage({
                attacker: this.playerRef,
                defender: this.currentEnemy,
                baseDamage: weapon.physical,
                elementalType: weapon.elementalType,
                elementalDamage: weapon.elementalDamage
            });
            this.currentEnemy.hp = Math.max(0, this.currentEnemy.hp - result.total);
            const name = this.getDisplayName(this.currentEnemy);
            if (result.physical > 0) {
                this.showMessage(`${name} is hit for ${result.physical} damage.`, '#9ef01a');
            }
            if (result.elemental && result.elemental > 0 && result.elementalType) {
                const verb = this.getElementalVerb(result.elementalType);
                this.showMessage(`${name} is ${verb} for ${result.elemental} damage.`, '#e2e8f0');
            }
            if (this.currentEnemy.hp <= 0) {
                this.defeatEnemy(this.currentEnemy);
                return;
            }
            this.combatSystem.nextPrompt();
        } else {
            this.showMessage('Incorrect! Enemy attacks.', '#ffb3c1');
            const correction = this.combatSystem?.getCorrectionText?.();
            if (correction?.answer) {
                this.showMessage(`Correct translation: ${correction.answer}`, '#94a3b8');
            }
            playWrongTranslationSfx(this);
            this.enemyAttack(this.currentEnemy);
            this.combatSystem.nextPrompt();
        }
    }

    defeatEnemy(enemy) {
        const index = this.enemies.indexOf(enemy);
        if (index !== -1) {
            this.enemies.splice(index, 1);
        }
        if (this.currentEnemy === enemy) {
            this.currentEnemy = null;
        }
        if (this.targetEnemy === enemy) {
            this.targetEnemy = null;
        }
        enemy.circle.destroy();
        enemy.nameText.destroy();
        this.inCombat = false;
        this.combatWindow.setVisible(false);
        if (this.enemyAttackEvent) {
            this.enemyAttackEvent.paused = true;
        }
        this.spawnCorpse(enemy);
    }

    enemyAttack(enemy) {
        if (!enemy || !this.playerRef) {
            return;
        }
        if (this.tryDodge(this.playerRef, enemy, true)) {
            this.showMessage('You dodged the attack!', '#93c5fd');
            this.updateStatusWindow();
            return;
        }
        const attackResult = this.calculateAttackDamage({
            attacker: enemy,
            defender: this.playerRef,
            baseDamage: enemy.weaponDamage || enemy.unarmedDamage || enemy.attack || 0,
            elementalType: enemy.weaponElementalType,
            elementalDamage: enemy.weaponElementalDamage || 0
        });
        const currentHp = typeof this.playerRef.hp === 'number' ? this.playerRef.hp : 0;
        this.playerRef.hp = Math.max(0, currentHp - attackResult.total);
        if (attackResult.physical > 0) {
            this.showMessage(`You are hit for ${attackResult.physical} damage.`, '#ef4444');
        }
        if (attackResult.elemental && attackResult.elemental > 0 && attackResult.elementalType) {
            const verb = this.getElementalVerb(attackResult.elementalType);
            this.showMessage(`You are ${verb} for ${attackResult.elemental} damage.`, '#e2e8f0');
        }
        this.updateStatusWindow();

        if (this.playerRef.hp <= 0) {
            this.playerRef.hp = 0;
            this.showMessage('You were defeated!');
            this.inCombat = false;
            this.currentEnemy = null;
            this.targetEnemy = null;
            this.combatWindow.setVisible(false);
            if (this.enemyAttackEvent) {
                this.enemyAttackEvent.paused = true;
            }
            if (typeof this.caveData?.onPlayerDefeated === 'function') {
                const limit = this.messageWindow?.historyLimit || 20;
                const messageLines = Array.isArray(this.messageWindow?.lines) ? this.messageWindow.lines.slice(-limit) : [];
                this.caveData.onPlayerDefeated({ messageLines });
            }
            this.exitCave();
        }
    }

    tryDodge(defender, attacker, canImprove = false) {
        const baseSkill = typeof defender?.dodgeSkill === 'number' ? defender.dodgeSkill : 0;
        const bonusPct = typeof defender?.dodgeChancePct === 'number' ? defender.dodgeChancePct : 0;
        const chance = Phaser.Math.Clamp(baseSkill / 5000 + bonusPct / 100, 0, 1);
        if (Math.random() >= chance) {
            return false;
        }
        if (canImprove && defender) {
            const cap = computeDodgeCap(defender.race, defender.professions);
            if (baseSkill < cap) {
                let improved = Phaser.Math.Between(1, 10) === 1;
                const professions = Array.isArray(defender.professions) ? defender.professions : [];
                const warriorCount = professions.filter((p) => p === 'Warrior').length;
                const rangerCount = professions.filter((p) => p === 'Ranger').length;
                const assassinCount = professions.filter((p) => p === 'Assassin').length;
                const thiefCount = professions.filter((p) => p === 'Thief').length;
                for (let i = 0; i < warriorCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 8) === 1;
                }
                for (let i = 0; i < rangerCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 6) === 1;
                }
                for (let i = 0; i < assassinCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 4) === 1;
                }
                for (let i = 0; i < thiefCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 3) === 1;
                }
                if (improved) {
                    defender.dodgeSkill = Math.min(cap, baseSkill + 1);
                    this.showMessage(`Dodge skill increased to ${defender.dodgeSkill}.`, '#fef08a');
                }
            }
        }
        return true;
    }

    applyCritDamage(physicalDamage, attacker, canImprove = false) {
        const baseSkill = typeof attacker?.critSkill === 'number' ? attacker.critSkill : 0;
        const bonusPct = typeof attacker?.critChancePct === 'number' ? attacker.critChancePct : 0;
        const chance = Phaser.Math.Clamp(baseSkill / 5000 + bonusPct / 100, 0, 1);
        if (Math.random() >= chance) {
            return { damage: physicalDamage, isCrit: false };
        }
        const critBonusPct = typeof attacker?.critDamagePct === 'number' ? attacker.critDamagePct : 0;
        const multiplier = Phaser.Math.FloatBetween(3, 4) * (1 + critBonusPct / 100);
        if (canImprove && attacker) {
            const cap = computeCritCap(attacker.race, attacker.professions);
            if (baseSkill < cap) {
                let improved = Phaser.Math.Between(1, 10) === 1;
                const professions = Array.isArray(attacker.professions) ? attacker.professions : [];
                const warriorCount = professions.filter((p) => p === 'Warrior').length;
                const rangerCount = professions.filter((p) => p === 'Ranger').length;
                const assassinCount = professions.filter((p) => p === 'Assassin').length;
                const thiefCount = professions.filter((p) => p === 'Thief').length;
                for (let i = 0; i < warriorCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 8) === 1;
                }
                for (let i = 0; i < rangerCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 6) === 1;
                }
                for (let i = 0; i < assassinCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 3) === 1;
                }
                for (let i = 0; i < thiefCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 4) === 1;
                }
                if (improved) {
                    attacker.critSkill = Math.min(cap, baseSkill + 1);
                    this.showMessage(`Crit skill increased to ${attacker.critSkill}.`, '#fef08a');
                }
            }
        }
        return { damage: physicalDamage * multiplier, isCrit: true };
    }

    getPlayerDamage() {
        const weapon = this.inventorySystem?.getEquippedWeapon?.();
        if (weapon && typeof weapon.damage === 'number') {
            return {
                physical: weapon.damage,
                elementalType: weapon.elementalType || null,
                elementalDamage: weapon.elementalDamage || 0
            };
        }
        return {
            physical: this.playerRef?.unarmedDamage || this.playerRef?.attack || 0,
            elementalType: null,
            elementalDamage: 0
        };
    }

    applyDamageVariance(base) {
        const factor = Phaser.Math.FloatBetween(0.8, 1.2);
        return Math.max(0, Math.round(base * factor));
    }

    calculateAttackDamage({ attacker, defender, baseDamage, elementalType, elementalDamage }) {
        const attackValue = attacker?.attack || 0;
        const defenseValue = defender?.defense || 0;
        const physicalBase = this.calculatePhysicalDamage(attackValue, defenseValue, baseDamage);
        const critResult = this.applyCritDamage(physicalBase, attacker, attacker === this.playerRef);
        const physical = this.applyDamageVariance(critResult.damage);
        const elementalResult = this.calculateElementalDamage(defender, elementalType, elementalDamage);
        return {
            total: Math.max(0, Math.round(physical + elementalResult.amount)),
            physical,
            elemental: elementalResult.amount,
            elementalType,
            elementalResisted: elementalResult.resisted
        };
    }

    calculatePhysicalDamage(attack, defense, baseDamage) {
        const denom = Math.max(1, (attack || 0) + (defense || 0));
        return (attack || 0) / denom * Math.max(0, baseDamage || 0);
    }

    calculateElementalDamage(defender, elementalType, elementalDamage) {
        if (!elementalType || !elementalDamage) {
            return { amount: 0, resisted: false };
        }
        const elementResist = defender?.resist?.[elementalType] || 0;
        const reduction = Phaser.Math.Clamp((elementResist / 1000) * 0.9, 0, 0.9);
        const variance = Phaser.Math.FloatBetween(0.8, 1.2);
        const base = elementalDamage * variance * (1 - reduction);
        return { amount: Math.max(0, Math.round(base)), resisted: false };
    }

    spawnCorpse(enemy) {
        if (!enemy) {
            return;
        }
        const corpseCircle = this.add.circle(enemy.x, enemy.y, 10, 0x6b7280);
        corpseCircle.setDepth(5);
        const corpseLabel = this.add.text(enemy.x, enemy.y - 14, 'Corpse', {
            fontFamily: 'Georgia, serif',
            fontSize: '11px',
            color: '#e2e8f0'
        }).setOrigin(0.5, 1);
        corpseLabel.setDepth(5);

        const lootItems = this.pickRandomLootItems(enemy);
        const lootGold = Phaser.Math.Between(1, 12);
        const corpse = {
            circle: corpseCircle,
            nameText: corpseLabel,
            lootItems,
            lootGold
        };
        corpseCircle.setInteractive({ useHandCursor: true });
        corpseCircle.on('pointerdown', () => this.openCorpseLoot(corpse));
        this.corpses = this.corpses || [];
        this.corpses.push(corpse);
        const name = this.getDisplayName(enemy);
        this.showMessage(`${name} defeated!`);
    }

    openCorpseLoot(corpse) {
        if (!corpse || !this.lootSystem) {
            return;
        }
        const source = {
            lootItems: corpse.lootItems,
            onEmptied: () => this.removeCorpse(corpse)
        };
        this.lootSystem.openLootWithItems(corpse.lootItems, corpse.lootGold, source);
    }

    removeCorpse(corpse) {
        const index = (this.corpses || []).indexOf(corpse);
        if (index !== -1) {
            this.corpses.splice(index, 1);
        }
        corpse.circle.destroy();
        corpse.nameText.destroy();
    }

    pickRandomLootItems(enemy) {
        const level = this.getEffectiveLevel();
        const items = [];
        if (enemy?.type === 'warlock' || enemy?.race === 'warlock') {
            items.push(createWeapon({ level, elementalChanceMultiplier: 1, weaponType: 'wand' }));
            items.push(this.createScrollDrop());
            return items;
        }
        if (Math.random() < 0.8) {
            items.push(this.createWeaponForLevel(level, 2));
        }
        for (let i = 0; i < 3; i += 1) {
            if (Math.random() < 0.25) {
                items.push(this.createArmorForLevel(level));
            }
        }
        return items;
    }

    createScrollDrop() {
        const spellName = Phaser.Utils.Array.GetRandom(['Fireball', 'Heal', 'Slow']);
        const level = this.rollScrollLevel();
        return new Item({
            name: `${spellName} Scroll (Lv ${level})`,
            desc: `A scroll for ${spellName}.`,
            itemType: 'scroll',
            level,
            stats: {},
            slot: null
        });
    }

    rollScrollLevel() {
        const weights = [];
        for (let lvl = 1; lvl <= 10; lvl += 1) {
            weights.push(Math.pow(0.5, lvl - 1));
        }
        const total = weights.reduce((sum, value) => sum + value, 0);
        let roll = Math.random() * total;
        for (let i = 0; i < weights.length; i += 1) {
            roll -= weights[i];
            if (roll <= 0) {
                return i + 1;
            }
        }
        return 1;
    }

    getDisplayName(enemy) {
        const raw = enemy?.name || 'Enemy';
        return raw.replace(/\s*\(\d+\)\s*$/, '');
    }

    getElementalVerb(elementalType) {
        switch (elementalType) {
            case 'heat':
                return 'burned';
            case 'cold':
                return 'frozen';
            case 'energy':
                return 'shocked';
            case 'poison':
                return 'poisoned';
            case 'acid':
                return 'corroded';
            default:
                return 'hit';
        }
    }

    cloneItem(item) {
        const stats = item?.stats ? { ...item.stats } : undefined;
        const base = {
            name: item?.name,
            slot: item?.slot,
            allowedSlots: item?.allowedSlots ? [...item.allowedSlots] : undefined,
            desc: item?.desc,
            stats,
            itemType: item?.itemType,
            level: typeof item?.level === 'number' ? item.level : undefined,
            healAmount: typeof item?.healAmount === 'number' ? item.healAmount : undefined,
            weaponType: item?.weaponType,
            baseDamage: typeof item?.baseDamage === 'number' ? item.baseDamage : undefined,
            damage: typeof item?.damage === 'number' ? item.damage : undefined,
            elementalType: item?.elementalType || undefined,
            elementalDamage: typeof item?.elementalDamage === 'number' ? item.elementalDamage : undefined
        };
        if (item instanceof Weapon) {
            return new Weapon(base);
        }
        if (item instanceof Armor) {
            return new Armor(base);
        }
        return new Item(base);
    }

    createWeaponForLevel(level, elementalChanceMultiplier) {
        return createWeapon({ level, elementalChanceMultiplier });
    }

    createArmorForLevel(level) {
        return createArmor({ level });
    }

    generateHumanoidEquipment(rand, level, elementalChanceMultiplier, enemyType, professions = []) {
        const items = [];
        let weaponDamage = null;
        let weaponElementalType = null;
        let weaponElementalDamage = 0;
        let defense = 0;
        const isMage = Array.isArray(professions) && professions.includes('Mage');
        const nonWandWeapons = ['sword', 'axe', 'spear', 'staff', 'dagger'];

        if (enemyType === 'warlock') {
            const weapon = createWeapon({ level, elementalChanceMultiplier: 1, rand, weaponType: 'wand' });
            items.push(weapon);
            weaponDamage = weapon.damage;
            weaponElementalType = weapon.elementalType || null;
            weaponElementalDamage = weapon.elementalDamage || 0;
        } else {
            if (rand() < 0.8) {
                const weaponType = isMage
                    ? (rand() < 0.5 ? 'wand' : 'staff')
                    : nonWandWeapons[Math.floor(rand() * nonWandWeapons.length)];
                const weapon = createWeapon({ level, elementalChanceMultiplier, rand, weaponType });
                items.push(weapon);
                weaponDamage = weapon.damage;
                weaponElementalType = weapon.elementalType || null;
                weaponElementalDamage = weapon.elementalDamage || 0;
            }
            for (let i = 0; i < 3; i += 1) {
                if (rand() < 0.25) {
                    const armor = createArmor({ level, rand });
                    items.push(armor);
                    defense += armor.defense || armor.stats?.defense || 0;
                }
            }
            if (rand() < Math.min(1, level * 0.01)) {
                const jewelry = createRandomJewelry({ level, rand });
                items.push(jewelry);
            }
        }

        return { items, weaponDamage, weaponElementalType, weaponElementalDamage, defense };
    }

    applyItemStatsToEnemy(enemy, item) {
        if (!enemy || !item || !item.stats) {
            return;
        }
        const stats = item.stats;
        if (stats.dodgeChancePct) enemy.dodgeChancePct = (enemy.dodgeChancePct || 0) + stats.dodgeChancePct;
        if (stats.critChancePct) enemy.critChancePct = (enemy.critChancePct || 0) + stats.critChancePct;
        if (stats.critDamagePct) enemy.critDamagePct = (enemy.critDamagePct || 0) + stats.critDamagePct;
        if (stats.attackPct) enemy.attack = Math.round((enemy.attack || 0) * (1 + stats.attackPct / 100));
        if (stats.defensePct) enemy.defense = Math.round((enemy.defense || 0) * (1 + stats.defensePct / 100));
        if (stats.speedPct) enemy.speed = Math.round((enemy.speed || 0) * (1 + stats.speedPct / 100));
        if (stats.hpPct) {
            const nextMax = Math.round((enemy.maxHp || 0) * (1 + stats.hpPct / 100));
            enemy.maxHp = nextMax;
            enemy.hp = Math.min(enemy.hp, enemy.maxHp);
        }
        if (stats.hp) {
            enemy.maxHp += stats.hp;
            enemy.hp += stats.hp;
        }
        if (stats.speed) {
            enemy.speed += stats.speed;
        }
        if (stats.heatResist || stats.fireResist || stats.fireResistPct) enemy.resist.heat += stats.heatResist || stats.fireResist || stats.fireResistPct;
        if (stats.coldResist || stats.coldResistPct) enemy.resist.cold += stats.coldResist || stats.coldResistPct;
        if (stats.energyResist || stats.energyResistPct) enemy.resist.energy += stats.energyResist || stats.energyResistPct;
        if (stats.poisonResist || stats.poisonResistPct) enemy.resist.poison += stats.poisonResist || stats.poisonResistPct;
        if (stats.acidResist || stats.acidResistPct) enemy.resist.acid += stats.acidResist || stats.acidResistPct;
        if (stats.magicResist) enemy.resist.magic += stats.magicResist;
    }

    toggleWindow(windowDef) {
        if (!windowDef?.container) {
            return;
        }
        const visible = !windowDef.container.visible;
        windowDef.setVisible(visible);
    }

    handleWindowDrag(pointer) {
        if (!this.dragState) {
            return;
        }

        if (this.dragState.type === 'move') {
            this.dragState.window.x = pointer.worldX - this.dragState.offsetX;
            this.dragState.window.y = pointer.worldY - this.dragState.offsetY;
            return;
        }

        if (this.dragState.type === 'resize') {
            const def = this.dragState.window.windowDef;
            const dx = pointer.worldX - this.dragState.startX;
            const dy = pointer.worldY - this.dragState.startY;
            const newWidth = Math.max(this.dragState.startWidth + dx, def.minWidth);
            const newHeight = Math.max(this.dragState.startHeight + dy, def.minHeight);
            def.resize(newWidth, newHeight);
        }
    }

    registerWindowDrag(windowDef) {
        if (!windowDef) {
            return;
        }
        const handle = windowDef.dragHandle || windowDef.titleBar;
        if (handle) {
            handle.on('pointerdown', (pointer) => {
                this.dragState = {
                    type: 'move',
                    window: windowDef.container,
                    offsetX: pointer.worldX - windowDef.container.x,
                    offsetY: pointer.worldY - windowDef.container.y
                };
            });
        }

        if (windowDef.resizeHandle) {
            windowDef.resizeHandle.on('pointerdown', (pointer) => {
                this.dragState = {
                    type: 'resize',
                    window: windowDef.container,
                    startX: pointer.worldX,
                    startY: pointer.worldY,
                    startWidth: windowDef.bg.width,
                    startHeight: windowDef.bg.height
                };
            });
        }
    }
}
