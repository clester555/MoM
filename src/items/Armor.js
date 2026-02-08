import { Item } from "./Item.js";

export class Armor extends Item {
    /**
     * @param {Object=} config
     * @param {string=} config.name
     * @param {string=} config.slot
     * @param {string[]=} config.allowedSlots
     * @param {string=} config.desc
     * @param {Record<string, number>=} config.stats
     * @param {string=} config.material
     * @param {number=} config.baseDefense
     * @param {number=} config.defense
     * @param {number=} config.level
     */
    constructor(config = {}) {
        const { name, slot = 'body', allowedSlots, desc, stats, material, baseDefense, defense, level } = config;
        super({ name, slot, allowedSlots, desc, stats, level });
        this.type = 'armor';
        this.material = material || null;
        this.baseDefense = typeof baseDefense === 'number' ? baseDefense : 0;
        this.defense = typeof defense === 'number' ? defense : (stats?.defense || 0);
    }
}
