export class Enemy {
    constructor({ type = 'skeleton', template } = {}) {
        this.type = type;
        this.name = 'Skeleton';
        this.race = 'skeleton';
        this.level = 1;
        this.professions = [];
        this.isHostile = true;
        this.isDefeated = false;
        this.spawn = { x: 0, y: 0 };
        this.canFly = false;
        this.ignoreTerrain = false;
        this.isUndead = false;
        this.hasWeapon = false;
        this.weaponDamage = null;
        this.haste = 3;
        this.attack = 0;
        this.dodgeSkill = 0;

        this.maxHp = 100;
        this.hp = 100;
        this.visionDistance = 220;
        this.speed = 120;
        this.leashDistance = 300;
        this.damage = {
            physical: 8,
            heat: 0,
            cold: 0,
            energy: 0,
            poison: 0,
            acid: 0
        };
        this.resist = {
            heat: 0,
            cold: 0,
            energy: 0,
            poison: 0,
            acid: 0,
            magic: 0
        };

        if (template) {
            this.applyTemplate(template);
            return;
        }

        if (type === 'spider') {
            this.name = 'Giant Spider';
            this.maxHp = 120;
            this.hp = 120;
            this.speed = 100;
            this.visionDistance = 260;
            this.haste = 4;
            this.damage.physical = 8;
            this.damage.poison = 6;
            this.resist.poison = 10;
        } else if (type === 'scorpion') {
            this.name = 'Giant Scorpion';
            this.maxHp = 140;
            this.hp = 140;
            this.speed = 140;
            this.visionDistance = 260;
            this.haste = 4;
            this.damage.physical = 7;
            this.damage.poison = 14;
            this.resist.poison = 15;
        } else if (type === 'bat') {
            this.name = 'Giant Bat';
            this.maxHp = 80;
            this.hp = 80;
            this.speed = 150;
            this.visionDistance = 240;
            this.haste = 3;
            this.damage.physical = 5;
            this.canFly = true;
            this.ignoreTerrain = true;
        } else if (type === 'skeleton') {
            this.name = 'Skeleton';
            this.maxHp = 100;
            this.hp = 100;
            this.speed = 110;
            this.visionDistance = 220;
            this.haste = 3;
            this.damage.physical = 10;
            this.resist.cold = 5;
            this.isUndead = true;
        } else if (type === 'goblin') {
            this.name = 'Goblin';
            this.maxHp = 140;
            this.hp = 140;
            this.speed = 120;
            this.visionDistance = 230;
            this.haste = 3.5;
            this.damage.physical = 6;
        } else if (type === 'croc') {
            this.name = 'Swamp Croc';
            this.maxHp = 160;
            this.hp = 160;
            this.speed = 120;
            this.visionDistance = 240;
            this.haste = 2.5;
            this.damage.physical = 18;
        } else if (type === 'acidLizard') {
            this.name = 'Acid Spitter';
            this.maxHp = 110;
            this.hp = 110;
            this.speed = 130;
            this.visionDistance = 240;
            this.haste = 3;
            this.damage.physical = 6;
            this.damage.acid = 10;
        } else if (type === 'turtle') {
            this.name = 'Giant Turtle';
            this.maxHp = 220;
            this.hp = 220;
            this.speed = 60;
            this.visionDistance = 200;
            this.haste = 6;
            this.damage.physical = 8;
        }
    }

    applyTemplate(template) {
        this.name = template.name || this.name;
        if (typeof template.race === 'string') this.race = template.race;
        if (Array.isArray(template.professions)) this.professions = template.professions.slice(0, 3);
        if (typeof template.level === 'number') this.level = template.level;
        if (typeof template.maxHp === 'number') this.maxHp = template.maxHp;
        if (typeof template.hp === 'number') this.hp = template.hp;
        if (typeof template.visionDistance === 'number') this.visionDistance = template.visionDistance;
        if (typeof template.speed === 'number') this.speed = template.speed;
        if (typeof template.leashDistance === 'number') this.leashDistance = template.leashDistance;
        if (typeof template.canFly === 'boolean') this.canFly = template.canFly;
        if (typeof template.ignoreTerrain === 'boolean') this.ignoreTerrain = template.ignoreTerrain;
        if (typeof template.isUndead === 'boolean') this.isUndead = template.isUndead;
        if (typeof template.isHostile === 'boolean') this.isHostile = template.isHostile;
        if (typeof template.haste === 'number') this.haste = template.haste;
        if (template.damage && typeof template.damage === 'object') {
            this.damage = { ...this.damage, ...template.damage };
        }
        if (template.resist && typeof template.resist === 'object') {
            this.resist = { ...this.resist, ...template.resist };
        }
    }
}
