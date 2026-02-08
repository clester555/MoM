export class LootSystem {
    constructor({ lootWindow, inventorySystem, onItemInfo, onFeedback }) {
        this.lootWindow = lootWindow;
        this.inventorySystem = inventorySystem;
        this.onItemInfo = onItemInfo || (() => {});
        this.onFeedback = onFeedback || (() => {});
        this.currentLoot = [];
        this.currentGold = 0;
        this.currentSource = null;

        this.lootWindow.setCallbacks({
            onPick: (index) => this.takeItem(index),
            onClose: () => this.closeLoot(),
            onInfo: (index) => this.openItemInfo(index),
            onLootAll: () => this.lootAll(),
            onDestroyCorpse: () => this.destroyCorpse()
        });
    }

    setLootPool(pool) {
        this.lootPool = pool || [];
    }

    openLoot(extraItems = []) {
        this.currentLoot = this.generateLoot().concat(extraItems || []);
        this.currentGold = Phaser.Math.Between(1, 15);
        this.currentSource = null;
        this.lootWindow.setLoot(this.currentLoot.slice(), this.inventorySystem.hasSpace(this.currentLoot.length), false);
        this.lootWindow.setGold(this.currentGold);
        this.lootWindow.setVisible(true);
        this.lootWindow.container.setScale(0.95);
        this.lootWindow.scene.tweens.add({
            targets: this.lootWindow.container,
            scaleX: 1,
            scaleY: 1,
            duration: 160,
            ease: 'Quad.easeOut'
        });
        return this.currentGold;
    }

    openLootWithItems(items, gold, source) {
        this.currentLoot = Array.isArray(items) ? items : [];
        this.currentGold = typeof gold === 'number' ? gold : 0;
        this.currentSource = source || null;
        this.lootWindow.setLoot(
            this.currentLoot.slice(),
            this.inventorySystem.hasSpace(this.currentLoot.length),
            !!this.currentSource
        );
        this.lootWindow.setGold(this.currentGold);
        this.lootWindow.setVisible(true);
        this.lootWindow.container.setScale(0.95);
        this.lootWindow.scene.tweens.add({
            targets: this.lootWindow.container,
            scaleX: 1,
            scaleY: 1,
            duration: 160,
            ease: 'Quad.easeOut'
        });
    }

    closeLoot() {
        this.lootWindow.setVisible(false);
        if (this.currentSource && Array.isArray(this.currentSource.lootItems) && this.currentSource.lootItems.length === 0) {
            if (typeof this.currentSource.onEmptied === 'function') {
                this.currentSource.onEmptied(this.currentSource);
            }
        }
        this.currentSource = null;
    }

    takeItem(index) {
        const item = this.currentLoot[index];
        if (!item) {
            return;
        }
        if (item.itemType === 'gold' && typeof item.goldAmount === 'number') {
            this.inventorySystem.addGold(item.goldAmount);
            this.currentLoot.splice(index, 1);
            if (this.currentSource) {
                this.currentSource.lootItems = this.currentLoot;
            }
            if (this.currentLoot.length === 0) {
                this.closeLoot();
                return;
            }
            this.lootWindow.setLoot(
                this.currentLoot.slice(),
                this.inventorySystem.hasSpace(this.currentLoot.length),
                !!this.currentSource
            );
            this.inventorySystem.updateUI();
            return;
        }
        const added = this.inventorySystem.addItemToInventory(item);
        if (!added) {
            this.onFeedback('Inventory full.', '#ffd166');
            return;
        }
        this.currentLoot.splice(index, 1);
        if (this.currentSource) {
            this.currentSource.lootItems = this.currentLoot;
        }
        if (this.currentLoot.length === 0) {
            this.closeLoot();
            return;
        }
        this.lootWindow.setLoot(
            this.currentLoot.slice(),
            this.inventorySystem.hasSpace(this.currentLoot.length),
            !!this.currentSource
        );
        this.inventorySystem.updateUI();
    }

    lootAll() {
        if (!this.inventorySystem.hasSpace(this.currentLoot.length)) {
            return;
        }
        const remaining = this.inventorySystem.addItemsBulk(this.currentLoot);
        this.currentLoot = remaining;
        if (this.currentSource) {
            this.currentSource.lootItems = this.currentLoot;
        }
        if (this.currentLoot.length === 0) {
            this.closeLoot();
            return;
        }
        this.lootWindow.setLoot(
            this.currentLoot.slice(),
            this.inventorySystem.hasSpace(this.currentLoot.length),
            !!this.currentSource
        );
        this.inventorySystem.updateUI();
    }

    openItemInfo(index) {
        const item = this.currentLoot[index];
        this.onItemInfo(item);
    }

    destroyCorpse() {
        if (!this.currentSource || typeof this.currentSource.onEmptied !== 'function') {
            return;
        }
        this.currentLoot = [];
        this.currentSource.lootItems = [];
        this.currentSource.onEmptied(this.currentSource);
        this.currentSource = null;
        this.lootWindow.setVisible(false);
    }

    generateLoot() {
        const pool = [...(this.lootPool || [])];
        const picks = [];
        const count = 3;
        while (picks.length < count && pool.length > 0) {
            picks.push(Phaser.Utils.Array.RemoveRandomElement(pool));
        }
        return picks;
    }

    getGold() {
        return this.currentGold;
    }

    getLoot() {
        return this.currentLoot;
    }
}
