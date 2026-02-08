import { Item } from "../items/Item.js";
import { Weapon } from "../items/Weapon.js";
import { Armor } from "../items/Armor.js";
import { computeBaseStats, computeCritCap, computeDodgeCap } from "./StatsSystem.js";

export class InventorySystem {
    constructor({ inventorySize, inventoryWindow, formatStats, onCursorChange, player, onReadItem, onUpdate }) {
        this.inventorySize = inventorySize;
        this.inventory = Array(inventorySize).fill(null);
        this.selectedIndex = null;
        this.cursorItem = null;
        this.hoveredIndex = null;
        this.hoveredEquipSlot = null;
        this.equipped = {
            head: null,
            body: null,
            feet: null,
            'left hand': null,
            'right hand': null,
            'left ring': null,
            'right ring': null,
            neck: null,
            gloves: null,
            belt: null
        };

        this.inventoryWindow = inventoryWindow;
        this.onReadItem = onReadItem || (() => false);
        this.formatStats = formatStats || ((stats) => '');
        this.onCursorChange = onCursorChange || (() => {});
        this.onUpdate = onUpdate || (() => {});
        this.playerRef = player || null;

        this.inventoryWindow.setCallbacks({
            onSlotClick: (index) => this.handleSlotClick(index),
            onSlotHover: (index) => this.handleSlotHover(index)
        });
        this.inventoryWindow.setEquipCallbacks({
            onEquipClick: (slotKey) => this.handleEquipClick(slotKey),
            onEquipHover: (slotKey) => this.handleEquipHover(slotKey)
        });
        this.inventoryWindow.setContextCallbacks({
            onSlotRightClick: (index) => this.openItemInfoFromInventory(index),
            onEquipRightClick: (slotKey) => this.openItemInfoFromEquip(slotKey)
        });
        this.inventoryWindow.setReadCallback(() => this.handleReadClick());
    }

    handleSlotClick(index) {
        const item = this.inventory[index] || null;
        if (this.cursorItem) {
            if (this.tryCombineScrolls(this.cursorItem, item, (upgraded) => {
                this.inventory[index] = upgraded;
            })) {
                this.cursorItem = null;
                this.selectedIndex = index;
                this.updateCursorDisplay();
                this.updateUI();
                return;
            }
            if (item) {
                this.inventory[index] = this.cursorItem;
                this.cursorItem = item;
            } else {
                this.inventory[index] = this.cursorItem;
                this.cursorItem = null;
            }
        } else if (item) {
            this.cursorItem = item;
            this.inventory[index] = null;
        }
        this.selectedIndex = index;
        this.updateCursorDisplay();
        this.updateUI();
    }

    tryCombineScrolls(cursorItem, slotItem, onUpgrade) {
        if (!cursorItem || !slotItem) {
            return false;
        }
        if (cursorItem.itemType !== 'scroll' || slotItem.itemType !== 'scroll') {
            return false;
        }
        const cursorSpell = this.extractScrollSpellName(cursorItem.name);
        const slotSpell = this.extractScrollSpellName(slotItem.name);
        if (!cursorSpell || !slotSpell || cursorSpell !== slotSpell) {
            return false;
        }
        const cursorLevel = typeof cursorItem.level === 'number' ? cursorItem.level : 0;
        const slotLevel = typeof slotItem.level === 'number' ? slotItem.level : 0;
        if (cursorLevel !== slotLevel) {
            return false;
        }
        const newLevel = slotLevel + 1;
        slotItem.level = newLevel;
        slotItem.name = `${slotSpell} Scroll (Lv ${newLevel})`;
        onUpgrade(slotItem);
        return true;
    }

    extractScrollSpellName(name) {
        if (!name) {
            return null;
        }
        const match = name.match(/^(.*) Scroll/);
        return match ? match[1].trim() : null;
    }

    handleSlotHover(index) {
        this.hoveredIndex = index;
        this.updateUI();
    }

    handleEquipClick(slotKey) {
        if (!slotKey) {
            return;
        }
        const equippedItem = this.equipped[slotKey];
        if (this.cursorItem) {
            if (this.canEquip(this.cursorItem, slotKey)) {
                this.equipped[slotKey] = this.cursorItem;
                this.cursorItem = equippedItem || null;
            }
        } else if (equippedItem) {
            this.cursorItem = equippedItem;
            this.equipped[slotKey] = null;
        }
        this.updateCursorDisplay();
        this.updateUI();
    }

    handleEquipHover(slotKey) {
        this.hoveredEquipSlot = slotKey;
        this.updateUI();
    }

    openItemInfoFromInventory(index) {
        const item = this.inventory[index];
        this.openItemInfo(item);
    }

    openItemInfoFromEquip(slotKey) {
        const item = slotKey ? this.equipped[slotKey] : null;
        this.openItemInfo(item);
    }

    openItemInfo(item) {
        if (!this.inventoryWindow) {
            return;
        }
        if (this.inventoryWindow.setTab) {
            this.inventoryWindow.setTab('inventory');
        }
        if (this.inventoryWindow.setVisible) {
            this.inventoryWindow.setVisible(true);
        }
        this.inventoryWindow.setItemInfo(item, (stats) => this.formatStats(stats));
    }

    updateCursorDisplay() {
        this.onCursorChange(this.cursorItem);
    }

    destroyCursorItem() {
        if (!this.cursorItem) {
            return;
        }
        this.cursorItem = null;
        this.updateCursorDisplay();
        this.updateUI();
    }

    handleReadClick() {
        if (!this.cursorItem) {
            return;
        }
        const consumed = this.onReadItem(this.cursorItem);
        if (consumed) {
            this.cursorItem = null;
            this.updateCursorDisplay();
            this.updateUI();
        }
    }

    setPlayer(player) {
        this.playerRef = player;
    }

    updateUI(player, now) {
        const basePlayer = player || this.playerRef;
        const effective = basePlayer ? this.getPlayerEffectiveStats(basePlayer) : basePlayer;
        const skills = this.getSkillsSnapshot(basePlayer);
        this.inventoryWindow.update({
            player: effective || player,
            inventory: this.inventory,
            selectedIndex: this.selectedIndex,
            hoveredIndex: this.hoveredIndex,
            hoveredEquipSlot: this.hoveredEquipSlot,
            cursorItem: this.cursorItem,
            equipped: this.equipped,
            formatStats: (stats) => this.formatStats(stats),
            skills
        });
        this.onUpdate();
    }

    getSkillsSnapshot(player) {
        if (!player) {
            return [];
        }
        const dodgeCap = computeDodgeCap(player.race, player.professions);
        const critCap = computeCritCap(player.race, player.professions);
        const gatherCap = 1000;
        const miningCap = 1000;
        const professions = Array.isArray(player.professions) ? player.professions : [];
        const mageCount = professions.filter((p) => p === 'Mage').length;
        const clericCount = professions.filter((p) => p === 'Cleric').length;
        const tierFor = (count) => (count >= 3 ? 3 : count >= 2 ? 2 : count >= 1 ? 1 : 0);
        const tier = Math.max(tierFor(mageCount), tierFor(clericCount));
        const castingCap = tier === 3 ? 1200 : tier === 2 ? 1100 : 1000;
        const showCasting = tier > 0;
        const castingSkill = typeof player.castingSkill === 'number' ? player.castingSkill : 0;
        return [
            { name: 'Gathering', value: typeof player.gatheringSkill === 'number' ? player.gatheringSkill : 0, cap: gatherCap },
            { name: 'Mining', value: typeof player.miningSkill === 'number' ? player.miningSkill : 0, cap: miningCap },
            { name: 'Dodge', value: typeof player.dodgeSkill === 'number' ? player.dodgeSkill : 0, cap: dodgeCap },
            { name: 'Crit', value: typeof player.critSkill === 'number' ? player.critSkill : 0, cap: critCap },
            ...(showCasting ? [{ name: 'Casting', value: castingSkill, cap: castingCap }] : [])
        ];
    }

    addItemToInventory(item) {
        if (item?.itemType === 'gold' && typeof item.goldAmount === 'number') {
            this.addGold(item.goldAmount);
            return true;
        }
        const emptyIndex = this.inventory.findIndex((slot) => !slot);
        if (emptyIndex === -1) {
            return false;
        }
        this.inventory[emptyIndex] = item;
        return true;
    }

    hasSpace(count) {
        const empty = this.inventory.filter((slot) => !slot).length;
        return empty >= count;
    }

    addItemsBulk(items) {
        const emptyIndices = [];
        for (let i = 0; i < this.inventory.length; i += 1) {
            if (!this.inventory[i]) {
                emptyIndices.push(i);
            }
        }

        const remaining = [];
        let cursor = 0;
        items.forEach((item) => {
            if (item?.itemType === 'gold' && typeof item.goldAmount === 'number') {
                this.addGold(item.goldAmount);
                return;
            }
            if (cursor < emptyIndices.length) {
                this.inventory[emptyIndices[cursor]] = item;
                cursor += 1;
            } else {
                remaining.push(item);
            }
        });

        return remaining;
    }

    addGold(amount) {
        if (!this.playerRef || typeof amount !== 'number') {
            return;
        }
        this.playerRef.gold = (this.playerRef.gold || 0) + amount;
        this.updateUI();
    }

    getEquippedStatTotals() {
        const totals = {};
        const equippedValues = Object.keys(this.equipped).map((key) => this.equipped[key]);
        const pctToFlat = {
            fireResist: 'heatResist',
            fireResistPct: 'heatResist',
            heatResistPct: 'heatResist',
            coldResistPct: 'coldResist',
            energyResistPct: 'energyResist',
            poisonResistPct: 'poisonResist',
            acidResistPct: 'acidResist'
        };
        equippedValues.forEach((item) => {
            if (!item || !item.stats) {
                return;
            }
            Object.keys(item.stats).forEach((key) => {
                const value = item.stats[key];
                if (typeof value === 'number') {
                    const mappedKey = pctToFlat[key] || key;
                    totals[mappedKey] = (totals[mappedKey] || 0) + value;
                }
            });
        });
        return totals;
    }

    getPlayerEffectiveStats(player) {
        const bonus = this.getEquippedStatTotals();
        const derived = computeBaseStats({
            raceKey: player.race,
            professions: player.professions,
            level: player.level
        });
        /** @type {{ physical: number, heat: number, cold: number, energy: number, poison: number, acid: number }} */
        const baseDamage = player.damage || { physical: 0, heat: 0, cold: 0, energy: 0, poison: 0, acid: 0 };
        if (typeof baseDamage.heat !== 'number' && typeof baseDamage.fire === 'number') {
            baseDamage.heat = baseDamage.fire;
        }
        /** @type {{ heat: number, cold: number, energy: number, poison: number, acid: number, magic: number }} */
        const baseResist = derived.resist || { heat: 0, cold: 0, energy: 0, poison: 0, acid: 0, magic: 0 };
        const attackPct = bonus.attackPct || 0;
        const defensePct = bonus.defensePct || 0;
        const speedPct = bonus.speedPct || 0;
        const hpVariancePct = typeof player.baseHpVariancePct === 'number' ? player.baseHpVariancePct : 0;
        const hpVarianceMult = 1 + Phaser.Math.Clamp(hpVariancePct, -0.2, 0.2);
        const maxHpBase = Math.round(derived.maxHp * hpVarianceMult) + (bonus.hp || 0);
        const maxHpMultiplier = 1 + (bonus.hpPct || 0) / 100;
        const maxHp = Math.round(maxHpBase * maxHpMultiplier);
        const hp = Math.min(player.hp, maxHp);

        const attackBase = (derived.attack || 0) + (bonus.attack || 0);
        const defenseBase = (derived.defense || 0) + (bonus.defense || 0);
        const speedBase = derived.speed + (bonus.speed || 0);
        const attack = Math.round(attackBase * (1 + attackPct / 100));
        const defense = Math.round(defenseBase * (1 + defensePct / 100));
        const speed = Math.round(speedBase * (1 + speedPct / 100));

        return {
            hp,
            maxHp,
            attack,
            defense,
            gold: player.gold,
            speed,
            regen: player.regen + (bonus.regen || 0),
            displayDamage: this.getEquippedWeapon()?.damage ?? derived.unarmedDamage ?? (derived.attack || 0),
            dodgeChancePct: bonus.dodgeChancePct || 0,
            critChancePct: bonus.critChancePct || 0,
            critDamagePct: bonus.critDamagePct || 0,
            damage: {
                physical: (baseDamage.physical || 0) + (bonus.physicalDamage || 0),
                heat: (baseDamage.heat || 0) + (bonus.heatDamage || bonus.fireDamage || 0),
                cold: (baseDamage.cold || 0) + (bonus.coldDamage || 0),
                energy: (baseDamage.energy || 0) + (bonus.energyDamage || 0),
                poison: (baseDamage.poison || 0) + (bonus.poisonDamage || 0),
                acid: (baseDamage.acid || 0) + (bonus.acidDamage || 0)
            },
            resist: {
                magic: (baseResist.magic || 0) + (bonus.magicResist || 0),
                heat: (baseResist.heat || 0) + (bonus.heatResist || bonus.fireResist || 0),
                cold: (baseResist.cold || 0) + (bonus.coldResist || 0),
                energy: (baseResist.energy || 0) + (bonus.energyResist || 0),
                poison: (baseResist.poison || 0) + (bonus.poisonResist || 0),
                acid: (baseResist.acid || 0) + (bonus.acidResist || 0)
            }
        };
    }

    canEquip(item, slotKey) {
        if (!item) {
            return false;
        }
        const allowed = Array.isArray(item.allowedSlots) && item.allowedSlots.length > 0
            ? item.allowedSlots
            : item.slot
                ? [item.slot]
                : [];
        return allowed.indexOf(slotKey) !== -1;
    }

    getCursorItem() {
        return this.cursorItem;
    }

    getEquippedWeapon() {
        const right = this.equipped?.['right hand'];
        const left = this.equipped?.['left hand'];
        if (right && right.type === 'weapon') {
            return right;
        }
        if (left && left.type === 'weapon') {
            return left;
        }
        return null;
    }

    serializeState() {
        return {
            inventory: this.inventory.map((item) => this.serializeItem(item)),
            equipped: Object.keys(this.equipped).reduce((acc, key) => {
                acc[key] = this.serializeItem(this.equipped[key]);
                return acc;
            }, {})
        };
    }

    loadState(state) {
        if (!state) {
            return;
        }
        if (Array.isArray(state.inventory)) {
            this.inventory = state.inventory.map((entry) => this.deserializeItem(entry));
        }
        if (state.equipped && typeof state.equipped === 'object') {
            Object.keys(this.equipped).forEach((key) => {
                this.equipped[key] = this.deserializeItem(state.equipped[key]);
            });
        }
        this.cursorItem = null;
        this.selectedIndex = null;
        this.hoveredIndex = null;
        this.hoveredEquipSlot = null;
        this.updateCursorDisplay();
        this.updateUI();
    }

    serializeItem(item) {
        if (!item) {
            return null;
        }
        const stats = item.stats ? { ...item.stats } : undefined;
        return {
            classType: item.type || 'item',
            name: item.name,
            slot: item.slot,
            allowedSlots: item.allowedSlots ? [...item.allowedSlots] : undefined,
            desc: item.desc,
            stats,
            itemType: item.itemType,
            level: typeof item.level === 'number' ? item.level : undefined,
            healAmount: typeof item.healAmount === 'number' ? item.healAmount : undefined,
            goldAmount: typeof item.goldAmount === 'number' ? item.goldAmount : undefined,
            weaponType: item.weaponType,
            baseDamage: typeof item.baseDamage === 'number' ? item.baseDamage : undefined,
            damage: typeof item.damage === 'number' ? item.damage : undefined,
            elementalType: item.elementalType || undefined,
            elementalDamage: typeof item.elementalDamage === 'number' ? item.elementalDamage : undefined,
            material: item.material || undefined,
            baseDefense: typeof item.baseDefense === 'number' ? item.baseDefense : undefined,
            defense: typeof item.defense === 'number' ? item.defense : undefined
        };
    }

    deserializeItem(data) {
        if (!data) {
            return null;
        }
        const config = {
            name: data.name,
            slot: data.slot,
            allowedSlots: data.allowedSlots,
            desc: data.desc,
            stats: data.stats,
            itemType: data.itemType,
            level: data.level,
            healAmount: data.healAmount,
            goldAmount: data.goldAmount,
            weaponType: data.weaponType,
            baseDamage: data.baseDamage,
            damage: data.damage,
            elementalType: data.elementalType,
            elementalDamage: data.elementalDamage,
            material: data.material,
            baseDefense: data.baseDefense,
            defense: data.defense
        };
        if (data.classType === 'weapon') {
            return new Weapon(config);
        }
        if (data.classType === 'armor') {
            return new Armor(config);
        }
        return new Item(config);
    }

    getInventory() {
        return this.inventory;
    }

    getEquipped() {
        return this.equipped;
    }
}
