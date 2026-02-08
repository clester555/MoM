import { BaseWindow } from "./BaseWindow.js";

export class ItemInfoWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        this.infoText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '14px',
            color: '#e2e8f0',
            wordWrap: { width: 240 }
        }).setOrigin(0, 0);

        this.content.add(this.infoText);
        this.addResizeListener(() => this.layout());
        this.layout();
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startX = -(width / 2) + 12;
        const startY = -(height / 2) + this.titleBarHeight + 12;
        this.infoText.x = startX;
        this.infoText.y = startY;
        this.infoText.setWordWrapWidth(width - 24);
    }

    setItem(item, formatStats) {
        if (!item) {
            this.infoText.setText('No item.');
            return;
        }
        const isWeapon = item.type === 'weapon';
        const isArmor = item.type === 'armor';
        const weaponLine = isWeapon ? `Weapon: ${item.weaponType || 'Weapon'}` : '';
        const damageLine = isWeapon ? `Damage: ${item.damage || 0}` : '';
        const elementalLine = isWeapon && item.elementalType && item.elementalDamage
            ? `Element: ${item.elementalType} +${item.elementalDamage}`
            : '';
        const armorLine = isArmor ? `Armor: ${item.material || 'Armor'}` : '';
        const defenseLine = isArmor ? `Defense: ${item.defense || item.stats?.defense || 0}` : '';
        const allowedText = item.allowedSlots?.length ? `Slot: ${item.allowedSlots.join(', ')}` : '';
        const statsText = item.stats && Object.keys(item.stats).length > 0 ? `Bonus: ${formatStats(item.stats)}` : '';
        const lines = [
            item.name,
            '',
            item.desc || '',
            '',
            weaponLine,
            damageLine,
            elementalLine,
            armorLine,
            defenseLine,
            allowedText,
            statsText
        ].filter((line) => line !== '');
        this.infoText.setText(lines.join('\n'));
    }
}
