// Yuya Speak Generator core logic
// This function takes input text and illiteracy level (1-7) and returns Yuya speak

function yuyaSpeak(text, level, keepPunctuation, allowInappropriate) {
    // Clamp level between 1 and 7
    level = Math.max(1, Math.min(7, level));
    const segments = splitProtectedSegments(text);
    return segments.map(segment => {
        if (segment.type === 'protected') {
            return segment.value;
        }
        return processUnprotected(segment.value, level, keepPunctuation, allowInappropriate);
    }).join('');
}

function misspellWord(word, level, allowInappropriate) {
    if (word.length <= 1) return word;

    const isAllCaps = word === word.toUpperCase();
    const isTitle = word[0] === word[0].toUpperCase() && word.slice(1) === word.slice(1).toLowerCase();
    let core = word.toLowerCase();

    const inappropriate = maybeInappropriate(core, level, allowInappropriate);
    if (inappropriate) {
        return applyCase(inappropriate, isAllCaps, isTitle);
    }

    const ruleSets = [
        // Level 1: basic phonics
        [
            [/ph/g, 'f'],
            [/ck/g, 'k'],
            [/qu/g, 'kw'],
            [/x/g, 'ks'],
            [/c(?=[eiy])/g, 's'],
            [/c/g, 'k'],
        ],
        // Level 2: silent letters and obvious sounds
        [
            [/kn/g, 'n'],
            [/wr/g, 'r'],
            [/wh/g, 'w'],
            [/gn/g, 'n'],
            [/mb\b/g, 'm'],
            [/ght\b/g, 't'],
        ],
        // Level 3: simple vowel sounds
        [
            [/igh/g, 'i'],
            [/ea/g, 'ee'],
            [/ie/g, 'ee'],
            [/ai/g, 'ay'],
            [/oa/g, 'o'],
            [/ue\b/g, 'oo'],
            [/dge/g, 'j'],
        ],
        // Level 4: endings and casual speech
        [
            [/ing\b/g, 'in'],
            [/ed\b/g, 'd'],
            [/er\b/g, 'uh'],
            [/re\b/g, 'r'],
            [/y\b/g, 'ee'],
        ],
        // Level 5: common kid swaps
        [
            [/th/g, () => (Math.random() < 0.5 ? 'f' : 'd')],
            [/r/g, () => (Math.random() < 0.4 ? 'w' : 'r')],
            [/l/g, () => (Math.random() < 0.4 ? 'w' : 'l')],
        ],
        // Level 6: extra simplification
        [
            [/e\b/g, ''],
            [/tch/g, 'ch'],
            [/sch/g, 'sk'],
        ],
        // Level 7: stronger sound-out spelling
        [
            [/tion\b/g, 'shun'],
            [/sion\b/g, 'shun'],
            [/you/g, 'u'],
        ],
    ];

    const maxLevel = Math.min(level, ruleSets.length);
    for (let i = 0; i < maxLevel; i++) {
        ruleSets[i].forEach(([pattern, replacement]) => {
            if (Math.random() < 0.35 + i * 0.05) {
                core = core.replace(pattern, replacement);
            }
        });
    }

    // Kid-style doubling near word endings (e.g., let -> leet/lett)
    if (level >= 2) {
        core = core.replace(/let's\b/g, () => (Math.random() < 0.5 ? "leet's" : "lett's"));
        core = core.replace(/lets\b/g, () => (Math.random() < 0.5 ? 'leets' : 'letts'));
        core = core.replace(/let\b/g, () => (Math.random() < 0.5 ? 'leet' : 'lett'));
    }
    if (level >= 2 && Math.random() < 0.6) {
        core = core.replace(/([aeiou])([bcdfghjklmnpqrstvwxyz])\b/g, (match, v, c) => {
            return Math.random() < 0.5 ? `${v}${v}${c}` : `${v}${c}${c}`;
        });
    }

    if (level >= 7) {
        core = applyTypoFlavor(core);
    }

    return applyCase(core, isAllCaps, isTitle);
}

function applyCase(word, isAllCaps, isTitle) {
    if (isAllCaps) return word.toUpperCase();
    if (isTitle) return word[0].toUpperCase() + word.slice(1);
    return word;
}

function maybeInappropriate(core, level, allowInappropriate) {
    if (!allowInappropriate) return '';
    const chance = Math.min(0.6, 0.08 * level + 0.05);
    if (Math.random() > chance) return '';

    const replacements = [
        { pattern: /\bcookies\b/g, options: ['cockes', 'cumkies', 'cukies'] },
        { pattern: /\bcookie\b/g, options: ['cocke', 'cumkie', 'cukie'] },
    ];

    for (const rule of replacements) {
        if (rule.pattern.test(core)) {
            return core.replace(rule.pattern, () => {
                const choice = rule.options[Math.floor(Math.random() * rule.options.length)];
                return choice;
            });
        }
    }

    return '';
}

function applyTypoFlavor(core) {
    let chars = core.split('');
    if (chars.length > 3 && Math.random() < 0.45) {
        const idx = Math.floor(Math.random() * (chars.length - 1));
        [chars[idx], chars[idx + 1]] = [chars[idx + 1], chars[idx]];
    }
    if (chars.length > 3 && Math.random() < 0.35) {
        const idx = Math.floor(Math.random() * chars.length);
        chars.splice(idx, 1);
    }
    if (chars.length > 2 && Math.random() < 0.35) {
        const idx = Math.floor(Math.random() * chars.length);
        chars.splice(idx, 0, chars[idx]);
    }
    if (chars.length > 2 && Math.random() < 0.3) {
        const idx = Math.floor(Math.random() * chars.length);
        const key = chars[idx];
        const neighbors = keyboardNeighbors[key];
        if (neighbors && neighbors.length) {
            chars[idx] = neighbors[Math.floor(Math.random() * neighbors.length)];
        }
    }
    return chars.join('');
}

const keyboardNeighbors = {
    a: ['s', 'q', 'w', 'z'],
    b: ['v', 'g', 'h', 'n'],
    c: ['x', 'd', 'f', 'v'],
    d: ['s', 'e', 'r', 'f', 'c', 'x'],
    e: ['w', 's', 'd', 'r'],
    f: ['d', 'r', 't', 'g', 'v', 'c'],
    g: ['f', 't', 'y', 'h', 'b', 'v'],
    h: ['g', 'y', 'u', 'j', 'n', 'b'],
    i: ['u', 'j', 'k', 'o'],
    j: ['h', 'u', 'i', 'k', 'n', 'm'],
    k: ['j', 'i', 'o', 'l', 'm'],
    l: ['k', 'o', 'p'],
    m: ['n', 'j', 'k'],
    n: ['b', 'h', 'j', 'm'],
    o: ['i', 'k', 'l', 'p'],
    p: ['o', 'l'],
    q: ['w', 'a'],
    r: ['e', 'd', 'f', 't'],
    s: ['a', 'w', 'e', 'd', 'x', 'z'],
    t: ['r', 'f', 'g', 'y'],
    u: ['y', 'h', 'j', 'i'],
    v: ['c', 'f', 'g', 'b'],
    w: ['q', 'a', 's', 'e'],
    x: ['z', 's', 'd', 'c'],
    y: ['t', 'g', 'h', 'u'],
    z: ['a', 's', 'x'],
};

function splitProtectedSegments(text) {
    const segments = [];
    const regex = /{{[\s\S]*?}}/g;
    let lastIndex = 0;
    let match;
    while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIndex) {
            segments.push({ type: 'normal', value: text.slice(lastIndex, match.index) });
        }
        segments.push({ type: 'protected', value: match[0].slice(2, -2) });
        lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) {
        segments.push({ type: 'normal', value: text.slice(lastIndex) });
    }
    return segments;
}

function processUnprotected(text, level, keepPunctuation, allowInappropriate) {
    if (!text) return '';
    if (!keepPunctuation) {
        const tokens = text.split(/(\s+)/);
        return tokens.map(token => {
            if (/^\s+$/.test(token)) return token;
            return misspellWord(token, level, allowInappropriate);
        }).join('');
    }
    const tokens = text.match(/([A-Za-z0-9']+|[^A-Za-z0-9']+)/g) || [];
    return tokens.map(token => {
        if (/^[A-Za-z0-9']+$/.test(token)) {
            return misspellWord(token, level, allowInappropriate);
        }
        return token;
    }).join('');
}

// DOM logic
window.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('inputText');
    const slider = document.getElementById('illiteracyLevel');
    const output = document.getElementById('outputText');
    const btn = document.getElementById('generateBtn');
    const protectBtn = document.getElementById('protectBtn');
    const keepPunctuation = document.getElementById('keepPunctuation');
    const allowInappropriate = document.getElementById('allowInappropriate');

    protectBtn.addEventListener('click', () => {
        const start = input.selectionStart;
        const end = input.selectionEnd;
        if (start === end) return;
        const value = input.value;
        const selected = value.slice(start, end);
        const wrapped = `{{${selected}}}`;
        input.value = value.slice(0, start) + wrapped + value.slice(end);
        input.focus();
        input.selectionStart = start + 2;
        input.selectionEnd = end + 2;
    });

    btn.addEventListener('click', () => {
        const text = input.value;
        const level = parseInt(slider.value);
        output.textContent = yuyaSpeak(
            text,
            level,
            keepPunctuation.checked,
            allowInappropriate.checked
        );
    });
});
