import { InventoryWindow } from "../windows/InventoryWindow.js";
import { MessageWindow } from "../windows/MessageWindow.js";
import { StatusWindow } from "../windows/StatusWindow.js";
import { TrainerWindow } from "../windows/TrainerWindow.js";
import { BankWindow } from "../windows/BankWindow.js";
import { ShopWindow } from "../windows/ShopWindow.js";
import { getLeftPanelLayout } from "../ui/layout.js";
import { createWeapon } from "../systems/WeaponFactory.js";
import { createArmor } from "../systems/ArmorFactory.js";
import { createRing, createNecklace } from "../systems/JewelryFactory.js";

export class Town_Scene extends Phaser.Scene {
    constructor() {
        super({ key: 'town-scene' });
        this.townData = null;
        this.dragState = null;
    }

    init(data) {
        this.townData = data || {};
    }

    create() {
        this.cameras.main.setBackgroundColor('#141b22');

        const town = this.townData?.town || null;
        this.playerRef = this.townData?.player || null;
        this.inventorySystem = this.townData?.inventorySystem || null;
        this.spellSystem = this.townData?.spellSystem || null;
        this.trainerBaseCost = this.townData?.trainerBaseCost || 100;
        this.townId = this.townData?.town?.id || `${town?.tileX || 0},${town?.tileY || 0}`;
        this.townLevel = this.getBiomeLevel(town?.biome);

        this.townRadiusTiles = town?.radiusTiles || 6;
        this.townTileSize = 32;
        this.townCenterX = this.scale.width / 2;
        this.townCenterY = this.scale.height / 2;
        this.lastTrainerContactAt = -Infinity;
        this.trainerCooldownMs = 2000;
        this.lastBankContactAt = -Infinity;
        this.bankCooldownMs = 2000;

        this.generateTownLayout(town);
        this.renderTown();

        this.player = this.add.circle(this.townCenterX, this.townCenterY, 8, 0x4ea1ff);
        this.player.setDepth(5);

        const panelLayout = getLeftPanelLayout(this);

        this.messageWindow = new MessageWindow(this, {
            x: panelLayout.message.x,
            y: panelLayout.message.y,
            width: panelLayout.message.width,
            height: panelLayout.message.height,
            title: 'Messages',
            maxLines: 7,
            historyLimit: 20
        });
        this.messageWindow.container.setDepth(20);
        if (Array.isArray(this.townData?.messageLines) && this.townData.messageLines.length > 0) {
            const limit = this.messageWindow.historyLimit || 20;
            this.messageWindow.lines = this.townData.messageLines.slice(-limit);
            this.messageWindow.scrollIndex = Math.max(0, this.messageWindow.lines.length - this.messageWindow.maxLines);
            this.messageWindow.renderLines();
        }

        this.statusWindow = new StatusWindow(this, {
            x: panelLayout.status.x,
            y: panelLayout.status.y,
            width: panelLayout.status.width,
            height: panelLayout.status.height,
            title: 'Player Status'
        });
        this.statusWindow.container.setDepth(20);
        this.statusWindow.setCloseHandler(() => this.statusWindow.setVisible(false));

        const inventoryWidth = Math.floor(this.scale.width * 0.6);
        this.inventoryWindow = new InventoryWindow(this, {
            x: this.scale.width - (inventoryWidth / 2) - 20,
            y: 430,
            width: inventoryWidth,
            height: 440,
            title: '',
            inventorySize: this.inventorySystem?.inventorySize || 20
        });
        this.inventoryWindow.container.setDepth(20);
        this.inventoryWindow.setVisible(true);
        this.inventoryWindow.setCloseHandler(() => this.inventoryWindow.setVisible(false));

        this.buildCursorItem();

        this.hijackInventorySystem();
        this.syncTownSpellbook();

        this.trainerWindow = new TrainerWindow(this, {
            x: 520,
            y: 320,
            width: 320,
            height: 220,
            title: 'Trainer'
        });
        this.trainerWindow.container.setDepth(25);
        this.trainerWindow.setVisible(false);
        this.trainerWindow.setCloseHandler(() => this.trainerWindow.setVisible(false));

        this.bankWindow = new BankWindow(this, {
            x: this.scale.width / 2,
            y: this.scale.height / 2 + 40,
            width: 520,
            height: 360,
            title: 'Bank Vault',
            tabs: 4,
            cols: 6,
            rows: 4,
            slotSize: 56
        });
        this.bankWindow.container.setDepth(25);
        this.bankWindow.setVisible(false);
        this.bankWindow.setCloseHandler(() => this.bankWindow.setVisible(false));

        this.shopWindow = new ShopWindow(this, {
            x: panelLayout.shop.x,
            y: panelLayout.shop.y,
            width: panelLayout.shop.width,
            height: panelLayout.shop.height,
            title: 'Shop'
        });
        this.shopWindow.container.setDepth(25);
        this.shopWindow.setVisible(false);
        this.shopWindow.setCloseHandler(() => this.shopWindow.setVisible(false));

        this.input.keyboard.on('keydown-I', () => this.toggleWindow(this.inventoryWindow));
        this.input.keyboard.on('keydown-M', () => this.toggleWindow(this.messageWindow));
        this.input.keyboard.on('keydown-P', () => this.toggleWindow(this.statusWindow));

        this.regenEvent = this.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () => this.applyRegen()
        });

        this.input.on('pointerup', () => {
            this.dragState = null;
        });
        this.input.on('pointermove', (pointer) => this.handleWindowDrag(pointer));
        this.input.on('pointermove', (pointer) => this.updateCursorItemPosition(pointer));

        this.registerWindowDrag(this.inventoryWindow);
        this.registerWindowDrag(this.messageWindow);
        this.registerWindowDrag(this.statusWindow);
        this.registerWindowDrag(this.trainerWindow);
        this.registerWindowDrag(this.bankWindow);
        this.registerWindowDrag(this.shopWindow);

        this.keys = /** @type {{W: Phaser.Input.Keyboard.Key, A: Phaser.Input.Keyboard.Key, S: Phaser.Input.Keyboard.Key, D: Phaser.Input.Keyboard.Key, E: Phaser.Input.Keyboard.Key}} */ (
            this.input.keyboard.addKeys('W,A,S,D,E')
        );

        this.initBankInventory();
        this.bankWindow.setCallbacks({
            onSlotClick: (index) => this.handleBankSlotClick(index),
            onTabSelect: (index) => this.selectBankTab(index)
        });

        this.shopWindow.setCallbacks({
            onBuy: (item) => this.buyShopItem(item),
            onSell: () => this.sellCursorItem(),
            onSellHover: (hovered) => this.getSellHoverLabel(hovered),
            onCancel: () => this.shopWindow.setVisible(false)
        });
        this.shopWindow.setInspectHandler((item) => this.openItemInfo(item));
    }

    update(_, delta) {
        this.handleMovement(delta);
        this.updateStatusWindow();
        this.checkTownExit();
        if (this.keys.E.isDown) {
            this.exitTown();
        }
    }

    generateTownLayout(town) {
        const rand = this.seededRandom((town?.tileX || 0) * 31 + (town?.tileY || 0) * 97 + 1337);
        const buildingCount = 5;
        const types = ['trainer', 'trainer', 'banker', 'weapon_shop', 'armor_shop'];
        const buildings = [];
        const radius = this.townRadiusTiles * this.townTileSize;
        if (!this.playerRef.townShops) {
            this.playerRef.townShops = {};
        }
        if (!this.playerRef.townShops[this.townId]) {
            this.playerRef.townShops[this.townId] = {};
        }
        const townShops = this.playerRef.townShops[this.townId];
        for (let i = 0; i < buildingCount; i += 1) {
            const angle = rand() * Math.PI * 2;
            const dist = radius * (0.2 + rand() * 0.6);
            const type = types[i % types.length];
            const building = {
                type,
                x: this.townCenterX + Math.cos(angle) * dist,
                y: this.townCenterY + Math.sin(angle) * dist
            };
            if (type === 'trainer') {
                building.trainerType = this.pickTrainerType(rand);
            }
            if (type === 'weapon_shop' || type === 'armor_shop') {
                const shopId = `shop-${i}`;
                building.shopId = shopId;
                if (!townShops[shopId]) {
                    const shopSeed = (town?.tileX || 0) * 1000 + (town?.tileY || 0) * 10 + i;
                    townShops[shopId] = {
                        items: type === 'weapon_shop'
                            ? this.generateWeaponShopItems(this.townLevel || 1, shopSeed)
                            : this.generateArmorShopItems(this.townLevel || 1, shopSeed)
                    };
                }
                building.items = townShops[shopId].items;
            }
            buildings.push(building);
        }
        this.buildings = buildings;
    }

    renderTown() {
        if (this.graphics) {
            this.graphics.destroy();
        }
        const g = this.add.graphics();
        this.graphics = g;
        const radius = this.townRadiusTiles * this.townTileSize;
        g.fillStyle(0x1f2937, 1);
        g.fillCircle(this.townCenterX, this.townCenterY, radius + 30);
        g.lineStyle(2, 0xfacc15, 0.9);
        g.strokeCircle(this.townCenterX, this.townCenterY, radius + 26);

        this.buildingSprites = [];
        this.buildings.forEach((b) => {
            const color = b.type === 'trainer'
                ? 0x60a5fa
                : b.type === 'banker'
                    ? 0xfbbf24
                    : b.type === 'weapon_shop'
                        ? 0x34d399
                        : b.type === 'armor_shop'
                            ? 0x22c55e
                            : 0xf472b6;
            g.fillStyle(color, 1);
            g.fillRect(b.x - 16, b.y - 12, 32, 24);
            const label = this.add.text(b.x, b.y - 20, this.getBuildingLabel(b), {
                fontFamily: 'Georgia, serif',
                fontSize: '11px',
                color: '#e2e8f0'
            }).setOrigin(0.5, 1);
            this.buildingSprites.push({ ...b, label, wasInside: false });
        });
    }

    handleMovement(delta) {
        const speed = 140;
        let dx = 0;
        let dy = 0;
        if (this.keys.W.isDown) dy -= 1;
        if (this.keys.S.isDown) dy += 1;
        if (this.keys.A.isDown) dx -= 1;
        if (this.keys.D.isDown) dx += 1;
        if (dx === 0 && dy === 0) {
            return;
        }
        const mag = Math.hypot(dx, dy) || 1;
        const vx = (dx / mag) * speed * (delta / 1000);
        const vy = (dy / mag) * speed * (delta / 1000);
        this.player.x += vx;
        this.player.y += vy;

        this.checkBuildingContact();
    }

    checkBuildingContact() {
        if (!this.buildingSprites) {
            return;
        }
        this.buildingSprites.forEach((b) => {
            const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, b.x, b.y);
            const isInside = dist <= 20;
            if (isInside && !b.wasInside) {
                if (b.type === 'trainer') {
                    const now = this.time.now;
                    if (now - this.lastTrainerContactAt < this.trainerCooldownMs) {
                        b.wasInside = true;
                        return;
                    }
                    this.lastTrainerContactAt = now;
                    this.openTrainerDialog(b.trainerType || 'Trainer');
                } else if (b.type === 'banker') {
                    const now = this.time.now;
                    if (now - this.lastBankContactAt < this.bankCooldownMs) {
                        b.wasInside = true;
                        return;
                    }
                    this.lastBankContactAt = now;
                    this.openBank();
                } else if (b.type === 'weapon_shop' || b.type === 'armor_shop') {
                    this.openShop(b);
                } else if (b.type === 'quest') {
                    this.showMessage('A quest giver offers work.');
                }
            } else if (!isInside && b.wasInside) {
                if (b.type === 'trainer') {
                    this.trainerWindow?.setVisible(false);
                } else if (b.type === 'banker') {
                    this.bankWindow?.setVisible(false);
                } else if (b.type === 'weapon_shop' || b.type === 'armor_shop') {
                    if (this.currentShop === b) {
                        this.shopWindow?.setVisible(false);
                    }
                }
            }
            b.wasInside = isInside;
        });
    }

    openShop(building) {
        if (!building || !this.shopWindow) {
            return;
        }
        this.currentShop = building;
        const items = Array.isArray(building.items) ? building.items : [];
        this.ensureShopStock(building, items);
        const title = building.type === 'armor_shop' ? 'Armor Shop' : 'Weapons Shop';
        this.shopWindow.setItems({ title, items });
        this.shopWindow.setVisible(true);
    }

    getBuildingLabel(building) {
        if (building.type === 'weapon_shop') return 'weapon shop';
        if (building.type === 'armor_shop') return 'armor shop';
        return building.type;
    }

    buyShopItem(item) {
        if (!item || !this.inventorySystem) {
            return;
        }
        if (this.inventorySystem.cursorItem) {
            this.showMessage('Hands full. Drop or equip the current item.');
            return;
        }
        const price = item.price || 10;
        if (this.playerRef.gold < price) {
            this.showMessage('Not enough gold.');
            return;
        }
        this.inventorySystem.cursorItem = item;
        this.inventorySystem.updateCursorDisplay();
        this.playerRef.gold -= price;
        if (this.currentShop?.items) {
            const index = this.currentShop.items.indexOf(item);
            if (index !== -1) {
                const restock = this.createShopItemForShop(this.currentShop, index);
                this.currentShop.items[index] = restock;
            }
        }
        this.updateStatusWindow();
        this.inventorySystem.updateUI(this.playerRef, this.time.now);
        this.shopWindow.setItems({ title: 'Shop', items: this.currentShop.items });
    }

    sellCursorItem() {
        if (!this.inventorySystem || !this.playerRef) {
            return;
        }
        const item = this.inventorySystem.cursorItem;
        if (!item) {
            this.showMessage('No item on cursor.');
            return;
        }
        const basePrice = typeof item.price === 'number' ? item.price : this.calculateItemPrice(item);
        const sellPrice = Math.max(1, Math.floor(basePrice / 2));
        this.inventorySystem.cursorItem = null;
        this.playerRef.gold += sellPrice;
        this.updateCursorDisplay(this.inventorySystem.cursorItem);
        this.updateStatusWindow();
        this.inventorySystem.updateUI(this.playerRef, this.time.now);
        this.showMessage(`Sold for ${sellPrice}g.`);
    }

    getSellHoverLabel(hovered) {
        if (!hovered) {
            return 'Sell Item';
        }
        const item = this.inventorySystem?.cursorItem || null;
        if (!item) {
            return 'Sell Item';
        }
        const basePrice = typeof item.price === 'number' ? item.price : this.calculateItemPrice(item);
        const sellPrice = Math.max(1, Math.floor(basePrice / 2));
        return `Sell for ${sellPrice}g`;
    }

    openBank() {
        if (!this.bankWindow) {
            return;
        }
        this.bankWindow.setVisible(true);
        this.updateBankUI();
    }

    initBankInventory() {
        if (!this.playerRef) {
            return;
        }
        const tabCount = 4;
        const slotsPerTab = 24;
        if (!this.playerRef.bank) {
            this.playerRef.bank = {
                tabs: Array.from({ length: tabCount }, () => Array(slotsPerTab).fill(null))
            };
        } else if (!Array.isArray(this.playerRef.bank.tabs)) {
            this.playerRef.bank.tabs = Array.from({ length: tabCount }, () => Array(slotsPerTab).fill(null));
        }
        this.bankTabIndex = 0;
        this.bankTabs = this.playerRef.bank.tabs;
    }

    selectBankTab(index) {
        this.bankTabIndex = index;
        this.updateBankUI();
    }

    handleBankSlotClick(index) {
        if (!this.inventorySystem || !this.bankTabs) {
            return;
        }
        const tab = this.bankTabs[this.bankTabIndex] || [];
        const slotItem = tab[index] || null;
        const cursorItem = this.inventorySystem.cursorItem;
        if (cursorItem) {
            if (slotItem) {
                tab[index] = cursorItem;
                this.inventorySystem.cursorItem = slotItem;
            } else {
                tab[index] = cursorItem;
                this.inventorySystem.cursorItem = null;
            }
            this.inventorySystem.updateCursorDisplay();
        } else if (slotItem) {
            this.inventorySystem.cursorItem = slotItem;
            tab[index] = null;
            this.inventorySystem.updateCursorDisplay();
        }
        this.updateBankUI();
        this.inventorySystem.updateUI(this.playerRef, this.time.now);
    }

    updateBankUI() {
        if (!this.bankWindow) {
            return;
        }
        const tab = this.bankTabs?.[this.bankTabIndex] || [];
        this.bankWindow.update({ items: tab, tabIndex: this.bankTabIndex });
    }

    openTrainerDialog(trainerType) {
        if (!this.trainerWindow || this.trainerWindow.container.visible) {
            return;
        }
        const type = trainerType || 'Trainer';
        const current = this.playerRef?.professions || [];
        const count = current.filter((prof) => prof === type).length;
        const slotsUsed = current.length;
        const slotsFree = Math.max(0, 3 - slotsUsed);
        const baseCost = this.trainerBaseCost;
        let actionLabel = 'Learn';
        let cost = baseCost;
        let canLearn = slotsFree >= 1;
        let info = `Train as ${type}.`;

        if (count >= 1 && count < 2) {
            actionLabel = 'Become Master';
            cost = baseCost * 2;
            info = `Advance to Master ${type}.`;
        } else if (count >= 2) {
            actionLabel = 'Become Grand Master';
            cost = baseCost * 4;
            info = `Advance to Grand Master ${type}.`;
        }

        if (count >= 3) {
            canLearn = false;
            info = `You are already a Grand Master ${type}.`;
        }

        const canAfford = this.playerRef?.gold >= cost;
        const actionEnabled = canLearn && canAfford;
        const slotsText = `Slots: ${slotsUsed}/3 (free ${slotsFree})`;
        const costText = `Cost: ${cost} gold`;

        this.trainerWindow.setData({
            title: `${type}`,
            info,
            cost: costText,
            slots: slotsText,
            actionLabel,
            actionEnabled
        });
        this.trainerWindow.setCallbacks({
            onAction: () => this.applyTrainerPurchase(type, cost, count),
            onCancel: () => this.trainerWindow.setVisible(false)
        });
        this.trainerWindow.setVisible(true);
    }

    applyTrainerPurchase(type, cost, count) {
        const slotsUsed = this.playerRef.professions.length;
        const slotsFree = 3 - slotsUsed;
        if (slotsFree <= 0) {
            this.showMessage('No free profession slots.');
            return;
        }
        if (this.playerRef.gold < cost) {
            this.showMessage('Not enough gold.');
            return;
        }
        if (count >= 3) {
            this.showMessage('Already at Grand Master.');
            return;
        }
        this.playerRef.gold -= cost;
        this.playerRef.professions = this.playerRef.professions.concat(type).slice(0, 3);
        if ((type === 'Mage' || type === 'Cleric') && typeof this.playerRef.castingSkill !== 'number') {
            this.playerRef.castingSkill = 0;
        }
        this.playerRef.title = this.playerRef.getProfessionTitle ? this.playerRef.getProfessionTitle() : 'Adventurer';
        this.grantTrainerSpellReward(type);
        this.showMessage(`Trained as ${this.playerRef.getProfessionTitle()}.`);
        this.updateStatusWindow();
        if (this.inventorySystem) {
            this.inventorySystem.updateUI(this.playerRef, this.time.now);
        }
        this.trainerWindow.setVisible(false);
    }

    grantTrainerSpellReward(type) {
        const spellSystem = this.townData?.spellSystem;
        if (!spellSystem) {
            return;
        }
        const upper = (type || '').toLowerCase();
        let spellPool = [];
        if (upper === 'mage') {
            spellPool = spellSystem.getSpellsByType(['damage', 'debuff']);
        } else if (upper === 'cleric') {
            spellPool = spellSystem.getSpellsByType(['healing', 'buff']);
        } else {
            return;
        }
        if (spellPool.length === 0) {
            return;
        }
        const pick = Phaser.Utils.Array.GetRandom(spellPool);
        if (!pick?.name) {
            return;
        }
        const known = spellSystem.spellbook.some((spell) => spell.name === pick.name);
        let reward = null;
        if (!known) {
            reward = { name: `${pick.name} Tome`, itemType: 'tome' };
        } else {
            const level = Phaser.Math.Between(2, 5);
            reward = { name: `${pick.name} Scroll (Lv ${level})`, itemType: 'scroll', level };
        }
        if (reward && this.inventorySystem) {
            this.inventorySystem.addItemToInventory(reward);
        }
    }

    checkTownExit() {
        const radius = this.townRadiusTiles * this.townTileSize + 24;
        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.townCenterX, this.townCenterY);
        if (dist > radius) {
            this.exitTown();
        }
    }

    exitTown() {
        this.restoreInventorySystem();
        const returnScene = this.townData?.returnScene || 'game-scene';
        const overworld = this.scene.get(returnScene);
        if (overworld?.setPlayerWorld) {
            const town = this.townData?.town;
            if (town) {
                if (typeof overworld.getSpawnNearTown === 'function') {
                    const spawn = overworld.getSpawnNearTown(town);
                    overworld.setPlayerWorld(spawn.x, spawn.y);
                } else {
                    const angle = Math.atan2(this.player.y - this.townCenterY, this.player.x - this.townCenterX);
                    const offset = this.townTileSize;
                    const spawnX = town.worldX + Math.cos(angle) * offset;
                    const spawnY = town.worldY + Math.sin(angle) * offset;
                    overworld.setPlayerWorld(spawnX, spawnY);
                }
            }
        }
        if (typeof overworld?.forceWorldRedraw === 'function') {
            overworld.forceWorldRedraw();
        }
        this.scene.resume(returnScene);
        this.scene.stop();
    }

    updateStatusWindow() {
        if (!this.statusWindow || !this.playerRef) {
            return;
        }
        const effective = this.inventorySystem?.getPlayerEffectiveStats
            ? this.inventorySystem.getPlayerEffectiveStats(this.playerRef)
            : this.playerRef;
        if (effective) {
            const weapon = this.inventorySystem?.getEquippedWeapon?.();
            effective.displayDamage = weapon?.damage ?? this.playerRef.unarmedDamage ?? this.playerRef.attack ?? 0;
            this.playerRef.dodgeChancePct = effective.dodgeChancePct || 0;
            this.playerRef.critChancePct = effective.critChancePct || 0;
            this.playerRef.critDamagePct = effective.critDamagePct || 0;
            effective.title = this.playerRef.getProfessionTitle ? this.playerRef.getProfessionTitle() : 'Adventurer';
        }
        this.statusWindow.update({ player: effective, enemy: null, target: null, gatherInfo: null });
    }

    showMessage(text) {
        if (this.messageWindow) {
            this.messageWindow.pushMessage(text, { color: '#fef08a' });
        }
    }

    openItemInfo(item) {
        if (!item) {
            return;
        }
        if (this.inventoryWindow) {
            this.inventoryWindow.setVisible(true);
        }
        this.inventorySystem?.openItemInfo(item);
    }

    buildCursorItem() {
        this.cursorItemContainer = this.add.container(0, 0);
        this.cursorItemContainer.setDepth(100);
        const bg = this.add.rectangle(0, 0, 90, 28, 0x1f2937, 0.95).setOrigin(0.5);
        bg.setStrokeStyle(1, 0x94a3b8);
        const label = this.add.text(0, 0, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            color: '#e2e8f0'
        }).setOrigin(0.5);
        this.cursorItemContainer.add([bg, label]);
        this.cursorItemContainer.setVisible(false);
        this.cursorItemLabel = label;
    }

    updateCursorDisplay(item) {
        if (item) {
            this.cursorItemLabel.setText(item.name || '');
            this.cursorItemContainer.setVisible(true);
        } else {
            this.cursorItemContainer.setVisible(false);
        }
    }

    updateCursorItemPosition(pointer) {
        if (!this.cursorItemContainer || !this.cursorItemContainer.visible) {
            return;
        }
        this.cursorItemContainer.x = pointer.worldX + 12;
        this.cursorItemContainer.y = pointer.worldY + 12;
    }

    handleUseItem(item) {
        if (!item) {
            return false;
        }
        if (this.spellSystem?.addSpellFromItem(item)) {
            this.syncTownSpellbook();
            return true;
        }
        if (typeof item.healAmount === 'number' && item.healAmount > 0 && this.playerRef) {
            const before = this.playerRef.hp;
            this.playerRef.hp = Math.min(this.playerRef.maxHp, this.playerRef.hp + item.healAmount);
            const healed = this.playerRef.hp - before;
            if (healed > 0) {
                this.showMessage(`Recovered ${healed} HP.`);
            } else {
                this.showMessage('Already at full health.');
            }
            this.updateStatusWindow();
            this.inventorySystem?.updateUI(this.playerRef, this.time.now);
            return true;
        }
        this.showMessage('Nothing happens.');
        return false;
    }

    hijackInventorySystem() {
        if (!this.inventorySystem || !this.inventoryWindow) {
            return;
        }
        const activeSpells = this.spellSystem?.inventoryWindow?.getActiveSpells
            ? this.spellSystem.inventoryWindow.getActiveSpells()
            : null;
        this.inventorySystemOriginal = {
            inventoryWindow: this.inventorySystem.inventoryWindow,
            onCursorChange: this.inventorySystem.onCursorChange,
            onUpdate: this.inventorySystem.onUpdate,
            onReadItem: this.inventorySystem.onReadItem,
            spellInventoryWindow: this.spellSystem?.inventoryWindow || null
        };

        this.inventorySystem.inventoryWindow = this.inventoryWindow;
        this.inventorySystem.onCursorChange = (item) => this.updateCursorDisplay(item);
        this.inventorySystem.onUpdate = () => this.updateStatusWindow();
        this.inventorySystem.onReadItem = (item) => this.handleUseItem(item);
        if (this.spellSystem) {
            this.spellSystem.inventoryWindow = this.inventoryWindow;
            if (Array.isArray(activeSpells) && this.inventoryWindow.setActiveSpells) {
                this.inventoryWindow.setActiveSpells(activeSpells);
            }
            this.spellSystem.updateSpellHotbar(this.inventoryWindow.getActiveSpells ? this.inventoryWindow.getActiveSpells() : []);
        }

        this.inventoryWindow.setCallbacks({
            onSlotClick: (index) => this.inventorySystem.handleSlotClick(index),
            onSlotHover: (index) => this.inventorySystem.handleSlotHover(index)
        });
        this.inventoryWindow.setEquipCallbacks({
            onEquipClick: (slotKey) => this.inventorySystem.handleEquipClick(slotKey),
            onEquipHover: (slotKey) => this.inventorySystem.handleEquipHover(slotKey)
        });
        this.inventoryWindow.setContextCallbacks({
            onSlotRightClick: (index) => this.inventorySystem.openItemInfoFromInventory(index),
            onEquipRightClick: (slotKey) => this.inventorySystem.openItemInfoFromEquip(slotKey)
        });
        this.inventoryWindow.setReadCallback(() => this.inventorySystem.handleReadClick());
        this.inventoryWindow.setTrashCallback(() => this.inventorySystem.destroyCursorItem());

        this.inventorySystem.updateUI(this.playerRef, this.time.now);
        this.updateCursorDisplay(this.inventorySystem.cursorItem);
    }

    syncTownSpellbook() {
        if (!this.inventoryWindow || !this.spellSystem) {
            return;
        }
        this.inventoryWindow.setSpells(this.spellSystem.spellbook || []);
        const active = this.spellSystem.inventoryWindow?.getActiveSpells
            ? this.spellSystem.inventoryWindow.getActiveSpells()
            : null;
        if (active && this.inventoryWindow.setActiveSpells) {
            this.inventoryWindow.setActiveSpells(active);
        }
    }

    applyRegen() {
        if (!this.playerRef) {
            return;
        }
        const now = this.time?.now || 0;
        const effective = this.inventorySystem?.getPlayerEffectiveStats
            ? this.inventorySystem.getPlayerEffectiveStats(this.playerRef)
            : this.playerRef;
        const regen = effective?.regen ?? this.playerRef.regen ?? 0;
        const maxHp = effective?.maxHp ?? this.playerRef.maxHp;
        if (this.playerRef.hp >= maxHp || regen <= 0) {
            return;
        }
        this.playerRef.hp = Math.min(maxHp, this.playerRef.hp + regen);
        this.updateStatusWindow();
    }

    restoreInventorySystem() {
        if (!this.inventorySystemOriginal || !this.inventorySystem) {
            return;
        }
        this.inventorySystem.inventoryWindow = this.inventorySystemOriginal.inventoryWindow;
        this.inventorySystem.onCursorChange = this.inventorySystemOriginal.onCursorChange || (() => {});
        this.inventorySystem.onUpdate = this.inventorySystemOriginal.onUpdate || (() => {});
        this.inventorySystem.onReadItem = this.inventorySystemOriginal.onReadItem || (() => false);
        if (this.spellSystem) {
            const active = this.inventoryWindow?.getActiveSpells ? this.inventoryWindow.getActiveSpells() : null;
            if (active && this.inventorySystemOriginal.spellInventoryWindow?.setActiveSpells) {
                this.inventorySystemOriginal.spellInventoryWindow.setActiveSpells(active);
            }
            if (this.inventorySystemOriginal.spellInventoryWindow?.setSpells) {
                this.inventorySystemOriginal.spellInventoryWindow.setSpells(this.spellSystem.spellbook || []);
            }
            this.spellSystem.inventoryWindow = this.inventorySystemOriginal.spellInventoryWindow;
            if (Array.isArray(active)) {
                this.spellSystem.updateSpellHotbar(active);
            }
        }
        this.inventorySystemOriginal = null;
        if (this.cursorItemContainer) {
            this.cursorItemContainer.destroy();
        }
    }

    pickTrainerType(rand = Math.random) {
        const roll = typeof rand === 'function' ? rand() : rand;
        if (roll < 0.2) return 'Warrior';
        if (roll < 0.4) return 'Mage';
        if (roll < 0.6) return 'Cleric';
        if (roll < 0.8) return 'Thief';
        if (roll < 0.9) return 'Ranger';
        return 'Assassin';
    }

    getBiomeLevel(biome) {
        if (biome === 'plains') return 1;
        if (biome === 'desert') return 2;
        if (biome === 'forest') return 3;
        if (biome === 'arctic') return 3;
        if (biome === 'swamp') return 4;
        if (biome === 'wasteland') return 5;
        return 1;
    }

    generateWeaponShopItems(level, seed) {
        const rand = this.seededRandom(seed);
        const items = [];
        for (let i = 0; i < 5; i += 1) {
            const itemLevel = this.getShopItemLevel(level, rand);
            const item = createWeapon({ level: itemLevel, elementalChanceMultiplier: 1, rand });
            this.applyShopPrice(item);
            items.push(item);
        }
        return items;
    }

    generateArmorShopItems(level, seed) {
        const rand = this.seededRandom(seed);
        const items = [];
        for (let i = 0; i < 5; i += 1) {
            const itemLevel = this.getShopItemLevel(level, rand);
            if (rand() < 0.6) {
                const item = createArmor({ level: itemLevel, rand });
                this.applyShopPrice(item);
                items.push(item);
            } else if (rand() < 0.85) {
                const item = createRing({ level: itemLevel, rand });
                this.applyShopPrice(item);
                items.push(item);
            } else {
                const item = createNecklace({ level: itemLevel, rand });
                this.applyShopPrice(item);
                items.push(item);
            }
        }
        return items;
    }

    getShopItemLevel(townLevel, rand) {
        const safeTown = Math.max(1, Math.floor(typeof townLevel === 'number' ? townLevel : 1));
        const rng = typeof rand === 'function' ? rand : Math.random;
        const roll = rng();
        if (roll < 0.5) {
            return safeTown;
        }
        return Math.max(1, safeTown - 1);
    }

    ensureShopStock(building, items) {
        const targetSize = 5;
        const seedBase = Math.floor(this.time?.now || 0) + (building?.shopId ? building.shopId.length * 991 : 0);
        const rand = this.seededRandom(seedBase || 1);
        while (items.length < targetSize) {
            items.push(this.createShopItemForShop(building, items.length, rand));
        }
        for (let i = 0; i < items.length; i += 1) {
            if (!items[i]) {
                items[i] = this.createShopItemForShop(building, i, rand);
            } else if (typeof items[i].price !== 'number') {
                this.applyShopPrice(items[i]);
            }
        }
    }

    createShopItemForShop(shop, index = 0, randOverride = null) {
        const shopType = shop?.type;
        const rand = typeof randOverride === 'function'
            ? randOverride
            : this.seededRandom(Math.floor(this.time?.now || 0) + index * 997 + (this.townLevel || 1) * 131);
        const itemLevel = this.getShopItemLevel(this.townLevel || 1, rand);
        if (shopType === 'weapon_shop') {
            const item = createWeapon({ level: itemLevel, elementalChanceMultiplier: 1, rand });
            this.applyShopPrice(item);
            return item;
        }
        if (shopType === 'armor_shop') {
            const roll = rand();
            let item;
            if (roll < 0.6) {
                item = createArmor({ level: itemLevel, rand });
            } else if (roll < 0.85) {
                item = createRing({ level: itemLevel, rand });
            } else {
                item = createNecklace({ level: itemLevel, rand });
            }
            this.applyShopPrice(item);
            return item;
        }
        return null;
    }

    applyShopPrice(item) {
        if (!item) {
            return;
        }
        item.price = this.calculateItemPrice(item);
    }

    calculateItemPrice(item) {
        if (!item) {
            return 0;
        }
        const level = Math.max(1, Math.floor(typeof item.level === 'number' ? item.level : 1));
        let value = 10 + level * 8;

        if (typeof item.damage === 'number') {
            value += item.damage * 0.8;
        }
        if (typeof item.elementalDamage === 'number') {
            value += item.elementalDamage * 0.6;
        }
        const stats = item.stats && typeof item.stats === 'object' ? item.stats : {};
        for (const key in stats) {
            if (!Object.prototype.hasOwnProperty.call(stats, key)) {
                continue;
            }
            const statValue = stats[key];
            if (typeof statValue !== 'number') {
                continue;
            }
            const abs = Math.abs(statValue);
            if (key === 'regen') {
                value += abs * 8;
                continue;
            }
            if (key.endsWith('Pct')) {
                value += abs * 4;
                continue;
            }
            value += abs * 1.5;
        }

        return Math.max(5, Math.round(value));
    }

    randInt(rand, min, max) {
        return Math.floor(rand() * (max - min + 1)) + min;
    }

    toggleWindow(windowDef) {
        if (!windowDef?.container) {
            return;
        }
        const visible = !windowDef.container.visible;
        windowDef.setVisible(visible);
    }

    handleWindowDrag(pointer) {
        if (!this.dragState) {
            return;
        }

        if (this.dragState.type === 'move') {
            this.dragState.window.x = pointer.worldX - this.dragState.offsetX;
            this.dragState.window.y = pointer.worldY - this.dragState.offsetY;
            return;
        }

        if (this.dragState.type === 'resize') {
            const def = this.dragState.window.windowDef;
            const dx = pointer.worldX - this.dragState.startX;
            const dy = pointer.worldY - this.dragState.startY;
            const newWidth = Math.max(this.dragState.startWidth + dx, def.minWidth);
            const newHeight = Math.max(this.dragState.startHeight + dy, def.minHeight);
            def.resize(newWidth, newHeight);
        }
    }

    registerWindowDrag(windowDef) {
        if (!windowDef) {
            return;
        }
        const handle = windowDef.dragHandle || windowDef.titleBar;
        if (handle) {
            handle.on('pointerdown', (pointer) => {
                this.dragState = {
                    type: 'move',
                    window: windowDef.container,
                    offsetX: pointer.worldX - windowDef.container.x,
                    offsetY: pointer.worldY - windowDef.container.y
                };
            });
        }

        if (windowDef.resizeHandle) {
            windowDef.resizeHandle.on('pointerdown', (pointer) => {
                this.dragState = {
                    type: 'resize',
                    window: windowDef.container,
                    startX: pointer.worldX,
                    startY: pointer.worldY,
                    startWidth: windowDef.bg.width,
                    startHeight: windowDef.bg.height
                };
            });
        }
    }

    seededRandom(seed) {
        let value = seed % 2147483647;
        if (value <= 0) value += 2147483646;
        return () => {
            value = (value * 16807) % 2147483647;
            return (value - 1) / 2147483646;
        };
    }
}
