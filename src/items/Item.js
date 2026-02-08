/**
 * @typedef {Object} ItemConfig
 * @property {string=} name
 * @property {string=} slot
 * @property {string[]=} allowedSlots
 * @property {string=} desc
 * @property {Record<string, number>=} stats
 * @property {string=} itemType
 * @property {number=} level
 * @property {number=} goldAmount
 * @property {number=} healAmount
 */
export class Item {
    /**
     * @param {ItemConfig=} config
     */
    constructor(config = {}) {
        const { name, slot, allowedSlots, desc, stats, itemType, level, healAmount, goldAmount } = config;
        this.name = name || 'Item';
        this.slot = slot || null;
        this.allowedSlots = Array.isArray(allowedSlots)
            ? allowedSlots
            : slot
                ? [slot]
                : [];
        this.desc = desc || '';
        this.stats = stats || {};
        this.itemType = itemType || null;
        this.level = typeof level === 'number' ? level : null;
        this.healAmount = typeof healAmount === 'number' ? healAmount : null;
        this.goldAmount = typeof goldAmount === 'number' ? goldAmount : null;
    }
}
