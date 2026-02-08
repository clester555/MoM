import { BaseWindow } from "./BaseWindow.js";

export class VoicePickerWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        const labelStyle = { fontFamily: 'Georgia, serif', fontSize: '16px', color: '#e2e8f0' };
        const optionStyle = { fontFamily: 'Georgia, serif', fontSize: '14px', color: '#cbd5f5' };
        const mutedStyle = { fontFamily: 'Georgia, serif', fontSize: '13px', color: '#94a3b8' };

        this.activeLang = 'en';
        this.voicesByLang = { en: [], zh: [] };
        this.pageIndex = { en: 0, zh: 0 };
        this.selectedVoiceName = { en: null, zh: null };
        this.previewText = {
            en: 'Hello there! Ready to train?',
            zh: '你好！准备开始训练吗？'
        };

        this.onSelectVoice = () => {};
        this.onPreviewVoice = () => {};
        this.onPhraseChange = () => {};

        this.langTabs = {
            en: scene.add.text(0, 0, 'English Voices', optionStyle).setOrigin(0, 0.5),
            zh: scene.add.text(0, 0, 'Chinese Voices', optionStyle).setOrigin(0, 0.5)
        };
        Object.entries(this.langTabs).forEach(([lang, tab]) => {
            tab.setInteractive({ useHandCursor: true });
            tab.on('pointerdown', () => this.setActiveLang(lang));
        });

        this.listLabel = scene.add.text(0, 0, 'Available Voices', labelStyle).setOrigin(0, 0.5);
        this.voiceItems = [];
        this.maxVisible = 8;
        for (let i = 0; i < this.maxVisible; i += 1) {
            const item = scene.add.text(0, 0, '', optionStyle).setOrigin(0, 0.5);
            item.setInteractive({ useHandCursor: true });
            item.on('pointerdown', () => this.handleVoiceSelect(i));
            this.voiceItems.push(item);
        }

        this.pageControls = {
            prev: scene.add.text(0, 0, '< Prev', optionStyle).setOrigin(0, 0.5),
            next: scene.add.text(0, 0, 'Next >', optionStyle).setOrigin(0, 0.5)
        };
        this.pageControls.prev.setInteractive({ useHandCursor: true });
        this.pageControls.prev.on('pointerdown', () => this.shiftPage(-1));
        this.pageControls.next.setInteractive({ useHandCursor: true });
        this.pageControls.next.on('pointerdown', () => this.shiftPage(1));

        this.selectedLabel = scene.add.text(0, 0, 'Selected: default', mutedStyle).setOrigin(0, 0.5);

        this.previewLabel = scene.add.text(0, 0, 'Preview Phrase (click to edit)', labelStyle).setOrigin(0, 0.5);
        this.previewTextDisplay = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '14px',
            color: '#e2e8f0',
            wordWrap: { width: 260 }
        }).setOrigin(0, 0);
        this.previewTextDisplay.setInteractive({ useHandCursor: true });
        this.previewTextDisplay.on('pointerdown', () => this.editPhrase());

        this.previewButton = scene.add.text(0, 0, 'Preview', optionStyle).setOrigin(0, 0.5);
        this.previewButton.setInteractive({ useHandCursor: true });
        this.previewButton.on('pointerdown', () => this.handlePreview());

        this.content.add([
            this.langTabs.en,
            this.langTabs.zh,
            this.listLabel,
            ...this.voiceItems,
            this.pageControls.prev,
            this.pageControls.next,
            this.selectedLabel,
            this.previewLabel,
            this.previewTextDisplay,
            this.previewButton
        ]);

        this.addResizeListener(() => this.layout());
        this.layout();
        this.updateUI();
    }

    setCallbacks({ onSelectVoice, onPreviewVoice, onPhraseChange }) {
        this.onSelectVoice = onSelectVoice || (() => {});
        this.onPreviewVoice = onPreviewVoice || (() => {});
        this.onPhraseChange = onPhraseChange || (() => {});
    }

    setActiveLang(lang) {
        if (lang !== 'en' && lang !== 'zh') {
            return;
        }
        this.activeLang = lang;
        this.updateUI();
    }

    setVoices({ en, zh }) {
        this.voicesByLang.en = Array.isArray(en) ? en : [];
        this.voicesByLang.zh = Array.isArray(zh) ? zh : [];
        this.pageIndex.en = 0;
        this.pageIndex.zh = 0;
        this.updateUI();
    }

    setSelectedVoices({ en, zh }) {
        if (typeof en === 'string' || en === null) {
            this.selectedVoiceName.en = en;
        }
        if (typeof zh === 'string' || zh === null) {
            this.selectedVoiceName.zh = zh;
        }
        this.updateUI();
    }

    setPreviewText({ en, zh }) {
        if (typeof en === 'string') {
            this.previewText.en = en;
        }
        if (typeof zh === 'string') {
            this.previewText.zh = zh;
        }
        this.updateUI();
    }

    handleVoiceSelect(index) {
        const voices = this.voicesByLang[this.activeLang] || [];
        const start = this.pageIndex[this.activeLang] * this.maxVisible;
        const voice = voices[start + index];
        if (!voice) {
            return;
        }
        this.selectedVoiceName[this.activeLang] = voice.name;
        this.onSelectVoice(this.activeLang, voice.name);
        this.updateUI();
    }

    shiftPage(delta) {
        const voices = this.voicesByLang[this.activeLang] || [];
        const maxPage = Math.max(0, Math.ceil(voices.length / this.maxVisible) - 1);
        const next = Phaser.Math.Clamp(this.pageIndex[this.activeLang] + delta, 0, maxPage);
        if (next !== this.pageIndex[this.activeLang]) {
            this.pageIndex[this.activeLang] = next;
            this.updateVoiceList();
        }
    }

    handlePreview() {
        const voiceName = this.selectedVoiceName[this.activeLang];
        const text = this.previewText[this.activeLang];
        this.onPreviewVoice(this.activeLang, voiceName, text);
    }

    editPhrase() {
        if (typeof window === 'undefined' || typeof window.prompt !== 'function') {
            return;
        }
        const current = this.previewText[this.activeLang];
        const updated = window.prompt('Edit preview phrase:', current);
        if (typeof updated === 'string' && updated.trim().length > 0) {
            this.previewText[this.activeLang] = updated.trim();
            this.onPhraseChange(this.activeLang, this.previewText[this.activeLang]);
            this.updateUI();
        }
    }

    updateUI() {
        const highlight = (text) => text.setColor('#f8fafc');
        const dim = (text) => text.setColor('#94a3b8');

        Object.entries(this.langTabs).forEach(([lang, tab]) => {
            if (lang === this.activeLang) {
                highlight(tab);
            } else {
                dim(tab);
            }
        });

        this.updateVoiceList();
        const selected = this.selectedVoiceName[this.activeLang];
        this.selectedLabel.setText(`Selected: ${selected || 'default'}`);
        this.previewTextDisplay.setText(this.previewText[this.activeLang] || '');
    }

    updateVoiceList() {
        const voices = this.voicesByLang[this.activeLang] || [];
        const start = this.pageIndex[this.activeLang] * this.maxVisible;
        const end = start + this.maxVisible;
        const slice = voices.slice(start, end);
        const selected = this.selectedVoiceName[this.activeLang];

        if (slice.length === 0) {
            this.voiceItems.forEach((item, index) => {
                item.setText(index === 0 ? 'No voices found.' : '');
                item.setColor('#94a3b8');
            });
            return;
        }

        this.voiceItems.forEach((item, index) => {
            const voice = slice[index];
            if (!voice) {
                item.setText('');
                return;
            }
            const label = `${voice.name} (${voice.lang || 'unknown'})`;
            item.setText(label);
            if (voice.name === selected) {
                item.setColor('#f8fafc');
            } else {
                item.setColor('#cbd5f5');
            }
        });
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startX = -(width / 2) + 16;
        const startY = -(height / 2) + this.titleBarHeight + 12;
        let cursorY = startY;

        this.langTabs.en.x = startX;
        this.langTabs.en.y = cursorY;
        this.langTabs.zh.x = startX + 150;
        this.langTabs.zh.y = cursorY;
        cursorY += 26;

        this.listLabel.x = startX;
        this.listLabel.y = cursorY;
        cursorY += 22;

        const listWidth = width - 32;
        this.voiceItems.forEach((item) => {
            item.x = startX;
            item.y = cursorY;
            item.setWordWrapWidth(listWidth);
            cursorY += 18;
        });

        this.pageControls.prev.x = startX;
        this.pageControls.prev.y = cursorY + 4;
        this.pageControls.next.x = startX + 90;
        this.pageControls.next.y = cursorY + 4;
        cursorY += 24;

        this.selectedLabel.x = startX;
        this.selectedLabel.y = cursorY;
        cursorY += 22;

        this.previewLabel.x = startX;
        this.previewLabel.y = cursorY;
        cursorY += 20;

        this.previewTextDisplay.x = startX;
        this.previewTextDisplay.y = cursorY;
        this.previewTextDisplay.setWordWrapWidth(listWidth);
        cursorY += 44;

        this.previewButton.x = startX;
        this.previewButton.y = cursorY;
    }
}
