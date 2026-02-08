import { Item } from "../items/Item.js";
import { Weapon } from "../items/Weapon.js";
import { Armor } from "../items/Armor.js";
import { WORD_LIST } from "../common/words.js";
import { SENTENCE_LIST } from "../common/sentences.js";

class DataStore {
    constructor() {
        this.words = [];
        this.sentences = [];
        this.spells = [];
        this.enemyTemplates = {};
        this.items = [];
        this.lootPool = [];
        this.races = [];
        this.professionMultipliers = {};
        this.weaponDefs = [];
        this.armorDefs = [];
    }

    init(scene) {
        const wordsText = scene.cache?.text?.get('data_words');
        const sentencesText = scene.cache?.text?.get('data_sentences');
        const spellsText = scene.cache?.text?.get('data_spells');
        const enemiesText = scene.cache?.text?.get('data_enemies');
        const itemsText = scene.cache?.text?.get('data_items');
        const weaponsText = scene.cache?.text?.get('data_weapons');
        const armorText = scene.cache?.text?.get('data_armor');
        const lootText = scene.cache?.text?.get('data_loot');
        const racesText = scene.cache?.text?.get('data_races');
        const professionsText = scene.cache?.text?.get('data_professions');

        const wordsData = wordsText ? parseYaml(wordsText) : null;
        const sentencesData = sentencesText ? parseYaml(sentencesText) : null;
        const spellsData = spellsText ? parseYaml(spellsText) : null;
        const enemiesData = enemiesText ? parseYaml(enemiesText) : null;
        const itemsData = itemsText ? parseYaml(itemsText) : null;
        const weaponsData = weaponsText ? parseYaml(weaponsText) : null;
        const armorData = armorText ? parseYaml(armorText) : null;
        const lootData = lootText ? parseYaml(lootText) : null;
        const racesData = racesText ? parseYaml(racesText) : null;
        const professionsData = professionsText ? parseYaml(professionsText) : null;

        this.words = Array.isArray(wordsData?.words) ? wordsData.words : [];
        this.sentences = Array.isArray(sentencesData?.sentences) ? sentencesData.sentences : [];
        this.spells = Array.isArray(spellsData?.spells) ? spellsData.spells : [];
        if (Array.isArray(enemiesData?.enemies)) {
            this.enemyTemplates = enemiesData.enemies.reduce((acc, entry) => {
                if (entry?.type) {
                    acc[entry.type] = entry;
                }
                return acc;
            }, {});
        } else {
            this.enemyTemplates = {};
        }

        const itemDefs = Array.isArray(itemsData?.items) ? itemsData.items : [];
        this.items = itemDefs.map((def) => this.createItemFromDef(def)).filter(Boolean);
        this.weaponDefs = Array.isArray(weaponsData?.weapons) ? weaponsData.weapons : [];
        this.armorDefs = Array.isArray(armorData?.armor) ? armorData.armor : [];

        const raceDefs = Array.isArray(racesData?.races) ? racesData.races : [];
        this.races = raceDefs;

        const professionDefs = Array.isArray(professionsData?.professions) ? professionsData.professions : [];
        this.professionMultipliers = professionDefs.reduce((acc, entry) => {
            if (entry?.key) {
                acc[entry.key] = { ...entry };
            }
            return acc;
        }, {});

        if (Array.isArray(lootData?.loot)) {
            const byName = new Map(this.items.map((item) => [item.name, item]));
            this.lootPool = lootData.loot
                .map((entry) => (typeof entry === 'string' ? byName.get(entry) : this.createItemFromDef(entry)))
                .filter(Boolean);
        } else {
            this.lootPool = this.items.slice();
        }
    }

    getWords() {
        return this.words.length ? this.words : WORD_LIST;
    }

    getSentences() {
        return this.sentences.length ? this.sentences : SENTENCE_LIST;
    }

    getSpells() {
        return this.spells;
    }

    getEnemyTemplates() {
        return this.enemyTemplates;
    }

    getLootPool() {
        return this.lootPool;
    }

    getWeaponDefs() {
        return this.weaponDefs || [];
    }

    getArmorDefs() {
        return this.armorDefs || [];
    }

    getRaces() {
        return this.races;
    }

    getRace(key) {
        if (!key) {
            return null;
        }
        return this.races.find((race) => race?.key === key) || null;
    }

    getProfessionMultipliers() {
        return this.professionMultipliers || {};
    }

    createItemFromDef(def) {
        if (!def) {
            return null;
        }
        const base = {
            name: def.name,
            slot: def.slot,
            allowedSlots: def.allowedSlots,
            desc: def.desc,
            stats: def.stats,
            itemType: def.itemType,
            level: def.level,
            healAmount: def.healAmount
        };
        if (def.classType === 'weapon') {
            return new Weapon(base);
        }
        if (def.classType === 'armor') {
            return new Armor(base);
        }
        return new Item(base);
    }
}

export const DATA_STORE = new DataStore();

function parseYaml(source) {
    const lines = source.split(/\r?\n/);
    const root = {};
    let currentList = null;
    let currentItem = null;
    let currentNested = null;
    let nestedIndent = null;

    lines.forEach((raw) => {
        const stripped = raw.replace(/#.*$/, '').trimRight();
        if (!stripped.trim()) {
            return;
        }
        const indentMatch = stripped.match(/^\s*/);
        const indent = indentMatch ? indentMatch[0].length : 0;
        const line = stripped.trim();

        if (currentNested && nestedIndent !== null && indent <= nestedIndent) {
            currentNested = null;
            nestedIndent = null;
        }

        const topMatch = line.match(/^([A-Za-z0-9_]+):\s*$/);
        if (topMatch) {
            const key = topMatch[1];
            if (currentItem && currentList) {
                const obj = {};
                currentItem[key] = obj;
                currentNested = obj;
                nestedIndent = indent;
            } else {
                root[key] = [];
                currentList = root[key];
                currentItem = null;
            }
            return;
        }

        if (currentNested && nestedIndent !== null && indent > nestedIndent) {
            const nestedKv = splitKeyValue(line);
            if (nestedKv) {
                currentNested[nestedKv.key] = parseValue(nestedKv.value);
            }
            return;
        }

        if (line.startsWith('- ')) {
            if (!currentList) {
                return;
            }
            const remainder = line.slice(2).trim();
            if (remainder && !remainder.includes(':')) {
                currentList.push(parseValue(remainder));
                currentItem = null;
            } else {
                const item = {};
                currentList.push(item);
                currentItem = item;
                if (remainder) {
                    const kv = splitKeyValue(remainder);
                    if (kv) {
                        item[kv.key] = parseValue(kv.value);
                    }
                }
            }
            return;
        }

        const kv = splitKeyValue(line);
        if (kv && currentItem) {
            currentItem[kv.key] = parseValue(kv.value);
        }
    });

    return root;
}

function splitKeyValue(line) {
    const idx = line.indexOf(':');
    if (idx === -1) {
        return null;
    }
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    return { key, value };
}

function parseValue(value) {
    if (value === '') {
        return '';
    }
    if (value.startsWith('"') && value.endsWith('"')) {
        return value.slice(1, -1);
    }
    if (value.startsWith("'") && value.endsWith("'")) {
        return value.slice(1, -1);
    }
    if (value.startsWith('{') || value.startsWith('[')) {
        try {
            return JSON.parse(value);
        } catch (err) {
            return value;
        }
    }
    if (value === 'true') return true;
    if (value === 'false') return false;
    if (!Number.isNaN(Number(value))) {
        return Number(value);
    }
    return value;
}
