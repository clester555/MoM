import { DATA_STORE } from "../data/DataStore.js";

const DEFAULT_RESIST = {
    heat: 0,
    cold: 0,
    energy: 0,
    poison: 0,
    acid: 0,
    magic: 0
};

export function getRaceDefinition(raceKey) {
    const race = DATA_STORE.getRace(raceKey) || DATA_STORE.getRace('human');
    return race || {
        key: 'human',
        name: 'Human',
        base: {
            maxHp: 100,
            speed: 100,
            attack: 100,
            dodgeSkill: 50,
            dodgeCap: 500,
            critSkill: 50,
            critCap: 500,
            resist: { ...DEFAULT_RESIST }
        }
    };
}

export function getBaseDodgeSkill(raceKey) {
    const race = getRaceDefinition(raceKey);
    const base = race?.base || {};
    return typeof base.dodgeSkill === 'number' ? base.dodgeSkill : 0;
}

export function getBaseDodgeCap(raceKey) {
    const race = getRaceDefinition(raceKey);
    const base = race?.base || {};
    return typeof base.dodgeCap === 'number' ? base.dodgeCap : 500;
}

export function getBaseCritSkill(raceKey) {
    const race = getRaceDefinition(raceKey);
    const base = race?.base || {};
    return typeof base.critSkill === 'number' ? base.critSkill : 0;
}

export function getBaseCritCap(raceKey) {
    const race = getRaceDefinition(raceKey);
    const base = race?.base || {};
    return typeof base.critCap === 'number' ? base.critCap : 500;
}

export function getBaseGatherSkill(raceKey) {
    const race = getRaceDefinition(raceKey);
    const base = race?.base || {};
    return typeof base.gatheringSkill === 'number' ? base.gatheringSkill : 1;
}

export function getBaseMiningSkill(raceKey) {
    const race = getRaceDefinition(raceKey);
    const base = race?.base || {};
    return typeof base.miningSkill === 'number' ? base.miningSkill : 1;
}

export function computeDodgeCap(raceKey, professions) {
    const list = Array.isArray(professions) ? professions.filter(Boolean) : [];
    const warriorCount = list.filter((p) => p === 'Warrior').length;
    const rangerCount = list.filter((p) => p === 'Ranger').length;
    const assassinCount = list.filter((p) => p === 'Assassin').length;
    const thiefCount = list.filter((p) => p === 'Thief').length;
    return getBaseDodgeCap(raceKey)
        + warriorCount * 200
        + rangerCount * 300
        + assassinCount * 400
        + thiefCount * 500;
}

export function computeCritCap(raceKey, professions) {
    const list = Array.isArray(professions) ? professions.filter(Boolean) : [];
    const warriorCount = list.filter((p) => p === 'Warrior').length;
    const rangerCount = list.filter((p) => p === 'Ranger').length;
    const assassinCount = list.filter((p) => p === 'Assassin').length;
    const thiefCount = list.filter((p) => p === 'Thief').length;
    return getBaseCritCap(raceKey)
        + warriorCount * 200
        + rangerCount * 300
        + assassinCount * 500
        + thiefCount * 400;
}

export function computeNpcDodgeSkill({ raceKey, professions, level }) {
    const safeLevel = Math.max(1, Math.floor(typeof level === 'number' ? level : 1));
    const list = Array.isArray(professions) ? professions.filter(Boolean) : [];
    const warriorCount = list.filter((p) => p === 'Warrior').length;
    const rangerCount = list.filter((p) => p === 'Ranger').length;
    const assassinCount = list.filter((p) => p === 'Assassin').length;
    const thiefCount = list.filter((p) => p === 'Thief').length;
    const bonusPerLevel = warriorCount * 10 + rangerCount * 20 + assassinCount * 30 + thiefCount * 40;
    return getBaseDodgeSkill(raceKey) + bonusPerLevel * safeLevel;
}

export function computeNpcCritSkill({ raceKey, professions, level }) {
    const safeLevel = Math.max(1, Math.floor(typeof level === 'number' ? level : 1));
    const list = Array.isArray(professions) ? professions.filter(Boolean) : [];
    const warriorCount = list.filter((p) => p === 'Warrior').length;
    const rangerCount = list.filter((p) => p === 'Ranger').length;
    const assassinCount = list.filter((p) => p === 'Assassin').length;
    const thiefCount = list.filter((p) => p === 'Thief').length;
    const bonusPerLevel = warriorCount * 10 + rangerCount * 20 + assassinCount * 40 + thiefCount * 30;
    return getBaseCritSkill(raceKey) + bonusPerLevel * safeLevel;
}

export function computeProfessionMultiplier(professions, statKey) {
    const table = DATA_STORE.getProfessionMultipliers();
    const list = Array.isArray(professions) ? professions.filter(Boolean) : [];
    return list.reduce((mult, prof) => {
        const entry = table[prof];
        const value = entry && typeof entry[statKey] === 'number' ? entry[statKey] : 1;
        return mult * value;
    }, 1);
}

export function computeBaseStats({ raceKey, professions, level }) {
    const race = getRaceDefinition(raceKey);
    const base = race?.base || {};
    const safeLevel = Math.max(1, Math.floor(typeof level === 'number' ? level : 1));

    const hpMult = computeProfessionMultiplier(professions, 'hp');
    const speedMult = computeProfessionMultiplier(professions, 'speed');
    const attackMult = computeProfessionMultiplier(professions, 'attack');

    const baseResist = base.resist || {};
    const resist = {
        heat: Math.round(baseResist.heat ?? DEFAULT_RESIST.heat),
        cold: Math.round(baseResist.cold ?? DEFAULT_RESIST.cold),
        energy: Math.round(baseResist.energy ?? DEFAULT_RESIST.energy),
        poison: Math.round(baseResist.poison ?? DEFAULT_RESIST.poison),
        acid: Math.round(baseResist.acid ?? DEFAULT_RESIST.acid),
        magic: Math.round(baseResist.magic ?? DEFAULT_RESIST.magic)
    };

    return {
        race,
        level: safeLevel,
        maxHp: Math.round((base.maxHp || 0) * hpMult * safeLevel),
        speed: Math.round((base.speed || 0) * speedMult * safeLevel),
        attack: Math.round((base.attack || base.attackSkill || 0) * attackMult * safeLevel),
        haste: typeof base.haste === 'number' ? base.haste : null,
        defense: typeof base.defense === 'number' ? Math.round(base.defense * safeLevel) : 0,
        unarmedDamage: typeof base.unarmedDamage === 'number' ? Math.round(base.unarmedDamage * safeLevel) : 0,
        regen: typeof base.regen === 'number' ? Math.round(base.regen * safeLevel) : 0,
        resist
    };
}

export function computeNpcSpeed({ raceKey, professions, level }) {
    const race = getRaceDefinition(raceKey);
    const base = race?.base || {};
    const safeLevel = Math.max(1, Math.floor(typeof level === 'number' ? level : 1));
    const speedMult = computeProfessionMultiplier(professions, 'speed');
    const levelScale = 1 + (safeLevel - 1) * 0.5;
    return Math.round((base.speed || 0) * speedMult * levelScale);
}

export function formatNpcName({ baseName, professions, level }) {
    let name = baseName || 'NPC';
    const list = Array.isArray(professions) ? professions.filter(Boolean) : [];
    if (list.includes('Warrior')) {
        name = 'Skeletal Warrior';
    } else if (list.includes('Assassin')) {
        name = 'Skeletal Assassin';
    }
    return `${name} (${level})`;
}

export function calculatePhysicalDamage(attack, defense, baseDamage) {
    const safeAttack = Math.max(0, attack || 0);
    const safeDefense = Math.max(0, defense || 0);
    const denom = safeAttack + safeDefense;
    if (denom <= 0) {
        return 0;
    }
    return (safeAttack / denom) * Math.max(0, baseDamage || 0);
}

export function calculateElementalDamage(elementType, elementalDamage, defenderResist) {
    if (!elementType || !elementalDamage) {
        return 0;
    }
    const resistValue = defenderResist || 0;
    const reduction = Phaser.Math.Clamp((resistValue / 1000) * 0.9, 0, 0.9);
    return elementalDamage * (1 - reduction);
}
