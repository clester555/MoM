export class WorldUpdateSystem {
    constructor({ scene, worldSystem, enemySystem, corpseSystem, trainerSystem, playerCircle, playerWorld, debugWindow }) {
        this.scene = scene;
        this.worldSystem = worldSystem;
        this.enemySystem = enemySystem;
        this.corpseSystem = corpseSystem;
        this.trainerSystem = trainerSystem;
        this.playerCircle = playerCircle;
        this.playerWorld = playerWorld;
        this.debugWindow = debugWindow;
    }

    update(time) {
        if (!this.worldSystem) {
            return;
        }
        this.worldSystem.update(this.playerWorld);
        this.enemySystem.spawnEnemiesFromLoadedSpawnPoints(this.playerWorld, time);
        this.enemySystem.updateEnemyScreenPositions(this.playerWorld, time);
        if (this.trainerSystem) {
            this.trainerSystem.update(this.playerWorld);
        }
        this.corpseSystem.update(this.playerWorld, time);
        if (this.playerCircle) {
            this.playerCircle.x = this.scene.scale.width / 2;
            this.playerCircle.y = this.scene.scale.height / 2;
        }
        if (this.debugWindow) {
            const biome = this.worldSystem.getBiomeAtWorld(this.playerWorld.x, this.playerWorld.y);
            this.debugWindow.updateInfo({ x: this.playerWorld.x, y: this.playerWorld.y, biome });
        }
    }
}
