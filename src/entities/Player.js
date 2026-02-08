export class Player {
    constructor() {
        this.race = 'human';
        this.level = 1;
        this.xp = 0;
        this.maxHp = 200;
        this.hp = 200;
        this.attack = 12;
        this.defense = 6;
        this.regen = 1;
        this.speed = 180;
        this.professions = [];
        this.speedBuffPct = 0;
        this.speedBuffUntil = -Infinity;
        this.regenBuffUntil = -Infinity;
        this.buffs = [];
        this.lastGatherAt = -Infinity;
        this.lastMiningAt = -Infinity;
        this.gatheringSkill = 100;
        this.miningSkill = 100;
        this.dodgeSkill = 50;
        this.critSkill = 50;
        this.castingSkill = 0;
        this.gold = 100;
        this.damage = {
            physical: 12,
            heat: 0,
            cold: 0,
            energy: 0,
            poison: 0,
            acid: 0
        };
        this.unarmedDamage = this.attack;
        this.title = 'Adventurer';
        this.displayDamage = this.attack;
        this.dodgeChancePct = 0;
        this.critChancePct = 0;
        this.critDamagePct = 0;
        this.resist = {
            heat: 0,
            cold: 0,
            energy: 0,
            poison: 0,
            acid: 0,
            magic: 0
        };
        this.baseHpVariancePct = null;
    }

    setProfessions(list) {
        const cleaned = Array.isArray(list) ? list.filter(Boolean) : [];
        this.professions = cleaned.slice(0, 3);
    }

    getProfessionTitle() {
        return getProfessionTitle(this.professions);
    }
}

export function getProfessionTitle(professions) {
    const list = Array.isArray(professions) ? professions.filter(Boolean) : [];
    if (list.length === 0) {
        return 'Adventurer';
    }
    const counts = list.reduce((acc, prof) => {
        acc[prof] = (acc[prof] || 0) + 1;
        return acc;
    }, {});
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (entries.length === 1) {
        const count = entries[0][1];
        if (count >= 3) {
            return `Grand Master ${entries[0][0]}`;
        }
        if (count === 2) {
            return `Master ${entries[0][0]}`;
        }
        return entries[0][0];
    }
    if (entries[0][1] === 2) {
        return `Master ${entries[0][0]} ${entries[1][0]}`;
    }
    return list.join(' ');
}
