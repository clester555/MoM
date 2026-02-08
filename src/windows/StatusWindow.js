import { BaseWindow } from "./BaseWindow.js";

export class StatusWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        this.playerHpText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '18px',
            color: '#d8f3dc'
        }).setOrigin(0, 0.5);
        this.playerTitleText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '14px',
            color: '#cbd5f5'
        }).setOrigin(0, 0.5);
        this.playerStatsText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '13px',
            color: '#e2e8f0'
        }).setOrigin(0, 0.5);
        this.targetText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '16px',
            color: '#fef3c7'
        }).setOrigin(0, 0.5);
        this.targetStatsText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '13px',
            color: '#e2e8f0'
        }).setOrigin(0, 0.5);
        this.targetHpText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '16px',
            color: '#fde68a'
        }).setOrigin(0, 0.5);
        this.targetGearText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '14px',
            color: '#f3f4f6'
        }).setOrigin(0, 0.5);
        this.searchButton = scene.add.rectangle(0, 0, 100, 20, 0x1f2937, 0.95).setOrigin(0, 0.5);
        this.searchButton.setStrokeStyle(1, 0x64748b);
        this.searchButton.setInteractive({ useHandCursor: true });
        this.searchLabel = scene.add.text(0, 0, 'Search', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0, 0.5);
        this.searchEnabled = false;
        this.onSearch = () => {};
        this.searchButton.on('pointerdown', () => {
            if (this.searchEnabled) {
                this.onSearch();
            }
        });
        this.content.add([
            this.playerHpText,
            this.playerTitleText,
            this.playerStatsText,
            this.targetText,
            this.targetStatsText,
            this.targetHpText,
            this.targetGearText,
            this.searchButton,
            this.searchLabel
        ]);
        this.addResizeListener(() => this.layout());
        this.layout();
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startX = -(width / 2) + 16;
        const startY = -(height / 2) + this.titleBarHeight + 14;

        this.playerHpText.x = startX;
        this.playerHpText.y = startY;
        this.playerTitleText.x = startX;
        this.playerTitleText.y = startY + 20;
        this.playerStatsText.x = startX;
        this.playerStatsText.y = startY + 40;
        this.targetText.x = startX;
        this.targetText.y = startY + 64;
        this.targetStatsText.x = startX;
        this.targetStatsText.y = startY + 84;
        this.targetHpText.x = startX;
        this.targetHpText.y = startY + 104;
        this.targetGearText.x = startX;
        this.targetGearText.y = startY + 122;
        this.searchButton.x = startX;
        this.searchButton.y = startY + 142;
        this.searchLabel.x = startX + 8;
        this.searchLabel.y = this.searchButton.y;
    }

    setSearchHandler(handler) {
        this.onSearch = handler || (() => {});
    }

    update({ player, enemy, target, gatherInfo }) {
        this.playerHpText.setText(`Player HP: ${player.hp}/${player.maxHp}`);
        const title = player.title
            || (player.getProfessionTitle ? player.getProfessionTitle() : 'Adventurer');
        this.playerTitleText.setText(`Title: ${title}`);
        const dmg = typeof player.displayDamage === 'number' ? player.displayDamage : (player.attack || 0);
        this.playerStatsText.setText(`Lvl ${player.level || 1}  ATK ${player.attack || 0}  DEF ${player.defense || 0}  DMG ${dmg}  SPD ${player.speed || 0}`);
        if (gatherInfo) {
            this.targetText.setVisible(true);
            this.targetStatsText.setVisible(true);
            this.targetHpText.setVisible(true);
            this.targetGearText.setVisible(true);
            this.targetText.setText(`Target: ${gatherInfo.name || '--'}`);
            this.targetStatsText.setText(`Find: ${gatherInfo.item || '--'}\nChance: ${gatherInfo.chance || '--'}`);
            this.targetHpText.setText('');
            if (gatherInfo.actionText) {
                this.targetGearText.setText(gatherInfo.actionText);
            } else {
                this.targetGearText.setText('');
            }
            const showButton = !!gatherInfo.showButton;
            this.searchButton.setVisible(showButton);
            this.searchLabel.setVisible(showButton);
            this.searchEnabled = !!gatherInfo.buttonEnabled;
            this.searchButton.setFillStyle(this.searchEnabled ? 0x1f2937 : 0x111827, 0.95);
            this.searchLabel.setColor(this.searchEnabled ? '#e2e8f0' : '#94a3b8');
            if (gatherInfo.buttonLabel) {
                this.searchLabel.setText(gatherInfo.buttonLabel);
            } else {
                this.searchLabel.setText('Search');
            }
            return;
        }

        this.searchButton.setVisible(false);
        this.searchLabel.setVisible(false);
        this.searchEnabled = false;

        if (target) {
            this.targetText.setVisible(true);
            this.targetStatsText.setVisible(true);
            this.targetHpText.setVisible(true);
            this.targetGearText.setVisible(true);
            this.targetText.setText(`Target: ${target.name || 'Enemy'}`);
            const targetDamage = target.weaponDamage || target.unarmedDamage || target.attack || 0;
            this.targetStatsText.setText(`ATK ${target.attack || 0}  DEF ${target.defense || 0}  DMG ${targetDamage}`);
            this.targetHpText.setText(`Target HP: ${target.hp}/${target.maxHp}`);
            if (target.equipment && target.equipment.length > 0) {
                this.targetGearText.setText(`Gear: ${target.equipment.join(', ')}`);
            } else {
                this.targetGearText.setText(`Gear: --`);
            }
        } else {
            this.targetText.setVisible(false);
            this.targetStatsText.setVisible(false);
            this.targetHpText.setVisible(false);
            this.targetGearText.setVisible(false);
        }
    }
}
