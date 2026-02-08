import { BaseWindow } from "./BaseWindow.js";

export class ShopWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        this.onBuy = (item, index) => {};
        this.onCancel = () => {};
        this.onSell = () => {};
        this.onSellHover = null;

        this.items = [];
        this.itemButtons = [];
        this.itemLabels = [];
        this.itemPriceLabels = [];
        this.dynamicObjects = [];

        this.nameText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '16px',
            color: '#f8fafc'
        }).setOrigin(0, 0.5);

        this.content.add(this.nameText);

        this.addResizeListener(() => this.layout());
        this.layout();
    }

    setCallbacks({ onBuy, onCancel, onSell, onSellHover }) {
        this.onBuy = onBuy || ((item, index) => {});
        this.onCancel = onCancel || (() => {});
        this.onSell = onSell || (() => {});
        this.onSellHover = typeof onSellHover === 'function' ? onSellHover : null;
    }

    setInspectHandler(onInspect) {
        this.onInspect = onInspect || ((item, index) => {});
    }

    setItems({ title, items }) {
        this.nameText.setText(title || 'Shop');
        this.items = Array.isArray(items) ? items : [];
        this.layout();
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startX = -(width / 2) + 16;
        const startY = -(height / 2) + this.titleBarHeight + 12;

        this.dynamicObjects.forEach((obj) => obj.destroy());
        this.dynamicObjects = [];
        this.content.removeAll(false);
        this.content.add(this.nameText);

        this.nameText.x = startX;
        this.nameText.y = startY;

        const rowGap = 30;
        const listStartY = startY + 24;
        this.itemButtons = [];
        this.itemLabels = [];
        this.itemPriceLabels = [];

        for (let i = 0; i < 5; i += 1) {
            const item = this.items[i] || null;
            const y = listStartY + i * rowGap;
            const bg = this.scene.add.rectangle(startX, y, width - 32, 24, 0x1f2937, 0.95).setOrigin(0, 0.5);
            bg.setStrokeStyle(1, 0x334155);
            bg.setInteractive({ useHandCursor: true });
            bg.on('pointerdown', (pointer) => {
                if (item && pointer && pointer.rightButtonDown && pointer.rightButtonDown()) {
                    this.onInspect(item, i);
                }
            });
            bg.on('pointerover', () => {
                if (item) {
                    this.onInspect(item, i);
                }
            });
            bg.on('pointerup', (pointer) => {
                if (!item) {
                    return;
                }
                if (pointer && pointer.rightButtonReleased && pointer.rightButtonReleased()) {
                    return;
                }
                this.onBuy(item, i);
            });

            const label = this.scene.add.text(startX + 8, y, item ? item.name : '---', {
                fontFamily: 'Georgia, serif',
                fontSize: '13px',
                color: this.getElementColorForItem(item)
            }).setOrigin(0, 0.5);
            const price = this.scene.add.text(startX + width - 72, y, item ? `${item.price || 10}g` : '', {
                fontFamily: 'Georgia, serif',
                fontSize: '12px',
                color: '#facc15'
            }).setOrigin(1, 0.5);

            this.content.add([bg, label, price]);
            this.dynamicObjects.push(bg, label, price);
            this.itemButtons.push(bg);
            this.itemLabels.push(label);
            this.itemPriceLabels.push(price);
        }

        const btnY = height / 2 - 24;
        const cancelBtn = this.scene.add.rectangle(startX, btnY, 90, 26, 0x334155, 0.95).setOrigin(0, 0.5);
        cancelBtn.setStrokeStyle(1, 0x64748b);
        cancelBtn.setInteractive({ useHandCursor: true });
        const cancelLabel = this.scene.add.text(startX + 45, btnY, 'Close', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0.5, 0.5);
        cancelBtn.on('pointerdown', () => this.onCancel());
        const sellBtn = this.scene.add.rectangle(startX + 100, btnY, 110, 26, 0x0f766e, 0.95).setOrigin(0, 0.5);
        sellBtn.setStrokeStyle(1, 0x14b8a6);
        sellBtn.setInteractive({ useHandCursor: true });
        const sellLabel = this.scene.add.text(startX + 155, btnY, 'Sell Item', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#ccfbf1'
        }).setOrigin(0.5, 0.5);
        sellBtn.on('pointerdown', () => this.onSell());
        sellBtn.on('pointerover', () => {
            if (!this.onSellHover) {
                return;
            }
            const label = this.onSellHover(true);
            if (typeof label === 'string') {
                this.setSellLabel(label);
            }
        });
        sellBtn.on('pointerout', () => {
            if (!this.onSellHover) {
                return;
            }
            const label = this.onSellHover(false);
            this.setSellLabel(typeof label === 'string' ? label : 'Sell Item');
        });
        this.sellLabel = sellLabel;
        this.content.add([cancelBtn, cancelLabel, sellBtn, sellLabel]);
        this.dynamicObjects.push(cancelBtn, cancelLabel, sellBtn, sellLabel);
    }

    setSellLabel(text) {
        if (this.sellLabel) {
            this.sellLabel.setText(text || 'Sell Item');
        }
    }
}
