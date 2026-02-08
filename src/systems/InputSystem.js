export class InputSystem {
    constructor({ scene, onToggleInventory, onToggleSettings, onOpenSpellbook, onToggleDebug, onToggleBuffs, onToggleMap, onHotkey }) {
        this.scene = scene;
        this.onToggleInventory = onToggleInventory || (() => {});
        this.onToggleSettings = onToggleSettings || (() => {});
        this.onOpenSpellbook = onOpenSpellbook || (() => {});
        this.onToggleDebug = onToggleDebug || (() => {});
        this.onToggleBuffs = onToggleBuffs || (() => {});
        this.onToggleMap = onToggleMap || (() => {});
        this.onHotkey = onHotkey || (() => {});
    }

    setupKeyboard() {
        const { scene } = this;
        scene.input.keyboard.on('keydown-I', () => this.onToggleInventory());
        scene.input.keyboard.on('keydown-O', () => this.onToggleSettings());
        scene.input.keyboard.on('keydown-B', () => this.onOpenSpellbook());
        scene.input.keyboard.on('keydown-MINUS', () => this.onToggleDebug());
        scene.input.keyboard.on('keydown-SUBTRACT', () => this.onToggleDebug());
        scene.input.keyboard.on('keydown-V', () => this.onToggleBuffs());
        scene.input.keyboard.on('keydown-M', () => this.onToggleMap());

        scene.input.keyboard.on('keydown-ONE', () => this.onHotkey(0));
        scene.input.keyboard.on('keydown-TWO', () => this.onHotkey(1));
        scene.input.keyboard.on('keydown-THREE', () => this.onHotkey(2));
        scene.input.keyboard.on('keydown-FOUR', () => this.onHotkey(3));
        scene.input.keyboard.on('keydown-FIVE', () => this.onHotkey(4));
    }

    setupPointer({ onPointerUp, onPointerMove, onPointerDown }) {
        const { scene } = this;
        if (onPointerDown) {
            scene.input.on('pointerdown', onPointerDown);
        }
        if (onPointerUp) {
            scene.input.on('pointerup', onPointerUp);
        }
        if (onPointerMove) {
            scene.input.on('pointermove', onPointerMove);
        }
    }
}
