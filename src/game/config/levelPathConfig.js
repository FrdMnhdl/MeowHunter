// Modular Seasonal Expedition Level Path Configuration
// Each season has its OWN unique 10-node path geometry (smooth Catmull-Rom cubic Bezier splines),
// thematic bridge crossings aligned precisely over rivers/chasms, and rich scenic storybook backdrops.

export const LEVEL_PATH_CONFIGS = {
  1: {
    seasonId: 1,
    pathTheme: 'forest',
    roadUnderStroke: 'rgba(26, 17, 10, 0.78)',
    roadUnlockedStroke: '#e6b85c',
    roadLockedStroke: '#8a8272',
    roadBridgeSegment: 4, // Wooden bridge crossing woodland river between Lv 5 (x=47) & Lv 6 (x=58)
    waypoints: [
      { x: 8, y: 74 },
      { x: 17, y: 58 },
      { x: 26, y: 44 },
      { x: 37, y: 58 },
      { x: 47, y: 70 }, // Pos 5: Middle Boss (Penjaga Pohon Purba)
      { x: 58, y: 58 },
      { x: 67, y: 44 },
      { x: 76, y: 56 },
      { x: 84, y: 69 },
      { x: 92, y: 46 }, // Pos 10: Major Boss (Naga Zamrud Purba)
    ],
  },
  2: {
    seasonId: 2,
    pathTheme: 'snow',
    roadUnderStroke: 'rgba(12, 30, 52, 0.82)',
    roadUnlockedStroke: '#8ef2ff',
    roadLockedStroke: '#7395b2',
    roadBridgeSegment: 5, // Glacial crystal bridge crossing frozen chasm between Lv 16 (x=58) & Lv 17 (x=71)
    waypoints: [
      { x: 9, y: 78 },
      { x: 22, y: 73 },
      { x: 17, y: 54 },
      { x: 31, y: 40 },
      { x: 46, y: 46 }, // Pos 5: Middle Boss (Raksasa Glasier)
      { x: 58, y: 65 },
      { x: 71, y: 75 },
      { x: 82, y: 59 },
      { x: 75, y: 40 },
      { x: 90, y: 34 }, // Pos 10: Major Boss (Ratu Es Abadi)
    ],
  },
  3: {
    seasonId: 3,
    pathTheme: 'lava',
    roadUnderStroke: 'rgba(24, 8, 6, 0.88)',
    roadUnlockedStroke: '#ff9638',
    roadLockedStroke: '#7d5b54',
    roadBridgeSegment: 4, // Obsidian basalt bridge spanning flowing magma river between Lv 25 (x=52) & Lv 26 (x=64)
    waypoints: [
      { x: 8, y: 46 },
      { x: 19, y: 62 },
      { x: 30, y: 75 },
      { x: 42, y: 63 },
      { x: 52, y: 45 }, // Pos 5: Middle Boss (Behemoth Magma)
      { x: 64, y: 58 },
      { x: 73, y: 75 },
      { x: 85, y: 65 },
      { x: 79, y: 44 },
      { x: 92, y: 36 }, // Pos 10: Major Boss (Naga Neraka Vulkanik)
    ],
  },
  4: {
    seasonId: 4,
    pathTheme: 'moonlit',
    roadUnderStroke: 'rgba(11, 20, 44, 0.84)',
    roadUnlockedStroke: '#7ef6e8',
    roadLockedStroke: '#5d7799',
    roadBridgeSegment: 4, // Silver moon-arch bridge over lunar creek between Lv 35 & Lv 36
    waypoints: [
      { x: 9, y: 52 },
      { x: 18, y: 36 },
      { x: 31, y: 34 },
      { x: 41, y: 50 },
      { x: 37, y: 72 }, // Pos 5: Middle Boss (Rusa Bulan Suci)
      { x: 52, y: 77 },
      { x: 67, y: 67 },
      { x: 75, y: 48 },
      { x: 84, y: 62 },
      { x: 92, y: 40 }, // Pos 10: Major Boss (Permaisuri Gerhana)
    ],
  },
  5: {
    seasonId: 5,
    pathTheme: 'shadow',
    roadUnderStroke: 'rgba(14, 6, 24, 0.88)',
    roadUnlockedStroke: '#e07dff',
    roadLockedStroke: '#6f5c82',
    roadBridgeSegment: 5, // Void chain bridge crossing abyssal rift between Lv 46 & Lv 47
    waypoints: [
      { x: 8, y: 76 },
      { x: 17, y: 50 },
      { x: 28, y: 65 },
      { x: 39, y: 40 },
      { x: 50, y: 55 }, // Pos 5: Middle Boss (Pencabut Bayangan)
      { x: 60, y: 75 },
      { x: 71, y: 48 },
      { x: 80, y: 64 },
      { x: 88, y: 77 },
      { x: 91, y: 38 }, // Pos 10: Major Boss (Penguasa Bayangan)
    ],
  },
};

export function getLevelPathConfig(seasonId) {
  const sid = Math.max(1, Math.min(5, Math.floor(Number(seasonId) || 1)));
  return LEVEL_PATH_CONFIGS[sid] || LEVEL_PATH_CONFIGS[1];
}

// Build silky C1-continuous Catmull-Rom Cubic Bezier road segments (zero angular kinks!)
export function buildSeasonRoadSvg(seasonId, seasonLevels, isUnlockedFn) {
  const pathCfg = getLevelPathConfig(seasonId);
  const pts = pathCfg.waypoints.map((p) => ({ x: p.x * 10, y: p.y * 4.6 }));
  const tension = 0.22; // smooth natural curves without overshooting
  let underHtml = '';
  let topHtml = '';

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const cp1x = +(p1.x + (p2.x - p0.x) * tension).toFixed(1);
    const cp1y = +(p1.y + (p2.y - p0.y) * tension).toFixed(1);
    const cp2x = +(p2.x - (p3.x - p1.x) * tension).toFixed(1);
    const cp2y = +(p2.y - (p3.y - p1.y) * tension).toFixed(1);
    const d = `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;

    underHtml += `<path d="${d}" fill="none" stroke="${pathCfg.roadUnderStroke}" stroke-width="15" stroke-linecap="round"/>`;

    if (i === pathCfg.roadBridgeSegment) {
      const bridgeRim = seasonId === 2 ? '#58c9e8' : seasonId === 3 ? '#3b241f' : seasonId === 5 ? '#3b2054' : '#5e3a1f';
      const bridgePlank = seasonId === 2 ? '#bdf7ff' : seasonId === 3 ? '#80574a' : seasonId === 5 ? '#8755ba' : '#b8804f';
      underHtml += `<path d="${d}" fill="none" stroke="${bridgeRim}" stroke-width="18" stroke-linecap="butt" opacity="0.95"/>`;
      underHtml += `<path d="${d}" fill="none" stroke="${bridgePlank}" stroke-width="12" stroke-dasharray="6 4" stroke-linecap="butt" opacity="0.96"/>`;
    }

    const nextLvUnlocked = isUnlockedFn(seasonLevels[i + 1].id);
    if (nextLvUnlocked) {
      topHtml += `<path d="${d}" fill="none" stroke="${pathCfg.roadUnlockedStroke}" stroke-width="5.5" stroke-linecap="round"/>`;
    } else {
      topHtml += `<path d="${d}" fill="none" stroke="${pathCfg.roadLockedStroke}" stroke-width="4" stroke-dasharray="10 9" stroke-linecap="round" opacity="0.82"/>`;
    }
  }

  return underHtml + topHtml;
}

// Bespoke Scenic Storybook Illustrated Map Backdrops per Season (cohesive soft-shaded cartography!)
export function getSeasonPathBackdropSvg(seasonId) {
  if (seasonId === 2) {
    // SNOW SEASON: Shaded alpine range, soft aurora sky, glacial river aligned cleanly under Lv 16-17 bridge (x~645), ice cavern & citadel
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="s2sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f233d"/><stop offset="52%" stop-color="#29527a"/><stop offset="100%" stop-color="#4e7fa6"/></linearGradient>
        <linearGradient id="s2aur" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#64f2ff" stop-opacity="0"/><stop offset="40%" stop-color="#7ef6d8" stop-opacity="0.32"/><stop offset="75%" stop-color="#8da8ff" stop-opacity="0.22"/><stop offset="100%" stop-color="#8da8ff" stop-opacity="0"/></linearGradient>
        <linearGradient id="s2mtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6b96ba"/><stop offset="100%" stop-color="#355d82"/></linearGradient>
        <linearGradient id="s2hillA" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a6cbe3"/><stop offset="100%" stop-color="#7ea9c9"/></linearGradient>
        <linearGradient id="s2hillB" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8db7d4"/><stop offset="100%" stop-color="#648eb0"/></linearGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#s2sky)"/>
      <path d="M0 58Q240 12 520 66Q760 112 1000 34V112Q740 150 500 96Q250 48 0 102Z" fill="url(#s2aur)"/>
      <!-- Shaded Alpine Peaks with sunlit snow facets -->
      <path d="M-40 218 L92 68 L178 148 L244 218 Z" fill="url(#s2mtn)"/><path d="M92 68 L128 118 L96 112 L74 128 Z" fill="#e8f6ff"/>
      <path d="M170 226 L336 46 L486 226 Z" fill="#3a638a"/><path d="M336 46 L388 114 L344 106 L312 126 Z" fill="#f0f9ff"/>
      <path d="M460 226 L638 50 L804 226 Z" fill="url(#s2mtn)"/><path d="M638 50 L688 114 L646 106 L614 124 Z" fill="#e8f6ff"/>
      <path d="M740 226 L908 32 L1060 226 Z" fill="#32597d"/><path d="M908 32 L958 106 L914 98 L882 118 Z" fill="#f5fbff"/>
      <!-- Soft Layered Snow Valleys -->
      <path d="M0 166Q240 132 510 176Q770 216 1000 152V460H0Z" fill="url(#s2hillA)"/>
      <path d="M0 268Q260 230 520 278Q780 322 1000 248V460H0Z" fill="url(#s2hillB)"/>
      <!-- Glacial Ice River aligned cleanly beneath the Lv 16-17 crystal bridge (x~645, y~322) -->
      <path d="M582 172Q618 248 648 322Q678 394 714 460H644Q612 394 584 322Q554 248 524 172Z" fill="#258db8" opacity="0.78"/>
      <path d="M556 176Q590 250 618 322Q646 394 678 460" fill="none" stroke="#c9fbff" stroke-width="4" opacity="0.62"/>
      <!-- Frosted Cavern Landmark near x=695 -->
      <g transform="translate(658,136)">
        <path d="M0 64Q36 10 72 64Z" fill="#345e82" stroke="#b5eeff" stroke-width="1.6"/>
        <path d="M16 64Q36 26 56 64Z" fill="#10253d"/>
        <polygon points="24,38 28,50 32,36" fill="#9ef6ff"/><polygon points="40,35 44,50 49,38" fill="#9ef6ff"/>
      </g>
      <!-- Ice Citadel Spires behind Ratu Es Abadi -->
      <g transform="translate(866,68)" opacity="0.92">
        <polygon points="10,72 18,18 26,72" fill="#82e8ff"/><polygon points="35,72 44,6 53,72" fill="#c9fbff"/><polygon points="62,72 70,22 78,72" fill="#82e8ff"/>
        <rect x="20" y="40" width="48" height="32" rx="2" fill="#d4edf9" stroke="#3c6f99" stroke-width="1.5"/>
      </g>
      <!-- Layered Snow-Dusted Evergreens -->
      <g>
        <polygon points="56,316 74,274 92,316" fill="#244f6e"/><polygon points="61,294 74,262 87,294" fill="#2f6387"/><polygon points="67,277 74,262 81,277" fill="#eef9ff"/>
        <polygon points="274,360 294,312 314,360" fill="#1e4460"/><polygon points="280,334 294,298 308,334" fill="#295778"/><polygon points="287,314 294,298 301,314" fill="#eef9ff"/>
        <polygon points="396,266 412,228 428,266" fill="#244f6e"/><polygon points="401,246 412,218 423,246" fill="#2f6387"/><polygon points="406,232 412,218 418,232" fill="#eef9ff"/>
        <polygon points="846,386 866,336 886,386" fill="#1e4460"/><polygon points="852,360 866,322 880,360" fill="#295778"/><polygon points="859,338 866,322 873,338" fill="#eef9ff"/>
      </g>
      <g fill="#ffffff" opacity="0.68">
        <circle cx="132" cy="112" r="2.4"/><circle cx="294" cy="84" r="2"/><circle cx="512" cy="126" r="2.5"/><circle cx="776" cy="96" r="2.2"/><circle cx="448" cy="340" r="2.2"/>
      </g>
    </svg>`;
  }

  if (seasonId === 3) {
    // LAVA SEASON: Volcanic mountain range with glowing lava veins & smoke plumes, magma river aligned cleanly under Lv 25-26 basalt bridge (x~580)
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="s3sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#17080c"/><stop offset="48%" stop-color="#571b14"/><stop offset="100%" stop-color="#2b1412"/></linearGradient>
        <radialGradient id="s3glow" cx="88%" cy="22%" r="36%"><stop offset="0%" stop-color="#ff8c29" stop-opacity="0.48"/><stop offset="100%" stop-color="#ff4814" stop-opacity="0"/></radialGradient>
        <radialGradient id="s3glow2" cx="53%" cy="20%" r="24%"><stop offset="0%" stop-color="#ff5e1a" stop-opacity="0.32"/><stop offset="100%" stop-color="#ff4814" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#s3sky)"/>
      <rect width="1000" height="460" fill="url(#s3glow)"/>
      <rect width="1000" height="460" fill="url(#s3glow2)"/>
      <!-- Soft Rising Volcanic Ash Clouds -->
      <g fill="#2b1719" opacity="0.58">
        <ellipse cx="136" cy="52" rx="68" ry="18"/><ellipse cx="532" cy="40" rx="84" ry="20"/><ellipse cx="905" cy="30" rx="92" ry="22"/>
      </g>
      <!-- Shaded Caldera Volcano Silhouettes with Flowing Lava Rims (no awkward diamonds!) -->
      <path d="M-30 232 L106 82 L154 82 L278 232 Z" fill="#2c1718"/>
      <path d="M108 82 Q130 92 152 82 L144 102 Q130 112 116 102 Z" fill="#ff6a1c" opacity="0.88"/>
      <path d="M342 236 L502 68 L556 68 L712 236 Z" fill="#241214"/>
      <path d="M504 68 Q529 80 554 68 L544 96 Q530 108 516 96 Z" fill="#ff7b24" opacity="0.9"/>
      <path d="M726 238 L882 54 L942 54 L1060 238 Z" fill="#211013"/>
      <path d="M884 54 Q912 68 940 54 L930 88 Q912 102 894 88 Z" fill="#ff942e" opacity="0.92"/>
      <!-- Craggy Basalt Ridge Terraces -->
      <path d="M0 176Q250 156 500 186Q760 218 1000 166V460H0Z" fill="#3a2321"/>
      <path d="M0 284Q260 250 530 294Q790 330 1000 264V460H0Z" fill="#2b1918"/>
      <!-- Glowing Magma River aligned directly beneath Lv 25-26 Basalt Bridge (x~580, y~236) -->
      <path d="M540 174Q586 236 574 316Q560 390 618 460" fill="none" stroke="#ff4e14" stroke-width="30" stroke-linecap="round" opacity="0.86"/>
      <path d="M540 174Q586 236 574 316Q560 390 618 460" fill="none" stroke="#ffcf4a" stroke-width="9" stroke-linecap="round" opacity="0.92"/>
      <!-- Subtle Cracked Magma Ground Veins -->
      <path d="M168 388Q245 358 312 390" fill="none" stroke="#ff6e24" stroke-width="5" stroke-linecap="round" opacity="0.58"/>
      <path d="M708 268Q766 286 828 264" fill="none" stroke="#ff6e24" stroke-width="5" stroke-linecap="round" opacity="0.58"/>
      <!-- Solid Shaded Obsidian Spire Outcrops & Ruined Arch -->
      <g fill="#1d1113">
        <polygon points="184,254 202,196 220,254"/><polygon points="212,254 226,214 240,254"/>
        <path d="M622 246 V202 Q646 184 670 202 V246 H656 V208 Q646 198 636 208 V246 Z"/>
      </g>
      <g fill="#ffbe4a" opacity="0.82">
        <circle cx="144" cy="112" r="2.6"/><circle cx="536" cy="96" r="3"/><circle cx="888" cy="108" r="2.8"/><circle cx="586" cy="294" r="3"/><circle cx="660" cy="340" r="2.4"/>
      </g>
    </svg>`;
  }

  if (seasonId === 4) {
    // MOONLIT SEASON: Crescent silver moon, bioluminescent cyan lake, soft starfield & glow mushrooms
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="s4sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#091126"/><stop offset="48%" stop-color="#172c54"/><stop offset="100%" stop-color="#13313d"/></linearGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#s4sky)"/>
      <circle cx="826" cy="74" r="40" fill="#e6f8ff"/><circle cx="844" cy="64" r="35" fill="#132447"/>
      <circle cx="826" cy="74" r="78" fill="#7ef6e8" opacity="0.14"/>
      <g fill="#dffaff" opacity="0.7"><circle cx="140" cy="48" r="2"/><circle cx="310" cy="72" r="1.8"/><circle cx="490" cy="42" r="2.2"/><circle cx="645" cy="84" r="1.6"/></g>
      <path d="M0 178Q250 142 510 176Q770 212 1000 166V460H0Z" fill="#173445"/>
      <path d="M0 288Q270 252 540 296Q790 332 1000 276V460H0Z" fill="#112936"/>
      <ellipse cx="520" cy="272" rx="142" ry="62" fill="#2994a8" opacity="0.56"/>
      <ellipse cx="520" cy="272" rx="112" ry="42" fill="#6ef0e8" opacity="0.28"/>
      <g opacity="0.88">
        <ellipse cx="128" cy="316" rx="34" ry="15" fill="#46e3d4"/><rect x="122" y="324" width="12" height="28" fill="#3a3b63"/>
        <ellipse cx="380" cy="196" rx="28" ry="12" fill="#b882ff"/><rect x="375" y="202" width="10" height="24" fill="#3a3b63"/>
        <ellipse cx="776" cy="364" rx="32" ry="14" fill="#46e3d4"/><rect x="770" y="372" width="12" height="28" fill="#3a3b63"/>
      </g>
    </svg>`;
  }

  if (seasonId === 5) {
    // SHADOW SEASON: Gothic abyssal cliffs, violet void chasm aligned cleanly under Lv 46-47 bridge (x~655)
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="s5sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f071c"/><stop offset="50%" stop-color="#33154d"/><stop offset="100%" stop-color="#191026"/></linearGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#s5sky)"/>
      <circle cx="500" cy="96" r="96" fill="#ff4fa0" opacity="0.16"/>
      <polygon points="-20,236 104,58 228,236" fill="#1b102b"/>
      <polygon points="240,232 390,48 540,232" fill="#231338"/>
      <polygon points="600,236 770,52 940,236" fill="#1b102b"/>
      <path d="M0 184Q260 156 520 192Q770 226 1000 174V460H0Z" fill="#251738"/>
      <path d="M0 296Q270 264 530 304Q780 338 1000 282V460H0Z" fill="#1b112b"/>
      <path d="M620 182Q648 278 680 360Q704 414 720 460" fill="none" stroke="#9b3de0" stroke-width="28" opacity="0.52"/>
      <path d="M620 182Q648 278 680 360Q704 414 720 460" fill="none" stroke="#ff64b8" stroke-width="6" opacity="0.74"/>
      <g fill="#d47dff" opacity="0.7">
        <polygon points="154,234 166,180 178,234"/><polygon points="484,218 496,164 508,218"/><polygon points="828,232 840,176 852,232"/>
      </g>
    </svg>`;
  }

  // SEASON 1 (FOREST KINGDOM): Sunlit hills, Cat Castle, river aligned right beneath Lv 5-6 wooden bridge (x~525), lush layered oaks & pines
  return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="s1sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#356eb0"/><stop offset="38%" stop-color="#8ec7e6"/><stop offset="56%" stop-color="#f2dfb8"/><stop offset="100%" stop-color="#315e2d"/></linearGradient>
      <radialGradient id="s1sun" cx="86%" cy="15%" r="24%"><stop offset="0%" stop-color="#fff8d6" stop-opacity="0.95"/><stop offset="45%" stop-color="#ffe08c" stop-opacity="0.3"/><stop offset="100%" stop-color="#ffe08c" stop-opacity="0"/></radialGradient>
      <linearGradient id="s1hill1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5d964b"/><stop offset="100%" stop-color="#437538"/></linearGradient>
      <linearGradient id="s1hill2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#487d3c"/><stop offset="100%" stop-color="#315c2b"/></linearGradient>
    </defs>
    <rect width="1000" height="460" fill="url(#s1sky)"/>
    <rect width="1000" height="460" fill="url(#s1sun)"/>
    <circle cx="860" cy="70" r="26" fill="#fff7d4"/>
    <g fill="#fffaf0" opacity="0.84">
      <ellipse cx="180" cy="62" rx="46" ry="14"/><ellipse cx="152" cy="68" rx="28" ry="11"/><ellipse cx="212" cy="68" rx="30" ry="10"/>
      <ellipse cx="536" cy="52" rx="54" ry="15"/><ellipse cx="500" cy="58" rx="32" ry="11"/><ellipse cx="574" cy="58" rx="34" ry="11"/>
    </g>
    <!-- Soft Blue-Haze Distant Peaks -->
    <path d="M-30 206 L120 102 L270 206 Z" fill="#5b849b" opacity="0.72"/>
    <path d="M180 210 L360 88 L540 210 Z" fill="#4f788f" opacity="0.68"/>
    <path d="M460 210 L660 84 L860 210 Z" fill="#5b849b" opacity="0.72"/>
    <path d="M730 210 L910 96 L1060 210 Z" fill="#4d738a" opacity="0.76"/>
    <!-- Rolling sunlit meadow hills -->
    <path d="M0 166Q220 120 440 164Q700 120 1000 158V460H0Z" fill="url(#s1hill1)"/>
    <path d="M0 248Q260 208 520 246Q780 282 1000 228V460H0Z" fill="url(#s1hill2)"/>
    <path d="M0 336Q260 298 520 344Q780 382 1000 326V460H0Z" fill="#2b5426"/>
    <!-- Winding Woodland River aligned cleanly beneath Lv 5-6 wooden bridge (x~525, y~294) -->
    <path d="M492 162Q532 232 518 312Q504 388 548 460H604Q564 388 576 312Q590 236 546 162Z" fill="#2992a1" opacity="0.84"/>
    <path d="M518 168Q554 234 542 314Q532 388 572 460" fill="none" stroke="#9cf6fa" stroke-width="3.5" opacity="0.52"/>
    <!-- Royal Cat Castle Silhouette on far left -->
    <g transform="translate(22,146)" opacity="0.95">
      <rect x="18" y="34" width="52" height="36" fill="#dfd2bc" stroke="#5c4d3c" stroke-width="1.8"/>
      <polygon points="14,34 44,10 74,34" fill="#2d527a"/>
      <polygon points="24,22 30,6 38,20" fill="#2d527a"/><polygon points="64,22 58,6 50,20" fill="#2d527a"/>
      <rect x="4" y="42" width="16" height="28" fill="#d4c5ae"/><polygon points="2,42 12,24 22,42" fill="#2d527a"/>
      <rect x="68" y="42" width="16" height="28" fill="#d4c5ae"/><polygon points="66,42 76,24 86,42" fill="#2d527a"/>
      <path d="M36 70V54Q44 46 52 54V70Z" fill="#5c361a"/>
    </g>
    <!-- Soft Layered Oak Canopy Groves & Evergreens -->
    <g>
      <circle cx="146" cy="216" r="18" fill="#235426"/><circle cx="164" cy="210" r="14" fill="#2f6b30"/><circle cx="132" cy="222" r="13" fill="#1d4720"/>
      <circle cx="332" cy="184" r="20" fill="#235426"/><circle cx="352" cy="178" r="15" fill="#327333"/><circle cx="316" cy="190" r="14" fill="#1d4720"/>
      <circle cx="718" cy="186" r="19" fill="#235426"/><circle cx="738" cy="180" r="15" fill="#2f6b30"/><circle cx="702" cy="192" r="14" fill="#1d4720"/>
      <polygon points="596,204 612,164 628,204" fill="#1f4c23"/><polygon points="600,182 612,150 624,182" fill="#29612d"/>
      <polygon points="814,202 830,162 846,202" fill="#1f4c23"/><polygon points="818,180 830,148 842,180" fill="#29612d"/>
      <polygon points="622,358 638,318 654,358" fill="#1b421f"/><polygon points="626,336 638,304 650,336" fill="#255729"/>
      <polygon points="902,358 918,318 934,358" fill="#1b421f"/><polygon points="906,336 918,304 930,336" fill="#255729"/>
    </g>
  </svg>`;
}
