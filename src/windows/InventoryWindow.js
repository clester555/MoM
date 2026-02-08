import { BaseWindow } from "./BaseWindow.js";

export class InventoryWindow extends BaseWindow {
    constructor(scene, options) {
        super(scene, options);

        this.inventorySize = options.inventorySize ?? 10;
        this.onSlotClick = (index) => {};
        this.onSlotHover = (index) => {};
        this.onSlotRightClick = (index) => {};
        this.onEquipClick = (slotKey) => {};
        this.onEquipHover = (slotKey) => {};
        this.onEquipRightClick = (slotKey) => {};
        this.onTrash = () => {};
        this.onRead = () => {};
        this.onSpellsChange = (spells) => {};

        this.currentTab = 'inventory';
        this.availableSpells = [];
        this.activeSpells = Array(5).fill(null);
        this.selectedSpellIndex = null;
        this.skills = [];

        this.inventoryInfoBox = scene.add.rectangle(0, 0, 220, 140, 0x111827, 0.95).setOrigin(0, 0);
        this.inventoryInfoBox.setStrokeStyle(1, 0x334155);
        this.statsLeftText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '14px',
            color: '#e2e8f0',
            wordWrap: { width: 200 }
        }).setOrigin(0, 0);
        this.statsRightText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '14px',
            color: '#e2e8f0',
            wordWrap: { width: 200 }
        }).setOrigin(0, 0);

        this.equippedBox = scene.add.rectangle(0, 0, 220, 140, 0x111827, 0.95).setOrigin(0, 0);
        this.equippedBox.setStrokeStyle(1, 0x334155);
        this.itemInfoBox = scene.add.rectangle(0, 0, 220, 120, 0x111827, 0.95).setOrigin(0, 0);
        this.itemInfoBox.setStrokeStyle(1, 0x334155);
        this.itemInfoText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0',
            wordWrap: { width: 200 }
        }).setOrigin(0, 0);
        this.equipSlots = [];
        this.equipSlotLabels = [];
        this.equipItemLabels = [];
        this.equipSlotOrder = [
            'head',
            'body',
            'feet',
            'left hand',
            'right hand',
            'neck',
            'left ring',
            'right ring',
            'gloves',
            'belt'
        ];

        this.inventorySlots = [];
        this.inventorySlotLabels = [];
        this.inventorySlotsBox = scene.add.rectangle(0, 0, 220, 140, 0x111827, 0.95).setOrigin(0, 0);
        this.inventorySlotsBox.setStrokeStyle(1, 0x334155);

        this.tabInventoryBtn = scene.add.rectangle(0, 0, 110, 24, 0x1f2937, 0.95).setOrigin(0, 0);
        this.tabInventoryLabel = scene.add.text(0, 0, 'Inventory', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0, 0.5);
        this.tabSpellbookBtn = scene.add.rectangle(0, 0, 110, 24, 0x111827, 0.95).setOrigin(0, 0);
        this.tabSpellbookLabel = scene.add.text(0, 0, 'Spellbook', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#94a3b8'
        }).setOrigin(0, 0.5);
        this.tabSkillsBtn = scene.add.rectangle(0, 0, 110, 24, 0x111827, 0.95).setOrigin(0, 0);
        this.tabSkillsLabel = scene.add.text(0, 0, 'Skills', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#94a3b8'
        }).setOrigin(0, 0.5);
        this.tabInventoryBtn.setInteractive({ useHandCursor: true });
        this.tabSpellbookBtn.setInteractive({ useHandCursor: true });
        this.tabSkillsBtn.setInteractive({ useHandCursor: true });
        this.tabInventoryBtn.on('pointerdown', () => this.setTab('inventory'));
        this.tabSpellbookBtn.on('pointerdown', () => this.setTab('spellbook'));
        this.tabSkillsBtn.on('pointerdown', () => this.setTab('skills'));

        this.spellListBox = scene.add.rectangle(0, 0, 200, 180, 0x111827, 0.95).setOrigin(0, 0);
        this.spellListBox.setStrokeStyle(1, 0x334155);
        this.spellDescBox = scene.add.rectangle(0, 0, 220, 140, 0x111827, 0.95).setOrigin(0, 0);
        this.spellDescBox.setStrokeStyle(1, 0x334155);
        this.spellDescText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0',
            wordWrap: { width: 200 }
        }).setOrigin(0, 0);

        this.spellListItems = [];
        this.activeSpellSlots = [];
        this.activeSpellLabels = [];

        this.skillsBox = scene.add.rectangle(0, 0, 200, 180, 0x111827, 0.95).setOrigin(0, 0);
        this.skillsBox.setStrokeStyle(1, 0x334155);
        this.skillsText = scene.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '13px',
            color: '#e2e8f0',
            wordWrap: { width: 200 }
        }).setOrigin(0, 0);

        this.trashButton = scene.add.rectangle(0, 0, 120, 28, 0x7f1d1d, 0.95).setOrigin(0, 0);
        this.trashButton.setStrokeStyle(1, 0xf87171);
        this.trashButton.setInteractive({ useHandCursor: true });
        this.trashLabel = scene.add.text(0, 0, 'Trash Item', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#fee2e2'
        }).setOrigin(0, 0.5);
        this.trashButton.on('pointerdown', () => this.onTrash());

        this.readButton = scene.add.rectangle(0, 0, 120, 28, 0x1f2937, 0.95).setOrigin(0, 0);
        this.readButton.setStrokeStyle(1, 0x64748b);
        this.readButton.setInteractive({ useHandCursor: true });
        this.readLabel = scene.add.text(0, 0, 'Use', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0, 0.5);
        this.readButton.on('pointerdown', () => this.onRead());

        this.content.add([
            this.tabInventoryBtn,
            this.tabInventoryLabel,
            this.tabSpellbookBtn,
            this.tabSpellbookLabel,
            this.tabSkillsBtn,
            this.tabSkillsLabel,
            this.inventoryInfoBox,
            this.statsLeftText,
            this.statsRightText,
            this.equippedBox,
            this.itemInfoBox,
            this.itemInfoText,
            this.inventorySlotsBox,
            this.spellListBox,
            this.spellDescBox,
            this.spellDescText,
            this.skillsBox,
            this.skillsText,
            this.trashButton,
            this.trashLabel,
            this.readButton,
            this.readLabel
        ]);

        this.resizeHandle.setVisible(false);
        this.resizeHandle.disableInteractive();
        this.titleBar.setVisible(false);
        this.titleText.setVisible(false);
        this.bg.setInteractive({ useHandCursor: true });
        this.dragHandle = this.bg;

        this.addResizeListener(() => this.layout());
        this.layout();
        this.setTab('inventory');
        this.updateSpellbookUI();
    }

    setCallbacks({ onSlotClick, onSlotHover }) {
        this.onSlotClick = onSlotClick || (() => {});
        this.onSlotHover = onSlotHover || (() => {});
    }

    setEquipCallbacks({ onEquipClick, onEquipHover }) {
        this.onEquipClick = onEquipClick || (() => {});
        this.onEquipHover = onEquipHover || (() => {});
    }

    setContextCallbacks({ onSlotRightClick, onEquipRightClick }) {
        this.onSlotRightClick = onSlotRightClick || (() => {});
        this.onEquipRightClick = onEquipRightClick || (() => {});
    }

    setTrashCallback(onTrash) {
        this.onTrash = onTrash || (() => {});
    }

    setReadCallback(onRead) {
        this.onRead = onRead || (() => {});
    }

    setSpellCallbacks({ onSpellsChange }) {
        this.onSpellsChange = onSpellsChange || (() => {});
    }

    setSpells(spells) {
        this.availableSpells = Array.isArray(spells) ? spells : [];
        if (this.selectedSpellIndex !== null && this.selectedSpellIndex >= this.availableSpells.length) {
            this.selectedSpellIndex = null;
        }
        this.layout();
        this.updateSpellbookUI();
    }

    setActiveSpells(spells) {
        this.activeSpells = Array.isArray(spells) ? spells.slice(0, 5) : Array(5).fill(null);
        while (this.activeSpells.length < 5) {
            this.activeSpells.push(null);
        }
        this.updateSpellbookUI();
    }

    getActiveSpells() {
        return this.activeSpells.slice();
    }

    setInventorySize(size) {
        this.inventorySize = size;
        this.layout();
    }

    layout() {
        const width = this.bg.width;
        const height = this.bg.height;
        const startX = -(width / 2) + 16;
        const startY = -(height / 2) + 12;
        const tabHeight = this.tabInventoryBtn.height;
        const layoutShiftY = -8;
        const contentStartY = startY + tabHeight + 4 + layoutShiftY;

        this.tabInventoryBtn.x = startX;
        this.tabInventoryBtn.y = -(height / 2);
        this.tabInventoryLabel.x = this.tabInventoryBtn.x + 8;
        this.tabInventoryLabel.y = this.tabInventoryBtn.y + this.tabInventoryBtn.height / 2;
        this.tabSpellbookBtn.x = startX + this.tabInventoryBtn.width + 8;
        this.tabSpellbookBtn.y = this.tabInventoryBtn.y;
        this.tabSpellbookLabel.x = this.tabSpellbookBtn.x + 8;
        this.tabSpellbookLabel.y = this.tabSpellbookBtn.y + this.tabSpellbookBtn.height / 2;
        this.tabSkillsBtn.x = this.tabSpellbookBtn.x + this.tabSpellbookBtn.width + 8;
        this.tabSkillsBtn.y = this.tabInventoryBtn.y;
        this.tabSkillsLabel.x = this.tabSkillsBtn.x + 8;
        this.tabSkillsLabel.y = this.tabSkillsBtn.y + this.tabSkillsBtn.height / 2;

        const panelGap = 12;
        const innerWidth = width - 32;
        const minPanelWidth = 150;
        const minEquipWidth = 160;
        let leftPanelWidth = Math.min(220, Math.floor((innerWidth - panelGap * 2 - minEquipWidth) / 2));
        let rightPanelWidth = Math.min(230, Math.floor((innerWidth - panelGap * 2 - minEquipWidth) / 2));
        leftPanelWidth = Math.max(minPanelWidth, leftPanelWidth);
        rightPanelWidth = Math.max(minPanelWidth, rightPanelWidth);
        let equipPanelWidth = Math.min(240, innerWidth - leftPanelWidth - rightPanelWidth - panelGap * 2);
        if (equipPanelWidth < minEquipWidth) {
            const deficit = minEquipWidth - equipPanelWidth;
            const shrinkLeft = Math.min(deficit / 2, leftPanelWidth - minPanelWidth);
            const shrinkRight = Math.min(deficit - shrinkLeft, rightPanelWidth - minPanelWidth);
            leftPanelWidth -= shrinkLeft;
            rightPanelWidth -= shrinkRight;
            equipPanelWidth = innerWidth - leftPanelWidth - rightPanelWidth - panelGap * 2;
        }
        equipPanelWidth = Math.max(minEquipWidth, equipPanelWidth);
        const leftX = startX;
        const rightX = startX + innerWidth - rightPanelWidth;
        const equipX = leftX + leftPanelWidth + panelGap;
        const topPanelHeight = Math.max(140, Math.min(180, height / 2 - 32));

        this.itemInfoBox.x = leftX;
        this.itemInfoBox.y = contentStartY;
        this.itemInfoBox.width = leftPanelWidth;
        this.itemInfoBox.height = topPanelHeight;
        this.itemInfoText.x = this.itemInfoBox.x + 10;
        this.itemInfoText.y = this.itemInfoBox.y + 8;
        this.itemInfoText.setWordWrapWidth(this.itemInfoBox.width - 20);

        this.inventoryInfoBox.x = rightX;
        this.inventoryInfoBox.y = contentStartY;
        this.inventoryInfoBox.width = rightPanelWidth;
        this.inventoryInfoBox.height = topPanelHeight;
        const statsColumnGap = 10;
        const statsColumnWidth = Math.max(60, Math.floor((rightPanelWidth - 20 - statsColumnGap) / 2));
        this.statsLeftText.x = this.inventoryInfoBox.x + 10;
        this.statsLeftText.y = contentStartY + 10;
        this.statsLeftText.setWordWrapWidth(statsColumnWidth);
        this.statsRightText.x = this.statsLeftText.x + statsColumnWidth + statsColumnGap;
        this.statsRightText.y = contentStartY + 10;
        this.statsRightText.setWordWrapWidth(statsColumnWidth);

        this.trashButton.x = leftX;
        this.trashButton.y = this.itemInfoBox.y + this.itemInfoBox.height + 8;
        this.trashLabel.x = this.trashButton.x + 8;
        this.trashLabel.y = this.trashButton.y + this.trashButton.height / 2;

        this.readButton.x = this.trashButton.x + this.trashButton.width + 8;
        this.readButton.y = this.trashButton.y;
        this.readLabel.x = this.readButton.x + 8;
        this.readLabel.y = this.readButton.y + this.readButton.height / 2;

        this.spellListBox.x = startX;
        this.spellListBox.y = contentStartY;
        this.spellListBox.width = 230;
        this.spellListBox.height = height / 2 - 32;

        this.spellDescBox.x = startX + 250;
        this.spellDescBox.y = contentStartY;
        this.spellDescBox.width = width - 276;
        this.spellDescBox.height = 140;
        this.spellDescText.x = this.spellDescBox.x + 10;
        this.spellDescText.y = this.spellDescBox.y + 10;
        this.spellDescText.setWordWrapWidth(this.spellDescBox.width - 20);

        this.skillsBox.x = startX;
        this.skillsBox.y = contentStartY;
        this.skillsBox.width = width - 32;
        const contentBottom = (height / 2) - 12;
        this.skillsBox.height = Math.max(120, contentBottom - contentStartY);
        this.skillsText.x = this.skillsBox.x + 10;
        this.skillsText.y = this.skillsBox.y + 10;
        this.skillsText.setWordWrapWidth(this.skillsBox.width - 20);


        this.spellListItems.forEach((item) => item.destroy());
        this.spellListItems = [];
        const listStartX = this.spellListBox.x + 10;
        let listY = this.spellListBox.y + 10;
        this.availableSpells.forEach((spell, index) => {
            const level = typeof spell.level === 'number' ? spell.level : 0;
            const labelText = level > 0 ? `${spell.name} (Lv ${level})` : spell.name;
            const text = this.scene.add.text(listStartX, listY, spell.name, {
                fontFamily: 'Georgia, serif',
                fontSize: '12px',
                color: '#e2e8f0'
            }).setOrigin(0, 0);
            text.setText(labelText);
            text.setInteractive({ useHandCursor: true });
            text.on('pointerdown', () => {
                this.selectedSpellIndex = index;
                this.updateSpellbookUI();
            });
            this.content.add(text);
            this.spellListItems.push(text);
            listY += 18;
        });

        this.activeSpellSlots.forEach((slot) => slot.destroy());
        this.activeSpellLabels.forEach((label) => label.destroy());
        this.activeSpellSlots = [];
        this.activeSpellLabels = [];

        const spellSlotsStartY = this.spellDescBox.y + this.spellDescBox.height + 12;
        const slotSize = 44;
        const gap = 8;
        const slotsTotalWidth = slotSize * 5 + gap * 4;
        const slotsStartX = this.spellDescBox.x + Math.max(0, (this.spellDescBox.width - slotsTotalWidth) / 2);
        for (let i = 0; i < 5; i += 1) {
            const x = slotsStartX + i * (slotSize + gap);
            const y = spellSlotsStartY;
            const box = this.scene.add.rectangle(x, y, slotSize, slotSize, 0x1f2937, 0.95).setOrigin(0, 0);
            box.setStrokeStyle(1, 0x334155);
            box.setInteractive({ useHandCursor: true });
            const label = this.scene.add.text(x + 6, y + 6, '', {
                fontFamily: 'Georgia, serif',
                fontSize: '10px',
                color: '#e2e8f0',
                wordWrap: { width: slotSize - 10 }
            }).setOrigin(0, 0);
            box.on('pointerdown', () => {
                if (this.selectedSpellIndex === null) {
                    return;
                }
                this.activeSpells[i] = this.availableSpells[this.selectedSpellIndex] || null;
                this.updateSpellbookUI();
            });
            this.content.add([box, label]);
            this.activeSpellSlots.push(box);
            this.activeSpellLabels.push(label);
        }

        this.equippedBox.x = equipX;
        this.equippedBox.y = contentStartY;
        this.equippedBox.width = equipPanelWidth;
        const desiredEquipSlotSize = 80;
        const equipGap = 8;
        this.equippedBox.height = topPanelHeight;
        const equipStartX = this.equippedBox.x + 10;
        const equipStartY = this.equippedBox.y + 10;
        const equipWidth = this.equippedBox.width - 20;
        const equipHeight = this.equippedBox.height - 20;
        const maxByWidth = Math.floor((equipWidth - equipGap * 2) / 3);
        const maxByHeight = Math.floor((equipHeight - equipGap * 3) / 4);
        const equipSlotSize = Math.min(desiredEquipSlotSize, maxByWidth, maxByHeight);

        this.equipSlots.forEach((slot) => slot.destroy());
        this.equipSlotLabels.forEach((label) => label.destroy());
        this.equipItemLabels.forEach((label) => label.destroy());
        this.equipSlots = [];
        this.equipSlotLabels = [];
        this.equipItemLabels = [];

        const leftColumnX = equipStartX;
        const centerColumnX = equipStartX + equipSlotSize + equipGap;
        const rightColumnX = equipStartX + equipWidth - equipSlotSize;
        const rightHandX = centerColumnX + equipSlotSize + equipGap;

        const columnStartY = equipStartY;
        const row1Y = columnStartY;
        const row2Y = columnStartY + equipSlotSize + equipGap;
        const row3Y = columnStartY + (equipSlotSize + equipGap) * 2;
        const row4Y = columnStartY + (equipSlotSize + equipGap) * 3;
        const row5Y = columnStartY + (equipSlotSize + equipGap) * 4;

        const positions = {
            head: { x: centerColumnX, y: row1Y },
            body: { x: centerColumnX, y: row2Y },
            belt: { x: centerColumnX, y: row3Y },
            feet: { x: centerColumnX, y: row4Y },
            'left hand': { x: leftColumnX, y: row2Y },
            'right hand': { x: rightHandX, y: row2Y },
            neck: { x: rightColumnX, y: row1Y },
            'left ring': { x: rightColumnX, y: row2Y },
            'right ring': { x: rightColumnX, y: row3Y },
            gloves: { x: rightColumnX, y: row4Y }
        };

        this.equipSlotOrder.forEach((slotKey) => {
            const pos = positions[slotKey];
            if (!pos) {
                return;
            }
            if (pos.y + equipSlotSize > equipStartY + equipHeight) {
                return;
            }
            const box = this.scene.add.rectangle(pos.x, pos.y, equipSlotSize, equipSlotSize, 0x1f2937, 0.95).setOrigin(0, 0);
            box.setStrokeStyle(1, 0x334155);
            box.setInteractive({ useHandCursor: true });
            const label = this.scene.add.text(pos.x + 4, pos.y + 4, slotKey, {
                fontFamily: 'Georgia, serif',
                fontSize: '9px',
                color: '#94a3b8',
                wordWrap: { width: equipSlotSize - 8 }
            }).setOrigin(0, 0);
            const itemLabel = this.scene.add.text(pos.x + 4, pos.y + 20, '', {
                fontFamily: 'Georgia, serif',
                fontSize: '10px',
                color: '#e2e8f0',
                wordWrap: { width: equipSlotSize - 8 }
            }).setOrigin(0, 0);

            box.on('pointerdown', (pointer) => {
                if (pointer.rightButtonDown()) {
                    this.onEquipRightClick(slotKey);
                } else {
                    this.onEquipClick(slotKey);
                }
            });
            box.on('pointerover', () => this.onEquipHover(slotKey));
            box.on('pointerout', () => this.onEquipHover(null));

            this.content.add([box, label, itemLabel]);
            this.equipSlots.push(box);
            this.equipSlotLabels.push(label);
            this.equipItemLabels.push(itemLabel);
        });

        const infoGap = 12;
        const minInfoX = this.inventoryInfoBox.x + this.inventoryInfoBox.width + infoGap;
        let infoPanelWidth = 220;
        let infoBoxX = this.equippedBox.x - infoPanelWidth - infoGap;
        if (infoBoxX < minInfoX) {
            infoPanelWidth = Math.max(160, this.equippedBox.x - minInfoX - infoGap);
            infoBoxX = this.equippedBox.x - infoPanelWidth - infoGap;
        }
        this.inventorySlotsBox.x = leftX;
        this.inventorySlotsBox.y = this.trashButton.y + this.trashButton.height + 10;
        this.inventorySlotsBox.width = innerWidth;
        this.inventorySlotsBox.height = Math.max(120, height / 2 - 42);

        const inventorySlotsStartY = this.inventorySlotsBox.y + 10;
        const slotsWidth = width - 32;
        const inventorySlotSize = 44;
        const inventoryGap = 6;
        const inventoryRows = 2;
        const inventoryCols = 10;
        const totalWidth = inventoryCols * inventorySlotSize + (inventoryCols - 1) * inventoryGap;
        const gridStartX = startX + Math.max(0, (slotsWidth - totalWidth) / 2);

        this.inventorySlots.forEach((slot) => slot.destroy());
        this.inventorySlotLabels.forEach((label) => label.destroy());
        this.inventorySlots = [];
        this.inventorySlotLabels = [];

        for (let i = 0; i < this.inventorySize; i += 1) {
            const row = Math.floor(i / inventoryCols);
            const col = i % inventoryCols;
            const x = gridStartX + col * (inventorySlotSize + inventoryGap);
            const y = inventorySlotsStartY + row * (inventorySlotSize + inventoryGap);
            const box = this.scene.add.rectangle(x, y, inventorySlotSize, inventorySlotSize, 0x1f2937, 0.95).setOrigin(0, 0);
            box.setStrokeStyle(1, 0x334155);
            box.setInteractive({ useHandCursor: true });
            const label = this.scene.add.text(x + 6, y + 6, '', {
                fontFamily: 'Georgia, serif',
                fontSize: '11px',
                color: '#e2e8f0',
                wordWrap: { width: inventorySlotSize - 8 }
            }).setOrigin(0, 0);

            box.on('pointerdown', (pointer) => {
                if (pointer.rightButtonDown()) {
                    this.onSlotRightClick(i);
                } else {
                    this.onSlotClick(i);
                }
            });
            box.on('pointerover', () => this.onSlotHover(i));
            box.on('pointerout', () => this.onSlotHover(null));

            this.content.add([box, label]);
            this.inventorySlots.push(box);
            this.inventorySlotLabels.push(label);
        }

        this.setTab(this.currentTab);
    }

    update({ player, inventory, selectedIndex, hoveredIndex, cursorItem, equipped, formatStats, hoveredEquipSlot, skills }) {
        if (Array.isArray(skills)) {
            this.skills = skills;
        }
        if (this.currentTab === 'spellbook') {
            this.updateSpellbookUI();
            return;
        }
        if (this.currentTab === 'skills') {
            this.updateSkillsUI();
            return;
        }
        this.inventorySlotLabels.forEach((label, index) => {
            const item = inventory[index];
            label.setText(item ? item.name : '');
            label.setColor(this.getElementColorForItem(item));
            if (selectedIndex === index) {
                this.inventorySlots[index].setStrokeStyle(2, 0x94a3b8);
            } else if (hoveredIndex === index) {
                this.inventorySlots[index].setStrokeStyle(2, 0x64748b);
            } else {
                this.inventorySlots[index].setStrokeStyle(1, 0x334155);
            }
        });

        const slotEntries = this.equipSlotOrder.slice(0, this.equipSlots.length);
        slotEntries.forEach((slotKey, index) => {
            const item = equipped[slotKey];
            if (this.equipItemLabels[index]) {
                this.equipItemLabels[index].setText(item ? item.name : '');
                this.equipItemLabels[index].setColor(this.getElementColorForItem(item));
            }
            if (this.equipSlots[index]) {
                if (hoveredEquipSlot === slotKey) {
                    this.equipSlots[index].setStrokeStyle(2, 0x64748b);
                } else {
                    this.equipSlots[index].setStrokeStyle(1, 0x334155);
                }
            }
        });

        let hoveredItem = null;
        if (hoveredIndex !== null && hoveredIndex !== undefined) {
            hoveredItem = inventory[hoveredIndex] || null;
        }
        if (!hoveredItem && hoveredEquipSlot) {
            hoveredItem = equipped[hoveredEquipSlot] || null;
        }
        const selectedItem = selectedIndex !== null && selectedIndex !== undefined
            ? inventory[selectedIndex] || null
            : null;
        const infoItem = hoveredItem || selectedItem || cursorItem || null;
        this.setItemInfo(infoItem, formatStats);

        const leftLines = [
            `Level: ${player.level ?? 1}`,
            `HP: ${player.hp}/${player.maxHp}`,
            `ATK: ${player.attack}`,
            `DEF: ${player.defense}`,
            `DMG: ${typeof player.displayDamage === 'number' ? player.displayDamage : (player.damage?.physical ?? player.attack)}`,
            `Speed: ${player.speed ?? 0}`,
            `Regen: ${player.regen ?? 0}`,
            ((player.damage?.heat ?? player.damage?.fire ?? 0) > 0) ? `Heat: ${player.damage.heat ?? player.damage?.fire ?? 0}` : '',
            (player.damage?.cold ?? 0) > 0 ? `Cold: ${player.damage.cold}` : '',
            (player.damage?.energy ?? 0) > 0 ? `Energy: ${player.damage.energy}` : '',
            (player.damage?.poison ?? 0) > 0 ? `Poison: ${player.damage.poison}` : '',
            (player.damage?.acid ?? 0) > 0 ? `Acid: ${player.damage.acid}` : '',
            `Gold: ${player.gold}`
        ].filter((line) => line !== '');

        const rightLines = [
            `Resistances`,
            `Magic: ${player.resist?.magic ?? 0}`,
            `Heat: ${player.resist?.heat ?? player.resist?.fire ?? 0}`,
            `Cold: ${player.resist?.cold ?? 0}`,
            `Energy: ${player.resist?.energy ?? 0}`,
            `Poison: ${player.resist?.poison ?? 0}`,
            `Acid: ${player.resist?.acid ?? 0}`
        ];

        this.statsLeftText.setText(leftLines.join('\n'));
        this.statsRightText.setText(rightLines.join('\n'));
    }

    setTab(tab) {
        if (tab === 'spellbook' || tab === 'skills') {
            this.currentTab = tab;
        } else {
            this.currentTab = 'inventory';
        }
        const inventoryVisible = this.currentTab === 'inventory';

        this.updateSpellbookUI();
        this.updateSkillsUI();

        this.inventoryInfoBox.setVisible(inventoryVisible);
        this.statsLeftText.setVisible(inventoryVisible);
        this.statsRightText.setVisible(inventoryVisible);
        this.equippedBox.setVisible(inventoryVisible);
        this.itemInfoBox.setVisible(inventoryVisible);
        this.itemInfoText.setVisible(inventoryVisible);
        this.trashButton.setVisible(inventoryVisible);
        this.trashLabel.setVisible(inventoryVisible);
        this.readButton.setVisible(inventoryVisible);
        this.readLabel.setVisible(inventoryVisible);
        this.inventorySlots.forEach((slot) => slot.setVisible(inventoryVisible));
        this.inventorySlotLabels.forEach((label) => label.setVisible(inventoryVisible));
        this.equipSlots.forEach((slot) => slot.setVisible(inventoryVisible));
        this.equipSlotLabels.forEach((label) => label.setVisible(inventoryVisible));
        this.equipItemLabels.forEach((label) => label.setVisible(inventoryVisible));

        const spellVisible = this.currentTab === 'spellbook';
        this.spellListBox.setVisible(spellVisible);
        this.spellDescBox.setVisible(spellVisible);
        this.spellDescText.setVisible(spellVisible);
        this.spellListItems.forEach((item) => item.setVisible(spellVisible));
        this.activeSpellSlots.forEach((slot) => slot.setVisible(spellVisible));
        this.activeSpellLabels.forEach((label) => label.setVisible(spellVisible));

        const skillsVisible = this.currentTab === 'skills';
        this.skillsBox.setVisible(skillsVisible);
        this.skillsText.setVisible(skillsVisible);

        this.tabInventoryBtn.setFillStyle(inventoryVisible ? 0x1f2937 : 0x111827, 0.95);
        this.tabInventoryLabel.setColor(inventoryVisible ? '#e2e8f0' : '#94a3b8');
        this.tabSpellbookBtn.setFillStyle(spellVisible ? 0x1f2937 : 0x111827, 0.95);
        this.tabSpellbookLabel.setColor(spellVisible ? '#e2e8f0' : '#94a3b8');
        this.tabSkillsBtn.setFillStyle(skillsVisible ? 0x1f2937 : 0x111827, 0.95);
        this.tabSkillsLabel.setColor(skillsVisible ? '#e2e8f0' : '#94a3b8');
    }

    updateSpellbookUI() {
        this.spellListItems.forEach((item, index) => {
            const isSelected = index === this.selectedSpellIndex;
            item.setColor(isSelected ? '#f8fafc' : '#e2e8f0');
        });
        if (this.selectedSpellIndex !== null && this.availableSpells[this.selectedSpellIndex]) {
            const spell = this.availableSpells[this.selectedSpellIndex];
            this.spellDescText.setText(`${spell.name}\n${spell.desc}`);
        } else {
            this.spellDescText.setText('Select a spell to view details.');
        }
        this.activeSpellLabels.forEach((label, index) => {
            const spell = this.activeSpells[index];
            label.setText(spell ? spell.name : '');
        });
        this.onSpellsChange(this.activeSpells.slice());
    }

    updateSkillsUI() {
        if (!Array.isArray(this.skills) || this.skills.length === 0) {
            this.skillsText.setText('No skills yet.');
            return;
        }
        const lines = this.skills.map((skill) => {
            const name = skill.name || 'Skill';
            const value = typeof skill.value === 'number' ? skill.value : 0;
            const capText = typeof skill.cap === 'number' ? ` / ${skill.cap}` : '';
            return `${name}: ${value}${capText}`;
        });
        this.skillsText.setText(lines.join('\n'));
    }


    setItemInfo(item, formatStats) {
        if (!this.itemInfoText) {
            return;
        }
        if (!item) {
            this.itemInfoText.setText('Hover over an item to see details.');
            return;
        }
        const format = typeof formatStats === 'function' ? formatStats : (() => '');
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
        const statsText = item.stats && Object.keys(item.stats).length > 0 ? `Bonus: ${format(item.stats)}` : '';
        const lines = [
            item.name,
            item.desc || '',
            weaponLine,
            damageLine,
            elementalLine,
            armorLine,
            defenseLine,
            allowedText,
            statsText
        ].filter((line) => line !== '');
        this.itemInfoText.setText(lines.join('\n'));
    }
}
