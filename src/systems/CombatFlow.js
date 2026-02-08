import { computeCritCap, computeDodgeCap } from "./StatsSystem.js";

export class CombatFlow {
    constructor({
        combatSystem,
        combatWindow,
        lootSystem,
        enemyAttackEvent,
        getEnemy,
        getPlayer,
        setInCombat,
        isInCombat,
        weaponDamage,
        updateHud,
        showCombatWindow,
        openLootWindow,
        scheduleEnemyRespawn,
        onEnemyDefeated,
        onMessage,
        onGameOver,
        onWrongTranslation
    }) {
        this.combatSystem = combatSystem;
        this.combatWindow = combatWindow;
        this.lootSystem = lootSystem;
        this.enemyAttackEvent = enemyAttackEvent;
        this.getEnemy = getEnemy;
        this.getPlayer = getPlayer;
        this.setInCombat = setInCombat;
        this.isInCombat = isInCombat;
        this.weaponDamage = weaponDamage;
        this.updateHud = updateHud;
        this.showCombatWindow = showCombatWindow;
        this.openLootWindow = openLootWindow;
        this.scheduleEnemyRespawn = scheduleEnemyRespawn;
        this.onEnemyDefeated = onEnemyDefeated || (() => {});
        this.onMessage = onMessage || (() => {});
        this.onGameOver = onGameOver || (() => {});
        this.onWrongTranslation = onWrongTranslation || (() => {});
    }

    handleChoiceIndex(index) {
        if (!this.isInCombat() || !this.combatWindow.container.visible) {
            return;
        }
        const text = this.combatSystem.combatWindow.getChoiceText(index);
        if (text) {
            this.handleChoice(text);
        }
    }

    handleChoice(choiceText) {
        if (!this.isInCombat()) {
            return;
        }
        const enemy = this.getEnemy();
        if (!enemy) {
            return;
        }
        const isCorrect = this.combatSystem.isCorrect(choiceText);
        this.combatSystem.recordResult(isCorrect);
        if (isCorrect) {
            const player = this.getPlayer();
            if (this.tryDodge(enemy, player, false)) {
                const name = this.getDisplayName(enemy);
                this.onMessage(`${name} dodged the attack!`, '#93c5fd');
                this.combatSystem.nextPrompt();
                this.updateHud();
                return;
            }
            const weapon = this.weaponDamage();
            const damage = this.calculateAttackDamage({
                attacker: player,
                defender: enemy,
                baseDamage: weapon.physical,
                elementalType: weapon.elementalType,
                elementalDamage: weapon.elementalDamage
            });
            enemy.hp = Math.max(0, enemy.hp - damage.total);
            const name = this.getDisplayName(enemy);
            if (damage.physical > 0) {
                this.onMessage(`${name} is hit for ${damage.physical} damage.`, '#9ef01a');
            }
            if (damage.elemental && damage.elemental > 0 && damage.elementalType) {
                const verb = this.getElementalVerb(damage.elementalType);
                this.onMessage(`${name} is ${verb} for ${damage.elemental} damage.`, '#e2e8f0');
            }
            if (enemy.hp <= 0) {
                this.onVictory();
                return;
            }
            this.combatSystem.nextPrompt();
        } else {
            this.onMessage('Incorrect! Enemy gets an extra attack.', '#ffb3c1');
            const correction = this.combatSystem?.getCorrectionText?.();
            if (correction?.answer) {
                this.onMessage(`Correct translation: ${correction.answer}`, '#94a3b8');
            }
            this.onWrongTranslation();
            this.enemyAttack(true);
            this.combatSystem.nextPrompt();
        }

        this.updateHud();
    }

    startCombat() {
        this.setInCombat(true);
        if (this.enemyAttackEvent) {
            const enemy = this.getEnemy ? this.getEnemy() : null;
            const haste = typeof enemy?.haste === 'number' ? enemy.haste : 3;
            this.enemyAttackEvent.delay = Math.max(500, haste * 1000);
            this.enemyAttackEvent.elapsed = 0;
            this.enemyAttackEvent.paused = false;
        }
        if (this.lootSystem) {
            this.lootSystem.closeLoot();
        }
        if (this.combatWindow?.setMode) {
            this.combatWindow.setMode('choices');
        }
        this.showCombatWindow();
        this.combatSystem.startRound();
    }

    onVictory() {
        const enemy = this.getEnemy();
        this.setInCombat(false);
        this.enemyAttackEvent.paused = true;
        enemy.hp = 0;
        enemy.isDefeated = true;
        this.onEnemyDefeated();
        this.combatWindow.setVisible(false);
        this.onMessage('Enemy defeated!');
        this.scheduleEnemyRespawn();
    }

    enemyAttack(isExtra = false) {
        const player = this.getPlayer();
        const enemy = this.getEnemy();
        if (player.hp <= 0 || !this.isInCombat()) {
            return;
        }

        if (!enemy) {
            return;
        }

        if (this.tryDodge(player, enemy, true)) {
            this.onMessage(`${player.getProfessionTitle ? player.getProfessionTitle() : 'You'} dodged the attack!`, '#93c5fd');
            this.updateHud();
            return;
        }

        const enemyAttack = this.calculateAttackDamage({
            attacker: enemy,
            defender: player,
            baseDamage: enemy.weaponDamage || enemy.unarmedDamage || enemy.attack || 0,
            elementalType: enemy.weaponElementalType,
            elementalDamage: enemy.weaponElementalDamage || 0
        });
        player.hp = Math.max(0, player.hp - enemyAttack.total);
        if (enemyAttack.physical > 0) {
            this.onMessage(`You are hit for ${enemyAttack.physical} damage.`, '#ef4444');
        }
        if (enemyAttack.elemental && enemyAttack.elemental > 0 && enemyAttack.elementalType) {
            const verb = this.getElementalVerb(enemyAttack.elementalType);
            this.onMessage(`You are ${verb} for ${enemyAttack.elemental} damage.`, '#e2e8f0');
        }

        if (player.hp <= 0) {
            this.gameOver();
        }

        this.updateHud();
    }

    tryDodge(defender, attacker, canImprove = false) {
        const baseSkill = typeof defender?.dodgeSkill === 'number' ? defender.dodgeSkill : 0;
        const bonusPct = typeof defender?.dodgeChancePct === 'number' ? defender.dodgeChancePct : 0;
        const chance = Phaser.Math.Clamp(baseSkill / 5000 + bonusPct / 100, 0, 1);
        if (Math.random() >= chance) {
            return false;
        }
        if (canImprove && defender) {
            const cap = computeDodgeCap(defender.race, defender.professions);
            if (baseSkill < cap) {
                let improved = Phaser.Math.Between(1, 10) === 1;
                const professions = Array.isArray(defender.professions) ? defender.professions : [];
                const warriorCount = professions.filter((p) => p === 'Warrior').length;
                const rangerCount = professions.filter((p) => p === 'Ranger').length;
                const assassinCount = professions.filter((p) => p === 'Assassin').length;
                const thiefCount = professions.filter((p) => p === 'Thief').length;
                for (let i = 0; i < warriorCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 8) === 1;
                }
                for (let i = 0; i < rangerCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 6) === 1;
                }
                for (let i = 0; i < assassinCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 4) === 1;
                }
                for (let i = 0; i < thiefCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 3) === 1;
                }
                if (improved) {
                    defender.dodgeSkill = Math.min(cap, baseSkill + 1);
                    this.onMessage(`Dodge skill increased to ${defender.dodgeSkill}.`, '#fef08a');
                }
            }
        }
        return true;
    }

    applyCritDamage(physicalDamage, attacker, canImprove = false) {
        const baseSkill = typeof attacker?.critSkill === 'number' ? attacker.critSkill : 0;
        const bonusPct = typeof attacker?.critChancePct === 'number' ? attacker.critChancePct : 0;
        const chance = Phaser.Math.Clamp(baseSkill / 5000 + bonusPct / 100, 0, 1);
        if (Math.random() >= chance) {
            return { damage: physicalDamage, isCrit: false };
        }
        const critBonusPct = typeof attacker?.critDamagePct === 'number' ? attacker.critDamagePct : 0;
        const multiplier = Phaser.Math.FloatBetween(3, 4) * (1 + critBonusPct / 100);
        if (canImprove && attacker) {
            const cap = computeCritCap(attacker.race, attacker.professions);
            if (baseSkill < cap) {
                let improved = Phaser.Math.Between(1, 10) === 1;
                const professions = Array.isArray(attacker.professions) ? attacker.professions : [];
                const warriorCount = professions.filter((p) => p === 'Warrior').length;
                const rangerCount = professions.filter((p) => p === 'Ranger').length;
                const assassinCount = professions.filter((p) => p === 'Assassin').length;
                const thiefCount = professions.filter((p) => p === 'Thief').length;
                for (let i = 0; i < warriorCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 8) === 1;
                }
                for (let i = 0; i < rangerCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 6) === 1;
                }
                for (let i = 0; i < assassinCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 3) === 1;
                }
                for (let i = 0; i < thiefCount; i += 1) {
                    improved = improved || Phaser.Math.Between(1, 4) === 1;
                }
                if (improved) {
                    attacker.critSkill = Math.min(cap, baseSkill + 1);
                    this.onMessage(`Crit skill increased to ${attacker.critSkill}.`, '#fef08a');
                }
            }
        }
        return { damage: physicalDamage * multiplier, isCrit: true };
    }

    applyDamageVariance(base) {
        const factor = Phaser.Math.FloatBetween(0.8, 1.2);
        return Math.max(0, Math.round(base * factor));
    }

    calculateAttackDamage({ attacker, defender, baseDamage, elementalType, elementalDamage }) {
        const attackValue = attacker?.attack || 0;
        const defenseValue = defender?.defense || 0;
        const physicalBase = this.calculatePhysicalDamage(attackValue, defenseValue, baseDamage);
        const critResult = this.applyCritDamage(physicalBase, attacker, attacker === (this.getPlayer ? this.getPlayer() : null));
        const physical = this.applyDamageVariance(critResult.damage);
        const elementalResult = this.calculateElementalDamage(defender, elementalType, elementalDamage);
        return {
            total: Math.max(0, Math.round(physical + elementalResult.amount)),
            physical,
            elemental: elementalResult.amount,
            elementalType,
            elementalResisted: elementalResult.resisted
        };
    }

    calculatePhysicalDamage(attack, defense, baseDamage) {
        const denom = Math.max(1, (attack || 0) + (defense || 0));
        return (attack || 0) / denom * Math.max(0, baseDamage || 0);
    }

    calculateElementalDamage(defender, elementalType, elementalDamage) {
        if (!elementalType || !elementalDamage) {
            return { amount: 0, resisted: false };
        }
        const elementResist = defender?.resist?.[elementalType] || 0;
        const reduction = Phaser.Math.Clamp((elementResist / 1000) * 0.9, 0, 0.9);
        const variance = Phaser.Math.FloatBetween(0.8, 1.2);
        const base = elementalDamage * variance * (1 - reduction);
        return { amount: Math.max(0, Math.round(base)), resisted: false };
    }

    getDisplayName(enemy) {
        const raw = enemy?.name || 'Enemy';
        return raw.replace(/\s*\(\d+\)\s*$/, '');
    }

    getElementalVerb(elementalType) {
        switch (elementalType) {
            case 'heat':
                return 'burned';
            case 'cold':
                return 'frozen';
            case 'energy':
                return 'shocked';
            case 'poison':
                return 'poisoned';
            case 'acid':
                return 'corroded';
            default:
                return 'hit';
        }
    }

    getClericUndeadMultiplier(enemy) {
        if (!enemy?.isUndead) {
            return 1;
        }
        const player = this.getPlayer ? this.getPlayer() : null;
        const professions = Array.isArray(player?.professions) ? player.professions : [];
        const clericCount = professions.filter((p) => p === 'Cleric').length;
        return 1 + clericCount * 0.5;
    }

    gameOver() {
        this.onMessage('You were defeated. Refresh to try again.', '#ff6b6b');
        this.enemyAttackEvent.paused = true;
        this.setInCombat(false);
        this.combatWindow.setVisible(false);
        this.onGameOver();
    }
}
