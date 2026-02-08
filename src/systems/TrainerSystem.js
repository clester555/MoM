export class TrainerSystem {
    constructor({ scene, worldSystem }) {
        this.scene = scene;
        this.worldSystem = worldSystem;
        this.trainers = [];
    }

    getTrainers() {
        return this.trainers;
    }

    update(playerWorld) {
        if (!this.worldSystem) {
            return;
        }
        const spawnPoints = this.worldSystem.getSpawnPointsAround(playerWorld, this.worldSystem.viewRadius);
        const active = [];
        spawnPoints.forEach((spawnPoint) => {
            if (!spawnPoint?.isTrainer) {
                return;
            }
            let entry = this.trainers.find((trainer) => trainer.spawnPoint === spawnPoint);
            if (!entry) {
                entry = this.createTrainerEntry(spawnPoint);
                this.trainers.push(entry);
            }
            const screen = this.worldSystem.worldToScreen({ x: spawnPoint.x, y: spawnPoint.y }, playerWorld);
            entry.worldPos = { x: spawnPoint.x, y: spawnPoint.y };
            entry.circle.x = screen.x;
            entry.circle.y = screen.y;
            entry.nameText.x = screen.x;
            entry.nameText.y = screen.y - 20;
            entry.circle.setVisible(true);
            entry.nameText.setVisible(true);
            active.push(entry);
        });

        this.trainers.forEach((entry) => {
            if (!active.includes(entry)) {
                entry.circle.setVisible(false);
                entry.nameText.setVisible(false);
            }
        });
    }

    createTrainerEntry(spawnPoint) {
        const circle = this.scene.add.circle(0, 0, 18, 0xfacc15, 0.95);
        circle.setStrokeStyle(1, 0x92400e);
        circle.setDepth(11);
        const title = spawnPoint.trainerType ? `${spawnPoint.trainerType} Trainer` : 'Trainer';
        const nameText = this.scene.add.text(0, 0, title, {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#fde68a'
        }).setOrigin(0.5, 1);
        nameText.setDepth(12);
        return {
            spawnPoint,
            worldPos: { x: spawnPoint.x, y: spawnPoint.y },
            circle,
            nameText,
            lastContactAt: -Infinity
        };
    }
}
