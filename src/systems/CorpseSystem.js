export class CorpseSystem {
    constructor({ scene, worldSystem, lootSystem, player, onMessage }) {
        this.scene = scene;
        this.worldSystem = worldSystem;
        this.lootSystem = lootSystem;
        this.player = player;
        this.onMessage = onMessage || (() => {});
        this.corpses = [];
    }

    update(playerWorld, now) {
        const active = [];
        this.corpses.forEach((corpse) => {
            if (corpse.expiresAt && now >= corpse.expiresAt) {
                if (corpse.spawnPoint) {
                    this.worldSystem.markSpawnPointKilled(corpse.spawnPoint);
                }
                this.destroyCorpse(corpse);
                return;
            }
            const screen = this.worldSystem.worldToScreen(corpse.worldPos, playerWorld);
            corpse.circle.x = screen.x;
            corpse.circle.y = screen.y;
            corpse.label.x = screen.x;
            corpse.label.y = screen.y - corpse.circle.radius - 2;
            active.push(corpse);
        });
        this.corpses = active;
    }

    createCorpseFromEnemy(entry, now) {
        const worldPos = { x: entry.worldPos.x, y: entry.worldPos.y };
        const circle = this.scene.add.circle(0, 0, 22, 0x5f5f5f);
        circle.setDepth(9);
        circle.setInteractive({ useHandCursor: true });
        const label = this.scene.add.text(0, 0, 'Corpse', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0',
            align: 'center'
        }).setOrigin(0.5, 1);
        label.setDepth(10);

        const lootItems = entry.lootItems ? [...entry.lootItems] : [];
        const gold = entry.lootGold || 0;
        const corpse = {
            worldPos,
            circle,
            label,
            lootItems,
            gold,
            expiresAt: now + 60000,
            spawnPoint: entry.spawnPoint,
            onEmptied: (corpseRef) => {
                this.handleCorpseEmptied(corpseRef);
            }
        };
        circle.on('pointerdown', () => {
            this.openCorpseLoot(corpse);
        });
        if (corpse.spawnPoint) {
            corpse.spawnPoint.activeCorpse = corpse;
        }
        this.corpses.push(corpse);
    }

    openCorpseLoot(corpse) {
        if (!corpse) {
            return;
        }
        const gold = corpse.gold || 0;
        if (gold > 0) {
            this.player.gold += gold;
            corpse.gold = 0;
        }
        this.lootSystem.openLootWithItems(corpse.lootItems, gold, corpse);
    }

    handleCorpseEmptied(corpse) {
        if (!corpse) {
            return;
        }
        this.destroyCorpse(corpse);
        if (corpse.spawnPoint) {
            this.worldSystem.markSpawnPointKilled(corpse.spawnPoint);
        }
    }

    destroyCorpse(corpse) {
        if (corpse.circle) {
            corpse.circle.destroy();
        }
        if (corpse.label) {
            corpse.label.destroy();
        }
        if (corpse.spawnPoint && corpse.spawnPoint.activeCorpse === corpse) {
            corpse.spawnPoint.activeCorpse = null;
        }
        this.corpses = this.corpses.filter((item) => item !== corpse);
    }
}
