import { CombatWindow } from "../windows/CombatWindow.js";
import { SettingsWindow } from "../windows/SettingsWindow.js";
import { InventoryWindow } from "../windows/InventoryWindow.js";
import { LootWindow } from "../windows/LootWindow.js";
import { HudWindow } from "../windows/HudWindow.js";
import { StatusWindow } from "../windows/StatusWindow.js";
import { MessageWindow } from "../windows/MessageWindow.js";
import { DebugWindow } from "../windows/DebugWindow.js";
import { TrainerWindow } from "../windows/TrainerWindow.js";
import { BuffWindow } from "../windows/BuffWindow.js";
import { CaveWindow } from "../windows/CaveWindow.js";
import { TownWindow } from "../windows/TownWindow.js";
import { VoicePickerWindow } from "../windows/VoicePickerWindow.js";
import { MinimapWindow } from "../windows/MinimapWindow.js";
import { UIController } from "../systems/UIController.js";
import { getLeftPanelLayout } from "./layout.js";

export class UIBuilder {
    constructor(scene, { inventorySize, choiceCount, centerHud, onDrag, onResize }) {
        this.scene = scene;
        this.inventorySize = inventorySize;
        this.choiceCount = choiceCount;
        this.centerHud = centerHud || (() => {});
        this.onDrag = onDrag || (() => {});
        this.onResize = onResize || (() => {});
    }

    build() {
        const { scene } = this;
        const combatWindow = new CombatWindow(scene, {
            x: 610,
            y: 560,
            width: 560,
            height: 260,
            title: 'Combat Challenge',
            showClose: false,
            choiceCount: this.choiceCount
        });
        combatWindow.container.setDepth(20);

        const settingsWindow = new SettingsWindow(scene, {
            x: 220,
            y: 520,
            width: 300,
            height: 300,
            title: 'Settings'
        });
        settingsWindow.container.setDepth(20);

        const voicePickerWindow = new VoicePickerWindow(scene, {
            x: 520,
            y: 420,
            width: 460,
            height: 360,
            title: 'Voice Picker'
        });
        voicePickerWindow.container.setDepth(25);
        voicePickerWindow.setVisible(false);

        const inventoryWindow = new InventoryWindow(scene, {
            x: 720,
            y: 430,
            width: Math.floor(scene.scale.width * 0.6),
            height: 440,
            title: '',
            inventorySize: this.inventorySize
        });
        inventoryWindow.container.setDepth(20);

        const lootWindow = new LootWindow(scene, {
            x: 600,
            y: 420,
            width: 420,
            height: 260,
            title: 'Loot Found'
        });
        lootWindow.container.setDepth(20);

        const hudWindow = new HudWindow(scene, {
            x: scene.scale.width / 2,
            y: 42,
            title: ''
        });
        hudWindow.container.y = hudWindow.bg.height / 2 + 10;
        hudWindow.container.setDepth(30);

        const panelLayout = getLeftPanelLayout(scene);

        const statusWindow = new StatusWindow(scene, {
            x: panelLayout.status.x,
            y: panelLayout.status.y,
            width: panelLayout.status.width,
            height: panelLayout.status.height,
            title: 'Player Status'
        });
        statusWindow.container.setDepth(20);

        const messageWindow = new MessageWindow(scene, {
            x: panelLayout.message.x,
            y: panelLayout.message.y,
            width: panelLayout.message.width,
            height: panelLayout.message.height,
            title: 'Messages',
            maxLines: 7,
            historyLimit: 20
        });
        messageWindow.container.setDepth(20);

        const debugWindow = new DebugWindow(scene, {
            x: 260,
            y: 360,
            width: 260,
            height: 220,
            title: 'Debug'
        });
        debugWindow.container.setDepth(20);

        const trainerWindow = new TrainerWindow(scene, {
            x: 520,
            y: 320,
            width: 320,
            height: 220,
            title: 'Trainer'
        });
        trainerWindow.container.setDepth(20);

        const buffWindow = new BuffWindow(scene, {
            x: 720,
            y: 160,
            width: 260,
            height: 160,
            title: 'Buffs'
        });
        buffWindow.container.setDepth(20);

        const caveWindow = new CaveWindow(scene, {
            x: 520,
            y: 360,
            width: 320,
            height: 180,
            title: 'Cave Entrance'
        });
        caveWindow.container.setDepth(30);

        const townWindow = new TownWindow(scene, {
            x: 520,
            y: 360,
            width: 320,
            height: 180,
            title: 'Town Gates'
        });
        townWindow.container.setDepth(30);

        const minimapWindow = new MinimapWindow(scene, {
            x: scene.scale.width / 2,
            y: scene.scale.height / 2,
            width: 720,
            height: 720,
            title: 'Minimap'
        });
        minimapWindow.container.setDepth(25);
        minimapWindow.setVisible(false);

        const uiController = new UIController({
            scene,
            windows: [
                combatWindow,
                settingsWindow,
                voicePickerWindow,
                inventoryWindow,
            lootWindow,
            statusWindow,
            messageWindow,
            debugWindow,
                trainerWindow,
                buffWindow,
                caveWindow,
                townWindow,
                minimapWindow
            ],
            hudWindow,
            centerHud: (win) => this.centerHud(win),
            onDrag: (win) => this.onDrag(win),
            onResize: (win) => this.onResize(win)
        });
        uiController.init();

        settingsWindow.setCloseHandler(() => settingsWindow.setVisible(false));
        voicePickerWindow.setCloseHandler(() => voicePickerWindow.setVisible(false));
        inventoryWindow.setCloseHandler(() => inventoryWindow.setVisible(false));
        statusWindow.setCloseHandler(() => statusWindow.setVisible(false));
        messageWindow.setCloseHandler(() => messageWindow.setVisible(false));
        debugWindow.setCloseHandler(() => debugWindow.setVisible(false));
        trainerWindow.setCloseHandler(() => trainerWindow.setVisible(false));
        buffWindow.setCloseHandler(() => buffWindow.setVisible(false));
        caveWindow.setCloseHandler(() => caveWindow.setVisible(false));
        townWindow.setCloseHandler(() => townWindow.setVisible(false));
        minimapWindow.setCloseHandler(() => minimapWindow.setVisible(false));

        return {
            combatWindow,
            settingsWindow,
            voicePickerWindow,
            inventoryWindow,
            lootWindow,
            hudWindow,
            statusWindow,
            messageWindow,
            debugWindow,
            trainerWindow,
            buffWindow,
            caveWindow,
            townWindow,
            minimapWindow,
            uiController
        };
    }
}
