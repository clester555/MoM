import { BaseWindow } from "./BaseWindow.js";

export class BuffWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        this.buffText = scene.add.text(0, 0, 'No active buffs.', {
            fontFamily: 'Georgia, serif',
            fontSize: '13px',
            color: '#e2e8f0',
            wordWrap: { width: 220 }
        }).setOrigin(0, 0);

        this.content.add([this.buffText]);
        this.addResizeListener(() => this.layout());
        this.layout();
    }

    layout() {
        const width = this.bg.width;
        const startX = -(width / 2) + 16;
        const startY = -(this.bg.height / 2) + this.titleBarHeight + 12;
        this.buffText.x = startX;
        this.buffText.y = startY;
        this.buffText.setWordWrapWidth(width - 32);
    }

    update({ buffs }) {
        if (!Array.isArray(buffs) || buffs.length === 0) {
            this.buffText.setText('No active buffs.');
            return;
        }
        const lines = buffs.map((buff) => {
            const name = buff.name || 'Buff';
            const remaining = typeof buff.remainingSeconds === 'number'
                ? `${buff.remainingSeconds}s`
                : '--';
            return `${name}: ${remaining}`;
        });
        this.buffText.setText(lines.join('\n'));
    }
}
