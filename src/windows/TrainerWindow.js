import { BaseWindow } from "./BaseWindow.js";

export class TrainerWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        this.onAction = () => {};
        this.onCancel = () => {};

        this.nameText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '16px',
            color: '#f8fafc'
        }).setOrigin(0, 0.5);
        this.infoText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '13px',
            color: '#e2e8f0',
            wordWrap: { width: 260 }
        }).setOrigin(0, 0);
        this.costText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '13px',
            color: '#facc15'
        }).setOrigin(0, 0);
        this.slotText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#94a3b8'
        }).setOrigin(0, 0);

        this.actionButton = scene.add.rectangle(0, 0, 140, 28, 0x1f2937, 0.95).setOrigin(0, 0.5);
        this.actionButton.setStrokeStyle(1, 0x64748b);
        this.actionLabel = scene.add.text(0, 0, 'Learn', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0.5, 0.5);
        this.actionButton.setInteractive({ useHandCursor: true });
        this.actionButton.on('pointerdown', () => {
            if (this.actionEnabled) {
                this.onAction();
            }
        });

        this.cancelButton = scene.add.rectangle(0, 0, 80, 28, 0x334155, 0.95).setOrigin(0, 0.5);
        this.cancelButton.setStrokeStyle(1, 0x64748b);
        this.cancelLabel = scene.add.text(0, 0, 'Cancel', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0.5, 0.5);
        this.cancelButton.setInteractive({ useHandCursor: true });
        this.cancelButton.on('pointerdown', () => this.onCancel());

        this.content.add([
            this.nameText,
            this.infoText,
            this.costText,
            this.slotText,
            this.actionButton,
            this.actionLabel,
            this.cancelButton,
            this.cancelLabel
        ]);

        this.addResizeListener(() => this.layout());
        this.layout();
    }

    setCallbacks({ onAction, onCancel }) {
        this.onAction = onAction || (() => {});
        this.onCancel = onCancel || (() => {});
    }

    setData({ title, info, cost, slots, actionLabel, actionEnabled }) {
        this.nameText.setText(title || 'Trainer');
        this.infoText.setText(info || '');
        this.costText.setText(cost || '');
        this.slotText.setText(slots || '');
        this.actionLabel.setText(actionLabel || 'Learn');
        this.actionEnabled = !!actionEnabled;
        this.actionButton.setFillStyle(this.actionEnabled ? 0x1f2937 : 0x0f172a, 0.95);
        this.actionLabel.setColor(this.actionEnabled ? '#e2e8f0' : '#64748b');
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startX = -(width / 2) + 16;
        const startY = -(height / 2) + this.titleBarHeight + 12;

        this.nameText.x = startX;
        this.nameText.y = startY;
        this.infoText.x = startX;
        this.infoText.y = startY + 18;
        this.infoText.setWordWrapWidth(width - 32);
        this.costText.x = startX;
        this.costText.y = startY + 84;
        this.slotText.x = startX;
        this.slotText.y = startY + 104;

        const buttonY = height / 2 - 24;
        this.actionButton.x = startX;
        this.actionButton.y = buttonY;
        this.actionLabel.x = this.actionButton.x + this.actionButton.width / 2;
        this.actionLabel.y = this.actionButton.y;
        this.cancelButton.x = this.actionButton.x + this.actionButton.width + 12;
        this.cancelButton.y = buttonY;
        this.cancelLabel.x = this.cancelButton.x + this.cancelButton.width / 2;
        this.cancelLabel.y = this.cancelButton.y;
    }
}
