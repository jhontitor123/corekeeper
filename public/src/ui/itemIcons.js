// Centralized, pure view-layer item icon registry & chip helpers.
// NEVER mutates inventory/state and NEVER serializes icon metadata into saves, txGuard, auth, or presence.

function svgIcon(inner, viewBox = '0 0 16 16') {
    return `<svg class="ck-item-icon-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="16" height="16" style="display:block;width:100%;height:100%;max-width:20px;max-height:20px;flex-shrink:0;" fill="none" shape-rendering="geometricPrecision" aria-hidden="true">${inner}</svg>`;
}

export const FALLBACK_ITEM_ICON = Object.freeze({
    key: 'unknown',
    label: 'Item',
    shortLabel: 'Item',
    accent: '#a8a29e',
    bg: 'rgba(68, 64, 60, 0.55)',
    border: 'rgba(168, 162, 158, 0.55)',
    svg: svgIcon(
        '<rect x="2.5" y="2.5" width="11" height="11" rx="2" fill="#44403c" stroke="#a8a29e" stroke-width="1.2"/>' +
        '<path d="M6.4 6.2a1.7 1.7 0 1 1 2.7 1.4c-.6.4-1.1.7-1.1 1.4v.4" stroke="#e7e5e4" stroke-width="1.3" stroke-linecap="round"/>' +
        '<circle cx="8" cy="11.5" r="0.8" fill="#e7e5e4"/>'
    )
});

function pickaxeSvg(headColor, edgeColor, handleColor = '#92400e') {
    return svgIcon(
        `<path d="M3.2 12.8L9.6 6.4" stroke="${handleColor}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M5.4 3.2C8.3 2.5 11.4 3.6 12.8 6.4L11.1 8.1C10.1 6.1 8.2 5.2 6.2 5.4L5.4 3.2Z" fill="${headColor}" stroke="${edgeColor}" stroke-width="0.9" stroke-linejoin="round"/>` +
        `<path d="M9.6 6.4L11.3 4.7" stroke="${edgeColor}" stroke-width="0.8" stroke-linecap="round"/>`
    );
}

function barSvg(topColor, frontColor, sideColor, glintColor) {
    return svgIcon(
        `<polygon points="2,9.5 5,5.5 14,5.5 11,9.5" fill="${topColor}"/>` +
        `<polygon points="2,9.5 11,9.5 11,12.5 2,12.5" fill="${frontColor}"/>` +
        `<polygon points="11,9.5 14,5.5 14,8.5 11,12.5" fill="${sideColor}"/>` +
        `<path d="M5.6 6.6H11.8" stroke="${glintColor}" stroke-width="0.9" stroke-linecap="round"/>`
    );
}

export const ITEM_ICON_REGISTRY = Object.freeze({
    // Raw resources & consumables (exact state.js inventory keys)
    dirt: {
        label: 'Dirt',
        shortLabel: 'Dirt',
        accent: '#b47b52',
        bg: 'rgba(124, 81, 52, 0.35)',
        border: 'rgba(180, 123, 82, 0.6)',
        svg: svgIcon(
            '<rect x="2.5" y="4" width="11" height="9" rx="1.2" fill="#593722"/>' +
            '<rect x="2.5" y="3" width="11" height="6.2" rx="1.2" fill="#7c5134" stroke="#a6724c" stroke-width="0.7"/>' +
            '<rect x="4.5" y="4.8" width="2" height="1.5" fill="#9a6b49"/>' +
            '<rect x="9" y="6.2" width="2.2" height="1.4" fill="#4f2f1c"/>'
        )
    },
    stone: {
        label: 'Stone',
        shortLabel: 'Stone',
        accent: '#cbd5e1',
        bg: 'rgba(108, 114, 120, 0.35)',
        border: 'rgba(148, 163, 184, 0.6)',
        svg: svgIcon(
            '<polygon points="3,10.5 4.5,5 10.5,3.5 13.5,8 12,12.5 5,12.5" fill="#6c7278" stroke="#cbd5e1" stroke-width="0.8" stroke-linejoin="round"/>' +
            '<polygon points="4.5,5 10.5,3.5 11.2,7.2 6.8,8.3" fill="#94a3b8"/>'
        )
    },
    ore: {
        label: 'Ore',
        shortLabel: 'Ore',
        accent: '#fbbf24',
        bg: 'rgba(217, 119, 6, 0.25)',
        border: 'rgba(251, 191, 36, 0.6)',
        svg: svgIcon(
            '<polygon points="3,10.5 5,4.2 11,3.5 13.5,8.5 11.5,12.5 4.5,12.5" fill="#57534e" stroke="#a8a29e" stroke-width="0.7"/>' +
            '<polygon points="5.2,6.2 7.5,4.8 8.4,7.4 6.1,8.6" fill="#fbbf24"/>' +
            '<polygon points="9.2,8.1 11.5,7.2 11.8,9.8 9.6,10.8" fill="#f59e0b"/>' +
            '<circle cx="7.2" cy="10.4" r="1.1" fill="#fde68a"/>'
        )
    },
    gel: {
        label: 'Slime Gel',
        shortLabel: 'Gel',
        accent: '#34d399',
        bg: 'rgba(16, 185, 129, 0.25)',
        border: 'rgba(52, 211, 153, 0.6)',
        svg: svgIcon(
            '<path d="M8 2.4C6 5.6 3.5 7.8 3.5 10.2a4.5 4.5 0 0 0 9 0C12.5 7.8 10 5.6 8 2.4Z" fill="#10b981" stroke="#6ee7b7" stroke-width="0.9"/>' +
            '<ellipse cx="6.4" cy="9.4" rx="1.2" ry="1.8" transform="rotate(-18 6.4 9.4)" fill="#a7f3d0" opacity="0.8"/>'
        )
    },
    torches: {
        label: 'Torches',
        shortLabel: 'Torch',
        accent: '#fb923c',
        bg: 'rgba(234, 88, 12, 0.25)',
        border: 'rgba(251, 146, 60, 0.6)',
        src: 'assets/mine/prop-torch.png',
        svg: svgIcon(
            '<rect x="7" y="7" width="2.2" height="6.8" rx="0.6" fill="#92400e"/>' +
            '<path d="M8.1 2.2C6.4 4.2 5.7 5.8 5.7 7.1a2.4 2.4 0 0 0 4.8 0c0-1.3-.7-2.9-2.4-4.9Z" fill="#fb923c"/>' +
            '<path d="M8.1 4.2C7.3 5.3 7 6.2 7 7a1.1 1.1 0 0 0 2.2 0c0-.8-.3-1.7-1.1-2.8Z" fill="#fef08a"/>'
        )
    },
    torch: {
        label: 'Torch',
        shortLabel: 'Torch',
        accent: '#fb923c',
        bg: 'rgba(234, 88, 12, 0.25)',
        border: 'rgba(251, 146, 60, 0.6)',
        src: 'assets/mine/prop-torch.png',
        svg: svgIcon(
            '<rect x="7" y="7" width="2.2" height="6.8" rx="0.6" fill="#92400e"/>' +
            '<path d="M8.1 2.2C6.4 4.2 5.7 5.8 5.7 7.1a2.4 2.4 0 0 0 4.8 0c0-1.3-.7-2.9-2.4-4.9Z" fill="#fb923c"/>' +
            '<path d="M8.1 4.2C7.3 5.3 7 6.2 7 7a1.1 1.1 0 0 0 2.2 0c0-.8-.3-1.7-1.1-2.8Z" fill="#fef08a"/>'
        )
    },
    crowns: {
        label: 'Crowns',
        shortLabel: 'Crown',
        accent: '#fde047',
        bg: 'rgba(202, 138, 4, 0.28)',
        border: 'rgba(250, 204, 21, 0.65)',
        svg: svgIcon(
            '<path d="M2.5 11.8L3.4 5.2L6.3 7.8L8 4.2L9.7 7.8L12.6 5.2L13.5 11.8Z" fill="#facc15" stroke="#fef08a" stroke-width="0.8" stroke-linejoin="round"/>' +
            '<rect x="2.8" y="11.2" width="10.4" height="1.8" rx="0.6" fill="#ca8a04"/>' +
            '<circle cx="8" cy="9.2" r="0.9" fill="#38bdf8"/>'
        )
    },
    healGel: {
        label: 'Healing Gel',
        shortLabel: 'Heal',
        accent: '#6ee7b7',
        bg: 'rgba(5, 150, 105, 0.28)',
        border: 'rgba(52, 211, 153, 0.65)',
        svg: svgIcon(
            '<circle cx="8" cy="8.5" r="5" fill="#059669" stroke="#6ee7b7" stroke-width="0.9"/>' +
            '<path d="M8 5.6V11.4M5.1 8.5H10.9" stroke="#ecfdf5" stroke-width="1.6" stroke-linecap="round"/>'
        )
    },
    hp: {
        label: 'HP',
        shortLabel: 'HP',
        accent: '#fb7185',
        bg: 'rgba(225, 29, 72, 0.25)',
        border: 'rgba(251, 113, 133, 0.6)',
        svg: svgIcon(
            '<path d="M8 13.2L3.2 8.4A2.9 2.9 0 0 1 7.3 4.3L8 5l.7-.7a2.9 2.9 0 0 1 4.1 4.1L8 13.2Z" fill="#f43f5e" stroke="#fecdd3" stroke-width="0.7"/>'
        )
    },

    // Smelted bars (exact BAR_KEYS in mechanics.js)
    copperBar: {
        label: 'Copper Bar',
        shortLabel: 'Cu',
        accent: '#fb923c',
        bg: 'rgba(194, 65, 12, 0.28)',
        border: 'rgba(251, 146, 60, 0.65)',
        svg: barSvg('#fb923c', '#c2410c', '#9a3412', '#fed7aa')
    },
    slimeAlloy: {
        label: 'Slime Alloy',
        shortLabel: 'Alloy',
        accent: '#5eead4',
        bg: 'rgba(13, 148, 136, 0.28)',
        border: 'rgba(94, 234, 212, 0.65)',
        svg: barSvg('#2dd4bf', '#0f766e', '#115e59', '#ccfbf1')
    },
    goldBar: {
        label: 'Gold Bar',
        shortLabel: 'Au',
        accent: '#fde047',
        bg: 'rgba(202, 138, 4, 0.28)',
        border: 'rgba(250, 204, 21, 0.65)',
        svg: barSvg('#fde047', '#ca8a04', '#a16207', '#fef9c3')
    },
    crystalBar: {
        label: 'Crystal Bar',
        shortLabel: 'Cry',
        accent: '#7dd3fc',
        bg: 'rgba(2, 132, 199, 0.28)',
        border: 'rgba(56, 189, 248, 0.65)',
        svg: barSvg('#7dd3fc', '#0284c7', '#075985', '#e0f2fe')
    },

    // Pickaxe tiers (prefixed to avoid collision with raw `stone` resource)
    pickaxe_wood: {
        label: 'Wood Pickaxe',
        shortLabel: 'Wood Pick',
        accent: '#d6a16c',
        bg: 'rgba(146, 64, 14, 0.28)',
        border: 'rgba(214, 161, 108, 0.55)',
        svg: pickaxeSvg('#b45309', '#fde68a', '#78350f')
    },
    pickaxe_stone: {
        label: 'Stone Pickaxe',
        shortLabel: 'Stone Pick',
        accent: '#cbd5e1',
        bg: 'rgba(100, 116, 139, 0.28)',
        border: 'rgba(203, 213, 225, 0.6)',
        svg: pickaxeSvg('#94a3b8', '#e2e8f0')
    },
    pickaxe_copper: {
        label: 'Copper Pickaxe',
        shortLabel: 'Copper Pick',
        accent: '#fb923c',
        bg: 'rgba(194, 65, 12, 0.28)',
        border: 'rgba(251, 146, 60, 0.65)',
        svg: pickaxeSvg('#ea580c', '#fed7aa')
    },
    pickaxe_gold: {
        label: 'Golden Pickaxe',
        shortLabel: 'Gold Pick',
        accent: '#fde047',
        bg: 'rgba(202, 138, 4, 0.28)',
        border: 'rgba(250, 204, 21, 0.65)',
        svg: pickaxeSvg('#facc15', '#fef9c3')
    },
    pickaxe_crystal: {
        label: 'Crystal Pickaxe',
        shortLabel: 'Crystal Pick',
        accent: '#7dd3fc',
        bg: 'rgba(2, 132, 199, 0.28)',
        border: 'rgba(56, 189, 248, 0.65)',
        svg: pickaxeSvg('#38bdf8', '#e0f2fe')
    },

    // Trinkets (exact TRINKET_DEFS keys)
    miner_ring: {
        label: 'Miner Ring',
        shortLabel: 'Miner Ring',
        accent: '#fbbf24',
        bg: 'rgba(217, 119, 6, 0.25)',
        border: 'rgba(251, 191, 36, 0.6)',
        svg: svgIcon(
            '<circle cx="8" cy="9.2" r="4.1" stroke="#facc15" stroke-width="1.8"/>' +
            '<polygon points="8,2.2 10,4.5 8,6.2 6,4.5" fill="#fb923c" stroke="#fef08a" stroke-width="0.6"/>'
        )
    },
    recall_charm: {
        label: 'Recall Charm',
        shortLabel: 'Recall',
        accent: '#c084fc',
        bg: 'rgba(126, 34, 206, 0.28)',
        border: 'rgba(192, 132, 252, 0.6)',
        svg: svgIcon(
            '<circle cx="8" cy="8" r="5" fill="#581c87" stroke="#c084fc" stroke-width="1.1"/>' +
            '<circle cx="8" cy="8" r="2.7" fill="#38bdf8" stroke="#e0f2fe" stroke-width="0.6"/>' +
            '<circle cx="8" cy="8" r="1.1" fill="#1e1b4b"/>'
        )
    },
    slime_crown_signet: {
        label: 'Crown Signet',
        shortLabel: 'Signet',
        accent: '#fde047',
        bg: 'rgba(202, 138, 4, 0.28)',
        border: 'rgba(250, 204, 21, 0.65)',
        svg: svgIcon(
            '<circle cx="8" cy="9.3" r="4.2" fill="#422006" stroke="#facc15" stroke-width="1.3"/>' +
            '<path d="M5.2 6.8L5.8 3.6L7.3 5.2L8 3.4L8.7 5.2L10.2 3.6L10.8 6.8Z" fill="#fde047"/>' +
            '<circle cx="8" cy="9.3" r="1.5" fill="#34d399"/>'
        )
    },

    // Buffs (ACTIVE_BUFF_DEFS + townBuildings BUFF_DEFS)
    mining_frenzy: {
        label: 'Mining Frenzy',
        shortLabel: 'Frenzy',
        accent: '#fde047',
        bg: 'rgba(202, 138, 4, 0.28)',
        border: 'rgba(250, 204, 21, 0.65)',
        svg: svgIcon(
            '<polygon points="9.2,2 4,9 7.8,9 6.8,14 12,7 8.2,7" fill="#facc15" stroke="#fef9c3" stroke-width="0.7" stroke-linejoin="round"/>'
        )
    },
    slime_guard: {
        label: 'Slime Guard',
        shortLabel: 'Guard',
        accent: '#67e8f9',
        bg: 'rgba(8, 145, 178, 0.28)',
        border: 'rgba(103, 232, 249, 0.65)',
        svg: svgIcon(
            '<path d="M8 2.4L13 4.3V8.2C13 11 10.8 12.9 8 13.8C5.2 12.9 3 11 3 8.2V4.3L8 2.4Z" fill="#0891b2" stroke="#a5f3fc" stroke-width="0.9"/>' +
            '<path d="M8 4.4V11.6" stroke="#cffafe" stroke-width="0.8" opacity="0.75"/>'
        )
    },
    miningBoost: {
        label: "Miner's Haste",
        shortLabel: 'Haste',
        accent: '#fbbf24',
        bg: 'rgba(217, 119, 6, 0.25)',
        border: 'rgba(251, 191, 36, 0.6)',
        svg: pickaxeSvg('#fbbf24', '#fef9c3')
    },
    vitality: {
        label: 'Hearth Vitality',
        shortLabel: 'Vitality',
        accent: '#34d399',
        bg: 'rgba(5, 150, 105, 0.25)',
        border: 'rgba(52, 211, 153, 0.6)',
        svg: svgIcon(
            '<path d="M8 13.2L3.2 8.4A2.9 2.9 0 0 1 7.3 4.3L8 5l.7-.7a2.9 2.9 0 0 1 4.1 4.1L8 13.2Z" fill="#10b981" stroke="#a7f3d0" stroke-width="0.7"/>'
        )
    },

    // Royal Offerings (exact ROYAL_OFFERING_DEFS keys)
    royal_ward: {
        label: 'Royal Ward Elixir',
        shortLabel: 'Ward Elixir',
        accent: '#67e8f9',
        bg: 'rgba(8, 145, 178, 0.28)',
        border: 'rgba(103, 232, 249, 0.65)',
        svg: svgIcon(
            '<path d="M6.4 2.5H9.6V5L12.4 10.6A2.2 2.2 0 0 1 10.4 13.6H5.6A2.2 2.2 0 0 1 3.6 10.6L6.4 5V2.5Z" fill="#06b6d4" stroke="#cffafe" stroke-width="0.8"/>' +
            '<path d="M5.6 2.5H10.4" stroke="#fde047" stroke-width="1.2" stroke-linecap="round"/>'
        )
    },
    gilded_frenzy: {
        label: 'Gilded Frenzy Offering',
        shortLabel: 'Frenzy Offer',
        accent: '#fde047',
        bg: 'rgba(202, 138, 4, 0.28)',
        border: 'rgba(250, 204, 21, 0.65)',
        svg: svgIcon(
            '<path d="M8 2L9.4 6.6L14 8L9.4 9.4L8 14L6.6 9.4L2 8L6.6 6.6Z" fill="#facc15" stroke="#fef9c3" stroke-width="0.7" stroke-linejoin="round"/>'
        )
    },

    // Daily Bounty targets (exact DAILY_BOUNTY_DEFS keys)
    crystal_ore: {
        label: 'Crystal Ore',
        shortLabel: 'Crystal',
        accent: '#38bdf8',
        bg: 'rgba(2, 132, 199, 0.28)',
        border: 'rgba(56, 189, 248, 0.65)',
        src: 'assets/mine/wall-crystal-top.png',
        svg: svgIcon(
            '<polygon points="8,2 12.2,6.2 10.5,13 5.5,13 3.8,6.2" fill="#0ea5e9" stroke="#bae6fd" stroke-width="0.8"/>' +
            '<polygon points="8,2 10.5,7.2 8,12 5.5,7.2" fill="#7dd3fc" opacity="0.75"/>'
        )
    },
    slime_slayer: {
        label: 'Slimes',
        shortLabel: 'Slimes',
        accent: '#34d399',
        bg: 'rgba(16, 185, 129, 0.25)',
        border: 'rgba(52, 211, 153, 0.6)',
        src: 'assets/mine/slime-green.png',
        svg: svgIcon(
            '<path d="M3 11.2C3 7 5.2 4.2 8 4.2C10.8 4.2 13 7 13 11.2C13 12.4 12 13 10.8 13H5.2C4 13 3 12.4 3 11.2Z" fill="#10b981" stroke="#6ee7b7" stroke-width="0.8"/>' +
            '<circle cx="6.2" cy="9.2" r="0.9" fill="#052e16"/>' +
            '<circle cx="9.8" cy="9.2" r="0.9" fill="#052e16"/>'
        )
    },
    king_slime: {
        label: 'King Slime',
        shortLabel: 'King Slime',
        accent: '#fde047',
        bg: 'rgba(202, 138, 4, 0.28)',
        border: 'rgba(250, 204, 21, 0.65)',
        src: 'assets/mine/king-slime.png',
        svg: svgIcon(
            '<path d="M3 11.6C3 7.6 5.2 5.2 8 5.2C10.8 5.2 13 7.6 13 11.6C13 12.6 12 13.2 10.8 13.2H5.2C4 13.2 3 12.6 3 11.6Z" fill="#10b981" stroke="#6ee7b7" stroke-width="0.8"/>' +
            '<path d="M5 5.4L5.6 2.6L7.2 4.1L8 2.4L8.8 4.1L10.4 2.6L11 5.4Z" fill="#facc15"/>' +
            '<circle cx="6.3" cy="9.6" r="0.85" fill="#052e16"/>' +
            '<circle cx="9.7" cy="9.6" r="0.85" fill="#052e16"/>'
        )
    }
});

export function getItemIconMeta(key) {
    if (typeof key !== 'string') return FALLBACK_ITEM_ICON;
    const trimmed = key.trim();
    if (!trimmed) return FALLBACK_ITEM_ICON;
    const entry = Object.prototype.hasOwnProperty.call(ITEM_ICON_REGISTRY, trimmed)
        ? ITEM_ICON_REGISTRY[trimmed]
        : null;
    if (!entry) return FALLBACK_ITEM_ICON;
    return { key: trimmed, ...entry };
}

export function findUnmappedItemKeys(keys) {
    if (!Array.isArray(keys)) return [];
    const seen = new Set();
    const unmapped = [];
    for (const raw of keys) {
        const k = typeof raw === 'string' ? raw.trim() : '';
        if (!k) {
            if (!seen.has(String(raw))) {
                seen.add(String(raw));
                unmapped.push(String(raw));
            }
            continue;
        }
        if (seen.has(k)) continue;
        seen.add(k);
        if (!Object.prototype.hasOwnProperty.call(ITEM_ICON_REGISTRY, k)) {
            unmapped.push(k);
        }
    }
    return unmapped;
}

export function createItemIconEl(key, { size = 14, title } = {}) {
    const meta = getItemIconMeta(key);
    const safeSize = Number.isFinite(Number(size)) ? Math.max(10, Math.min(20, Math.round(Number(size)))) : 14;
    const px = `${safeSize}px`;
    const wrap = document.createElement('span');
    wrap.className = 'ck-item-icon inline-flex items-center justify-center shrink-0 align-middle leading-none';
    if (wrap.style) {
        wrap.style.display = 'inline-flex';
        wrap.style.alignItems = 'center';
        wrap.style.justifyContent = 'center';
        wrap.style.width = px;
        wrap.style.height = px;
        wrap.style.minWidth = px;
        wrap.style.maxWidth = px;
        wrap.style.minHeight = px;
        wrap.style.maxHeight = px;
        wrap.style.flexShrink = '0';
        wrap.style.overflow = 'hidden';
        wrap.style.verticalAlign = 'middle';
        wrap.style.lineHeight = '0';
    }
    if (wrap.dataset) wrap.dataset.itemIcon = meta.key;
    wrap.title = title || meta.label;

    if (meta.src) {
        const img = document.createElement('img');
        img.src = meta.src;
        img.alt = meta.label;
        img.width = safeSize;
        img.height = safeSize;
        img.className = 'ck-item-icon-img w-full h-full object-contain';
        if (img.style) {
            img.style.display = 'block';
            img.style.width = px;
            img.style.height = px;
            img.style.maxWidth = px;
            img.style.maxHeight = px;
            img.style.objectFit = 'contain';
            img.style.flexShrink = '0';
            img.style.imageRendering = 'pixelated';
        }
        img.addEventListener('error', () => {
            wrap.innerHTML = meta.svg || FALLBACK_ITEM_ICON.svg;
        }, { once: true });
        wrap.appendChild(img);
    } else {
        wrap.innerHTML = meta.svg || FALLBACK_ITEM_ICON.svg;
    }
    return wrap;
}

export function createItemChipEl(key, {
    label,
    owned,
    required,
    amount,
    mode = 'cost',
    showLabel = true,
    size = 13,
    prefix = ''
} = {}) {
    const meta = getItemIconMeta(key);
    const hasReq = Number.isFinite(Number(required));
    const hasOwned = Number.isFinite(Number(owned));
    const hasAmt = Number.isFinite(Number(amount));
    const ownedNum = hasOwned ? Math.max(0, Number(owned)) : 0;
    const reqNum = hasReq ? Math.max(0, Number(required)) : 0;
    const shortfall = mode === 'cost' && hasReq && hasOwned && ownedNum < reqNum;
    const stateClass = shortfall
        ? 'is-shortfall bg-rose-950/60 border-rose-500/60 text-rose-200'
        : (mode === 'output'
            ? 'is-output bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
            : (mode === 'stock'
                ? 'is-stock bg-stone-900/70 border-stone-600/70 text-amber-100'
                : 'is-cost bg-stone-900/70 border-stone-600/70 text-stone-200'));

    const chip = document.createElement('span');
    chip.className = `ck-item-chip inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] leading-tight border whitespace-nowrap ${stateClass}`;
    if (chip.dataset) {
        chip.dataset.itemChip = meta.key;
        if (shortfall) chip.dataset.shortfall = '1';
    }

    chip.appendChild(createItemIconEl(key, { size, title: label || meta.label }));

    const text = document.createElement('span');
    text.className = 'ck-item-chip-label font-semibold';
    const displayLabel = showLabel ? (label || meta.shortLabel || meta.label) : '';
    let countText = '';
    if (mode === 'cost' && hasReq && hasOwned) {
        countText = `${ownedNum}/${reqNum}`;
    } else if (hasReq) {
        countText = `${reqNum}`;
    } else if (hasAmt) {
        countText = `${prefix}${Number(amount)}`;
    } else if (hasOwned) {
        countText = `${ownedNum}`;
    }

    const fullChipText = [displayLabel, countText].filter(Boolean).join(' ');
    text.textContent = fullChipText;
    const fullTitle = [label || meta.label, countText].filter(Boolean).join(' ');
    chip.title = fullTitle;
    text.title = fullTitle;
    chip.appendChild(text);
    return chip;
}

export function appendCostChips(container, costMap, inventory, opts = {}) {
    if (!container || !costMap || typeof costMap !== 'object') return container;
    const entries = Object.entries(costMap);
    for (const [k, req] of entries) {
        const owned = inventory && typeof inventory === 'object' ? (Number(inventory[k]) || 0) : 0;
        container.appendChild(createItemChipEl(k, {
            ...opts,
            owned,
            required: Number(req) || 0,
            mode: 'cost'
        }));
    }
    return container;
}

export function appendOutputChips(container, outputMap, opts = {}) {
    if (!container || !outputMap || typeof outputMap !== 'object') return container;
    const entries = Object.entries(outputMap);
    for (const [k, amt] of entries) {
        container.appendChild(createItemChipEl(k, {
            ...opts,
            amount: Number(amt) || 0,
            mode: opts.mode || 'output',
            prefix: opts.prefix !== undefined ? opts.prefix : '+'
        }));
    }
    return container;
}
