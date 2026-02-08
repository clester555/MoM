import { BaseWindow } from "./BaseWindow.js";

export class BankWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);
        this.tabs = options.tabs || 3;
        this.cols = options.cols || 6;
        this.rows = options.rows || 4;
        this.slotSize = options.slotSize || 48;
        this.gap = options.gap || 8;
        this.activeTab = 0;
        this.onSlotClick = (index) => {};
        this.onTabSelect = (index) => {};

        this.tabButtons = [];
        this.slotButtons = [];
        this.slotLabels = [];

        this.addResizeListener(() => this.layout());
        this.layout();
    }

    setCallbacks({ onSlotClick, onTabSelect }) {
        this.onSlotClick = onSlotClick || ((index) => {});
        this.onTabSelect = onTabSelect || ((index) => {});
    }

    setActiveTab(index) {
        this.activeTab = index;
        this.updateTabStyles();
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startX = -(width / 2) + 16;
        const startY = -(height / 2) + this.titleBarHeight + 8;

        this.content.removeAll(true);
        this.tabButtons = [];
        this.slotButtons = [];
        this.slotLabels = [];

        const tabWidth = 60;
        for (let i = 0; i < this.tabs; i += 1) {
            const x = startX + i * (tabWidth + 6);
            const bg = this.scene.add.rectangle(x, startY + 10, tabWidth, 22, 0x1f2937, 0.95).setOrigin(0, 0.5);
            bg.setStrokeStyle(1, 0x64748b);
            const label = this.scene.add.text(x + tabWidth / 2, startY + 10, `Tab ${i + 1}` , {
                fontFamily: 'Georgia, serif',
                fontSize: '12px',
                color: '#e2e8f0'
            }).setOrigin(0.5, 0.5);
            bg.setInteractive({ useHandCursor: true });
            bg.on('pointerdown', () => this.onTabSelect(i));
            this.content.add([bg, label]);
            this.tabButtons.push({ bg, label });
        }

        const gridStartY = startY + 32;
        const totalWidth = this.cols * this.slotSize + (this.cols - 1) * this.gap;
        const gridStartX = -(totalWidth / 2);

        for (let row = 0; row < this.rows; row += 1) {
            for (let col = 0; col < this.cols; col += 1) {
                const index = row * this.cols + col;
                const x = gridStartX + col * (this.slotSize + this.gap);
                const y = gridStartY + row * (this.slotSize + this.gap);
                const bg = this.scene.add.rectangle(x, y, this.slotSize, this.slotSize, 0x1f2937, 0.95).setOrigin(0, 0);
                bg.setStrokeStyle(1, 0x334155);
                bg.setInteractive({ useHandCursor: true });
                bg.on('pointerdown', () => this.onSlotClick?.(index));
                const label = this.scene.add.text(x + this.slotSize / 2, y + this.slotSize / 2, '', {
                    fontFamily: 'Georgia, serif',
                    fontSize: '11px',
                    color: '#e2e8f0',
                    align: 'center',
                    wordWrap: { width: this.slotSize - 6 }
                }).setOrigin(0.5, 0.5);
                this.content.add([bg, label]);
                this.slotButtons.push(bg);
                this.slotLabels.push(label);
            }
        }

        this.updateTabStyles();
    }

    update({ items, tabIndex }) {
        if (typeof tabIndex === 'number') {
            this.activeTab = tabIndex;
        }
        this.updateTabStyles();
        for (let i = 0; i < this.slotLabels.length; i += 1) {
            const item = items?.[i] || null;
            this.slotLabels[i].setText(item ? item.name : '');
            this.slotLabels[i].setColor(this.getElementColorForItem(item));
        }
    }

    updateTabStyles() {
        this.tabButtons.forEach((tab, index) => {
            if (index === this.activeTab) {
                tab.bg.setFillStyle(0x334155, 0.95);
                tab.label.setColor('#fef3c7');
            } else {
                tab.bg.setFillStyle(0x1f2937, 0.95);
                tab.label.setColor('#e2e8f0');
            }
        });
    }
}
