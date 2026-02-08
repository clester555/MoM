export class BaseWindow {
    constructor(scene, { x, y, width, height, title, minWidth = 320, minHeight = 200, showClose = true }) {
        this.scene = scene;
        this.minWidth = minWidth;
        this.minHeight = minHeight;
        this.titleBarHeight = 32;
        this.onClose = () => {};

        this.container = scene.add.container(x, y);
        this.bg = scene.add.rectangle(0, 0, width, height, 0x0f172a, 0.95).setOrigin(0.5);
        this.titleBar = scene.add.rectangle(0, -(height / 2) + this.titleBarHeight / 2, width, this.titleBarHeight, 0x1e293b, 1).setOrigin(0.5);
        this.titleText = scene.add.text(0, -(height / 2) + this.titleBarHeight / 2, title, {
            fontFamily: 'Georgia, serif',
            fontSize: '16px',
            color: '#e2e8f0'
        }).setOrigin(0.5);

        this.content = scene.add.container(0, 0);
        this.resizeHandle = scene.add.rectangle(width / 2 - 10, height / 2 - 10, 20, 20, 0x334155, 1).setOrigin(0.5);
        this.resizeHandle.setStrokeStyle(1, 0x64748b);

        if (showClose) {
            this.closeButton = scene.add.rectangle(0, 0, 18, 18, 0x334155, 1).setOrigin(0.5);
            this.closeLabel = scene.add.text(0, 0, 'X', {
                fontFamily: 'Georgia, serif',
                fontSize: '12px',
                color: '#e2e8f0'
            }).setOrigin(0.5);
            this.closeButton.setInteractive({ useHandCursor: true });
            this.closeButton.on('pointerdown', () => this.onClose());
            this.container.add([this.bg, this.titleBar, this.titleText, this.content, this.resizeHandle, this.closeButton, this.closeLabel]);
        } else {
            this.container.add([this.bg, this.titleBar, this.titleText, this.content, this.resizeHandle]);
        }

        this.titleBar.setInteractive({ useHandCursor: true });
        this.resizeHandle.setInteractive({ useHandCursor: true });
        this.dragHandle = this.titleBar;

        this.container.windowDef = this;
        this.resizeListeners = [];

        // Ensure controls are positioned on initial render.
        this.resize(width, height);
    }

    resize(width, height) {
        const finalWidth = Math.max(width, this.minWidth);
        const finalHeight = Math.max(height, this.minHeight);

        this.bg.setSize(finalWidth, finalHeight);
        this.titleBar.setSize(finalWidth, this.titleBarHeight);
        this.titleBar.y = -(finalHeight / 2) + this.titleBarHeight / 2;
        this.titleText.y = this.titleBar.y;
        this.resizeHandle.x = finalWidth / 2 - 10;
        this.resizeHandle.y = finalHeight / 2 - 10;
        if (this.closeButton) {
            this.closeButton.x = finalWidth / 2 - 14;
            this.closeButton.y = this.titleBar.y;
            this.closeLabel.x = this.closeButton.x;
            this.closeLabel.y = this.closeButton.y;
        }

        this.resizeListeners.forEach((listener) => listener(finalWidth, finalHeight));
    }

    setVisible(visible) {
        this.container.setVisible(visible);
    }

    addResizeListener(listener) {
        if (typeof listener === 'function') {
            this.resizeListeners.push(listener);
        }
    }

    setCloseHandler(handler) {
        this.onClose = handler || (() => {});
    }

    getElementColorForItem(item) {
        const type = item?.elementalType || null;
        switch (type) {
            case 'heat':
                return '#ef4444';
            case 'cold':
                return '#60a5fa';
            case 'energy':
                return '#facc15';
            case 'poison':
                return '#22c55e';
            case 'acid':
                return '#a855f7';
            default:
                return '#e2e8f0';
        }
    }
}
