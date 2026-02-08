import { Armor } from "../items/Armor.js";
import { DATA_STORE } from "../data/DataStore.js";

const DEFAULT_SLOT_BASES = [
    { slot: 'head', label: 'Helm', base: 40 },
    { slot: 'feet', label: 'Boots', base: 20 },
    { slot: 'body', label: 'Armor', base: 80 },
    { slot: 'shield', label: 'Shield', base: 60 },
    { slot: 'gloves', label: 'Gloves', base: 30 },
    { slot: 'belt', label: 'Belt', base: 10 }
];

const BELT_BONUSES = [
    { key: 'critChancePct', min: 1, max: 1 },
    { key: 'critDamagePct', min: 5, max: 10 }
];

const MATERIALS = [
    { key: 'cloth', label: 'Cloth', modifier: 0.5 },
    { key: 'wood', label: 'Wood', modifier: 0.75 },
    { key: 'leather', label: 'Leather', modifier: 0.9 },
    { key: 'bronze', label: 'Bronze', modifier: 1.0 },
    { key: 'iron', label: 'Iron', modifier: 1.2 },
    { key: 'steel', label: 'Steel', modifier: 1.3 },
    { key: 'titanium', label: 'Titanium', modifier: 1.5 }
];

const ELEMENT_TYPES = ['heat', 'cold', 'energy', 'poison', 'acid'];

const ELEMENT_LABELS = {
    heat: 'Heat',
    cold: 'Cold',
    energy: 'Energy',
    poison: 'Poison',
    acid: 'Acid'
};

export function createArmor({ level, rand, elementalChanceMultiplier = 1 } = {}) {
    const rng = typeof rand === 'function' ? rand : Math.random;
    const armorDefs = DATA_STORE.getArmorDefs();
    const SLOT_BASES = armorDefs.length ? armorDefs.map((entry) => ({
        slot: entry.slot,
        label: entry.label,
        base: typeof entry.baseDefense === 'number' ? entry.baseDefense : entry.base
    })) : DEFAULT_SLOT_BASES;
    const slotPick = SLOT_BASES[Math.floor(rng() * SLOT_BASES.length)];
    const material = MATERIALS[Math.floor(rng() * MATERIALS.length)];
    const safeLevel = Math.max(1, Math.floor(typeof level === 'number' ? level : 1));

    const baseChance = (1 + safeLevel) / 100;
    const chance = baseChance * elementalChanceMultiplier;
    let elementalType = null;
    let elementalBonus = 0;
    if (rng() < chance) {
        elementalType = ELEMENT_TYPES[Math.floor(rng() * ELEMENT_TYPES.length)];
        const perLevel = randInt(rng, 1, 10);
        elementalBonus = perLevel * safeLevel;
    }

    if (slotPick.slot === 'belt') {
        const bonusCount = rng() < 0.5 ? 1 : 2;
        const picks = shuffle(BELT_BONUSES, rng).slice(0, bonusCount);
        const scaledDefense = slotPick.base * safeLevel;
        const stats = { defense: scaledDefense };
        picks.forEach((bonus) => {
            const perLevel = randInt(rng, bonus.min, bonus.max);
            stats[bonus.key] = perLevel * safeLevel;
        });
        if (elementalType && elementalBonus > 0) {
            stats[`${elementalType}Resist`] = elementalBonus;
        }
        const name = elementalType
            ? `Belt of ${ELEMENT_LABELS[elementalType] || 'Elemental'} Warding (Lv ${safeLevel})`
            : `Belt (Lv ${safeLevel})`;
        return new Armor({
            name,
            slot: 'belt',
            stats,
            material: null,
            baseDefense: slotPick.base,
            defense: scaledDefense,
            level: safeLevel,
            desc: `A sturdy belt for level ${safeLevel}.`
        });
    }

    const baseValue = slotPick.base * safeLevel * 1.5;
    const variance = 0.8 + rng() * 0.4;
    const adjusted = baseValue * variance;
    const defense = Math.round(adjusted * material.modifier);

    const slotKey = slotPick.slot === 'shield' ? null : slotPick.slot;
    const allowedSlots = slotPick.slot === 'shield' ? ['left hand', 'right hand'] : undefined;
    const name = elementalType
        ? `${ELEMENT_LABELS[elementalType] || 'Elemental'} ${material.label} ${slotPick.label} (Lv ${safeLevel})`
        : `${material.label} ${slotPick.label} (Lv ${safeLevel})`;

    const stats = { defense };
    if (elementalType && elementalBonus > 0) {
        stats[`${elementalType}Resist`] = elementalBonus;
    }
    return new Armor({
        name,
        slot: slotKey || 'left hand',
        allowedSlots,
        stats,
        material: material.key,
        baseDefense: slotPick.base,
        defense,
        level: safeLevel,
        desc: `${material.label} ${slotPick.label} for level ${safeLevel}.`
    });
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
