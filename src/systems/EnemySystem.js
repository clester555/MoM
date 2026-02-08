import { Enemy } from "../entities/Enemy.js";
import { Item } from "../items/Item.js";
import { Weapon } from "../items/Weapon.js";
import { Armor } from "../items/Armor.js";
import { computeBaseStats, computeNpcCritSkill, computeNpcDodgeSkill, computeNpcSpeed, formatNpcName, getRaceDefinition } from "./StatsSystem.js";
import { createWeapon } from "./WeaponFactory.js";
import { createArmor } from "./ArmorFactory.js";
import { createRandomJewelry } from "./JewelryFactory.js";

export class EnemySystem {
    constructor({ scene, worldSystem, lootPool, enemyTemplates, onTarget, onMessage }) {
        this.scene = scene;
        this.worldSystem = worldSystem;
        this.lootPool = lootPool || [];
        this.enemyTemplates = enemyTemplates || {};
        this.onTarget = onTarget || (() => {});
        this.onMessage = onMessage || (() => {});
        this.enemies = [];
        this.currentTarget = null;
    }

    getEnemies() {
        return this.enemies;
    }

    spawnEnemiesFromLoadedSpawnPoints(playerWorld, now) {
        const spawnPoints = this.worldSystem.getSpawnPointsAround(playerWorld, this.worldSystem.viewRadius);
        spawnPoints.forEach((spawnPoint) => {
            if (spawnPoint.isTrainer) {
                return;
            }
            if (!spawnPoint.enemyType) {
                return;
            }
            if (spawnPoint.activeEnemy || spawnPoint.activeCorpse) {
                return;
            }
            if (!this.worldSystem.isSpawnReady(spawnPoint, now)) {
                return;
            }
            if (!this.worldSystem.isOffscreen(spawnPoint, playerWorld, 40)) {
                return;
            }
            this.createEnemyEntry(spawnPoint);
        });
    }

    createEnemyEntry(spawnPoint) {
        const enemy = this.createEnemyFromType(spawnPoint?.enemyType);
        const level = spawnPoint?.level || this.getBiomeLevel(spawnPoint?.biome);
        enemy.level = level;
        enemy.race = enemy.race || 'skeleton';
        const race = getRaceDefinition(enemy.race);
        const profession = this.pickProfessionForEnemy(enemy, race);
        enemy.professions = profession ? [profession] : [];
        const derived = computeBaseStats({
            raceKey: enemy.race,
            professions: enemy.professions,
            level: enemy.level
        });
        enemy.maxHp = derived.maxHp;
        enemy.hp = derived.maxHp;
        enemy.speed = computeNpcSpeed({
            raceKey: enemy.race,
            professions: enemy.professions,
            level: enemy.level
        });
        enemy.attack = derived.attack;
        enemy.dodgeSkill = computeNpcDodgeSkill({
            raceKey: enemy.race,
            professions: enemy.professions,
            level: enemy.level
        });
        enemy.critSkill = computeNpcCritSkill({
            raceKey: enemy.race,
            professions: enemy.professions,
            level: enemy.level
        });
        enemy.defense = derived.defense || 0;
        enemy.unarmedDamage = derived.unarmedDamage || 0;
        if (typeof derived.haste === 'number') {
            enemy.haste = derived.haste;
        }
        enemy.damage = {
            physical: derived.attack,
            heat: 0,
            cold: 0,
            energy: 0,
            poison: 0,
            acid: 0
        };
        enemy.resist = { ...derived.resist };
        if (enemy.race === 'spider') {
            enemy.damage.poison = Math.max(enemy.damage.poison || 0, Math.round(20 * enemy.level));
        }
        if (enemy.race === 'scorpion') {
            enemy.damage.poison = Math.max(enemy.damage.poison || 0, Math.round(14 * enemy.level));
        }
        if (enemy.race === 'bat') {
            enemy.canFly = true;
            enemy.ignoreTerrain = true;
        }
        enemy.isUndead = race?.isUndead ?? enemy.isUndead;
        enemy.isHostile = race?.isHostile ?? enemy.isHostile;
        enemy.visionDistance = typeof race?.visionDistance === 'number' ? race.visionDistance : enemy.visionDistance;
        enemy.leashDistance = typeof race?.leashDistance === 'number' ? race.leashDistance : enemy.leashDistance;
        enemy.name = formatNpcName({ baseName: race?.name || enemy.name, professions: enemy.professions, level: enemy.level });
        enemy.isDefeated = false;
        enemy.spawn = { x: spawnPoint.x, y: spawnPoint.y };
        const circle = this.scene.add.circle(0, 0, 28, this.getEnemyColor(enemy.type));
        circle.setScale(0.75);
        circle.setDepth(10);
        circle.setInteractive({ useHandCursor: true });
        const nameText = this.scene.add.text(0, 0, enemy.name, {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#fef3c7',
            align: 'center'
        }).setOrigin(0.5, 1);
        nameText.setDepth(11);
        const entry = {
            enemy,
            circle,
            nameText,
            worldPos: { x: spawnPoint.x, y: spawnPoint.y },
            spawnPoint,
            lootItems: [],
            lootGold: 0,
            isChasing: false,
            nextVisionCheckAt: 0,
            slowText: null,
            slowActive: false
        };
        circle.on('pointerdown', () => {
            this.currentTarget = entry;
            this.onTarget(entry);
        });
        const equipmentItems = this.isHumanoid(entry.enemy) ? this.generateHumanoidEquipment(level, 1, entry.enemy) : [];
        equipmentItems.forEach((item) => this.applyItemStatsToEnemy(entry.enemy, item));
        if (entry.enemy.type === 'bat' || entry.enemy.type === 'spider') {
            entry.lootItems = this.pickRandomLootItems(1, spawnPoint?.biome);
        } else {
            entry.lootItems = equipmentItems;
        }
        if (entry.enemy.type === 'warlock' || entry.enemy.race === 'warlock') {
            const hasWand = entry.lootItems.some((item) => item?.type === 'weapon' && item?.weaponType === 'wand');
            if (!hasWand) {
                const wand = createWeapon({ level, elementalChanceMultiplier: 1, weaponType: 'wand' });
                entry.lootItems.push(wand);
                this.applyItemStatsToEnemy(entry.enemy, wand);
            }
            entry.lootItems.push(this.createScrollDrop());
        }
        const baseGold = Phaser.Math.Between(1, 15);
        const scaledMultiplier = 1 + Math.max(0, (level - 1) * 0.2);
        entry.lootGold = Math.max(1, Math.round(baseGold * scaledMultiplier));
        if (this.isHumanoid(entry.enemy)) {
            entry.enemy.equipment = entry.lootItems
                .filter((item) => item instanceof Weapon || item instanceof Armor)
                .map((item) => item.name);
        } else {
            entry.enemy.equipment = [];
        }
        if (entry.enemy.race === 'goblin' && entry.enemy.professions.includes('Mage')) {
            const spellDrop = this.rollSpellDrop();
            if (spellDrop) {
                entry.lootItems.push(spellDrop);
            }
        }
        spawnPoint.activeEnemy = entry;
        this.enemies.push(entry);
        return entry;
    }

    removeEnemyEntry(entry) {
        if (!entry) {
            return;
        }
        if (entry.spawnPoint && entry.spawnPoint.activeEnemy === entry) {
            entry.spawnPoint.activeEnemy = null;
        }
        if (entry.circle) {
            entry.circle.destroy();
        }
        if (entry.nameText) {
            entry.nameText.destroy();
        }
        if (entry.slowText) {
            entry.slowText.destroy();
        }
        this.enemies = this.enemies.filter((item) => item !== entry);
    }


    updateEnemyScreenPositions(playerWorld, now) {
        const active = [];
        this.enemies.forEach((entry) => {
            if (!entry || !entry.circle) {
                return;
            }
            if (entry.enemy.isDefeated) {
                this.removeEnemyEntry(entry);
                return;
            }
            active.push(entry);
            const enemyScreen = this.worldSystem.worldToScreen(entry.worldPos, playerWorld);
            entry.circle.x = enemyScreen.x;
            entry.circle.y = enemyScreen.y;
            if (entry.nameText) {
                entry.nameText.x = enemyScreen.x;
                entry.nameText.y = enemyScreen.y - entry.circle.radius - 4;
            }

            const isSlowed = entry.enemy.slowUntil && entry.enemy.slowUntil > now;
            if (isSlowed) {
                if (!entry.slowText) {
                    entry.slowText = this.scene.add.text(0, 0, 'Slowed', {
                        fontFamily: 'Georgia, serif',
                        fontSize: '11px',
                        color: '#93c5fd'
                    }).setOrigin(0.5, 0.5);
                    entry.slowText.setDepth(12);
                }
                entry.slowText.x = enemyScreen.x;
                entry.slowText.y = enemyScreen.y + entry.circle.radius + 10;
                entry.slowText.setVisible(true);
                entry.slowActive = true;
            } else {
                if (entry.slowActive) {
                    this.onMessage('Slow effect wore off.', '#94a3b8');
                }
                entry.slowActive = false;
                if (entry.slowText) {
                    entry.slowText.setVisible(false);
                }
            }
        });
        this.enemies = active;
    }

    createEnemyFromType(type) {
        const template = this.enemyTemplates?.[type] || this.enemyTemplates?.['skeleton'] || null;
        return new Enemy({ type, template });
    }

    pickSkeletonProfession() {
        const roll = Math.random();
        if (roll < 0.35) {
            return 'Warrior';
        }
        if (roll < 0.6) {
            return 'Assassin';
        }
        return null;
    }

    pickProfessionForEnemy(enemy, race) {
        if (enemy?.race === 'skeleton') {
            return this.pickSkeletonProfession();
        }
        const allowed = race?.allowedProfessions || [];
        if (!allowed.length) {
            return null;
        }
        const roll = Math.random();
        if (roll < 0.25) {
            return null;
        }
        return Phaser.Utils.Array.GetRandom(allowed);
    }

    rollEnemyLoot() {
        return [];
    }

    getLootCountForEnemy(enemy) {
        if (!enemy) {
            return 0;
        }
        if (this.isHumanoid(enemy)) {
            return Phaser.Math.Between(0, 4);
        }
        if (enemy.type === 'bat' || enemy.type === 'spider' || enemy.type === 'scorpion') {
            return Phaser.Math.Between(0, 2);
        }
        return Phaser.Math.Between(0, 2);
    }

    pickRandomLootItems(count, biome, { elementalChanceMultiplier = 1 } = {}) {
        const pool = this.lootPool || [];
        const picks = [];
        if (pool.length === 0) {
            for (let i = 0; i < count; i += 1) {
                const level = this.getBiomeLevel(biome);
                if (Math.random() < 0.5) {
                    picks.push(createWeapon({ level, elementalChanceMultiplier }));
                } else {
                    picks.push(createArmor({ level }));
                }
            }
            return picks;
        }
        const biomeLevel = this.getBiomeLevel(biome);
        while (picks.length < count) {
            if (Math.random() < 0.5) {
                picks.push(createWeapon({ level: biomeLevel, elementalChanceMultiplier }));
            } else {
                picks.push(createArmor({ level: biomeLevel }));
            }
        }
        return picks;
    }

    rollSpellDrop() {
        const chance = 0.6;
        if (Math.random() > chance) {
            return null;
        }
        const isTome = Math.random() < 0.35;
        if (isTome) {
            return this.createTomeDrop();
        }
        return this.createScrollDrop();
    }

    createTomeDrop() {
        const spellName = Phaser.Utils.Array.GetRandom(['Fireball', 'Heal', 'Slow']);
        return new Item({
            name: `${spellName} Tome`,
            desc: `A tome containing the spell ${spellName}.`,
            itemType: 'tome',
            stats: {},
            slot: null
        });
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


    applyItemStatsToEnemy(enemy, item) {
        if (!enemy || !item || !item.stats) {
            return;
        }
        const isWeapon = item instanceof Weapon;
        const isArmor = item instanceof Armor;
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
        if (isWeapon) {
            if (typeof item.damage === 'number') {
                enemy.weaponDamage = Math.max(enemy.weaponDamage || 0, item.damage);
                enemy.damage.physical = enemy.weaponDamage;
            }
            if (item.elementalType && typeof item.elementalDamage === 'number') {
                enemy.weaponElementalType = item.elementalType;
                enemy.weaponElementalDamage = item.elementalDamage;
            }
        }
        if (stats.hp) {
            enemy.maxHp += stats.hp;
            enemy.hp += stats.hp;
        }
        if (stats.speed) {
            enemy.speed += stats.speed;
        }
        if (stats.physicalDamage) {
            if (!isWeapon) {
                enemy.damage.physical += stats.physicalDamage;
            }
        }
        if (stats.heatDamage || stats.fireDamage) enemy.damage.heat += stats.heatDamage || stats.fireDamage;
        if (stats.coldDamage) enemy.damage.cold += stats.coldDamage;
        if (stats.energyDamage) enemy.damage.energy += stats.energyDamage;
        if (stats.poisonDamage) enemy.damage.poison += stats.poisonDamage;
        if (stats.acidDamage) enemy.damage.acid += stats.acidDamage;
        if (stats.attack) enemy.damage.physical += stats.attack;
        if (stats.heatResist || stats.fireResist || stats.fireResistPct) enemy.resist.heat += stats.heatResist || stats.fireResist || stats.fireResistPct;
        if (stats.coldResist || stats.coldResistPct) enemy.resist.cold += stats.coldResist || stats.coldResistPct;
        if (stats.energyResist || stats.energyResistPct) enemy.resist.energy += stats.energyResist || stats.energyResistPct;
        if (stats.poisonResist || stats.poisonResistPct) enemy.resist.poison += stats.poisonResist || stats.poisonResistPct;
        if (stats.acidResist || stats.acidResistPct) enemy.resist.acid += stats.acidResist || stats.acidResistPct;
        if (stats.magicResist) enemy.resist.magic += stats.magicResist;
        if (stats.defense) enemy.defense = (enemy.defense || 0) + stats.defense;
        if (isArmor && typeof item.defense === 'number') {
            enemy.defense = (enemy.defense || 0) + item.defense;
        }
    }

    isHumanoid(enemy) {
        if (!enemy) {
            return false;
        }
        const race = getRaceDefinition(enemy.race || enemy.type);
        return !!race?.isHumanoid;
    }

    getEnemyColor(type) {
        return 0xff6b6b;
    }

    generateHumanoidEquipment(level, elementalChanceMultiplier, enemy) {
        const items = [];
        const isWarlock = enemy?.race === 'warlock' || enemy?.type === 'warlock';
        const professions = Array.isArray(enemy?.professions) ? enemy.professions : [];
        const isMage = professions.includes('Mage');
        const nonWandWeapons = ['sword', 'axe', 'spear', 'staff', 'dagger'];
        if (isWarlock) {
            items.push(createWeapon({ level, elementalChanceMultiplier: 1, weaponType: 'wand' }));
        } else {
            if (Math.random() < 0.8) {
                if (isMage) {
                    const weaponType = Math.random() < 0.5 ? 'wand' : 'staff';
                    items.push(createWeapon({ level, elementalChanceMultiplier: 1, weaponType }));
                } else {
                    const weaponType = nonWandWeapons[Math.floor(Math.random() * nonWandWeapons.length)];
                    items.push(createWeapon({ level, elementalChanceMultiplier, weaponType }));
                }
            }
            const armorTries = enemy?.race === 'goblin' && enemy?.professions?.includes('Mage') ? 2 : 3;
            for (let i = 0; i < armorTries; i += 1) {
                if (Math.random() < 0.25) {
                    items.push(createArmor({ level }));
                }
            }
            if (Math.random() < Math.min(1, level * 0.01)) {
                items.push(createRandomJewelry({ level }));
            }
        }
        return items;
    }

    createHumanoidWeapon(level, name) {
        const weapon = createWeapon({ level, elementalChanceMultiplier: 1 });
        if (name) {
            weapon.name = name;
        }
        return weapon;
    }
}
