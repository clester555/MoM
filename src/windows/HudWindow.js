import { BaseWindow } from "./BaseWindow.js";

export class HudWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, { ...options, showClose: false });

        this.onInventory = () => {};
        this.onSettings = () => {};
        this.onSpellbook = () => {};
        this.onMessages = () => {};
        this.onSave = () => {};
        this.onLoad = () => {};
        this.onBuffs = () => {};
        this.onAutoResize = null;

        this.buttonWidth = 110;
        this.buttonHeight = 24;
        this.buttonGap = 8;
        this.paddingX = 10;
        this.paddingY = 4;
        this.minWidth = this.buttonWidth + this.paddingX * 2;
        this.minHeight = this.buttonHeight + this.paddingY * 2;

        this.invBtn = this.scene.add.rectangle(0, 0, this.buttonWidth, this.buttonHeight, 0x1f2937, 0.95).setOrigin(0, 0);
        this.invText = this.scene.add.text(0, 0, 'Inventory (I)', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0',
            align: 'center'
        }).setOrigin(0, 0.5);

        this.setBtn = this.scene.add.rectangle(0, 0, this.buttonWidth, this.buttonHeight, 0x1f2937, 0.95).setOrigin(0, 0);
        this.setText = this.scene.add.text(0, 0, 'Settings (O)', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0',
            align: 'center'
        }).setOrigin(0, 0.5);

        this.invBtn.setInteractive({ useHandCursor: true });
        this.setBtn.setInteractive({ useHandCursor: true });
        this.invBtn.on('pointerdown', () => this.onInventory());
        this.setBtn.on('pointerdown', () => this.onSettings());

        this.spellBtn = this.scene.add.rectangle(0, 0, this.buttonWidth, this.buttonHeight, 0x1f2937, 0.95).setOrigin(0, 0);
        this.spellText = this.scene.add.text(0, 0, 'Spellbook (B)', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0',
            align: 'center'
        }).setOrigin(0, 0.5);
        this.spellBtn.setInteractive({ useHandCursor: true });
        this.spellBtn.on('pointerdown', () => this.onSpellbook());

        this.msgBtn = this.scene.add.rectangle(0, 0, this.buttonWidth, this.buttonHeight, 0x1f2937, 0.95).setOrigin(0, 0);
        this.msgText = this.scene.add.text(0, 0, 'Messages (M)', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0',
            align: 'center'
        }).setOrigin(0, 0.5);
        this.msgBtn.setInteractive({ useHandCursor: true });
        this.msgBtn.on('pointerdown', () => this.onMessages());

        this.saveBtn = this.scene.add.rectangle(0, 0, this.buttonWidth, this.buttonHeight, 0x1f2937, 0.95).setOrigin(0, 0);
        this.saveText = this.scene.add.text(0, 0, 'Save', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0',
            align: 'center'
        }).setOrigin(0, 0.5);
        this.saveBtn.setInteractive({ useHandCursor: true });
        this.saveBtn.on('pointerdown', () => this.onSave());

        this.loadBtn = this.scene.add.rectangle(0, 0, this.buttonWidth, this.buttonHeight, 0x1f2937, 0.95).setOrigin(0, 0);
        this.loadText = this.scene.add.text(0, 0, 'Load', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0',
            align: 'center'
        }).setOrigin(0, 0.5);
        this.loadBtn.setInteractive({ useHandCursor: true });
        this.loadBtn.on('pointerdown', () => this.onLoad());

        this.buffBtn = this.scene.add.rectangle(0, 0, this.buttonWidth, this.buttonHeight, 0x1f2937, 0.95).setOrigin(0, 0);
        this.buffText = this.scene.add.text(0, 0, 'Buffs (V)', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0',
            align: 'center'
        }).setOrigin(0, 0.5);
        this.buffBtn.setInteractive({ useHandCursor: true });
        this.buffBtn.on('pointerdown', () => this.onBuffs());

        this.buttons = [
            { btn: this.invBtn, text: this.invText },
            { btn: this.setBtn, text: this.setText },
            { btn: this.spellBtn, text: this.spellText },
            { btn: this.msgBtn, text: this.msgText },
            { btn: this.saveBtn, text: this.saveText },
            { btn: this.loadBtn, text: this.loadText },
            { btn: this.buffBtn, text: this.buffText }
        ];

        this.content.add([
            this.invBtn,
            this.invText,
            this.setBtn,
            this.setText,
            this.spellBtn,
            this.spellText,
            this.msgBtn,
            this.msgText,
            this.saveBtn,
            this.saveText,
            this.loadBtn,
            this.loadText,
            this.buffBtn,
            this.buffText
        ]);
        this.addResizeListener(() => this.layout());
        this.autoSize();
        this.resizeHandle.setVisible(false);
        this.titleBar.setVisible(false);
        this.titleText.setVisible(false);
        this.layout();
    }

    setCallbacks({ onInventory, onSettings, onSpellbook, onMessages, onSave, onLoad, onBuffs }) {
        this.onInventory = onInventory || (() => {});
        this.onSettings = onSettings || (() => {});
        this.onSpellbook = onSpellbook || (() => {});
        this.onMessages = onMessages || (() => {});
        this.onSave = onSave || (() => {});
        this.onLoad = onLoad || (() => {});
        this.onBuffs = onBuffs || (() => {});
    }

    autoSize() {
        const width = this.paddingX * 2 + (this.buttonWidth * this.buttons.length) + (this.buttonGap * (this.buttons.length - 1));
        const height = this.paddingY * 2 + this.buttonHeight;
        this.resize(width, height);
        if (this.onAutoResize) {
            this.onAutoResize(width, height);
        }
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startX = -(width / 2) + this.paddingX;
        const startY = -(height / 2) + this.paddingY;

        this.buttons.forEach((entry, index) => {
            const x = startX + index * (this.buttonWidth + this.buttonGap);
            entry.btn.x = x;
            entry.btn.y = startY;
            entry.text.x = x + 8;
            entry.text.y = startY + this.buttonHeight / 2;
        });
    }
}
