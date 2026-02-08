export class UIController {
    constructor({ scene, windows, hudWindow, centerHud, onDrag, onResize }) {
        this.scene = scene;
        this.windows = windows || [];
        this.hudWindow = hudWindow;
        this.centerHud = centerHud || (() => {});
        this.onDrag = onDrag || (() => {});
        this.onResize = onResize || (() => {});
    }

    init() {
        this.windows.forEach((win) => this.onDrag(win));
        this.windows.forEach((win) => this.onResize(win));

        if (this.hudWindow) {
            this.centerHud(this.hudWindow);
            this.hudWindow.onAutoResize = () => this.centerHud(this.hudWindow);
        }
    }

    hideAll(windows) {
        (windows || []).forEach((win) => {
            if (win && typeof win.setVisible === 'function') {
                win.setVisible(false);
            }
        });
    }
}
