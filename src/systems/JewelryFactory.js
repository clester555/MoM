import { Item } from "../items/Item.js";

const ELEMENTS = [
    { key: 'heatResist', label: 'Heat', min: 1, max: 10 },
    { key: 'coldResist', label: 'Cold', min: 1, max: 10 },
    { key: 'energyResist', label: 'Energy', min: 1, max: 10 },
    { key: 'poisonResist', label: 'Poison', min: 1, max: 10 },
    { key: 'acidResist', label: 'Acid', min: 1, max: 10 }
];

const BONUSES = [
    { key: 'speedPct', label: 'Speed', min: 1, max: 3 },
    { key: 'hpPct', label: 'Vitality', min: 1, max: 3 },
    { key: 'attackPct', label: 'Attack', min: 1, max: 3 },
    { key: 'defensePct', label: 'Defense', min: 1, max: 3 },
    { key: 'regen', label: 'Regeneration', min: 1, max: 3, base: 2 },
    { key: 'dodgeChancePct', label: 'Dodge', min: 1, max: 1 },
    { key: 'critChancePct', label: 'Critical Chance', min: 1, max: 1 },
    { key: 'critDamagePct', label: 'Critical Damage', min: 5, max: 10 }
];

export function createRing({ level, rand, ringType } = {}) {
    const rng = typeof rand === 'function' ? rand : Math.random;
    const safeLevel = Math.max(1, Math.floor(typeof level === 'number' ? level : 1));

    let bonus;
    if (ringType && (ringType.endsWith('ResistPct') || ringType.endsWith('Resist'))) {
        let normalized = ringType.endsWith('ResistPct')
            ? ringType.replace('ResistPct', 'Resist')
            : ringType;
        if (normalized === 'fireResist') {
            normalized = 'heatResist';
        }
        bonus = ELEMENTS.find((entry) => entry.key === normalized) || ELEMENTS[0];
    } else if (ringType) {
        bonus = BONUSES.find((entry) => entry.key === ringType) || BONUSES[0];
    } else {
        const pool = ELEMENTS.concat(BONUSES);
        bonus = pool[Math.floor(rng() * pool.length)];
    }

    const perLevel = randInt(rng, bonus.min, bonus.max);
    const baseValue = typeof bonus.base === 'number' ? bonus.base : 0;
    const value = baseValue + perLevel * safeLevel;
    const stats = { [bonus.key]: value };
    const label = bonus.label;
    const name = bonus.key.endsWith('Resist')
        ? `Ring of ${label} Warding (Lv ${safeLevel})`
        : `Ring of ${label} (Lv ${safeLevel})`;

    return new Item({
        name,
        itemType: 'ring',
        allowedSlots: ['left ring', 'right ring'],
        stats,
        level: safeLevel,
        desc: `${label} ring for level ${safeLevel}.`
    });
}

export function createNecklace({ level, rand } = {}) {
    const rng = typeof rand === 'function' ? rand : Math.random;
    const safeLevel = Math.max(1, Math.floor(typeof level === 'number' ? level : 1));
    const bonusCount = rng() < 0.5 ? 1 : 2;
    const pool = ELEMENTS.concat(BONUSES);
    const picks = shuffle(pool, rng).slice(0, bonusCount);
    const stats = {};

    picks.forEach((bonus) => {
        const perLevel = bonus.key.endsWith('Resist')
            ? randInt(rng, 3, 15)
            : randInt(rng, bonus.min, bonus.max);
        const baseValue = typeof bonus.base === 'number' ? bonus.base : 0;
        const value = baseValue + perLevel * safeLevel;
        stats[bonus.pctKey || bonus.key] = value;
    });

    const name = `Amulet (Lv ${safeLevel})`;
    return new Item({
        name,
        itemType: 'necklace',
        allowedSlots: ['neck'],
        stats,
        level: safeLevel,
        desc: `An amulet for level ${safeLevel}.`
    });
}

export function createRandomJewelry({ level, rand } = {}) {
    const rng = typeof rand === 'function' ? rand : Math.random;
    if (rng() < 0.5) {
        return createRing({ level, rand });
    }
    return createNecklace({ level, rand });
}

function randInt(rng, min, max) {
    return Math.floor(rng() * (max - min + 1)) + min;
}

function shuffle(list, rng) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        const temp = arr[i];
        arr[i] = arr[j];
        arr[j] = temp;
    }
    return arr;
}
