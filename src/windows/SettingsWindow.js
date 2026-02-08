import { BaseWindow } from "./BaseWindow.js";

export class SettingsWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        const labelStyle = { fontFamily: 'Georgia, serif', fontSize: '16px', color: '#e2e8f0' };
        const optionStyle = { fontFamily: 'Georgia, serif', fontSize: '15px', color: '#cbd5f5' };

        this.pinyinMode = 'chars';
        this.difficulty = 'normal';
        this.ttsEnabled = true;
        this.onPinyinChange = (mode) => {};
        this.onDifficultyChange = (level) => {};
        this.onTtsChange = (enabled) => {};
        this.onVoicePicker = () => {};

        this.displayLabel = scene.add.text(0, 0, 'Chinese Display', labelStyle).setOrigin(0, 0.5);
        this.displayOptions = [
            scene.add.text(0, 0, 'Characters', optionStyle),
            scene.add.text(0, 0, 'Chars + Pinyin', optionStyle),
            scene.add.text(0, 0, 'Pinyin Only', optionStyle)
        ];
        this.displayOptions.forEach((opt, index) => {
            opt.setInteractive({ useHandCursor: true });
            opt.on('pointerdown', () => {
                const modes = ['chars', 'both', 'pinyin'];
                this.setPinyinMode(modes[index]);
                this.onPinyinChange(modes[index]);
            });
        });

        this.difficultyLabel = scene.add.text(0, 0, 'Difficulty', labelStyle).setOrigin(0, 0.5);
        this.difficultyOptions = [
            scene.add.text(0, 0, 'Easy (3 choices)', optionStyle),
            scene.add.text(0, 0, 'Normal (4 choices)', optionStyle),
            scene.add.text(0, 0, 'Hard (5 choices)', optionStyle)
        ];
        this.difficultyOptions.forEach((opt, index) => {
            opt.setInteractive({ useHandCursor: true });
            opt.on('pointerdown', () => {
                const modes = ['easy', 'normal', 'hard'];
                this.setDifficulty(modes[index]);
                this.onDifficultyChange(modes[index]);
            });
        });

        this.ttsLabel = scene.add.text(0, 0, 'Text to Speech', labelStyle).setOrigin(0, 0.5);
        this.ttsToggle = scene.add.text(0, 0, '', optionStyle);
        this.ttsToggle.setInteractive({ useHandCursor: true });
        this.ttsToggle.on('pointerdown', () => {
            const next = !this.ttsEnabled;
            this.setTtsEnabled(next);
            this.onTtsChange(next);
        });
        this.voicePickerButton = scene.add.text(0, 0, 'Voice Picker', optionStyle);
        this.voicePickerButton.setInteractive({ useHandCursor: true });
        this.voicePickerButton.on('pointerdown', () => {
            this.onVoicePicker();
        });
        this.content.add([
            this.displayLabel,
            ...this.displayOptions,
            this.difficultyLabel,
            ...this.difficultyOptions,
            this.ttsLabel,
            this.ttsToggle,
            this.voicePickerButton
        ]);

        this.addResizeListener(() => this.layout());
        this.layout();
        this.updateUI();
    }

    setCallbacks({ onPinyinChange, onDifficultyChange, onTtsChange, onVoicePicker }) {
        this.onPinyinChange = onPinyinChange || ((mode) => {});
        this.onDifficultyChange = onDifficultyChange || ((level) => {});
        this.onTtsChange = onTtsChange || ((enabled) => {});
        this.onVoicePicker = onVoicePicker || (() => {});
    }

    setPinyinMode(mode) {
        this.pinyinMode = mode;
        this.updateUI();
    }

    setDifficulty(level) {
        this.difficulty = level;
        this.updateUI();
    }

    setTtsEnabled(enabled) {
        this.ttsEnabled = !!enabled;
        this.updateUI();
    }

    updateUI() {
        const highlight = (text) => text.setColor('#f8fafc');
        const dim = (text) => text.setColor('#94a3b8');

        const pinyinModes = ['chars', 'both', 'pinyin'];
        this.displayOptions.forEach((opt, index) => {
            if (pinyinModes[index] === this.pinyinMode) {
                highlight(opt);
            } else {
                dim(opt);
            }
        });

        const difficultyModes = ['easy', 'normal', 'hard'];
        this.difficultyOptions.forEach((opt, index) => {
            if (difficultyModes[index] === this.difficulty) {
                highlight(opt);
            } else {
                dim(opt);
            }
        });

        this.ttsToggle.setText(`TTS: ${this.ttsEnabled ? 'On' : 'Off'}`);
        if (this.ttsEnabled) {
            highlight(this.ttsToggle);
        } else {
            dim(this.ttsToggle);
        }
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startX = -(width / 2) + 16;
        const startY = -(height / 2) + this.titleBarHeight + 12;
        let cursorY = startY;

        this.displayLabel.x = startX;
        this.displayLabel.y = cursorY;
        cursorY += 22;

        this.displayOptions.forEach((opt) => {
            opt.x = startX + 10;
            opt.y = cursorY;
            cursorY += 20;
        });

        cursorY += 10;
        this.difficultyLabel.x = startX;
        this.difficultyLabel.y = cursorY;
        cursorY += 22;

        this.difficultyOptions.forEach((opt) => {
            opt.x = startX + 10;
            opt.y = cursorY;
            cursorY += 20;
        });

        cursorY += 10;
        this.ttsLabel.x = startX;
        this.ttsLabel.y = cursorY;
        cursorY += 22;

        this.ttsToggle.x = startX + 10;
        this.ttsToggle.y = cursorY;
        cursorY += 20;
        cursorY += 4;
        this.voicePickerButton.x = startX + 10;
        this.voicePickerButton.y = cursorY;
    }
}
