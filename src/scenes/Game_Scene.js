import { Player } from "../entities/Player.js";
import { Item } from "../items/Item.js";
import { UIBuilder } from "../ui/UIBuilder.js";
import { InventorySystem } from "../systems/InventorySystem.js";
import { CombatSystem } from "../systems/CombatSystem.js";
import { LootSystem } from "../systems/LootSystem.js";
import { MovementSystem } from "../systems/MovementSystem.js";
import { CombatFlow } from "../systems/CombatFlow.js";
import { SpellSystem } from "../systems/SpellSystem.js";
import { EnemySystem } from "../systems/EnemySystem.js";
import { CorpseSystem } from "../systems/CorpseSystem.js";
import { InputSystem } from "../systems/InputSystem.js";
import { WorldUpdateSystem } from "../systems/WorldUpdateSystem.js";
import { WorldSystem } from "../world/WorldSystem.js";
import { DATA_STORE } from "../data/DataStore.js";
import { TrainerSystem } from "../systems/TrainerSystem.js";
import { computeBaseStats, computeCritCap, computeDodgeCap, getBaseCritSkill, getBaseDodgeSkill, getBaseGatherSkill, getBaseMiningSkill } from "../systems/StatsSystem.js";
import { playWrongTranslationSfx } from "../systems/AudioUtils.js";

export class Game_Scene extends Phaser.Scene {
    constructor() {
        super({ key: 'game-scene' });
    }

    preload() {
        this.load.text('data_words', 'assets/data/words.yml');
        this.load.text('data_sentences', 'assets/data/sentences.yml');
        this.load.text('data_spells', 'assets/data/spells.yml');
        this.load.text('data_enemies', 'assets/data/enemies.yml');
        this.load.text('data_items', 'assets/data/items.yml');
        this.load.text('data_weapons', 'assets/data/weapons.yml');
        this.load.text('data_armor', 'assets/data/armor.yml');
        this.load.text('data_loot', 'assets/data/loot.yml');
        this.load.text('data_races', 'assets/data/races.yml');
        this.load.text('data_professions', 'assets/data/professions.yml');
    }

    create() {
        this.cameras.main.setBackgroundColor('#111111');

        DATA_STORE.init(this);

        this.player = new Player();
        if (typeof this.player.baseHpVariancePct !== 'number') {
            this.player.baseHpVariancePct = Phaser.Math.FloatBetween(-0.2, 0.2);
        }
        this.enemy = null;
        this.currentEnemyEntry = null;
        this.targetEnemyEntry = null;
        /** @type {{ cn: string, en: string, py: string }[]} */
        this.words = DATA_STORE.getWords();

        this.pinyinMode = 'chars';
        this.difficulty = 'normal';
        this.choiceCount = 4;
        this.ttsEnabled = true;
        this.joystickEnabled = false;
        this.ttsVoices = [];
        this.ttsVoicesReady = false;
        this.ttsVoicePrefs = { en: null, zh: null };
        this.ttsPreviewText = {
            en: 'Hello there! Ready to train?',
            zh: '你好！准备开始训练吗？'
        };
        this.dragState = null;
        this.inCombat = false;
        this.debugSpawnPoints = false;
        this.weightsDirHandle = null;
        this.lastGatherHudAt = 0;
        /** @type {MovementSystem | null} */
        this.movementSystem = null;
        /** @type {InputSystem | null} */
        this.inputSystem = null;
        /** @type {WorldUpdateSystem | null} */
        this.worldUpdateSystem = null;

        this.inventorySize = 20;

        this.lootPool = DATA_STORE.getLootPool();

        this.playerWorld = { x: 0, y: 0 };

        this.worldSystem = new WorldSystem({
            scene: this,
            tileSize: 32,
            chunkSize: 16,
            viewRadius: 2,
            seed: 555
        });
        this.playerWorld = this.worldSystem.findNearestLand(this.playerWorld, 80);
        const spawnChunkX = Math.floor(this.playerWorld.x / (this.worldSystem.tileSize * this.worldSystem.chunkSize));
        const spawnChunkY = Math.floor(this.playerWorld.y / (this.worldSystem.tileSize * this.worldSystem.chunkSize));
        this.spawnTown = this.worldSystem.ensureTownInChunk(spawnChunkX, spawnChunkY);
        if (this.spawnTown) {
            const spawn = this.getSpawnNearTown(this.spawnTown);
            this.playerWorld.x = spawn.x;
            this.playerWorld.y = spawn.y;
        }
        this.enemySystem = new EnemySystem({
            scene: this,
            worldSystem: this.worldSystem,
            lootPool: this.lootPool,
            enemyTemplates: DATA_STORE.getEnemyTemplates(),
            onTarget: (entry) => this.setTargetEnemy(entry),
            onMessage: (message, color) => this.pushMessage(message, color)
        });
        this.trainerBaseCost = 100;
        this.trainerSystem = new TrainerSystem({
            scene: this,
            worldSystem: this.worldSystem
        });

        this.playerCircle = this.add.circle(this.scale.width / 2, this.scale.height / 2, 28, 0x4ea1ff);
        this.playerCircle.setScale(0.75);
        this.playerCircle.setDepth(10);
        this.enemy = this.currentEnemyEntry ? this.currentEnemyEntry.enemy : null;
        this.refreshPlayerStats();
        this.initTtsVoices();

        const ui = new UIBuilder(this, {
            inventorySize: this.inventorySize,
            choiceCount: this.choiceCount,
            centerHud: () => this.centerHudWindow(),
            onDrag: (win) => this.registerWindowDrag(win),
            onResize: (win) => this.registerWindowResize(win)
        }).build();

        this.combatWindow = ui.combatWindow;
        this.settingsWindow = ui.settingsWindow;
        this.voicePickerWindow = ui.voicePickerWindow;
        this.minimapWindow = ui.minimapWindow;
        this.inventoryWindow = ui.inventoryWindow;
        this.lootWindow = ui.lootWindow;
        this.hudWindow = ui.hudWindow;
        this.statusWindow = ui.statusWindow;
        this.messageWindow = ui.messageWindow;
        this.debugWindow = ui.debugWindow;
        this.trainerWindow = ui.trainerWindow;
        this.buffWindow = ui.buffWindow;
        this.caveWindow = ui.caveWindow;
        this.townWindow = ui.townWindow;
        this.uiController = ui.uiController;
        this.pendingCave = null;
        this.pendingTown = null;
        this.currentGatherable = null;

        this.caveWindow.setCallbacks({
            onEnter: () => this.enterCave(),
            onCancel: () => this.closeCavePrompt()
        });
        this.caveWindow.setVisible(false);

        this.townWindow.setCallbacks({
            onEnter: () => this.enterTown(),
            onCancel: () => this.closeTownPrompt()
        });
        this.townWindow.setVisible(false);

        this.combatSystem = new CombatSystem({
            combatWindow: this.combatWindow,
            words: this.words,
            pinyinMode: this.pinyinMode,
            choiceCount: this.choiceCount,
            onSpeakPrompt: (text, lang) => this.speakPrompt(text, lang)
        });
        this.combatWindow.setChoiceHandler((choice) => this.handleChoice(choice));
        this.combatWindow.setCloseHandler(() => this.combatWindow.setVisible(false));
        this.settingsWindow.setCallbacks({
            onPinyinChange: (mode) => this.setPinyinMode(mode),
            onDifficultyChange: (level) => this.setDifficulty(level),
            onTtsChange: (enabled) => this.setTtsEnabled(enabled),
            onVoicePicker: () => this.openVoicePicker(),
            onJoystickChange: (enabled) => this.setVirtualJoystickEnabled(enabled)
        });
        this.settingsWindow.setTtsEnabled(this.ttsEnabled);
        this.settingsWindow.setJoystickEnabled(this.joystickEnabled);
        if (this.voicePickerWindow?.setCallbacks) {
            this.voicePickerWindow.setCallbacks({
                onSelectVoice: (lang, name) => this.setVoicePreference(lang, name),
                onPreviewVoice: (lang, name, text) => this.previewVoice(lang, name, text),
                onPhraseChange: (lang, text) => this.setVoicePreviewText(lang, text)
            });
        }
        this.debugWindow.setCallbacks({
            onDebugChange: (enabled) => this.setDebugSpawnPoints(enabled)
        });
        this.inventorySystem = new InventorySystem({
            inventorySize: this.inventorySize,
            inventoryWindow: this.inventoryWindow,
            formatStats: (stats) => this.formatStats(stats),
            onCursorChange: (item) => this.updateCursorDisplay(item),
            player: this.player,
            onReadItem: (item) => this.handleUseItem(item),
            onUpdate: () => this.updateHud()
        });
        this.inventoryWindow.setTrashCallback(() => this.inventorySystem.destroyCursorItem());
        this.lootSystem = new LootSystem({
            lootWindow: this.lootWindow,
            inventorySystem: this.inventorySystem,
            onItemInfo: (item) => this.openItemInfo(item),
            onFeedback: (message, color) => this.pushMessage(message, color)
        });
        this.lootSystem.setLootPool(this.lootPool);
        this.lootWindow.setCloseHandler(() => this.lootSystem.closeLoot());
        this.corpseSystem = new CorpseSystem({
            scene: this,
            worldSystem: this.worldSystem,
            lootSystem: this.lootSystem,
            player: this.player,
            onMessage: (message, color) => this.pushMessage(message, color)
        });

        this.hudWindow.setCallbacks({
            onInventory: () => this.toggleInventoryWindow(),
            onSettings: () => this.toggleSettingsWindow(),
            onSpellbook: () => this.openSpellbookTab(),
            onMessages: () => this.toggleMessageWindow(),
            onSave: () => this.saveGame(),
            onLoad: () => this.loadGame(),
            onBuffs: () => this.toggleBuffWindow()
        });
        if (this.statusWindow?.setSearchHandler) {
            this.statusWindow.setSearchHandler(() => this.handleGatherSearch());
        }
        this.spellSystem = new SpellSystem({
            scene: this,
            inventoryWindow: this.inventoryWindow,
            combatWindow: this.combatWindow,
            combatSystem: this.combatSystem,
            player: this.player,
            getEnemy: () => this.enemy,
            getTargetEnemy: () => this.targetEnemyEntry?.enemy,
            isInCombat: () => this.inCombat,
            pushMessage: (text, color) => this.pushMessage(text, color),
            updateHud: () => this.updateHud(),
            updateInventoryUI: () => this.updateInventoryUI(),
            showCombatWindow: () => this.showCombatWindow(),
            onVictory: () => this.onVictory(),
            getPinyinMode: () => this.pinyinMode,
            onSpellCastStart: () => {
                if (this.inCombat && this.enemyAttackEvent) {
                    this.enemyAttackEvent.paused = true;
                }
            },
            onSpellCastEnd: () => {
                if (this.inCombat && this.enemyAttackEvent) {
                    this.enemyAttackEvent.paused = false;
                }
            },
            sentences: DATA_STORE.getSentences(),
            spellTemplates: DATA_STORE.getSpells()
        });
        this.spellSystem.init();

        this.buildCursorItem();

        this.enemyAttackEvent = this.time.addEvent({
            delay: 3000,
            loop: true,
            callback: this.enemyAttack,
            callbackScope: this,
            paused: true
        });
        this.regenEvent = this.time.addEvent({
            delay: 10000,
            loop: true,
            callback: this.applyRegen,
            callbackScope: this
        });

        this.combatFlow = new CombatFlow({
            combatSystem: this.combatSystem,
            combatWindow: this.combatWindow,
            lootSystem: this.lootSystem,
            enemyAttackEvent: this.enemyAttackEvent,
            getEnemy: () => this.enemy,
            getPlayer: () => this.player,
            setInCombat: (value) => {
                this.inCombat = value;
            },
            isInCombat: () => this.inCombat,
            weaponDamage: () => this.weaponDamage(),
            updateHud: () => this.updateHud(),
            showCombatWindow: () => this.showCombatWindow(),
            openLootWindow: () => {
                this.player.gold += this.lootSystem.openLoot();
            },
            scheduleEnemyRespawn: () => this.scheduleEnemyRespawn(),
            onEnemyDefeated: () => this.onEnemyDefeated(),
            onMessage: (message, color) => this.pushMessage(message, color),
            onGameOver: () => this.handlePlayerDefeated(),
            onWrongTranslation: () => playWrongTranslationSfx(this)
        });

        this.inputSystem = new InputSystem({
            scene: this,
            onToggleInventory: () => this.toggleInventoryWindow(),
            onToggleSettings: () => this.toggleSettingsWindow(),
            onOpenSpellbook: () => this.openSpellbookTab(),
            onToggleDebug: () => this.toggleDebugWindow(),
            onToggleBuffs: () => this.toggleBuffWindow(),
            onToggleMap: () => this.toggleMinimapWindow(),
            onHotkey: (index) => this.handleHotkey(index)
        });
        this.inputSystem.setupKeyboard();
        this.inputSystem.setupPointer({
            onPointerDown: (pointer) => {
                this.uiPointerDown = false;
                if (this.handleJoystickPointerDown(pointer)) {
                    return;
                }
                this.handleGatherClick(pointer);
            },
            onPointerUp: () => {
                this.dragState = null;
                this.uiPointerDown = false;
                this.handleJoystickPointerUp();
            },
            onPointerMove: (pointer) => {
                this.handleWindowDrag(pointer);
                this.updateCursorItemPosition(pointer);
                this.handleJoystickPointerMove(pointer);
            }
        });
        this.input.on('gameobjectdown', () => {
            this.uiPointerDown = true;
        });
        this.buildVirtualJoystick();
        this.setVirtualJoystickEnabled(this.joystickEnabled);
        this.movementSystem = new MovementSystem({
            scene: this,
            playerCircle: this.playerCircle,
            player: this.player,
            playerWorld: this.playerWorld,
            getEnemies: () => this.enemySystem.getEnemies(),
            getTrainers: () => this.trainerSystem.getTrainers(),
            onTrainerContact: (entry) => this.handleTrainerContact(entry),
            onCaveContact: (cave) => this.handleCaveContact(cave),
            onTownContact: (town) => this.handleTownContact(town),
            onCombatStart: (entry) => this.startCombat(entry),
            canStartCombat: () => !this.inCombat,
            isInCombat: () => this.inCombat,
            isBlockedAt: (x, y) => this.worldSystem?.isBlockedAt(x, y),
            getTileAtWorld: (x, y) => this.worldSystem?.getTileAtWorld(x, y),
            getNearbyCave: (x, y, radius) => this.worldSystem?.getNearbyCave(x, y, radius),
            getNearbyTown: (x, y, radius) => this.worldSystem?.getNearbyTown(x, y, radius),
            getPlayerSpeed: () => this.inventorySystem.getPlayerEffectiveStats(this.player).speed,
            getMoveVector: () => this.getJoystickVector(),
            getEquippedWeapon: () => this.inventorySystem.getEquippedWeapon()
        });
        this.movementSystem.setupKeys();
        this.worldUpdateSystem = new WorldUpdateSystem({
            scene: this,
            worldSystem: this.worldSystem,
            enemySystem: this.enemySystem,
            corpseSystem: this.corpseSystem,
            trainerSystem: this.trainerSystem,
            playerCircle: this.playerCircle,
            playerWorld: this.playerWorld,
            debugWindow: this.debugWindow
        });
        this.events.on('resume', () => {
            this.forceWorldRedraw();
        });

        this.uiController.hideAll([
            this.settingsWindow,
            this.voicePickerWindow,
            this.inventoryWindow,
            this.lootWindow,
            this.combatWindow,
            this.debugWindow,
            this.trainerWindow,
            this.buffWindow,
            this.townWindow,
            this.minimapWindow
        ]);

        this.updateHud();
        this.setDebugSpawnPoints(this.debugSpawnPoints);

        if (this.spawnTown) {
            this.pendingTown = null;
        }
    }

    centerHudWindow(hudWindow = this.hudWindow) {
        if (!hudWindow) {
            return;
        }
        hudWindow.container.x = this.scale.width / 2;
    }

    update(time, delta) {
        this.refreshPlayerStats();
        if (this.movementSystem) {
            this.movementSystem.update(delta);
        }
        if (this.worldUpdateSystem) {
            this.worldUpdateSystem.update(this.time.now);
        }
        if (this.inventoryWindow?.container.visible && this.inventoryWindow.currentTab === 'skills') {
            this.updateInventoryUI();
        }
        if (this.buffWindow?.container.visible) {
            this.updateBuffWindow();
        }
        if (this.combatWindow?.setEnemyAttackCooldown && this.enemyAttackEvent) {
            const total = this.enemyAttackEvent.delay || 0;
            const remaining = Math.max(0, total - (this.enemyAttackEvent.elapsed || 0));
            this.combatWindow.setEnemyAttackCooldown(remaining, total);
        }
        if (this.minimapWindow?.container.visible) {
            this.minimapWindow.setData({ worldSystem: this.worldSystem, playerWorld: this.playerWorld });
        }
        if (this.currentGatherable?.tile?.feature) {
            const feature = this.currentGatherable.tile.feature;
            if (feature === 'bush' || feature === 'tree' || feature === 'rock') {
                if (!this.lastGatherHudAt || time - this.lastGatherHudAt > 200) {
                    this.updateHud();
                    this.lastGatherHudAt = time;
                }
            }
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
        if (this.settingsWindow?.setJoystickEnabled) {
            this.settingsWindow.setJoystickEnabled(this.joystickEnabled);
        }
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

    refreshPlayerStats() {
        if (!this.player) {
            return;
        }
        const derived = computeBaseStats({
            raceKey: this.player.race,
            professions: this.player.professions,
            level: this.player.level
        });
        const hpVariancePct = typeof this.player.baseHpVariancePct === 'number' ? this.player.baseHpVariancePct : 0;
        const hpVarianceMult = 1 + Phaser.Math.Clamp(hpVariancePct, -0.2, 0.2);
        this.player.maxHp = Math.max(1, Math.round(derived.maxHp * hpVarianceMult));
        if (this.player.hp > this.player.maxHp) {
            this.player.hp = this.player.maxHp;
        }
        this.player.attack = derived.attack;
        this.player.defense = derived.defense || this.player.defense;
        this.player.speed = derived.speed;
        if (typeof this.player.gatheringSkill !== 'number') {
            this.player.gatheringSkill = getBaseGatherSkill(this.player.race);
        }
        if (typeof this.player.miningSkill !== 'number') {
            this.player.miningSkill = getBaseMiningSkill(this.player.race);
        }
        this.player.gatheringSkill = Math.min(1000, this.player.gatheringSkill);
        this.player.miningSkill = Math.min(1000, this.player.miningSkill);
        if (typeof this.player.dodgeSkill !== 'number') {
            this.player.dodgeSkill = getBaseDodgeSkill(this.player.race);
        }
        if (typeof this.player.critSkill !== 'number') {
            this.player.critSkill = getBaseCritSkill(this.player.race);
        }
        const dodgeCap = computeDodgeCap(this.player.race, this.player.professions);
        if (this.player.dodgeSkill > dodgeCap) {
            this.player.dodgeSkill = dodgeCap;
        }
        const critCap = computeCritCap(this.player.race, this.player.professions);
        if (this.player.critSkill > critCap) {
            this.player.critSkill = critCap;
        }
        this.player.unarmedDamage = derived.unarmedDamage;
        this.player.regen = derived.regen;
        this.player.resist = { ...derived.resist };
        this.player.damage = {
            physical: derived.attack,
            heat: 0,
            cold: 0,
            energy: 0,
            poison: 0,
            acid: 0
        };
    }

    registerWindowDrag(windowDef) {
        const handle = windowDef.dragHandle || windowDef.titleBar;
        if (!handle) {
            return;
        }
        handle.on('pointerdown', (pointer) => {
            this.dragState = {
                type: 'move',
                window: windowDef.container,
                offsetX: pointer.worldX - windowDef.container.x,
                offsetY: pointer.worldY - windowDef.container.y
            };
        });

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

    registerWindowResize(windowDef) {
        windowDef.addResizeListener(() => {
            const halfW = windowDef.bg.width / 2;
            const halfH = windowDef.bg.height / 2;
            windowDef.container.x = Phaser.Math.Clamp(windowDef.container.x, halfW, this.scale.width - halfW);
            windowDef.container.y = Phaser.Math.Clamp(windowDef.container.y, halfH, this.scale.height - halfH);
            if (windowDef === this.hudWindow) {
                this.centerHudWindow();
                this.hudWindow.container.y = this.hudWindow.bg.height / 2 + 10;
            }
        });
    }

    buildCursorItem() {
        this.cursorItemContainer = this.add.container(0, 0);
        this.cursorItemContainer.setDepth(100);
        const bg = this.add.rectangle(0, 0, 80, 26, 0x1f2937, 0.95).setOrigin(0.5);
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

    updateCursorItemPosition(pointer) {
        if (!this.cursorItemContainer.visible) {
            return;
        }
        this.cursorItemContainer.x = pointer.worldX + 12;
        this.cursorItemContainer.y = pointer.worldY + 12;
    }

    handleGatherClick(pointer) {
        if (!this.worldSystem || !pointer.leftButtonDown()) {
            return;
        }
        if (this.uiPointerDown) {
            this.uiPointerDown = false;
            return;
        }
        if (this.isPointerOverWindow(pointer)) {
            return;
        }
        const screenX = Number.isFinite(pointer.worldX) ? pointer.worldX : pointer.x;
        const screenY = Number.isFinite(pointer.worldY) ? pointer.worldY : pointer.y;
        const worldX = this.playerWorld.x + (screenX - this.scale.width / 2);
        const worldY = this.playerWorld.y + (screenY - this.scale.height / 2);
        const gatherable = this.worldSystem.getGatherableAtWorld(worldX, worldY);
        if (!gatherable) {
            this.currentGatherable = null;
            this.updateHud();
            return;
        }

        const tileCenterX = (gatherable.tileX * this.worldSystem.tileSize) + this.worldSystem.tileSize / 2;
        const tileCenterY = (gatherable.tileY * this.worldSystem.tileSize) + this.worldSystem.tileSize / 2;
        const dist = Phaser.Math.Distance.Between(this.playerWorld.x, this.playerWorld.y, tileCenterX, tileCenterY);
        if (dist > this.worldSystem.tileSize * 2.2) {
            this.pushMessage('Too far away to gather.', '#94a3b8');
            return;
        }

        this.currentGatherable = gatherable;
        this.updateHud();
    }

    getGatherCooldownMs(isMining) {
        if (isMining) {
            return 45000;
        }
        const rangerCount = (this.player?.professions || []).filter((p) => p === 'Ranger').length;
        return rangerCount > 0 ? 20000 : 30000;
    }

    getGatherInfo() {
        if (!this.currentGatherable || !this.player) {
            return null;
        }
        if (this.inCombat) {
            return {
                name: this.currentGatherable.tile?.feature || 'Target',
                item: this.currentGatherable.item?.name || this.currentGatherable.item?.itemType || '--',
                chance: '--',
                actionText: 'In combat.',
                showButton: false
            };
        }
        const now = this.time.now;
        const isMining = this.currentGatherable.tile?.feature === 'rock';
        const skill = isMining ? (this.player.miningSkill || 0) : (this.player.gatheringSkill || 0);
        const perAttemptChance = Phaser.Math.Clamp(skill / 1100, 0, 1);
        const rangerCount = (this.player.professions || []).filter((p) => p === 'Ranger').length;
        const extraAttempts = isMining ? 0 : Math.min(3, rangerCount);
        const attempts = 1 + extraAttempts;
        const overallChance = 1 - Math.pow(1 - perAttemptChance, attempts);
        const chanceText = `${Math.round(overallChance * 100)}%`;

        const tileCenterX = (this.currentGatherable.tileX * this.worldSystem.tileSize) + this.worldSystem.tileSize / 2;
        const tileCenterY = (this.currentGatherable.tileY * this.worldSystem.tileSize) + this.worldSystem.tileSize / 2;
        const dist = Phaser.Math.Distance.Between(this.playerWorld.x, this.playerWorld.y, tileCenterX, tileCenterY);
        const tooFar = dist > this.worldSystem.tileSize * 2.2;

        const lastAt = isMining ? this.player.lastMiningAt : this.player.lastGatherAt;
        const cooldownMs = this.getGatherCooldownMs(isMining);
        const cooldownRemaining = now < lastAt + cooldownMs
            ? Math.max(0, Math.ceil((lastAt + cooldownMs - now) / 1000))
            : 0;
        const needsPickaxe = isMining && !this.playerHasPickaxe();
        const hasSpace = this.inventorySystem?.hasSpace ? this.inventorySystem.hasSpace(1) : true;

        let actionText = '';
        let showButton = true;
        let buttonEnabled = true;
        if (tooFar) {
            actionText = 'Too far away.';
            showButton = false;
        } else if (needsPickaxe) {
            actionText = 'Need a pickaxe.';
            showButton = false;
        } else if (!hasSpace) {
            actionText = 'Inventory full.';
            showButton = false;
        } else if (cooldownRemaining > 0) {
            actionText = `Cooldown: ${cooldownRemaining}s`;
            showButton = false;
        }

        return {
            name: this.currentGatherable.tile?.feature || 'Target',
            item: this.currentGatherable.item?.name || this.currentGatherable.item?.itemType || '--',
            chance: chanceText,
            actionText,
            showButton,
            buttonEnabled,
            buttonLabel: 'Search'
        };
    }

    handleGatherSearch() {
        if (!this.currentGatherable || !this.player || !this.worldSystem) {
            return;
        }
        const now = this.time.now;
        const isMining = this.currentGatherable.tile?.feature === 'rock';
        const tileCenterX = (this.currentGatherable.tileX * this.worldSystem.tileSize) + this.worldSystem.tileSize / 2;
        const tileCenterY = (this.currentGatherable.tileY * this.worldSystem.tileSize) + this.worldSystem.tileSize / 2;
        const dist = Phaser.Math.Distance.Between(this.playerWorld.x, this.playerWorld.y, tileCenterX, tileCenterY);
        if (dist > this.worldSystem.tileSize * 2.2) {
            this.pushMessage('Too far away to search.', '#94a3b8');
            return;
        }
        if (isMining && !this.playerHasPickaxe()) {
            this.pushMessage('You need a pickaxe to mine rocks.', '#fca5a5');
            return;
        }
        if (!this.inventorySystem?.hasSpace || !this.inventorySystem.hasSpace(1)) {
            this.pushMessage('Inventory is full.', '#fca5a5');
            return;
        }
        const lastAt = isMining ? this.player.lastMiningAt : this.player.lastGatherAt;
        const cooldownMs = this.getGatherCooldownMs(isMining);
        if (now < lastAt + cooldownMs) {
            const remaining = Math.ceil((lastAt + cooldownMs - now) / 1000);
            const label = isMining ? 'Mining' : 'Gathering';
            this.pushMessage(`${label} is on cooldown (${remaining}s).`, '#94a3b8');
            return;
        }

        if (isMining) {
            this.player.lastMiningAt = now;
        } else {
            this.player.lastGatherAt = now;
        }

        const skill = isMining ? (this.player.miningSkill || 0) : (this.player.gatheringSkill || 0);
        const perAttemptChance = Phaser.Math.Clamp(skill / 1100, 0, 1);
        const rangerCount = (this.player.professions || []).filter((p) => p === 'Ranger').length;
        const extraAttempts = isMining ? 0 : Math.min(3, rangerCount);
        const attempts = 1 + extraAttempts;
        let foundAny = false;

        for (let i = 0; i < attempts; i += 1) {
            const success = Math.random() < perAttemptChance;
            const shouldSkillUp = success || Math.random() < (1 / 3);
            if (shouldSkillUp) {
                if (isMining) {
                    this.player.miningSkill = Math.min(1000, (this.player.miningSkill || 0) + 1);
                    this.pushMessage(`Mining skill increased to ${this.player.miningSkill}.`, '#fef08a');
                } else {
                    this.player.gatheringSkill = Math.min(1000, (this.player.gatheringSkill || 0) + 1);
                    this.pushMessage(`Gathering skill increased to ${this.player.gatheringSkill}.`, '#fef08a');
                }
            }
            if (!success) {
                continue;
            }
            if (!this.inventorySystem.hasSpace(1)) {
                break;
            }
            const itemData = this.currentGatherable.item;
            const item = new Item({
                name: itemData.name,
                itemType: itemData.itemType,
                desc: itemData.desc,
                healAmount: itemData.healAmount
            });
            if (this.inventorySystem.addItemToInventory(item)) {
                foundAny = true;
                this.pushMessage(`You found ${item.name}.`, '#a7f3d0');
            }
            if (!this.inventorySystem.hasSpace(1)) {
                break;
            }
        }

        if (!foundAny) {
            this.pushMessage('You found nothing.', '#94a3b8');
        }

        if (this.inventoryWindow.container.visible) {
            this.updateInventoryUI();
        }
        this.updateHud();
    }

    isPointerOverWindow(pointer) {
        const x = Number.isFinite(pointer.worldX) ? pointer.worldX : pointer.x;
        const y = Number.isFinite(pointer.worldY) ? pointer.worldY : pointer.y;
        const windows = [
            ...(this.uiController?.windows || []),
            this.hudWindow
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

    playerHasPickaxe() {
        const equipped = this.inventorySystem.getEquipped();
        const left = equipped?.['left hand'];
        const right = equipped?.['right hand'];
        const isPickaxe = (item) => item && item.itemType === 'pickaxe';
        return isPickaxe(left) || isPickaxe(right);
    }

    openItemInfo(item) {
        if (this.inventoryWindow) {
            this.inventoryWindow.setVisible(true);
        }
        this.inventorySystem.openItemInfo(item);
    }

    updateCursorDisplay(item) {
        if (item) {
            this.cursorItemLabel.setText(item.name);
            this.cursorItemContainer.setVisible(true);
        } else {
            this.cursorItemContainer.setVisible(false);
        }
    }

    handleUseItem(item) {
        if (!item) {
            return false;
        }
        if (this.spellSystem?.addSpellFromItem(item)) {
            return true;
        }
        if (typeof item.healAmount === 'number' && item.healAmount > 0) {
            const before = this.player.hp;
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + item.healAmount);
            const healed = this.player.hp - before;
            if (healed > 0) {
                this.pushMessage(`Recovered ${healed} HP.`, '#86efac');
            } else {
                this.pushMessage('Already at full health.', '#94a3b8');
            }
            this.updateHud();
            if (this.inventoryWindow.container.visible) {
                this.updateInventoryUI();
            }
            return true;
        }
        this.pushMessage('Nothing happens.', '#94a3b8');
        return false;
    }

    handleChoiceIndex(index) {
        this.combatFlow.handleChoiceIndex(index);
    }

    handleChoice(choiceText) {
        this.combatFlow.handleChoice(choiceText);
    }

    handleHotkey(index) {
        this.spellSystem?.handleHotkey(index);
    }

    showCombatWindow() {
        this.combatWindow.setVisible(true);
        this.combatWindow.container.setDepth(40);
        this.combatWindow.container.setScale(0.95);
        this.tweens.add({
            targets: this.combatWindow.container,
            scaleX: 1,
            scaleY: 1,
            duration: 180,
            ease: 'Quad.easeOut'
        });
    }

    startCombat(entry) {
        if (!entry || entry.enemy.isDefeated) {
            return;
        }
        this.currentEnemyEntry = entry;
        this.enemy = entry.enemy;
        this.setTargetEnemy(entry);
        this.combatFlow.startCombat();
    }

    onVictory() {
        this.combatFlow.onVictory();
    }

    onEnemyDefeated() {
        if (!this.currentEnemyEntry) {
            return;
        }
        this.corpseSystem.createCorpseFromEnemy(this.currentEnemyEntry, this.time.now);
        if (this.worldSystem && this.currentEnemyEntry.spawnPoint) {
            this.currentEnemyEntry.spawnPoint.activeEnemy = null;
        }
        if (this.targetEnemyEntry === this.currentEnemyEntry) {
            this.targetEnemyEntry = null;
        }
        this.enemySystem.removeEnemyEntry(this.currentEnemyEntry);
        this.currentEnemyEntry = null;
        this.enemy = null;
    }

    scheduleEnemyRespawn() {
        // Spawn points handle their own cooldowns; enemies respawn when a point is ready.
    }

    updateInventoryUI() {
        this.inventorySystem.updateUI(this.player, this.time.now);
    }

    formatStats(stats) {
        const parts = [];
        if (stats.attack) parts.push(`ATK +${stats.attack}`);
        if (stats.defense) parts.push(`DEF +${stats.defense}`);
        if (stats.attackPct) parts.push(`ATK +${stats.attackPct}%`);
        if (stats.defensePct) parts.push(`DEF +${stats.defensePct}%`);
        if (stats.hp) parts.push(`HP +${stats.hp}`);
        if (stats.hpPct) parts.push(`HP +${stats.hpPct}%`);
        if (stats.speed) parts.push(`Speed +${stats.speed}`);
        if (stats.speedPct) parts.push(`Speed +${stats.speedPct}%`);
        if (stats.regen) parts.push(`Regen +${stats.regen}`);
        if (stats.physicalDamage) parts.push(`Phys DMG +${stats.physicalDamage}`);
        if (stats.heatDamage || stats.fireDamage) parts.push(`Heat DMG +${stats.heatDamage || stats.fireDamage}`);
        if (stats.coldDamage) parts.push(`Cold DMG +${stats.coldDamage}`);
        if (stats.energyDamage) parts.push(`Energy DMG +${stats.energyDamage}`);
        if (stats.poisonDamage) parts.push(`Poison DMG +${stats.poisonDamage}`);
        if (stats.acidDamage) parts.push(`Acid DMG +${stats.acidDamage}`);
        if (stats.heatResist || stats.fireResist || stats.fireResistPct) parts.push(`Heat RES +${stats.heatResist || stats.fireResist || stats.fireResistPct}`);
        if (stats.coldResist || stats.coldResistPct) parts.push(`Cold RES +${stats.coldResist || stats.coldResistPct}`);
        if (stats.energyResist || stats.energyResistPct) parts.push(`Energy RES +${stats.energyResist || stats.energyResistPct}`);
        if (stats.poisonResist || stats.poisonResistPct) parts.push(`Poison RES +${stats.poisonResist || stats.poisonResistPct}`);
        if (stats.acidResist || stats.acidResistPct) parts.push(`Acid RES +${stats.acidResist || stats.acidResistPct}`);
        if (stats.magicResist) parts.push(`Magic RES +${stats.magicResist}`);
        if (stats.dodgeChancePct) parts.push(`Dodge +${stats.dodgeChancePct}%`);
        if (stats.critChancePct) parts.push(`Crit +${stats.critChancePct}%`);
        if (stats.critDamagePct) parts.push(`Crit DMG +${stats.critDamagePct}%`);
        return parts.join(', ');
    }

    toggleInventoryWindow() {
        const visible = !this.inventoryWindow.container.visible;
        this.inventoryWindow.setVisible(visible);
        if (visible) {
            this.inventoryWindow.setTab('inventory');
            this.updateInventoryUI();
        }
    }

    toggleSettingsWindow() {
        const visible = !this.settingsWindow.container.visible;
        this.settingsWindow.setVisible(visible);
    }

    toggleDebugWindow() {
        const visible = !this.debugWindow.container.visible;
        this.debugWindow.setVisible(visible);
    }

    toggleMessageWindow() {
        const visible = !this.messageWindow.container.visible;
        this.messageWindow.setVisible(visible);
    }

    toggleBuffWindow() {
        const visible = !this.buffWindow.container.visible;
        this.buffWindow.setVisible(visible);
        if (visible) {
            this.updateBuffWindow();
        }
    }

    toggleMinimapWindow() {
        if (!this.minimapWindow) {
            return;
        }
        const visible = !this.minimapWindow.container.visible;
        this.minimapWindow.setVisible(visible);
        if (visible) {
            this.minimapWindow.setData({ worldSystem: this.worldSystem, playerWorld: this.playerWorld });
        }
    }

    updateBuffWindow() {
        const now = this.time.now;
        const buffs = [];
        if (this.player.speedBuffUntil && now < this.player.speedBuffUntil) {
            buffs.push({
                name: `Speed +${Math.round((this.player.speedBuffPct || 0) * 100)}%`,
                remainingSeconds: Math.ceil((this.player.speedBuffUntil - now) / 1000)
            });
        }
        if (this.player.regenBuffUntil && now < this.player.regenBuffUntil) {
            buffs.push({
                name: 'Regen',
                remainingSeconds: Math.ceil((this.player.regenBuffUntil - now) / 1000)
            });
        }
        this.buffWindow.update({ buffs });
    }

    handleCaveContact(cave) {
        if (!cave || this.caveWindow?.container.visible) {
            return false;
        }
        this.pendingCave = cave;
        this.caveWindow.setInfo('A cave entrance is hidden here. Enter the cave?');
        this.caveWindow.setVisible(true);
        return true;
    }

    closeCavePrompt() {
        this.pendingCave = null;
        if (this.caveWindow) {
            this.caveWindow.setVisible(false);
        }
    }

    enterCave() {
        const cave = this.pendingCave;
        if (!cave) {
            return;
        }
        const caveSeed = cave.seed;
        const caveLevels = cave.levels || 1;
        const biomeLevel = cave.biomeLevel || 1;
        this.pendingCave = null;
        this.caveWindow.setVisible(false);
        if (this.inventoryWindow?.container.visible) {
            this.inventoryWindow.setVisible(false);
        }
        this.scene.pause();
        this.scene.launch('cave-scene', {
            seed: caveSeed,
            levels: caveLevels,
            biomeLevel,
            player: this.player,
            words: this.words,
            pinyinMode: this.pinyinMode,
            choiceCount: this.choiceCount,
            joystickEnabled: this.joystickEnabled,
            spellHotbar: this.inventoryWindow?.getActiveSpells ? this.inventoryWindow.getActiveSpells() : [],
            inventorySystem: this.inventorySystem,
            lootPool: this.lootPool,
            onPlayerDefeated: (payload) => {
                if (payload?.messageLines && this.messageWindow) {
                    const limit = this.messageWindow.historyLimit || 20;
                    this.messageWindow.lines = payload.messageLines.slice(-limit);
                    this.messageWindow.scrollIndex = Math.max(0, this.messageWindow.lines.length - this.messageWindow.maxLines);
                    if (typeof this.messageWindow.renderLines === 'function') {
                        this.messageWindow.renderLines();
                    }
                }
                this.handlePlayerDefeated();
            },
            returnScene: this.scene.key
        });
    }

    handleTownContact(town) {
        if (!town || this.townWindow?.container.visible) {
            return false;
        }
        this.pendingTown = town;
        this.townWindow.setInfo('You approach a town. Enter the gates?');
        this.townWindow.setVisible(true);
        return true;
    }

    closeTownPrompt() {
        this.pendingTown = null;
        if (this.townWindow) {
            this.townWindow.setVisible(false);
        }
    }

    enterTown() {
        const town = this.pendingTown || this.spawnTown;
        if (!town) {
            return;
        }
        this.pendingTown = null;
        this.townWindow.setVisible(false);
        this.scene.pause();
        this.scene.launch('town-scene', {
            town,
            player: this.player,
            inventorySystem: this.inventorySystem,
            spellSystem: this.spellSystem,
            trainerBaseCost: this.trainerBaseCost,
            returnScene: this.scene.key,
            messageLines: Array.isArray(this.messageWindow?.lines) ? this.messageWindow.lines.slice(-((this.messageWindow?.historyLimit) || 20)) : []
        });
    }

    setPlayerWorld(x, y) {
        this.playerWorld.x = x;
        this.playerWorld.y = y;
    }

    forceWorldRedraw() {
        if (!this.worldSystem) {
            return;
        }
        this.worldSystem.chunks?.forEach((chunk) => {
            if (chunk?.graphics) {
                chunk.graphics.clear();
            }
        });
        if (this.worldSystem.spawnGraphics) {
            this.worldSystem.spawnGraphics.clear();
        }
        this.worldUpdateSystem?.update(this.time?.now ?? 0);
    }

    getSpawnNearTown(town) {
        if (!town || !this.worldSystem) {
            return { x: this.playerWorld.x, y: this.playerWorld.y };
        }
        const tileSize = this.worldSystem.tileSize;
        const offsets = [
            { dx: 1, dy: 0 },
            { dx: -1, dy: 0 },
            { dx: 0, dy: 1 },
            { dx: 0, dy: -1 },
            { dx: 1, dy: 1 },
            { dx: -1, dy: 1 },
            { dx: 1, dy: -1 },
            { dx: -1, dy: -1 }
        ];
        for (const offset of offsets) {
            const x = town.worldX + offset.dx * tileSize;
            const y = town.worldY + offset.dy * tileSize;
            const tile = this.worldSystem.getTileAtWorld(x, y);
            if (tile && !tile.blocked) {
                return { x, y };
            }
        }
        return this.worldSystem.findNearestLand({ x: town.worldX, y: town.worldY });
    }

    handleTrainerContact(entry) {
        if (!entry || this.trainerWindow?.container.visible) {
            return false;
        }
        const trainerType = entry.spawnPoint?.trainerType || 'Trainer';
        this.openTrainerDialog(trainerType);
        return true;
    }

    openTrainerDialog(trainerType) {
        const type = trainerType;
        const current = this.player.professions || [];
        const count = current.filter((prof) => prof === type).length;
        const slotsUsed = current.length;
        const slotsFree = Math.max(0, 3 - slotsUsed);
        const baseCost = this.trainerBaseCost;
        let actionLabel = 'Learn';
        let cost = baseCost;
        let canLearn = slotsFree >= 1;
        let info = `Learn the ${type} profession.`;

        if (count >= 1 && count < 2) {
            actionLabel = 'Become Master';
            cost = baseCost * 2;
            info = `Advance to Master ${type}.`;
        } else if (count >= 2) {
            actionLabel = 'Become Grand Master';
            cost = baseCost * 4;
            info = `Advance to Grand Master ${type}.`;
        }

        if (count >= 3) {
            canLearn = false;
            info = `You are already a Grand Master ${type}.`;
        }

        const canAfford = this.player.gold >= cost;
        const actionEnabled = canLearn && canAfford;
        const slotsText = `Slots: ${slotsUsed}/3 (free ${slotsFree})`;
        const costText = `Cost: ${cost} gold`;

        this.trainerWindow.setData({
            title: `${type} Trainer`,
            info,
            cost: costText,
            slots: slotsText,
            actionLabel,
            actionEnabled
        });
        this.trainerWindow.setCallbacks({
            onAction: () => this.applyTrainerPurchase(type, cost, count),
            onCancel: () => this.trainerWindow.setVisible(false)
        });
        this.trainerWindow.setVisible(true);
    }

    applyTrainerPurchase(type, cost, count) {
        const slotsUsed = this.player.professions.length;
        const slotsFree = 3 - slotsUsed;
        if (slotsFree <= 0) {
            this.pushMessage('No free profession slots.', '#fca5a5');
            return;
        }
        if (this.player.gold < cost) {
            this.pushMessage('Not enough gold.', '#fca5a5');
            return;
        }
        if (count >= 3) {
            this.pushMessage('Already at Grand Master.', '#94a3b8');
            return;
        }
        this.player.gold -= cost;
        this.player.professions = this.player.professions.concat(type).slice(0, 3);
        this.player.title = this.player.getProfessionTitle ? this.player.getProfessionTitle() : 'Adventurer';
        this.grantTrainerSpellReward(type);
        this.pushMessage(`Trained as ${this.player.getProfessionTitle()}.`, '#9ef01a');
        this.updateHud();
        this.updateInventoryUI();
        this.trainerWindow.setVisible(false);
    }

    grantTrainerSpellReward(type) {
        if (!this.spellSystem) {
            return;
        }
        const upper = (type || '').toLowerCase();
        let spellPool = [];
        if (upper === 'mage') {
            spellPool = this.spellSystem.getSpellsByType(['damage', 'debuff']);
        } else if (upper === 'cleric') {
            spellPool = this.spellSystem.getSpellsByType(['healing', 'buff']);
        } else {
            return;
        }
        if (spellPool.length === 0) {
            return;
        }
        const pick = Phaser.Utils.Array.GetRandom(spellPool);
        if (!pick?.name) {
            return;
        }
        const known = this.spellSystem.spellbook.some((spell) => spell.name === pick.name);
        let reward = null;
        if (!known) {
            reward = new Item({
                name: `${pick.name} Tome`,
                itemType: 'tome',
                desc: `A tome containing the spell ${pick.name}.`
            });
        } else {
            const level = Phaser.Math.Between(2, 5);
            reward = new Item({
                name: `${pick.name} Scroll (Lv ${level})`,
                itemType: 'scroll',
                level,
                desc: `A scroll for ${pick.name}.`
            });
        }
        if (!reward) {
            return;
        }
        const added = this.inventorySystem.addItemToInventory(reward);
        if (!added) {
            this.lootSystem.openLootWithItems([reward], 0, null);
            this.pushMessage('Inventory full. Reward placed in loot window.', '#ffd166');
        } else {
            this.pushMessage(`Trainer gave you ${reward.name}.`, '#a7f3d0');
            this.updateInventoryUI();
        }
    }

    openSpellbookTab() {
        this.spellSystem?.openSpellbookTab();
    }

    setPinyinMode(mode) {
        this.pinyinMode = mode;
        this.settingsWindow.setPinyinMode(mode);
        this.combatSystem.setPinyinMode(mode);
        if (this.inCombat) {
            this.combatSystem.nextPrompt();
        }
    }

    setTtsEnabled(enabled) {
        this.ttsEnabled = !!enabled;
        if (this.settingsWindow?.setTtsEnabled) {
            this.settingsWindow.setTtsEnabled(this.ttsEnabled);
        }
        if (this.ttsEnabled && (typeof window === 'undefined' || !window.speechSynthesis)) {
            this.pushMessage('TTS not supported in this browser.', '#fca5a5');
        }
        if (!this.ttsEnabled && typeof window !== 'undefined' && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
        if (this.ttsEnabled) {
            this.speakPrompt('Text to speech enabled.', 'en-US');
        }
    }

    initTtsVoices() {
        if (typeof window === 'undefined' || !window.speechSynthesis) {
            return;
        }
        const synth = window.speechSynthesis;
        const loadVoices = () => {
            const voices = synth.getVoices ? synth.getVoices() : [];
            if (voices.length > 0) {
                this.ttsVoices = voices;
                this.ttsVoicesReady = true;
                if (this.voicePickerWindow?.container?.visible) {
                    this.voicePickerWindow.setVoices(this.getTtsVoicesByLangGroup());
                }
            }
        };
        loadVoices();
        if (!this.ttsVoicesReady) {
            if (typeof synth.addEventListener === 'function') {
                synth.addEventListener('voiceschanged', loadVoices);
            } else {
                synth.onvoiceschanged = loadVoices;
            }
        }
    }

    getLangGroup(lang) {
        const normalized = (lang || '').toLowerCase();
        return normalized.startsWith('zh') ? 'zh' : 'en';
    }

    pickPreferredVoice(lang, voices) {
        if (!Array.isArray(voices) || voices.length === 0) {
            return null;
        }
        const normalizedLang = (lang || '').toLowerCase();
        const langGroup = this.getLangGroup(normalizedLang);
        const preferredName = this.ttsVoicePrefs?.[langGroup];
        if (preferredName) {
            const preferred = voices.find((voice) => voice.name === preferredName);
            if (preferred) {
                return preferred;
            }
        }
        const candidates = voices.filter((voice) => {
            const voiceLang = (voice.lang || '').toLowerCase();
            return normalizedLang && voiceLang.startsWith(normalizedLang);
        });
        const pool = candidates.length > 0 ? candidates : voices;
        const preferredNameMatchers = [
            /microsoft (aria|jenny|guy|zibin|xiaoxiao|yunxi|yunyang|xiaoyi|yating|kangkang).*natural/i,
            /google (us|uk) english (female|male)?/i,
            /samantha/i,
            /alex/i,
            /victoria/i,
            /daniel/i,
            /tessa/i,
            /moira/i,
            /ting-?ting/i,
            /mei-?jia/i,
            /li-?li/i,
            /sin-?ji/i,
            /kyoko/i,
            /takumi/i
        ];
        for (const matcher of preferredNameMatchers) {
            const match = pool.find((voice) => matcher.test(voice.name || ''));
            if (match) {
                return match;
            }
        }
        return pool[0] || null;
    }

    speakPrompt(text, lang, options = {}) {
        if (!options.force && !this.ttsEnabled) {
            return;
        }
        if (!text || typeof window === 'undefined' || !window.speechSynthesis) {
            return;
        }
        try {
            if (!options.skipCancel) {
                window.speechSynthesis.cancel();
            }
            if (window.speechSynthesis.paused) {
                window.speechSynthesis.resume();
            }
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = lang || 'en-US';
            utterance.volume = 1;
            utterance.rate = 1;
            utterance.pitch = 1;
            const voices = this.ttsVoicesReady
                ? this.ttsVoices
                : (window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : []);
            let match = null;
            if (options.voiceName) {
                match = voices.find((voice) => voice.name === options.voiceName) || null;
            }
            if (!match) {
                match = this.pickPreferredVoice(utterance.lang, voices);
            }
            if (match) {
                utterance.voice = match;
                if (match.lang) {
                    utterance.lang = match.lang;
                }
            }
            if (options.defer) {
                setTimeout(() => window.speechSynthesis.speak(utterance), 0);
            } else {
                window.speechSynthesis.speak(utterance);
            }
        } catch (err) {
            // ignore speech errors
        }
    }

    getTtsVoicesByLangGroup() {
        if (typeof window === 'undefined' || !window.speechSynthesis) {
            return { en: [], zh: [] };
        }
        const voices = this.ttsVoicesReady
            ? this.ttsVoices
            : (window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : []);
        const en = voices.filter((voice) => (voice.lang || '').toLowerCase().startsWith('en'));
        const zh = voices.filter((voice) => (voice.lang || '').toLowerCase().startsWith('zh'));
        const byName = (a, b) => (a.name || '').localeCompare(b.name || '');
        return {
            en: en.sort(byName),
            zh: zh.sort(byName)
        };
    }

    openVoicePicker() {
        if (typeof window === 'undefined' || !window.speechSynthesis) {
            this.pushMessage('TTS not supported in this browser.', '#fca5a5');
            return;
        }
        if (!this.voicePickerWindow) {
            return;
        }
        this.initTtsVoices();
        const voices = this.getTtsVoicesByLangGroup();
        this.voicePickerWindow.setVoices(voices);
        this.voicePickerWindow.setSelectedVoices(this.ttsVoicePrefs);
        this.voicePickerWindow.setPreviewText(this.ttsPreviewText);
        this.voicePickerWindow.setVisible(true);
        this.voicePickerWindow.container.setDepth(30);
    }

    setVoicePreference(langGroup, voiceName) {
        if (langGroup !== 'en' && langGroup !== 'zh') {
            return;
        }
        this.ttsVoicePrefs[langGroup] = voiceName || null;
    }

    setVoicePreviewText(langGroup, text) {
        if (langGroup !== 'en' && langGroup !== 'zh') {
            return;
        }
        if (typeof text === 'string' && text.trim().length > 0) {
            this.ttsPreviewText[langGroup] = text.trim();
        }
    }

    previewVoice(langGroup, voiceName, text) {
        if (typeof text !== 'string' || text.trim().length === 0) {
            return;
        }
        const lang = langGroup === 'zh' ? 'zh-CN' : 'en-US';
        this.speakPrompt(text.trim(), lang, { force: true, voiceName });
    }

    setDifficulty(level) {
        this.difficulty = level;
        if (level === 'easy') {
            this.choiceCount = 3;
        } else if (level === 'hard') {
            this.choiceCount = 5;
        } else {
            this.choiceCount = 4;
        }
        this.settingsWindow.setDifficulty(level);
        this.combatSystem.setChoiceCount(this.choiceCount);
        if (this.inCombat) {
            this.combatSystem.nextPrompt();
        }
    }

    setDebugSpawnPoints(enabled) {
        this.debugSpawnPoints = !!enabled;
        if (this.worldSystem) {
            this.worldSystem.setDebugSpawnPoints(this.debugSpawnPoints);
        }
        this.debugWindow.setDebugSpawnPoints(this.debugSpawnPoints);
    }

    applyRegen() {
        if (!this.player) {
            return;
        }
        if (this.player.hp >= this.player.maxHp) {
            return;
        }
        const effective = this.inventorySystem?.getPlayerEffectiveStats
            ? this.inventorySystem.getPlayerEffectiveStats(this.player)
            : this.player;
        const regen = effective?.regen ?? this.player.regen ?? 0;
        if (regen <= 0) {
            return;
        }
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + regen);
        this.updateHud();
        if (this.inventoryWindow.container.visible) {
            this.updateInventoryUI();
        }
    }

    enemyAttack(isExtra = false) {
        this.combatFlow.enemyAttack(isExtra);
    }

    weaponDamage() {
        const weapon = this.inventorySystem.getEquippedWeapon();
        if (weapon && typeof weapon.damage === 'number') {
            return {
                physical: weapon.damage,
                elementalType: weapon.elementalType || null,
                elementalDamage: weapon.elementalDamage || 0
            };
        }
        return {
            physical: this.player.unarmedDamage || this.player.attack || 0,
            elementalType: null,
            elementalDamage: 0
        };
    }

    updateHud() {
        const effective = this.inventorySystem?.getPlayerEffectiveStats
            ? this.inventorySystem.getPlayerEffectiveStats(this.player)
            : this.player;
        if (!effective) {
            return;
        }
        const weapon = this.inventorySystem?.getEquippedWeapon?.();
        const displayDamage = weapon?.damage ?? this.player.unarmedDamage ?? this.player.attack ?? 0;
        this.player.dodgeChancePct = effective.dodgeChancePct || 0;
        this.player.critChancePct = effective.critChancePct || 0;
        this.player.critDamagePct = effective.critDamagePct || 0;
        const title = this.player.getProfessionTitle ? this.player.getProfessionTitle() : 'Adventurer';
        const displayPlayer = { ...effective, displayDamage, title };
        this.statusWindow.update({
            player: displayPlayer,
            enemy: this.enemy,
            target: this.targetEnemyEntry ? this.targetEnemyEntry.enemy : null,
            gatherInfo: this.getGatherInfo()
        });
        if (this.combatWindow?.setHealth) {
            this.combatWindow.setHealth(this.player, this.enemy);
        }
    }

    pushMessage(text, color) {
        if (!this.messageWindow) {
            return;
        }
        if (!this.messageWindow.container.visible) {
            this.messageWindow.setVisible(true);
        }
        this.messageWindow.pushMessage(text, { color });
    }

    async saveGame() {
        await this.saveWeightFiles();
        const savedAt = this.time?.now ?? 0;
        const state = {
            player: {
                maxHp: this.player.maxHp,
                hp: this.player.hp,
                attack: this.player.attack,
                defense: this.player.defense,
                regen: this.player.regen,
                speed: this.player.speed,
                gold: this.player.gold,
                professions: this.player.professions,
                race: this.player.race,
                level: this.player.level,
                xp: this.player.xp,
                dodgeSkill: this.player.dodgeSkill,
                critSkill: this.player.critSkill,
                gatheringSkill: this.player.gatheringSkill,
                miningSkill: this.player.miningSkill,
                castingSkill: this.player.castingSkill,
                baseHpVariancePct: this.player.baseHpVariancePct,
                lastGatherAt: this.player.lastGatherAt,
                lastMiningAt: this.player.lastMiningAt,
                damage: { ...this.player.damage },
                resist: { ...this.player.resist },
                bank: this.serializeBankState()
            },
            savedAt,
            playerWorld: { ...this.playerWorld },
            inventory: this.inventorySystem.serializeState(),
            spells: this.spellSystem.getState(),
            settings: {
                pinyinMode: this.pinyinMode,
                difficulty: this.difficulty,
                debugSpawnPoints: this.debugSpawnPoints,
                ttsEnabled: this.ttsEnabled,
                joystickEnabled: this.joystickEnabled,
                ttsVoicePrefs: { ...this.ttsVoicePrefs },
                ttsPreviewText: { ...this.ttsPreviewText }
            }
        };
        try {
            localStorage.setItem('mom_save', JSON.stringify(state));
            this.pushMessage('Game saved.', '#9ef01a');
        } catch (err) {
            this.pushMessage('Save failed.', '#fca5a5');
        }
    }

    async ensureWeightsDirHandle() {
        if (this.weightsDirHandle) {
            return this.weightsDirHandle;
        }
        const anyWindow = /** @type {any} */ (window);
        if (typeof window === 'undefined' || typeof anyWindow.showDirectoryPicker !== 'function') {
            return null;
        }
        try {
            const handle = await anyWindow.showDirectoryPicker({ mode: 'readwrite' });
            this.weightsDirHandle = handle;
            return handle;
        } catch (err) {
            return null;
        }
    }

    async saveWeightFiles() {
        const wordWeights = this.combatSystem?.getWordWeights?.() || [];
        const sentenceWeights = this.spellSystem?.getSentenceWeights?.() || [];
        if (wordWeights.length === 0 && sentenceWeights.length === 0) {
            return;
        }
        const wordsYaml = this.serializeWordsYaml(wordWeights);
        const sentencesYaml = this.serializeSentencesYaml(sentenceWeights);
        try {
            const anyWindow = /** @type {any} */ (window);
            const fs = typeof window !== 'undefined' && anyWindow.require ? anyWindow.require('fs') : null;
            const path = typeof window !== 'undefined' && anyWindow.require ? anyWindow.require('path') : null;
            if (fs) {
                let wordsPath = 'assets/data/words.yml';
                let sentencesPath = 'assets/data/sentences.yml';
                if (path) {
                    const candidates = [];
                    const anyGlobal = /** @type {any} */ (typeof globalThis !== 'undefined' ? globalThis : null);
                    if (anyGlobal?.process?.cwd) {
                        candidates.push(anyGlobal.process.cwd());
                    }
                    const anyWindow = /** @type {any} */ (window);
                    if (typeof window !== 'undefined' && anyWindow.__dirname) {
                        candidates.push(anyWindow.__dirname);
                    }
                    if (typeof window !== 'undefined' && window.location?.pathname) {
                        const rawPath = decodeURIComponent(window.location.pathname);
                        const normalized = rawPath.endsWith('index.html') ? rawPath.replace(/index\.html$/, '') : rawPath;
                        candidates.push(normalized);
                    }
                    const found = candidates.find((base) => {
                        try {
                            const test = path.resolve(base, 'assets', 'data', 'words.yml');
                            return fs.existsSync(test);
                        } catch (err) {
                            return false;
                        }
                    });
                    if (found) {
                        wordsPath = path.resolve(found, 'assets', 'data', 'words.yml');
                        sentencesPath = path.resolve(found, 'assets', 'data', 'sentences.yml');
                    }
                }
                fs.writeFileSync(wordsPath, wordsYaml);
                fs.writeFileSync(sentencesPath, sentencesYaml);
                this.pushMessage(`Saved vocab weights to ${wordsPath}.`, '#9ef01a');
                return;
            }
        } catch (err) {
            // fall through to localStorage
        }
        try {
            const dirHandle = await this.ensureWeightsDirHandle();
            if (dirHandle) {
                const assetsHandle = await dirHandle.getDirectoryHandle('assets');
                const dataHandle = await assetsHandle.getDirectoryHandle('data');
                const wordsHandle = await dataHandle.getFileHandle('words.yml', { create: true });
                const sentencesHandle = await dataHandle.getFileHandle('sentences.yml', { create: true });
                const wordsWritable = await wordsHandle.createWritable();
                await wordsWritable.write(wordsYaml);
                await wordsWritable.close();
                const sentencesWritable = await sentencesHandle.createWritable();
                await sentencesWritable.write(sentencesYaml);
                await sentencesWritable.close();
                this.pushMessage('Saved vocab weights to assets/data/words.yml.', '#9ef01a');
                return;
            }
        } catch (err) {
            // fall through to localStorage
        }
        try {
            localStorage.setItem('mom_words_weights', JSON.stringify(wordWeights));
            localStorage.setItem('mom_sentence_weights', JSON.stringify(sentenceWeights));
            this.pushMessage('Saved vocab weights to local storage.', '#9ef01a');
        } catch (err) {
            // ignore
        }
    }

    serializeWordsYaml(words) {
        const lines = ['words:'];
        const format = (value) => `"${String(value ?? '').replace(/\"/g, '\\\\\"')}"`;
        const fallback = this.combatSystem?.defaultPoints || 100;
        words.forEach((word) => {
            lines.push(`  - cn: ${format(word.cn)}`);
            lines.push(`    py: ${format(word.py)}`);
            lines.push(`    en: ${format(word.en)}`);
            const weight = typeof word.weight === 'number' ? Math.round(word.weight) : fallback;
            lines.push(`    weight: ${weight}`);
        });
        return `${lines.join('\n')}\n`;
    }

    serializeSentencesYaml(sentences) {
        const lines = ['sentences:'];
        const format = (value) => `"${String(value ?? '').replace(/\"/g, '\\\\\"')}"`;
        const fallback = this.spellSystem?.defaultSentencePoints || 100;
        sentences.forEach((sentence) => {
            lines.push(`  - en: ${format(sentence.en)}`);
            lines.push(`    cn: ${format(sentence.cn)}`);
            lines.push(`    py: ${format(sentence.py)}`);
            const weight = typeof sentence.weight === 'number' ? Math.round(sentence.weight) : fallback;
            lines.push(`    weight: ${weight}`);
        });
        return `${lines.join('\n')}\n`;
    }

    loadGame() {
        try {
            const raw = localStorage.getItem('mom_save');
            if (!raw) {
                this.pushMessage('No save found.', '#fca5a5');
                return;
            }
            const state = JSON.parse(raw);
            const savedAt = typeof state.savedAt === 'number' ? state.savedAt : null;
            const now = this.time?.now ?? 0;
            if (state?.player) {
                Object.assign(this.player, state.player);
                this.player.damage = state.player.damage || this.player.damage;
                this.player.resist = state.player.resist || this.player.resist;
                this.player.professions = state.player.professions || [];
                this.player.race = state.player.race || this.player.race || 'human';
                this.player.level = typeof state.player.level === 'number' ? state.player.level : (this.player.level || 1);
                this.player.xp = typeof state.player.xp === 'number' ? state.player.xp : (this.player.xp || 0);
                if (typeof state.player.dodgeSkill === 'number') {
                    this.player.dodgeSkill = state.player.dodgeSkill;
                }
                if (typeof state.player.critSkill === 'number') {
                    this.player.critSkill = state.player.critSkill;
                }
                if (typeof state.player.gatheringSkill === 'number') {
                    this.player.gatheringSkill = state.player.gatheringSkill;
                }
                if (typeof state.player.miningSkill === 'number') {
                    this.player.miningSkill = state.player.miningSkill;
                }
                if (typeof state.player.castingSkill === 'number') {
                    this.player.castingSkill = state.player.castingSkill;
                }
                if (typeof state.player.baseHpVariancePct === 'number') {
                    this.player.baseHpVariancePct = state.player.baseHpVariancePct;
                } else {
                    this.player.baseHpVariancePct = Phaser.Math.FloatBetween(-0.2, 0.2);
                }
                if (savedAt !== null) {
                    if (typeof state.player.lastGatherAt === 'number') {
                        const elapsed = savedAt - state.player.lastGatherAt;
                        this.player.lastGatherAt = now - Math.max(0, elapsed);
                    }
                    if (typeof state.player.lastMiningAt === 'number') {
                        const elapsed = savedAt - state.player.lastMiningAt;
                        this.player.lastMiningAt = now - Math.max(0, elapsed);
                    }
                } else {
                    if (typeof state.player.lastGatherAt === 'number') {
                        this.player.lastGatherAt = state.player.lastGatherAt;
                    }
                    if (typeof state.player.lastMiningAt === 'number') {
                        this.player.lastMiningAt = state.player.lastMiningAt;
                    }
                }
                if (state.player.bank) {
                    this.player.bank = this.deserializeBankState(state.player.bank);
                }
            }
            if (state?.playerWorld) {
                this.playerWorld.x = state.playerWorld.x;
                this.playerWorld.y = state.playerWorld.y;
            }
            if (state?.inventory) {
                this.inventorySystem.loadState(state.inventory);
            }
            if (state?.spells) {
                this.spellSystem.loadState(state.spells);
            }
            if (state?.settings) {
                if (state.settings.pinyinMode) {
                    this.setPinyinMode(state.settings.pinyinMode);
                }
                if (state.settings.difficulty) {
                    this.setDifficulty(state.settings.difficulty);
                }
                if (typeof state.settings.debugSpawnPoints === 'boolean') {
                    this.setDebugSpawnPoints(state.settings.debugSpawnPoints);
                }
                if (typeof state.settings.ttsEnabled === 'boolean') {
                    this.setTtsEnabled(state.settings.ttsEnabled);
                }
                if (typeof state.settings.joystickEnabled === 'boolean') {
                    this.setVirtualJoystickEnabled(state.settings.joystickEnabled);
                }
                if (state.settings.ttsVoicePrefs) {
                    const prefs = state.settings.ttsVoicePrefs;
                    if (typeof prefs.en === 'string' || prefs.en === null) {
                        this.ttsVoicePrefs.en = prefs.en;
                    }
                    if (typeof prefs.zh === 'string' || prefs.zh === null) {
                        this.ttsVoicePrefs.zh = prefs.zh;
                    }
                }
                if (state.settings.ttsPreviewText) {
                    const preview = state.settings.ttsPreviewText;
                    if (typeof preview.en === 'string') {
                        this.ttsPreviewText.en = preview.en;
                    }
                    if (typeof preview.zh === 'string') {
                        this.ttsPreviewText.zh = preview.zh;
                    }
                }
            }
            this.updateHud();
            this.updateInventoryUI();
            this.pushMessage('Game loaded.', '#9ef01a');
        } catch (err) {
            this.pushMessage('Load failed.', '#fca5a5');
        }
    }

    setTargetEnemy(entry) {
        this.targetEnemyEntry = entry;
        if (entry) {
            this.currentGatherable = null;
        }
        this.updateHud();
    }

    gameOver() {
        this.combatFlow.gameOver();
    }

    handlePlayerDefeated() {
        const spellState = this.spellSystem?.getState ? this.spellSystem.getState() : null;
        this.inCombat = false;
        this.combatWindow.setVisible(false);
        this.enemyAttackEvent.paused = true;
        this.targetEnemyEntry = null;
        this.currentGatherable = null;
        this.player.hp = this.player.maxHp;
        this.resetInventory();
        if (spellState && this.spellSystem?.loadState) {
            this.spellSystem.loadState(spellState);
        }
        if (this.spawnTown) {
            this.playerWorld.x = this.spawnTown.worldX;
            this.playerWorld.y = this.spawnTown.worldY;
            this.pendingTown = this.spawnTown;
            this.enterTown();
        } else {
            this.playerWorld = this.worldSystem.findNearestLand(this.playerWorld);
        }
        this.updateHud();
        this.updateInventoryUI();
    }

    serializeBankState() {
        const bank = this.player?.bank;
        if (!bank || !Array.isArray(bank.tabs)) {
            return null;
        }
        const serializeItem = this.inventorySystem?.serializeItem?.bind(this.inventorySystem);
        if (!serializeItem) {
            return bank;
        }
        return {
            tabs: bank.tabs.map((tab) => tab.map((item) => serializeItem(item)))
        };
    }

    deserializeBankState(bankState) {
        if (!bankState || !Array.isArray(bankState.tabs)) {
            return bankState;
        }
        const deserializeItem = this.inventorySystem?.deserializeItem?.bind(this.inventorySystem);
        if (!deserializeItem) {
            return bankState;
        }
        return {
            tabs: bankState.tabs.map((tab) => tab.map((item) => deserializeItem(item)))
        };
    }

    resetInventory() {
        const size = this.inventorySystem.inventorySize || this.inventorySize || 20;
        const emptyInventory = Array(size).fill(null);
        const emptyEquipped = Object.keys(this.inventorySystem.equipped || {}).reduce((acc, key) => {
            acc[key] = null;
            return acc;
        }, {});
        this.inventorySystem.loadState({ inventory: emptyInventory, equipped: emptyEquipped });
    }
}
