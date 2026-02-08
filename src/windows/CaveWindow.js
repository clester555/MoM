import { BaseWindow } from "./BaseWindow.js";

export class CaveWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, { ...options, showClose: false, minWidth: 280, minHeight: 160 });

        this.onEnter = () => {};
        this.onCancel = () => {};

        this.infoText = scene.add.text(0, 0, 'A cave entrance is hidden here.', {
            fontFamily: 'Georgia, serif',
            fontSize: '13px',
            color: '#e2e8f0',
            wordWrap: { width: 240 }
        }).setOrigin(0, 0);

        this.enterButton = scene.add.rectangle(0, 0, 110, 28, 0x1f2937, 0.95).setOrigin(0, 0.5);
        this.enterButton.setStrokeStyle(1, 0x64748b);
        this.enterLabel = scene.add.text(0, 0, 'Enter', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0.5, 0.5);
        this.enterButton.setInteractive({ useHandCursor: true });
        this.enterButton.on('pointerdown', () => this.onEnter());

        this.cancelButton = scene.add.rectangle(0, 0, 110, 28, 0x334155, 0.95).setOrigin(0, 0.5);
        this.cancelButton.setStrokeStyle(1, 0x64748b);
        this.cancelLabel = scene.add.text(0, 0, 'Leave', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0.5, 0.5);
        this.cancelButton.setInteractive({ useHandCursor: true });
        this.cancelButton.on('pointerdown', () => this.onCancel());

        this.content.add([
            this.infoText,
            this.enterButton,
            this.enterLabel,
            this.cancelButton,
            this.cancelLabel
        ]);

        this.addResizeListener(() => this.layout());
        this.layout();
    }

    setCallbacks({ onEnter, onCancel }) {
        this.onEnter = onEnter || (() => {});
        this.onCancel = onCancel || (() => {});
    }

    setInfo(text) {
        this.infoText.setText(text || 'A cave entrance is hidden here.');
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startX = -(width / 2) + 16;
        const startY = -(height / 2) + this.titleBarHeight + 12;

        this.infoText.x = startX;
        this.infoText.y = startY;
        this.infoText.setWordWrapWidth(width - 32);

        const buttonY = height / 2 - 24;
        this.enterButton.x = startX;
        this.enterButton.y = buttonY;
        this.enterLabel.x = this.enterButton.x + this.enterButton.width / 2;
        this.enterLabel.y = this.enterButton.y;
        this.cancelButton.x = this.enterButton.x + this.enterButton.width + 12;
        this.cancelButton.y = buttonY;
        this.cancelLabel.x = this.cancelButton.x + this.cancelButton.width / 2;
        this.cancelLabel.y = this.cancelButton.y;
    }
}
