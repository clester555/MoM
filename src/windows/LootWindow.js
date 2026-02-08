import { BaseWindow } from "./BaseWindow.js";

export class LootWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        this.onPick = (index) => {};
        this.onClose = () => {};
        this.onInfo = (index) => {};
        this.onDestroyCorpse = () => {};
        this.currentLoot = [];

        this.lootTitleText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '16px',
            color: '#e2e8f0'
        }).setOrigin(0.5, 0.5);

        this.goldText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '14px',
            color: '#f8d66d'
        }).setOrigin(0.5, 0.5);

        this.lootItemsContainer = scene.add.container(0, 0);
        this.lootCloseButton = scene.add.rectangle(0, 0, 60, 22, 0x334155, 1).setOrigin(0.5);
        this.lootCloseLabel = scene.add.text(0, 0, 'Close', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0.5);
        this.lootCloseButton.setInteractive({ useHandCursor: true });
        this.lootCloseButton.on('pointerdown', () => this.onClose());

        this.lootAllButton = scene.add.rectangle(0, 0, 70, 22, 0x334155, 1).setOrigin(0.5);
        this.lootAllLabel = scene.add.text(0, 0, 'Loot All', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0.5);
        this.lootAllButton.setInteractive({ useHandCursor: true });
        this.lootAllButton.on('pointerdown', () => this.onLootAll());

        this.destroyCorpseButton = scene.add.rectangle(0, 0, 110, 22, 0x7f1d1d, 1).setOrigin(0.5);
        this.destroyCorpseLabel = scene.add.text(0, 0, 'Destroy', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#fee2e2'
        }).setOrigin(0.5);
        this.destroyCorpseButton.setInteractive({ useHandCursor: true });
        this.destroyCorpseButton.on('pointerdown', () => this.onDestroyCorpse());

        this.content.add([this.lootTitleText, this.goldText, this.lootItemsContainer, this.lootCloseButton, this.lootCloseLabel]);
        this.content.add([this.lootAllButton, this.lootAllLabel]);
        this.content.add([this.destroyCorpseButton, this.destroyCorpseLabel]);

        this.resizeHandle.setVisible(false);
        this.resizeHandle.disableInteractive();

        this.addResizeListener(() => this.layout());
        this.layout();
    }

    setCallbacks({ onPick, onClose, onInfo, onLootAll, onDestroyCorpse }) {
        this.onPick = onPick || ((index) => {});
        this.onClose = onClose || (() => {});
        this.onInfo = onInfo || ((index) => {});
        this.onLootAll = onLootAll || (() => {});
        this.onDestroyCorpse = onDestroyCorpse || (() => {});
    }

    setLoot(items, canLootAll = true, canDestroy = false) {
        this.currentLoot = items;
        this.canLootAll = canLootAll;
        this.canDestroy = canDestroy;
        this.layout();
    }

    setGold(amount) {
        this.goldText.setText(`Gold found: ${amount}`);
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startY = -(height / 2) + this.titleBarHeight + 18;

        this.lootTitleText.x = 0;
        this.lootTitleText.y = startY;
        this.lootTitleText.setVisible(false);
        this.goldText.x = 0;
        this.goldText.y = startY;

        const slotWidth = Math.max(120, width - 80);
        const gap = 12;
        this.lootItemsContainer.removeAll(true);

        this.currentLoot.forEach((item, index) => {
            const y = startY + 28 + index * (32 + gap);
            const box = this.scene.add.rectangle(0, y, slotWidth, 30, 0x1f2937, 0.95);
            box.setStrokeStyle(2, 0x334155);
            box.setInteractive({ useHandCursor: true });
            const label = this.scene.add.text(0, y, item.name, {
                fontFamily: 'Georgia, serif',
                fontSize: '14px',
                color: this.getElementColorForItem(item)
            }).setOrigin(0.5);
            box.on('pointerdown', (pointer) => {
                const isRightClick = pointer.rightButtonDown ? pointer.rightButtonDown() : pointer.button === 2;
                if (isRightClick) {
                    this.onInfo(index);
                } else {
                    this.onPick(index);
                }
            });
            box.on('pointerover', () => box.setFillStyle(0x334155, 1));
            box.on('pointerout', () => box.setFillStyle(0x1f2937, 0.95));
            this.lootItemsContainer.add([box, label]);
        });

        this.lootCloseButton.x = width / 2 - 48;
        this.lootCloseButton.y = height / 2 - 18;
        this.lootCloseLabel.x = this.lootCloseButton.x;
        this.lootCloseLabel.y = this.lootCloseButton.y;

        const buttons = [];
        if (this.canLootAll) {
            buttons.push({
                btn: this.lootAllButton,
                label: this.lootAllLabel,
                width: this.lootAllButton.width
            });
        }
        buttons.push({
            btn: this.lootCloseButton,
            label: this.lootCloseLabel,
            width: this.lootCloseButton.width
        });
        if (this.canDestroy) {
            buttons.push({
                btn: this.destroyCorpseButton,
                label: this.destroyCorpseLabel,
                width: this.destroyCorpseButton.width
            });
        }

        const buttonGap = 12;
        const totalWidth = buttons.reduce((sum, entry) => sum + entry.width, 0) + buttonGap * (buttons.length - 1);
        let cursorX = -totalWidth / 2;
        buttons.forEach((entry) => {
            const x = cursorX + entry.width / 2;
            entry.btn.x = x;
            entry.btn.y = this.lootCloseButton.y;
            entry.label.x = x;
            entry.label.y = this.lootCloseButton.y;
            cursorX += entry.width + buttonGap;
        });

        this.lootAllButton.setVisible(!!this.canLootAll);
        this.lootAllLabel.setVisible(!!this.canLootAll);
        this.destroyCorpseButton.setVisible(!!this.canDestroy);
        this.destroyCorpseLabel.setVisible(!!this.canDestroy);
    }
}
