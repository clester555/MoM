import { Weapon } from "../items/Weapon.js";
import { DATA_STORE } from "../data/DataStore.js";

const DEFAULT_WEAPON_TYPES = [
    { key: 'sword', name: 'Sword', baseDamage: 100 },
    { key: 'axe', name: 'Axe', baseDamage: 110 },
    { key: 'spear', name: 'Spear', baseDamage: 90 },
    { key: 'staff', name: 'Staff', baseDamage: 80 },
    { key: 'dagger', name: 'Dagger', baseDamage: 70 }
];

const ELEMENT_TYPES = ['heat', 'cold', 'energy', 'poison', 'acid'];

/**
 * @param {{ level?: number, elementalChanceMultiplier?: number, rand?: () => number, weaponType?: string }} opts
 */
export function createWeapon({ level, elementalChanceMultiplier = 1, rand, weaponType } = {}) {
    const rng = typeof rand === 'function' ? rand : Math.random;
    const weaponDefs = DATA_STORE.getWeaponDefs();
    const WEAPON_TYPES = weaponDefs.length ? weaponDefs : DEFAULT_WEAPON_TYPES;
    const pick = weaponType
        ? WEAPON_TYPES.find((entry) => entry.key === weaponType) || WEAPON_TYPES[0]
        : WEAPON_TYPES[Math.floor(rng() * WEAPON_TYPES.length)];
    const safeLevel = Math.max(1, Math.floor(typeof level === 'number' ? level : 1));
    const scaled = pick.baseDamage * 0.75 * safeLevel;
    const variance = 0.8 + rng() * 0.4;
    const finalDamage = Math.round(scaled * variance);

    const baseChance = (1 + safeLevel) / 100;
    const staffBonus = pick.key === 'staff' ? 3 : 1;
    const chance = baseChance * staffBonus * elementalChanceMultiplier;
    let elementalType = null;
    let elementalDamage = 0;
    const forceElemental = pick.key === 'wand';
    if (forceElemental || rng() < chance) {
        elementalType = ELEMENT_TYPES[Math.floor(rng() * ELEMENT_TYPES.length)];
        const elemVariance = 0.8 + rng() * 0.4;
        if (forceElemental) {
            elementalDamage = Math.round(pick.baseDamage * safeLevel * elemVariance);
        } else {
            const min = safeLevel * 50;
            const max = safeLevel * 100;
            const baseElem = Math.floor(rng() * (max - min + 1)) + min;
            elementalDamage = Math.round(baseElem * elemVariance);
        }
    }

    const elementalLabels = {
        heat: 'Heat',
        cold: 'Cold',
        energy: 'Energy',
        poison: 'Poison',
        acid: 'Acid'
    };
    const name = forceElemental && elementalType
        ? `${elementalLabels[elementalType] || 'Elemental'} Wand (Lv ${safeLevel})`
        : `${pick.name} (Lv ${safeLevel})`;

    return new Weapon({
        name,
        weaponType: pick.key,
        level: safeLevel,
        baseDamage: pick.baseDamage,
        damage: forceElemental ? 0 : finalDamage,
        elementalType,
        elementalDamage,
        stats: {},
        desc: `${pick.name} forged for level ${safeLevel}.`
    });
}
