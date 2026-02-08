import { Item } from "./Item.js";

export class Weapon extends Item {
    /**
     * @param {Object=} config
     * @param {string=} config.name
     * @param {string=} config.slot
     * @param {string[]=} config.allowedSlots
     * @param {string=} config.desc
     * @param {Record<string, number>=} config.stats
     * @param {string=} config.weaponType
     * @param {number=} config.level
     * @param {number=} config.baseDamage
     * @param {number=} config.damage
     * @param {string=} config.elementalType
     * @param {number=} config.elementalDamage
     */
    constructor(config = {}) {
        const {
            name,
            slot = 'right hand',
            allowedSlots,
            desc,
            stats,
            weaponType,
            level,
            baseDamage,
            damage,
            elementalType,
            elementalDamage
        } = config;
        super({
            name,
            slot,
            allowedSlots: allowedSlots || ['left hand', 'right hand'],
            desc,
            stats,
            level
        });
        this.type = 'weapon';
        this.weaponType = weaponType || 'sword';
        this.baseDamage = typeof baseDamage === 'number' ? baseDamage : 0;
        this.damage = typeof damage === 'number' ? damage : this.baseDamage;
        this.elementalType = elementalType || null;
        this.elementalDamage = typeof elementalDamage === 'number' ? elementalDamage : 0;
    }
}
