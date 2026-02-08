import { SENTENCE_LIST } from "../common/sentences.js";
import { playWrongTranslationSfx } from "./AudioUtils.js";

export class SpellSystem {
    constructor({
        scene,
        inventoryWindow,
        combatWindow,
        combatSystem,
        player,
        getEnemy,
        getTargetEnemy,
        isInCombat,
        pushMessage,
        updateHud,
        updateInventoryUI,
        showCombatWindow,
        onVictory,
        getPinyinMode,
        onSpellCastStart,
        onSpellCastEnd,
        sentences,
        spellTemplates
    }) {
        this.scene = scene;
        this.inventoryWindow = inventoryWindow;
        this.combatWindow = combatWindow;
        this.combatSystem = combatSystem;
        this.player = player;
        this.getEnemy = getEnemy;
        this.getTargetEnemy = getTargetEnemy;
        this.isInCombat = isInCombat;
        this.pushMessage = pushMessage;
        this.updateHud = updateHud;
        this.updateInventoryUI = updateInventoryUI;
        this.showCombatWindow = showCombatWindow;
        this.onVictory = onVictory;
        this.getPinyinMode = getPinyinMode;
        this.onSpellCastStart = onSpellCastStart || (() => {});
        this.onSpellCastEnd = onSpellCastEnd || (() => {});

        this.sentences = Array.isArray(sentences) && sentences.length > 0 ? sentences : SENTENCE_LIST;
        this.spellTemplates = Array.isArray(spellTemplates) ? spellTemplates : [];
        this.spellCastActive = false;
        this.currentSpell = null;
        this.currentSentenceTokens = null;
        this.currentSentenceRef = null;
        this.sentencePoints = new Map();
        this.defaultSentencePoints = 100;
        this.minSentencePoints = 20;
        this.maxSentencePoints = 200;
        this.correctSentenceDelta = -1;
        this.incorrectSentenceDelta = 2;
        this.initSentencePoints(this.sentences);
        this.spellHotbarSpells = [];

        this.spellbook = [];
        this.activeRegenEvent = null;

        this.spellHotbar = null;
        this.spellHotbarSlots = [];
        this.spellHotbarLabels = [];
        this.spellHotbarKeys = [];
        this.spellHotbarCooldownLabels = [];
        this.spellHotbarCooldownEvent = null;
    }

    init() {
        if (this.inventoryWindow) {
            this.inventoryWindow.setSpells(this.spellbook);
            this.inventoryWindow.setSpellCallbacks({
                onSpellsChange: (spells) => this.updateSpellHotbar(spells)
            });
        }
        if (this.combatWindow?.setScrambleHandlers) {
            this.combatWindow.setScrambleHandlers({
                onTokenPick: (token, index) => this.handleSpellTokenPick(token, index),
                onSubmit: () => this.handleSpellSubmit(),
                onClear: () => this.handleSpellClear()
            });
        }
        this.buildSpellHotbar();
        if (this.scene?.time?.addEvent) {
            this.spellHotbarCooldownEvent = this.scene.time.addEvent({
                delay: 250,
                loop: true,
                callback: () => this.updateHotbarCooldowns()
            });
        }
    }

    getState() {
        const hotbar = this.inventoryWindow?.getActiveSpells
            ? this.inventoryWindow.getActiveSpells().map((spell) => (spell ? spell.name : null))
            : [];
        const savedAt = this.scene?.time?.now ?? 0;
        return {
            savedAt,
            spellbook: this.spellbook.map((spell) => ({
                name: spell.name,
                level: spell.level || 0,
                lastCastAt: spell.lastCastAt ?? -Infinity
            })),
            hotbar
        };
    }

    loadState(state) {
        if (!state || !Array.isArray(state.spellbook)) {
            return;
        }
        const savedAt = typeof state.savedAt === 'number' ? state.savedAt : null;
        const now = this.scene?.time?.now ?? 0;
        this.spellbook = state.spellbook.map((entry) => {
            const template = this.getSpellTemplate(entry.name);
            if (!template) {
                return null;
            }
            let lastCastAt = typeof entry.lastCastAt === 'number' ? entry.lastCastAt : -Infinity;
            if (savedAt !== null && Number.isFinite(lastCastAt)) {
                const elapsedSinceCast = savedAt - lastCastAt;
                lastCastAt = now - Math.max(0, elapsedSinceCast);
            } else if (Number.isFinite(lastCastAt) && lastCastAt > now) {
                lastCastAt = now;
            }
            return {
                ...template,
                level: typeof entry.level === 'number' ? entry.level : 0,
                lastCastAt
            };
        }).filter(Boolean);
        if (this.inventoryWindow) {
            this.inventoryWindow.setSpells(this.spellbook);
        }
        if (Array.isArray(state.hotbar)) {
            const mapped = state.hotbar.map((name) => this.spellbook.find((spell) => spell.name === name) || null);
            if (this.inventoryWindow?.setActiveSpells) {
                this.inventoryWindow.setActiveSpells(mapped);
            }
            this.updateSpellHotbar(mapped);
        }
    }

    addSpellFromItem(item) {
        if (!item || !item.itemType) {
            return false;
        }
        if (item.itemType === 'tome') {
            const spellName = this.extractSpellName(item.name, 'Tome');
            if (!spellName) {
                return false;
            }
            if (this.spellbook.some((spell) => spell.name === spellName)) {
                this.pushMessage(`${spellName} is already known.`, '#94a3b8');
                return true;
            }
            const template = this.getSpellTemplate(spellName);
            if (!template) {
                return false;
            }
            this.spellbook.push({ ...template, lastCastAt: -Infinity, level: 0 });
            this.inventoryWindow.setSpells(this.spellbook);
            this.pushMessage(`${spellName} added to spellbook.`, '#9ef01a');
            return true;
        }
        if (item.itemType === 'scroll') {
            const spellName = this.extractSpellName(item.name, 'Scroll');
            if (!spellName) {
                return false;
            }
            const spell = this.spellbook.find((entry) => entry.name === spellName);
            if (!spell) {
                this.pushMessage(`${spellName} is not known yet.`, '#94a3b8');
                return false;
            }
            const scrollLevel = typeof item.level === 'number' ? item.level : 0;
            if (scrollLevel > (spell.level || 0)) {
                spell.level = (spell.level || 0) + 1;
                this.pushMessage(`${spellName} is now level ${spell.level}.`, '#9ef01a');
                this.inventoryWindow.setSpells(this.spellbook);
                return true;
            }
            this.pushMessage(`Scroll level is too low to improve ${spellName}.`, '#94a3b8');
            return false;
        }
        return false;
    }

    extractSpellName(name, typeLabel) {
        if (!name) {
            return null;
        }
        const label = typeLabel || 'Tome';
        const match = name.match(new RegExp(`^(.*) ${label}`));
        return match ? match[1].trim() : null;
    }

    getSpellTemplate(name) {
        const fromData = this.spellTemplates.find((spell) => spell.name === name);
        if (fromData) {
            return {
                name: fromData.name,
                desc: fromData.desc,
                cooldownMs: fromData.cooldownMs ?? 60000,
                combatOnly: !!fromData.combatOnly,
                type: fromData.type || 'misc'
            };
        }
        if (name === 'Fireball') {
            return { name: 'Fireball', desc: 'Hurl a blazing orb that explodes on impact.', cooldownMs: 60000, combatOnly: true };
        }
        if (name === 'Heal') {
            return { name: 'Heal', desc: 'Restore a portion of your health over a brief moment.', cooldownMs: 60000, combatOnly: false };
        }
        if (name === 'Slow') {
            return { name: 'Slow', desc: 'Reduce an enemy\'s speed for a short duration.', cooldownMs: 60000, combatOnly: false };
        }
        return null;
    }

    getSpellsByType(types) {
        const list = Array.isArray(this.spellTemplates) ? this.spellTemplates : [];
        const allowed = new Set(types);
        return list.filter((spell) => allowed.has(spell.type));
    }

    openSpellbookTab() {
        if (!this.inventoryWindow) {
            return;
        }
        this.inventoryWindow.setVisible(true);
        this.inventoryWindow.setTab('spellbook');
    }

    handleHotkey(index) {
        if (this.spellCastActive) {
            return true;
        }
        const spell = this.spellHotbarSpells?.[index];
        if (spell) {
            this.tryCastSpell(spell);
            return true;
        }
        return false;
    }

    buildSpellHotbar() {
        const slotSize = 46;
        const gap = 8;
        const totalWidth = slotSize * 5 + gap * 4;
        const startX = this.scene.scale.width / 2 - totalWidth / 2;
        const y = this.scene.scale.height - 70;

        this.spellHotbar = this.scene.add.container(0, 0);
        this.spellHotbar.setDepth(25);
        this.spellHotbarSlots = [];
        this.spellHotbarLabels = [];
        this.spellHotbarKeys = [];
        this.spellHotbarCooldownLabels = [];

        for (let i = 0; i < 5; i += 1) {
            const x = startX + i * (slotSize + gap);
            const box = this.scene.add.rectangle(x, y, slotSize, slotSize, 0x0f172a, 0.9).setOrigin(0, 0);
            box.setStrokeStyle(1, 0x334155);
            box.setInteractive({ useHandCursor: true });
            const keyLabel = this.scene.add.text(x + 4, y + 2, `${i + 1}`, {
                fontFamily: 'Georgia, serif',
                fontSize: '10px',
                color: '#94a3b8'
            }).setOrigin(0, 0);
            const spellLabel = this.scene.add.text(x + 6, y + 16, '', {
                fontFamily: 'Georgia, serif',
                fontSize: '10px',
                color: '#e2e8f0',
                wordWrap: { width: slotSize - 10 }
            }).setOrigin(0, 0);
            const cooldownLabel = this.scene.add.text(x + slotSize - 6, y + slotSize - 6, '', {
                fontFamily: 'Georgia, serif',
                fontSize: '10px',
                color: '#facc15'
            }).setOrigin(1, 1);
            box.on('pointerdown', () => this.handleHotkey(i));
            this.spellHotbar.add([box, keyLabel, spellLabel, cooldownLabel]);
            this.spellHotbarSlots.push(box);
            this.spellHotbarKeys.push(keyLabel);
            this.spellHotbarLabels.push(spellLabel);
            this.spellHotbarCooldownLabels.push(cooldownLabel);
        }
    }

    updateSpellHotbar(spells) {
        if (!this.spellHotbarLabels) {
            return;
        }
        const list = Array.isArray(spells) ? spells : [];
        this.spellHotbarSpells = list;
        this.spellHotbarLabels.forEach((label, index) => {
            const spell = list[index];
            label.setText(spell ? spell.name : '');
        });
        this.updateHotbarCooldowns();
    }

    updateHotbarCooldowns() {
        if (!this.spellHotbarCooldownLabels?.length) {
            return;
        }
        const now = this.scene?.time?.now ?? 0;
        const list = Array.isArray(this.spellHotbarSpells) ? this.spellHotbarSpells : [];
        this.spellHotbarCooldownLabels.forEach((label, index) => {
            const spell = list[index];
            if (!spell) {
                label.setText('');
                return;
            }
            const cooldownMs = spell.cooldownMs || 60000;
            const lastCast = spell.lastCastAt ?? -Infinity;
            const remainingMs = cooldownMs - (now - lastCast);
            if (remainingMs <= 0) {
                label.setText('');
                return;
            }
            const seconds = Math.ceil(remainingMs / 1000);
            label.setText(`${seconds}s`);
        });
    }

    tryCastSpell(spell) {
        if (!spell) {
            return;
        }
        if (spell.combatOnly && !this.isInCombat()) {
            this.pushMessage('That spell can only be cast in combat.', '#ffb3c1');
            return;
        }
        const now = this.scene.time.now;
        const lastCast = spell.lastCastAt ?? -Infinity;
        const baseCooldown = spell.cooldownMs || 60000;
        const professions = Array.isArray(this.player?.professions) ? this.player.professions : [];
        const mageCount = professions.filter((p) => p === 'Mage').length;
        const clericCount = professions.filter((p) => p === 'Cleric').length;
        const tierFor = (count) => (count >= 3 ? 3 : count >= 2 ? 2 : count >= 1 ? 1 : 0);
        const tier = Math.max(tierFor(mageCount), tierFor(clericCount));
        const castingSkill = tier > 0 && typeof this.player?.castingSkill === 'number' ? this.player.castingSkill : 0;
        const cooldownReduction = Math.min(0.5, Math.max(0, castingSkill / 1000 * 0.5));
        const effectiveCooldown = Math.round(baseCooldown * (1 - cooldownReduction));
        if (now - lastCast < effectiveCooldown) {
            const seconds = Math.ceil((effectiveCooldown - (now - lastCast)) / 1000);
            this.pushMessage(`Spell is on cooldown (${seconds}s).`, '#ffd166');
            return;
        }
        this.startSpellCast(spell);
    }

    startSpellCast(spell) {
        const sentence = this.pickWeightedSentence();
        const tokens = this.getSentenceTokens(sentence);
        const shuffled = Phaser.Utils.Array.Shuffle(tokens.slice());

        this.spellCastActive = true;
        this.currentSpell = spell;
        this.currentSentenceTokens = tokens;
        this.currentSentenceRef = sentence;
        this.onSpellCastStart();
        this.combatWindow.setScrambleData({
            prompt: this.getSpellPrompt(spell, sentence),
            tokens: shuffled
        });
        this.showCombatWindow();
    }

    getSentenceTokens(sentence) {
        if (!sentence) {
            return [];
        }
        if (this.getPinyinMode() === 'pinyin') {
            return sentence.py
                .split(' ')
                .filter((t) => t.length > 0)
                .filter((t) => !this.isPunctuationToken(t));
        }
        return sentence.cn
            .split(' ')
            .filter((t) => t.length > 0)
            .filter((t) => !this.isPunctuationToken(t));
    }

    isPunctuationToken(token) {
        if (!token) {
            return true;
        }
        const trimmed = token.trim();
        if (!trimmed) {
            return true;
        }
        return /^[\.\!\?，。！？]+$/.test(trimmed);
    }

    getSpellPrompt(spell, sentence) {
        return sentence?.en || '';
    }

    getCorrectSentenceText() {
        const sentence = this.currentSentenceRef;
        if (!sentence) {
            return '';
        }
        const mode = this.getPinyinMode ? this.getPinyinMode() : 'chars';
        if (mode === 'pinyin') {
            return sentence.py || '';
        }
        if (mode === 'both') {
            const cn = sentence.cn || '';
            const py = sentence.py || '';
            return py ? `${cn} (${py})` : cn;
        }
        return sentence.cn || '';
    }

    handleSpellTokenPick(token, index) {
        if (!this.spellCastActive) {
            return;
        }
        const tokens = this.combatWindow.scrambleTokens || [];
        if (!tokens[index]) {
            return;
        }
        const picked = tokens.splice(index, 1)[0];
        this.combatWindow.scrambleTokens = tokens;
        this.combatWindow.appendBuiltToken(picked);
    }

    handleSpellClear() {
        if (!this.spellCastActive) {
            return;
        }
        const allTokens = this.combatWindow.scrambleTokens.concat(this.combatWindow.getBuiltTokens());
        this.combatWindow.scrambleTokens = allTokens;
        this.combatWindow.clearBuiltTokens();
    }

    handleSpellSubmit() {
        if (!this.spellCastActive) {
            return;
        }
        const built = this.combatWindow.getBuiltTokens();
        const correct = this.currentSentenceTokens || [];
        const isCorrect = built.length === correct.length && built.every((token, i) => token === correct[i]);
        this.recordSentenceResult(isCorrect);
        if (isCorrect) {
            this.pushMessage('Spell cast successfully!', '#9ef01a');
            this.currentSpell.lastCastAt = this.scene.time.now;
            if (this.player) {
                const professions = Array.isArray(this.player.professions) ? this.player.professions : [];
                const mageCount = professions.filter((p) => p === 'Mage').length;
                const clericCount = professions.filter((p) => p === 'Cleric').length;
                const tierFor = (count) => (count >= 3 ? 3 : count >= 2 ? 2 : count >= 1 ? 1 : 0);
                const mageTier = tierFor(mageCount);
                const clericTier = tierFor(clericCount);
                const tier = Math.max(mageTier, clericTier);
                if (tier > 0) {
                    const cap = tier === 3 ? 1200 : tier === 2 ? 1100 : 1000;
                    const extraChance = tier === 3 ? 0.5 : tier === 2 ? 0.33 : 0;
                    const current = typeof this.player.castingSkill === 'number' ? this.player.castingSkill : 0;
                    const bonus = Math.random() < extraChance ? 1 : 0;
                    this.player.castingSkill = Math.min(cap, current + 1 + bonus);
                }
            }
            this.applySpellEffect(this.currentSpell);
        } else {
            this.pushMessage('Spell failed.', '#ffb3c1');
            const correction = this.getCorrectSentenceText();
            if (correction) {
                this.pushMessage(`Correct translation: ${correction}`, '#94a3b8');
            }
            playWrongTranslationSfx(this.scene);
        }
        this.spellCastActive = false;
        this.currentSpell = null;
        this.currentSentenceTokens = null;
        this.currentSentenceRef = null;
        this.onSpellCastEnd();
        this.combatWindow.setMode('choices');
        if (this.isInCombat()) {
            this.combatSystem.nextPrompt();
        } else {
            this.combatWindow.setVisible(false);
        }
    }

    initSentencePoints(sentences) {
        if (!Array.isArray(sentences)) {
            return;
        }
        const seen = new Set();
        sentences.forEach((sentence) => {
            const key = this.getSentenceKey(sentence);
            seen.add(key);
            if (!this.sentencePoints.has(key)) {
                const baseWeight = typeof sentence.weight === 'number' ? sentence.weight : this.defaultSentencePoints;
                const clamped = Phaser.Math.Clamp(baseWeight, this.minSentencePoints, this.maxSentencePoints);
                this.sentencePoints.set(key, clamped);
            }
        });
        Array.from(this.sentencePoints.keys()).forEach((key) => {
            if (!seen.has(key)) {
                this.sentencePoints.delete(key);
            }
        });
    }

    getSentenceKey(sentence) {
        return sentence?.en || sentence?.cn || '';
    }

    pickWeightedSentence() {
        if (!Array.isArray(this.sentences) || this.sentences.length === 0) {
            return Phaser.Utils.Array.GetRandom(this.sentences);
        }
        const total = this.sentences.reduce((sum, sentence) => {
            const points = this.sentencePoints.get(this.getSentenceKey(sentence)) ?? this.defaultSentencePoints;
            return sum + points;
        }, 0);
        let roll = Math.random() * total;
        for (let i = 0; i < this.sentences.length; i += 1) {
            const sentence = this.sentences[i];
            const points = this.sentencePoints.get(this.getSentenceKey(sentence)) ?? this.defaultSentencePoints;
            roll -= points;
            if (roll <= 0) {
                return sentence;
            }
        }
        return this.sentences[this.sentences.length - 1];
    }

    recordSentenceResult(isCorrect) {
        if (!this.currentSentenceRef) {
            return;
        }
        const key = this.getSentenceKey(this.currentSentenceRef);
        const current = this.sentencePoints.has(key) ? this.sentencePoints.get(key) : this.defaultSentencePoints;
        const delta = isCorrect ? this.correctSentenceDelta : this.incorrectSentenceDelta;
        const next = Phaser.Math.Clamp(current + delta, this.minSentencePoints, this.maxSentencePoints);
        this.sentencePoints.set(key, next);
        this.currentSentenceRef.weight = next;
    }

    getSentenceWeights() {
        return this.sentences.map((sentence) => {
            const key = this.getSentenceKey(sentence);
            const weight = this.sentencePoints.get(key) ?? this.defaultSentencePoints;
            return { ...sentence, weight };
        });
    }

    applySpellEffect(spell) {
        if (!spell) {
            return;
        }
        const level = Math.max(0, spell.level || 0);
        const stats = spell.stats || {};
        const levelBonus = typeof stats.levelBonus === 'number' ? stats.levelBonus : 0.1;
        const multiplier = 1 + level * levelBonus;
        if (spell.name === 'Heal') {
            const minHeal = typeof stats.minHeal === 'number' ? stats.minHeal : null;
            const maxHeal = typeof stats.maxHeal === 'number' ? stats.maxHeal : null;
            const baseHeal = typeof stats.baseHeal === 'number' ? stats.baseHeal : 20;
            const base = typeof minHeal === 'number' && typeof maxHeal === 'number'
                ? Phaser.Math.Between(minHeal, maxHeal)
                : Math.round(baseHeal * Phaser.Math.FloatBetween(0.8, 1.2));
            const amount = Math.round(base * multiplier);
            const before = this.player.hp;
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + amount);
            const healed = this.player.hp - before;
            this.pushMessage(`Heal restored ${healed} HP.`, '#9ef01a');
            this.updateHud();
            if (this.inventoryWindow?.container.visible) {
                this.updateInventoryUI();
            }
            return;
        }

        if (spell.name === 'Fireball') {
            if (!this.isInCombat() || !this.getEnemy()) {
                this.pushMessage('Fireball can only be used in combat.', '#ffb3c1');
                return;
            }
            const enemy = this.getEnemy();
            if (this.isSpellResisted(enemy)) {
                this.pushMessage('Fireball was resisted.', '#e2e8f0');
                return;
            }
            const minDamage = typeof stats.minDamage === 'number' ? stats.minDamage : null;
            const maxDamage = typeof stats.maxDamage === 'number' ? stats.maxDamage : null;
            const baseDamage = typeof stats.baseDamage === 'number' ? stats.baseDamage : 55;
            const base = typeof minDamage === 'number' && typeof maxDamage === 'number'
                ? Phaser.Math.Between(minDamage, maxDamage)
                : Math.round(baseDamage * Phaser.Math.FloatBetween(0.8, 1.2));
            const damage = Math.round(base * multiplier);
            enemy.hp = Math.max(0, enemy.hp - damage);
            this.pushMessage(`Fireball hits for ${damage} heat damage.`, '#e2e8f0');
            if (enemy.hp <= 0) {
                this.onVictory();
            } else {
                this.updateHud();
            }
            return;
        }

        if (spell.name === 'Lightning') {
            if (!this.isInCombat() || !this.getEnemy()) {
                this.pushMessage('Lightning can only be used in combat.', '#ffb3c1');
                return;
            }
            const enemy = this.getEnemy();
            if (this.isSpellResisted(enemy)) {
                this.pushMessage('Lightning was resisted.', '#e2e8f0');
                return;
            }
            const minDamage = typeof stats.minDamage === 'number' ? stats.minDamage : null;
            const maxDamage = typeof stats.maxDamage === 'number' ? stats.maxDamage : null;
            const baseDamage = typeof stats.baseDamage === 'number' ? stats.baseDamage : 55;
            const base = typeof minDamage === 'number' && typeof maxDamage === 'number'
                ? Phaser.Math.Between(minDamage, maxDamage)
                : Math.round(baseDamage * Phaser.Math.FloatBetween(0.8, 1.2));
            const damage = Math.round(base * multiplier);
            enemy.hp = Math.max(0, enemy.hp - damage);
            this.pushMessage(`Lightning hits for ${damage} energy damage.`, '#e2e8f0');
            if (enemy.hp <= 0) {
                this.onVictory();
            } else {
                this.updateHud();
            }
            return;
        }

        if (spell.name === 'Freeze') {
            if (!this.isInCombat() || !this.getEnemy()) {
                this.pushMessage('Freeze can only be used in combat.', '#ffb3c1');
                return;
            }
            const enemy = this.getEnemy();
            if (this.isSpellResisted(enemy)) {
                this.pushMessage('Freeze was resisted.', '#e2e8f0');
                return;
            }
            const minDamage = typeof stats.minDamage === 'number' ? stats.minDamage : null;
            const maxDamage = typeof stats.maxDamage === 'number' ? stats.maxDamage : null;
            const baseDamage = typeof stats.baseDamage === 'number' ? stats.baseDamage : 55;
            const base = typeof minDamage === 'number' && typeof maxDamage === 'number'
                ? Phaser.Math.Between(minDamage, maxDamage)
                : Math.round(baseDamage * Phaser.Math.FloatBetween(0.8, 1.2));
            const damage = Math.round(base * multiplier);
            enemy.hp = Math.max(0, enemy.hp - damage);
            this.pushMessage(`Freeze hits for ${damage} cold damage.`, '#e2e8f0');
            if (enemy.hp <= 0) {
                this.onVictory();
            } else {
                this.updateHud();
            }
            return;
        }

        if (spell.name === 'Regen') {
            const regenPerTick = 5 + Math.max(0, spell.level || 0);
            const durationMs = 120000;
            const intervalMs = 5000;
            if (this.activeRegenEvent) {
                this.activeRegenEvent.remove(false);
                this.activeRegenEvent = null;
            }
            const endAt = this.scene.time.now + durationMs;
            this.player.regenBuffUntil = endAt;
            this.pushMessage('Regen started.', '#a7f3d0');
            this.activeRegenEvent = this.scene.time.addEvent({
                delay: intervalMs,
                loop: true,
                callback: () => {
                    if (this.scene.time.now >= endAt) {
                        this.activeRegenEvent?.remove(false);
                        this.activeRegenEvent = null;
                        this.player.regenBuffUntil = -Infinity;
                        this.pushMessage('Regen ended.', '#94a3b8');
                        return;
                    }
                    const before = this.player.hp;
                    this.player.hp = Math.min(this.player.maxHp, this.player.hp + regenPerTick);
                    const healed = this.player.hp - before;
                    if (healed > 0) {
                        this.pushMessage(`Regen +${healed} HP.`, '#86efac');
                    }
                    this.updateHud();
                    if (this.inventoryWindow?.container.visible) {
                        this.updateInventoryUI();
                    }
                }
            });
            return;
        }

        if (spell.name === 'Speed') {
            const durationMs = typeof stats.durationMs === 'number' ? stats.durationMs : 120000;
            const basePct = typeof stats.speedBonusPct === 'number' ? stats.speedBonusPct : 0.1;
            const levelBonusPct = typeof stats.levelBonusPct === 'number' ? stats.levelBonusPct : 0.1;
            const bonusPct = basePct + level * levelBonusPct;
            this.player.speedBuffPct = bonusPct;
            this.player.speedBuffUntil = this.scene.time.now + durationMs;
            this.pushMessage(`Speed increased by ${Math.round(bonusPct * 100)}%.`, '#a7f3d0');
            this.updateHud();
            if (this.inventoryWindow?.container.visible) {
                this.updateInventoryUI();
            }
            return;
        }

        if (spell.name === 'Slow') {
            const targetEnemy = this.isInCombat() ? this.getEnemy() : this.getTargetEnemy();
            if (!targetEnemy) {
                this.pushMessage('Select a target to cast Slow.', '#ffb3c1');
                return;
            }
            if (this.isSpellResisted(targetEnemy)) {
                this.pushMessage('Slow was resisted.', '#e2e8f0');
                return;
            }
            const baseDuration = typeof stats.durationMs === 'number' ? stats.durationMs : 20000;
            const durationBonus = typeof stats.durationBonusMs === 'number' ? stats.durationBonusMs : 1000;
            const durationMs = baseDuration + durationBonus * level;
            const basePct = typeof stats.slowPct === 'number' ? stats.slowPct : 0.30;
            const levelBonusPct = typeof stats.levelBonusPct === 'number' ? stats.levelBonusPct : 0.02;
            const slowPct = Math.min(0.98, basePct + level * levelBonusPct);
            targetEnemy.slowUntil = this.scene.time.now + durationMs;
            targetEnemy.slowPct = slowPct;
            this.pushMessage(`Slow applied (-${Math.round(slowPct * 100)}% speed for ${Math.round(durationMs / 1000)}s).`, '#e2e8f0');
        }
    }

    isSpellResisted(target) {
        if (!target) {
            return false;
        }
        const magicResist = target?.resist?.magic || 0;
        const chance = Phaser.Math.Clamp(0.1 + (magicResist / 1000) * 0.8, 0.1, 0.9);
        return Math.random() < chance;
    }
}
