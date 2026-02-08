import { BaseWindow } from "./BaseWindow.js";

export class MinimapWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        this.worldSystem = null;
        this.playerWorld = null;
        this.radiusTiles = 100;
        this.mapGraphics = scene.add.graphics();
        this.content.add(this.mapGraphics);

        this.addResizeListener(() => this.layout());
        this.layout();
    }

    setData({ worldSystem, playerWorld }) {
        this.worldSystem = worldSystem || null;
        this.playerWorld = playerWorld || null;
        this.renderMap();
    }

    layout() {
        this.renderMap();
    }

    renderMap() {
        const g = this.mapGraphics;
        if (!g) {
            return;
        }
        g.clear();
        if (!this.worldSystem || !this.playerWorld) {
            return;
        }

        const width = this.bg.width;
        const height = this.bg.height;
        const padding = 6;
        const availableWidth = width - padding * 2;
        const availableHeight = height - this.titleBarHeight - padding * 2;
        const gridSize = this.radiusTiles * 2 + 1;
        const maxTileSize = Math.floor(Math.min(
            availableWidth / gridSize,
            availableHeight / gridSize
        ));
        const tileSize = Math.max(2, maxTileSize);
        const mapWidth = gridSize * tileSize;
        const mapHeight = gridSize * tileSize;
        const startX = -(width / 2) + padding + Math.max(0, Math.floor((availableWidth - mapWidth) / 2));
        const startY = -(height / 2) + this.titleBarHeight + padding + Math.max(0, Math.floor((availableHeight - mapHeight) / 2));

        const tileWorldSize = this.worldSystem.tileSize;
        const playerTileX = Math.floor(this.playerWorld.x / tileWorldSize);
        const playerTileY = Math.floor(this.playerWorld.y / tileWorldSize);
        const half = Math.floor(gridSize / 2);

        for (let dy = -half; dy <= half; dy += 1) {
            for (let dx = -half; dx <= half; dx += 1) {
                const worldX = this.playerWorld.x + dx * tileWorldSize;
                const worldY = this.playerWorld.y + dy * tileWorldSize;
                const tile = this.worldSystem.getTileAtWorld(worldX, worldY);
                if (!tile) {
                    continue;
                }
                const color = tile.type === 'water'
                    ? 0x2b6cb0
                    : tile.type === 'sand'
                        ? 0xd4b483
                        : tile.biome === 'swamp'
                            ? 0x2f5d50
                            : tile.biome === 'wasteland'
                                ? 0x6b7280
                                : tile.biome === 'arctic'
                                    ? 0xe5e7eb
                                    : tile.biome === 'forest'
                                        ? 0x2f6f3e
                                        : 0x6fbf73;
                const drawX = startX + (dx + half) * tileSize;
                const drawY = startY + (dy + half) * tileSize;
                g.fillStyle(color, 1);
                g.fillRect(drawX, drawY, tileSize, tileSize);
            }
        }

        const townMarkerSize = Math.max(3, Math.floor(tileSize * 0.6));
        const towns = Array.isArray(this.worldSystem.towns) ? this.worldSystem.towns : [];
        towns.forEach((town) => {
            if (!town) {
                return;
            }
            const dx = town.tileX - playerTileX;
            const dy = town.tileY - playerTileY;
            if (Math.abs(dx) > half || Math.abs(dy) > half) {
                return;
            }
            const drawX = startX + (dx + half) * tileSize + Math.floor(tileSize / 2) - Math.floor(townMarkerSize / 2);
            const drawY = startY + (dy + half) * tileSize + Math.floor(tileSize / 2) - Math.floor(townMarkerSize / 2);
            g.fillStyle(0xf59e0b, 1);
            g.fillRect(drawX, drawY, townMarkerSize, townMarkerSize);
            g.lineStyle(1, 0x000000, 1);
            g.strokeRect(drawX, drawY, townMarkerSize, townMarkerSize);
        });

        const centerX = startX + half * tileSize + Math.floor(tileSize / 2);
        const centerY = startY + half * tileSize + Math.floor(tileSize / 2);
        const markerSize = Math.max(3, Math.floor(tileSize / 2));
        g.fillStyle(0xfde68a, 1);
        g.fillRect(centerX - Math.floor(markerSize / 2), centerY - Math.floor(markerSize / 2), markerSize, markerSize);
    }
}
