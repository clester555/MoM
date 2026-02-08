import { BaseWindow } from "./BaseWindow.js";

export class CombatWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);
        this.choiceCount = options.choiceCount ?? 4;
        this.choiceTexts = [];
        this.onChoice = (choiceText) => {};
        this.mode = 'choices';
        this.onTokenPick = (token, index) => {};
        this.onSubmit = () => {};
        this.onClear = () => {};
        this.scrambleTokens = [];
        this.scrambleBuilt = [];

        this.playerHpLabel = scene.add.text(0, 0, 'Player', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0, 0.5);
        this.playerHpText = scene.add.text(0, 0, 'HP --/--', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#94a3b8'
        }).setOrigin(1, 0.5);
        this.playerHpBarBg = scene.add.rectangle(0, 0, 120, 10, 0x1f2937, 0.95).setOrigin(0, 0.5);
        this.playerHpBarBg.setStrokeStyle(1, 0x334155);
        this.playerHpBarFill = scene.add.rectangle(0, 0, 120, 10, 0x22c55e, 1).setOrigin(0, 0.5);

        this.enemyHpLabel = scene.add.text(0, 0, 'Enemy', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0, 0.5);
        this.enemyHpText = scene.add.text(0, 0, 'HP --/--', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#94a3b8'
        }).setOrigin(1, 0.5);
        this.enemyHpBarBg = scene.add.rectangle(0, 0, 120, 10, 0x1f2937, 0.95).setOrigin(0, 0.5);
        this.enemyHpBarBg.setStrokeStyle(1, 0x334155);
        this.enemyHpBarFill = scene.add.rectangle(0, 0, 120, 10, 0xef4444, 1).setOrigin(0, 0.5);
        this.enemyAttackLabel = scene.add.text(0, 0, 'Next attack', {
            fontFamily: 'Georgia, serif',
            fontSize: '11px',
            color: '#94a3b8'
        }).setOrigin(0, 0.5);
        this.enemyAttackBarBg = scene.add.rectangle(0, 0, 120, 6, 0x1f2937, 0.95).setOrigin(0, 0.5);
        this.enemyAttackBarBg.setStrokeStyle(1, 0x334155);
        this.enemyAttackBarFill = scene.add.rectangle(0, 0, 120, 6, 0xf59e0b, 1).setOrigin(0, 0.5);

        this.promptText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '24px',
            color: '#f7f7ff',
            align: 'center',
            wordWrap: { width: 460 }
        }).setOrigin(0.5, 0.5);

        this.feedbackText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '18px',
            color: '#ffffff'
        }).setOrigin(0.5, 0.5);

        this.choiceGroup = scene.add.container(0, 0);
        this.scrambleGroup = scene.add.container(0, 0);
        this.content.add([
            this.playerHpLabel,
            this.playerHpText,
            this.playerHpBarBg,
            this.playerHpBarFill,
            this.enemyHpLabel,
            this.enemyHpText,
            this.enemyHpBarBg,
            this.enemyHpBarFill,
            this.enemyAttackLabel,
            this.enemyAttackBarBg,
            this.enemyAttackBarFill,
            this.promptText,
            this.feedbackText,
            this.choiceGroup,
            this.scrambleGroup
        ]);

        this.addResizeListener(() => this.layout());
        this.layout();
    }

    setChoiceHandler(handler) {
        this.onChoice = handler;
    }

    setScrambleHandlers({ onTokenPick, onSubmit, onClear }) {
        this.onTokenPick = onTokenPick || ((token, index) => {});
        this.onSubmit = onSubmit || (() => {});
        this.onClear = onClear || (() => {});
    }

    setChoiceCount(count) {
        this.choiceCount = count;
        this.layout();
    }

    setPrompt(text) {
        this.promptText.setText(text);
    }

    setHealth(player, enemy) {
        this.lastPlayerRef = player || null;
        this.lastEnemyRef = enemy || null;
        const clampPct = (value) => Phaser.Math.Clamp(value, 0, 1);
        const setBar = (fill, maxWidth, hp, maxHp, label) => {
            const safeMax = typeof maxHp === 'number' && maxHp > 0 ? maxHp : 0;
            const safeHp = typeof hp === 'number' ? hp : 0;
            const pct = safeMax > 0 ? clampPct(safeHp / safeMax) : 0;
            fill.width = Math.max(0, Math.round(maxWidth * pct));
            if (label) {
                if (safeMax > 0) {
                    label.setText(`HP ${Math.max(0, Math.floor(safeHp))}/${Math.floor(safeMax)}`);
                } else {
                    label.setText('HP --/--');
                }
            }
        };
        setBar(this.playerHpBarFill, this.playerHpBarBg.width, player?.hp, player?.maxHp, this.playerHpText);
        setBar(this.enemyHpBarFill, this.enemyHpBarBg.width, enemy?.hp, enemy?.maxHp, this.enemyHpText);
    }

    setEnemyAttackCooldown(remainingMs, totalMs) {
        this.lastEnemyAttackRemaining = typeof remainingMs === 'number' ? remainingMs : null;
        this.lastEnemyAttackTotal = typeof totalMs === 'number' ? totalMs : null;
        const safeTotal = typeof totalMs === 'number' && totalMs > 0 ? totalMs : 0;
        const safeRemaining = typeof remainingMs === 'number' ? remainingMs : 0;
        const pct = safeTotal > 0 ? Phaser.Math.Clamp(safeRemaining / safeTotal, 0, 1) : 0;
        this.enemyAttackBarFill.width = Math.max(0, Math.round(this.enemyAttackBarBg.width * pct));
    }

    setFeedback(text, color) {
        this.feedbackText.setText(text);
        if (color) {
            this.feedbackText.setColor(color);
        }
    }

    setChoices(choices) {
        for (let i = 0; i < this.choiceTexts.length; i += 1) {
            this.choiceTexts[i].setText(choices[i] || '');
        }
    }

    setMode(mode) {
        this.mode = mode === 'scramble' ? 'scramble' : 'choices';
        this.choiceGroup.setVisible(this.mode === 'choices');
        this.scrambleGroup.setVisible(this.mode === 'scramble');
        this.choiceTexts.forEach((text) => text.setVisible(this.mode === 'choices'));
        this.layout();
    }

    setScrambleData({ prompt, tokens }) {
        this.setMode('scramble');
        this.setPrompt(prompt);
        this.scrambleTokens = Array.isArray(tokens) ? tokens.slice() : [];
        this.scrambleBuilt = [];
        this.layoutScramble();
    }

    appendBuiltToken(token) {
        this.scrambleBuilt.push(token);
        this.layoutScramble();
    }

    clearBuiltTokens() {
        this.scrambleBuilt = [];
        this.layoutScramble();
    }

    getBuiltTokens() {
        return this.scrambleBuilt.slice();
    }

    getChoiceText(index) {
        return this.choiceTexts[index] ? this.choiceTexts[index].text : '';
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const titleOffset = this.titleBarHeight / 2 + 10;

        const barWidth = Math.max(120, Math.floor((width - 120) / 2));
        this.playerHpBarBg.width = barWidth;
        this.enemyHpBarBg.width = barWidth;

        const barsY = -(height / 2) + titleOffset + 6;
        const leftX = -(width / 2) + 20;
        const rightX = width / 2 - 20;

        this.playerHpLabel.x = leftX;
        this.playerHpLabel.y = barsY;
        this.playerHpText.x = leftX + barWidth;
        this.playerHpText.y = barsY;
        this.playerHpBarBg.x = leftX;
        this.playerHpBarBg.y = barsY + 12;
        this.playerHpBarFill.x = leftX;
        this.playerHpBarFill.y = barsY + 12;

        this.enemyHpLabel.x = rightX - barWidth;
        this.enemyHpLabel.y = barsY;
        this.enemyHpText.x = rightX;
        this.enemyHpText.y = barsY;
        this.enemyHpBarBg.x = rightX - barWidth;
        this.enemyHpBarBg.y = barsY + 12;
        this.enemyHpBarFill.x = rightX - barWidth;
        this.enemyHpBarFill.y = barsY + 12;
        this.enemyAttackLabel.x = rightX - barWidth;
        this.enemyAttackLabel.y = barsY + 26;
        this.enemyAttackBarBg.x = rightX - barWidth;
        this.enemyAttackBarBg.y = barsY + 36;
        this.enemyAttackBarFill.x = rightX - barWidth;
        this.enemyAttackBarFill.y = barsY + 36;

        this.setHealth(this.lastPlayerRef, this.lastEnemyRef);
        this.setEnemyAttackCooldown(this.lastEnemyAttackRemaining, this.lastEnemyAttackTotal);

        this.promptText.setWordWrapWidth(width - 60);
        this.promptText.x = 0;
        this.promptText.y = -(height / 2) + titleOffset + 60;

        this.feedbackText.x = 0;
        this.feedbackText.y = this.promptText.y + 26;

        const choiceStartY = this.feedbackText.y + 28;
        const gapY = 32;

        this.choiceGroup.removeAll(true);
        this.choiceTexts = [];

        for (let i = 0; i < this.choiceCount; i += 1) {
            const y = choiceStartY + i * gapY;
            const bg = this.scene.add.rectangle(0, y, Math.max(260, width - 80), 26, 0x1f2937, 0.95);
            bg.setStrokeStyle(2, 0x334155);
            bg.setInteractive({ useHandCursor: true });

            const label = this.scene.add.text(0, y, '', {
                fontFamily: 'Georgia, serif',
                fontSize: '17px',
                color: '#e2e8f0'
            }).setOrigin(0.5);

            bg.on('pointerdown', () => this.onChoice(label.text));
            bg.on('pointerover', () => bg.setFillStyle(0x334155, 1));
            bg.on('pointerout', () => bg.setFillStyle(0x1f2937, 0.95));

            this.choiceGroup.add([bg, label]);
            this.choiceTexts.push(label);
        }

        if (this.mode === 'scramble') {
            this.layoutScramble();
        }
    }

    layoutScramble() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startY = this.feedbackText.y + 28;
        const tileHeight = 26;
        const tileGap = 8;

        this.scrambleGroup.removeAll(true);

        const availableLabel = this.scene.add.text(0, startY, 'Available', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#94a3b8'
        }).setOrigin(0.5);
        this.scrambleGroup.add(availableLabel);

        const tilesY = startY + 22;
        let xCursor = -(width / 2) + 30;
        const maxX = (width / 2) - 30;
        this.scrambleTokens.forEach((token, index) => {
            const tokenWidth = Math.max(30, 10 + token.length * 10);
            if (xCursor + tokenWidth > maxX) {
                xCursor = -(width / 2) + 30;
            }
            const bg = this.scene.add.rectangle(xCursor + tokenWidth / 2, tilesY, tokenWidth, tileHeight, 0x1f2937, 0.95);
            bg.setStrokeStyle(1, 0x334155);
            bg.setInteractive({ useHandCursor: true });
            const label = this.scene.add.text(xCursor + tokenWidth / 2, tilesY, token, {
                fontFamily: 'Georgia, serif',
                fontSize: '16px',
                color: '#e2e8f0'
            }).setOrigin(0.5);
            bg.on('pointerdown', () => this.onTokenPick(token, index));
            this.scrambleGroup.add([bg, label]);
            xCursor += tokenWidth + tileGap;
        });

        const builtY = tilesY + 40;
        const builtLabel = this.scene.add.text(0, builtY, 'Your Order', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#94a3b8'
        }).setOrigin(0.5);
        this.scrambleGroup.add(builtLabel);

        const builtText = this.scene.add.text(0, builtY + 20, this.scrambleBuilt.join(' '), {
            fontFamily: 'Georgia, serif',
            fontSize: '17px',
            color: '#e2e8f0',
            align: 'center',
            wordWrap: { width: width - 80 }
        }).setOrigin(0.5);
        this.scrambleGroup.add(builtText);

        const buttonsY = Math.min(height / 2 - 40, builtY + 60);
        const submitBg = this.scene.add.rectangle(-60, buttonsY, 100, 26, 0x1f2937, 0.95);
        submitBg.setStrokeStyle(1, 0x334155);
        submitBg.setInteractive({ useHandCursor: true });
        const submitLabel = this.scene.add.text(-60, buttonsY, 'Submit', {
            fontFamily: 'Georgia, serif',
            fontSize: '13px',
            color: '#e2e8f0'
        }).setOrigin(0.5);
        submitBg.on('pointerdown', () => this.onSubmit());

        const clearBg = this.scene.add.rectangle(60, buttonsY, 100, 26, 0x1f2937, 0.95);
        clearBg.setStrokeStyle(1, 0x334155);
        clearBg.setInteractive({ useHandCursor: true });
        const clearLabel = this.scene.add.text(60, buttonsY, 'Clear', {
            fontFamily: 'Georgia, serif',
            fontSize: '13px',
            color: '#e2e8f0'
        }).setOrigin(0.5);
        clearBg.on('pointerdown', () => this.onClear());

        this.scrambleGroup.add([submitBg, submitLabel, clearBg, clearLabel]);
    }
}
