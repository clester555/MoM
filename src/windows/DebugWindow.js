import { BaseWindow } from "./BaseWindow.js";

export class DebugWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        const labelStyle = { fontFamily: 'Georgia, serif', fontSize: '16px', color: '#e2e8f0' };
        const optionStyle = { fontFamily: 'Georgia, serif', fontSize: '15px', color: '#cbd5f5' };
        const valueStyle = { fontFamily: 'Georgia, serif', fontSize: '14px', color: '#f8fafc' };

        this.debugSpawnPoints = false;
        this.onDebugChange = (enabled) => {};

        this.playerLabel = scene.add.text(0, 0, 'Player Position', labelStyle).setOrigin(0, 0.5);
        this.playerValue = scene.add.text(0, 0, 'X: 0  Y: 0', valueStyle).setOrigin(0, 0.5);

        this.biomeLabel = scene.add.text(0, 0, 'Biome', labelStyle).setOrigin(0, 0.5);
        this.biomeValue = scene.add.text(0, 0, 'Unknown', valueStyle).setOrigin(0, 0.5);

        this.spawnLabel = scene.add.text(0, 0, 'Spawn Points', labelStyle).setOrigin(0, 0.5);
        this.spawnOptions = [
            scene.add.text(0, 0, 'Visible: On', optionStyle),
            scene.add.text(0, 0, 'Visible: Off', optionStyle)
        ];
        this.spawnOptions.forEach((opt, index) => {
            opt.setInteractive({ useHandCursor: true });
            opt.on('pointerdown', () => {
                const enabled = index === 0;
                this.setDebugSpawnPoints(enabled);
                this.onDebugChange(enabled);
            });
        });

        this.content.add([
            this.playerLabel,
            this.playerValue,
            this.biomeLabel,
            this.biomeValue,
            this.spawnLabel,
            ...this.spawnOptions
        ]);

        this.addResizeListener(() => this.layout());
        this.layout();
        this.updateUI();
    }

    setCallbacks({ onDebugChange }) {
        this.onDebugChange = onDebugChange || ((enabled) => {});
    }

    setDebugSpawnPoints(enabled) {
        this.debugSpawnPoints = !!enabled;
        this.updateUI();
    }

    updateInfo({ x, y, biome }) {
        const safeX = Number.isFinite(x) ? Math.round(x) : 0;
        const safeY = Number.isFinite(y) ? Math.round(y) : 0;
        this.playerValue.setText(`X: ${safeX}  Y: ${safeY}`);
        if (biome) {
            const label = biome.charAt(0).toUpperCase() + biome.slice(1);
            this.biomeValue.setText(label);
        } else {
            this.biomeValue.setText('Unknown');
        }
    }

    updateUI() {
        const highlight = (text) => text.setColor('#f8fafc');
        const dim = (text) => text.setColor('#94a3b8');
        this.spawnOptions.forEach((opt, index) => {
            const enabled = index === 0;
            if (enabled === this.debugSpawnPoints) {
                highlight(opt);
            } else {
                dim(opt);
            }
        });
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startX = -(width / 2) + 16;
        const startY = -(height / 2) + this.titleBarHeight + 12;
        let cursorY = startY;

        this.playerLabel.x = startX;
        this.playerLabel.y = cursorY;
        cursorY += 20;
        this.playerValue.x = startX + 10;
        this.playerValue.y = cursorY;
        cursorY += 24;

        this.biomeLabel.x = startX;
        this.biomeLabel.y = cursorY;
        cursorY += 20;
        this.biomeValue.x = startX + 10;
        this.biomeValue.y = cursorY;
        cursorY += 26;

        this.spawnLabel.x = startX;
        this.spawnLabel.y = cursorY;
        cursorY += 22;
        this.spawnOptions.forEach((opt) => {
            opt.x = startX + 10;
            opt.y = cursorY;
            cursorY += 20;
        });
    }
}
