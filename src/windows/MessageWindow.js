import { BaseWindow } from "./BaseWindow.js";

export class MessageWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        this.lines = [];
        this.maxLines = options.maxLines ?? 4;
        this.historyLimit = options.historyLimit ?? 20;
        this.lineTexts = [];
        this.scrollIndex = 0;
        this.scrollTrack = null;
        this.scrollThumb = null;
        this.isScrolling = false;
        this.lineHeight = 18;

        this.resizeHandle.setVisible(false);
        this.resizeHandle.disableInteractive();

        this.addResizeListener(() => this.layout());
        this.layout();

        this.handlePointerUp = () => {
            this.isScrolling = false;
        };
        this.handlePointerMove = (pointer) => {
            if (!this.isScrolling) {
                return;
            }
            this.updateScrollFromPointer(pointer.worldY);
        };
        this.scene.input.on('pointerup', this.handlePointerUp);
        this.scene.input.on('pointermove', this.handlePointerMove);
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const scrollWidth = 6;
        const scrollGap = 6;
        const startX = -(width / 2) + 10;
        const textStartX = startX;
        const scrollX = (width / 2) - scrollWidth - 10;
        const startY = -(height / 2) + this.titleBarHeight + 8;
        const lineHeight = this.lineHeight;
        while (this.lineTexts.length < this.maxLines) {
            const text = this.scene.add.text(0, 0, '', {
                fontFamily: 'Georgia, serif',
                fontSize: '14px',
                color: '#e2e8f0',
                wordWrap: { width: width - 20 - scrollWidth - scrollGap }
            }).setOrigin(0, 0);
            this.content.add(text);
            this.lineTexts.push(text);
        }

        this.lineTexts.forEach((text, index) => {
            text.x = textStartX;
            text.y = startY + index * lineHeight;
            text.setWordWrapWidth(width - 20 - scrollWidth - scrollGap);
        });

        const trackHeight = this.maxLines * lineHeight - 2;
        if (!this.scrollTrack) {
            this.scrollTrack = this.scene.add.rectangle(scrollX, startY, scrollWidth, trackHeight, 0x1f2937, 0.9).setOrigin(0, 0);
            this.scrollTrack.setStrokeStyle(1, 0x334155);
            this.scrollTrack.setInteractive({ useHandCursor: true });
            this.scrollTrack.on('pointerdown', (pointer) => {
                this.isScrolling = true;
                this.updateScrollFromPointer(pointer.worldY);
            });
            this.content.add(this.scrollTrack);
        } else {
            this.scrollTrack.x = scrollX;
            this.scrollTrack.y = startY;
            this.scrollTrack.width = scrollWidth;
            this.scrollTrack.height = trackHeight;
        }

        if (!this.scrollThumb) {
            this.scrollThumb = this.scene.add.rectangle(scrollX + 1, startY + 1, scrollWidth - 2, Math.max(12, trackHeight * 0.5), 0x64748b, 0.9).setOrigin(0, 0);
            this.scrollThumb.setInteractive({ useHandCursor: true });
            this.scrollThumb.on('pointerdown', (pointer) => {
                this.isScrolling = true;
                this.updateScrollFromPointer(pointer.worldY);
            });
            this.content.add(this.scrollThumb);
        }
        this.updateScrollBar();
    }

    setMessage(text, { color } = /** @type {{ color?: string }} */ ({})) {
        this.lines = [{ text: text || '', color: color || '#e2e8f0' }];
        this.scrollIndex = Math.max(0, this.lines.length - this.maxLines);
        this.renderLines();
    }

    pushMessage(text, { color } = /** @type {{ color?: string }} */ ({})) {
        this.lines.push({ text: text || '', color: color || '#e2e8f0' });
        if (this.lines.length > this.historyLimit) {
            this.lines = this.lines.slice(this.lines.length - this.historyLimit);
        }
        this.scrollIndex = Math.max(0, this.lines.length - this.maxLines);
        this.renderLines();
    }

    renderLines() {
        const maxScroll = Math.max(0, this.lines.length - this.maxLines);
        this.scrollIndex = Phaser.Math.Clamp(this.scrollIndex, 0, maxScroll);
        const lines = this.lines.slice(this.scrollIndex, this.scrollIndex + this.maxLines);
        this.lineTexts.forEach((text, index) => {
            const line = lines[index];
            if (line) {
                text.setText(line.text);
                text.setColor(line.color || '#e2e8f0');
            } else {
                text.setText('');
            }
        });
        this.updateScrollBar();
    }

    updateScrollFromPointer(pointerY) {
        if (!this.scrollTrack) {
            return;
        }
        const bounds = this.scrollTrack.getBounds();
        const maxScroll = Math.max(0, this.lines.length - this.maxLines);
        if (maxScroll <= 0) {
            this.scrollIndex = 0;
            this.renderLines();
            return;
        }
        const clamped = Phaser.Math.Clamp(pointerY, bounds.top, bounds.bottom);
        const ratio = (clamped - bounds.top) / Math.max(1, bounds.height);
        this.scrollIndex = Math.round(ratio * maxScroll);
        this.renderLines();
    }

    updateScrollBar() {
        if (!this.scrollTrack || !this.scrollThumb) {
            return;
        }
        const maxScroll = Math.max(0, this.lines.length - this.maxLines);
        const bounds = this.scrollTrack.getBounds();
        if (maxScroll <= 0) {
            this.scrollThumb.setVisible(false);
            return;
        }
        this.scrollThumb.setVisible(true);
        const trackHeight = this.scrollTrack.height;
        const thumbHeight = Math.max(12, trackHeight * (this.maxLines / Math.max(1, this.lines.length)));
        const ratio = this.scrollIndex / maxScroll;
        const topY = this.scrollTrack.y + (trackHeight - thumbHeight) * ratio;
        this.scrollThumb.height = thumbHeight;
        this.scrollThumb.x = this.scrollTrack.x + 1;
        this.scrollThumb.y = topY;
    }
}
