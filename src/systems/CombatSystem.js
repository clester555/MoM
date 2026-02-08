export class CombatSystem {
    constructor({ combatWindow, words, pinyinMode, choiceCount, onSpeakPrompt }) {
        this.combatWindow = combatWindow;
        /** @type {{ cn: string, en: string, py: string }[]} */
        this.words = words || [];
        this.pinyinMode = pinyinMode || 'chars';
        this.choiceCount = choiceCount || 4;
        /** @type {{ cn: string, en: string, py: string } | null} */
        this.currentPair = null;
        this.currentAnswer = '';
        this.currentDirection = 'cn_to_en';
        this.onSpeakPrompt = onSpeakPrompt || null;
        this.wordPoints = new Map();
        this.defaultPoints = 100;
        this.minPoints = 20;
        this.maxPoints = 200;
        this.correctDelta = -1;
        this.incorrectDelta = 2;
        this.initWordPoints(this.words);
    }

    getCurrentAnswer() {
        return this.currentAnswer;
    }

    setWords(words) {
        this.words = words || [];
        this.initWordPoints(this.words);
    }

    setPinyinMode(mode) {
        this.pinyinMode = mode;
    }

    setChoiceCount(count) {
        this.choiceCount = count;
        this.combatWindow.setChoiceCount(count);
    }

    setSpeakHandler(handler) {
        this.onSpeakPrompt = handler || null;
    }

    startRound() {
        this.nextPrompt();
    }

    handleChoiceIndex(index) {
        const text = this.combatWindow.getChoiceText(index);
        if (!text) {
            return null;
        }
        return this.isCorrect(text);
    }

    isCorrect(choiceText) {
        return choiceText === this.currentAnswer;
    }

    recordResult(isCorrect) {
        if (!this.currentPair) {
            return;
        }
        const key = this.getWordKey(this.currentPair);
        const current = this.wordPoints.has(key) ? this.wordPoints.get(key) : this.defaultPoints;
        const delta = isCorrect ? this.correctDelta : this.incorrectDelta;
        const next = Phaser.Math.Clamp(current + delta, this.minPoints, this.maxPoints);
        this.wordPoints.set(key, next);
        this.currentPair.weight = next;
    }

    getCorrectionText() {
        if (!this.currentPair) {
            return null;
        }
        if (this.currentDirection === 'cn_to_en') {
            return {
                prompt: this.formatChinesePrompt(this.currentPair),
                answer: this.currentPair.en || ''
            };
        }
        return {
            prompt: this.currentPair.en || '',
            answer: this.formatChineseAnswer(this.currentPair)
        };
    }

    getWordWeights() {
        return this.words.map((pair) => {
            const key = this.getWordKey(pair);
            const weight = this.wordPoints.get(key) ?? this.defaultPoints;
            return { ...pair, weight };
        });
    }

    nextPrompt() {
        if (this.words.length === 0) {
            this.combatWindow.setPrompt('No words loaded.');
            return;
        }

        this.currentPair = this.pickWeightedWord();
        this.currentDirection = Math.random() < 0.5 ? 'cn_to_en' : 'en_to_cn';
        this.currentAnswer = '';

        if (this.currentDirection === 'cn_to_en') {
            this.combatWindow.setPrompt(`${this.formatChinesePrompt(this.currentPair)}`);
            this.currentAnswer = this.currentPair.en;
            this.populateChoices(this.currentAnswer, 'en');
        } else {
            this.combatWindow.setPrompt(`${this.currentPair.en}`);
            this.currentAnswer = this.formatChineseAnswer(this.currentPair);
            this.populateChoices(this.currentAnswer, 'cn');
        }

        const cnText = this.currentPair.cn || this.currentPair.py || '';
        const enText = this.currentPair.en || '';
        if (this.currentDirection === 'cn_to_en') {
            this.speakPrompt(cnText, 'zh-CN');
        } else {
            this.speakPrompt(enText, 'en-US');
        }
    }

    speakPrompt(text, lang) {
        if (typeof this.onSpeakPrompt !== 'function') {
            return;
        }
        this.onSpeakPrompt(text, lang);
    }

    initWordPoints(words) {
        if (!Array.isArray(words)) {
            return;
        }
        const seen = new Set();
        words.forEach((pair) => {
            const key = this.getWordKey(pair);
            seen.add(key);
            if (!this.wordPoints.has(key)) {
                const baseWeight = typeof pair.weight === 'number' ? pair.weight : this.defaultPoints;
                const clamped = Phaser.Math.Clamp(baseWeight, this.minPoints, this.maxPoints);
                this.wordPoints.set(key, clamped);
            }
        });
        Array.from(this.wordPoints.keys()).forEach((key) => {
            if (!seen.has(key)) {
                this.wordPoints.delete(key);
            }
        });
    }

    getWordKey(pair) {
        return pair?.cn || pair?.en || '';
    }

    pickWeightedWord() {
        const total = this.words.reduce((sum, pair) => {
            const points = this.wordPoints.get(this.getWordKey(pair)) ?? this.defaultPoints;
            return sum + points;
        }, 0);
        let roll = Math.random() * total;
        for (let i = 0; i < this.words.length; i += 1) {
            const pair = this.words[i];
            const points = this.wordPoints.get(this.getWordKey(pair)) ?? this.defaultPoints;
            roll -= points;
            if (roll <= 0) {
                return pair;
            }
        }
        return this.words[this.words.length - 1];
    }

    populateChoices(correctAnswer, target) {
        const choices = [correctAnswer];
        /** @type {{ cn: string, en: string, py: string }[]} */
        const pool = this.words.filter((pair) => pair !== this.currentPair);
        while (choices.length < this.choiceCount && pool.length > 0) {
            const pickIndex = Phaser.Math.Between(0, pool.length - 1);
            const pick = pool.splice(pickIndex, 1)[0];
            if (pick) {
                const candidate = target === 'en' ? pick.en : this.formatChineseAnswer(pick);
                if (choices.indexOf(candidate) === -1) {
                    choices.push(candidate);
                }
            }
        }
        while (choices.length < this.choiceCount) {
            choices.push(target === 'en' ? '???' : '???');
        }

        Phaser.Utils.Array.Shuffle(choices);
        this.combatWindow.setChoices(choices);
    }

    formatChinesePrompt(pair) {
        if (this.pinyinMode === 'pinyin') {
            return pair.py;
        }
        if (this.pinyinMode === 'both') {
            return `${pair.cn} (${pair.py})`;
        }
        return pair.cn;
    }

    formatChineseAnswer(pair) {
        if (this.pinyinMode === 'pinyin') {
            return pair.py;
        }
        if (this.pinyinMode === 'both') {
            return `${pair.cn} (${pair.py})`;
        }
        return pair.cn;
    }
}
