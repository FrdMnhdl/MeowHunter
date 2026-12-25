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

// Bespoke Layered Atmospheric Map Backdrops per Season (Stage 10)
// Rich foreground/midground/far-horizon depth, landmarks, lighting beams, and subtle ambient motion
// while keeping the level path and circular nodes effortlessly readable across desktop & mobile.
export function getSeasonPathBackdropSvg(seasonId) {
  if (seasonId === 2) {
    // SNOW SEASON: Aurora sky, layered snow peaks with glacial mist, frozen lake reflection, ice cavern & citadel, drifting snow
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="s2sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0b1b33"/>
          <stop offset="46%" stop-color="#1f466e"/>
          <stop offset="100%" stop-color="#4e80a8"/>
        </linearGradient>
        <linearGradient id="s2aur" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#64f2ff" stop-opacity="0"/>
          <stop offset="32%" stop-color="#76f7d4" stop-opacity="0.34"/>
          <stop offset="68%" stop-color="#88a8ff" stop-opacity="0.26"/>
          <stop offset="100%" stop-color="#88a8ff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="s2mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#d8f2ff" stop-opacity="0"/>
          <stop offset="60%" stop-color="#d8f2ff" stop-opacity="0.26"/>
          <stop offset="100%" stop-color="#a6cbe3" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="s2mtnFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7ca4c4"/><stop offset="100%" stop-color="#3c678d"/></linearGradient>
        <linearGradient id="s2mtnNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5a85ab"/><stop offset="100%" stop-color="#2b4f73"/></linearGradient>
        <linearGradient id="s2hillA" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#aed0e6"/><stop offset="100%" stop-color="#7ca6c7"/></linearGradient>
        <linearGradient id="s2hillB" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8bb4d1"/><stop offset="100%" stop-color="#5c84a6"/></linearGradient>
        <linearGradient id="s2hillC" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6b96b8"/><stop offset="100%" stop-color="#456b8c"/></linearGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#s2sky)"/>
      <path class="map-aurora" d="M-20 56Q240 8 520 64Q760 110 1020 30V116Q740 156 500 98Q250 48 -20 104Z" fill="url(#s2aur)"/>
      <path d="M0 24Q300 72 620 26Q840 -2 1000 44V84Q820 46 600 70Q290 104 0 58Z" fill="url(#s2aur)" opacity="0.55"/>
      <!-- Far Misty Alpine Range -->
      <path d="M-40 214 L78 86 L168 164 L256 76 L362 214 Z" fill="url(#s2mtnFar)" opacity="0.78"/>
      <path d="M410 218 L544 64 L668 176 L798 58 L930 218 Z" fill="url(#s2mtnFar)" opacity="0.76"/>
      <!-- Midground Shaded Glacier Peaks with Sunlit Snow Facets -->
      <path d="M-30 226 L108 66 L248 226 Z" fill="url(#s2mtnNear)"/><path d="M108 66 L146 122 L112 114 L88 134 Z" fill="#eaf7ff"/>
      <path d="M180 228 L342 42 L496 228 Z" fill="#325b82"/><path d="M342 42 L396 116 L350 106 L316 128 Z" fill="#f4fbff"/>
      <path d="M474 228 L646 48 L814 228 Z" fill="url(#s2mtnNear)"/><path d="M646 48 L698 116 L654 108 L620 128 Z" fill="#eaf7ff"/>
      <path d="M746 228 L912 30 L1060 228 Z" fill="#2c5275"/><path d="M912 30 L962 108 L918 98 L884 120 Z" fill="#f6fcff"/>
      <!-- Mountain Mist Veil -->
      <rect x="0" y="136" width="1000" height="86" fill="url(#s2mist)"/>
      <!-- Layered Snow Valleys -->
      <path d="M0 172Q230 136 500 178Q770 218 1000 156V460H0Z" fill="url(#s2hillA)"/>
      <path d="M0 264Q250 226 520 274Q790 318 1000 244V460H0Z" fill="url(#s2hillB)"/>
      <path d="M0 364Q280 330 560 374Q820 408 1000 348V460H0Z" fill="url(#s2hillC)"/>
      <!-- Frozen Reflective Alpine Lake on Left Midground -->
      <ellipse cx="222" cy="244" rx="116" ry="28" fill="#469ec2" opacity="0.58"/>
      <ellipse cx="222" cy="242" rx="88" ry="17" fill="#b4f4ff" opacity="0.42"/>
      <path d="M158 242H248M188 250H276" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
      <!-- Glacial Ice River aligned cleanly beneath Lv 16-17 Crystal Bridge (x~645, y~322) -->
      <path d="M582 174Q618 248 648 322Q678 394 714 460H642Q610 394 582 322Q552 248 522 174Z" fill="#2185b0" opacity="0.82"/>
      <path d="M556 178Q590 250 618 322Q646 394 678 460" fill="none" stroke="#d4fcff" stroke-width="4" opacity="0.68"/>
      <path d="M570 182Q604 252 630 322" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="14 10" opacity="0.45"/>
      <!-- Frosted Cavern Landmark -->
      <g transform="translate(658,136)">
        <path d="M0 64Q36 10 72 64Z" fill="#325b80" stroke="#c0f1ff" stroke-width="1.6"/>
        <path d="M16 64Q36 26 56 64Z" fill="#0d2238"/>
        <polygon points="24,38 28,50 32,36" fill="#a8f7ff"/><polygon points="40,35 44,50 49,38" fill="#a8f7ff"/>
      </g>
      <!-- Ice Citadel Spires behind Ratu Es Abadi -->
      <g transform="translate(862,64)" opacity="0.94">
        <polygon points="8,76 18,16 28,76" fill="#7be5ff"/><polygon points="34,76 44,4 54,76" fill="#d4fcff"/><polygon points="62,76 72,20 82,76" fill="#7be5ff"/>
        <rect x="20" y="42" width="50" height="34" rx="2" fill="#d8effa" stroke="#396c96" stroke-width="1.5"/>
        <path d="M39 76V58Q45 51 51 58V76Z" fill="#214d73"/>
      </g>
      <!-- Snow-Laden Pine Groves (Foreground & Midground Depth) -->
      <g>
        <polygon points="48,320 68,274 88,320" fill="#1e4866"/><polygon points="54,296 68,260 82,296" fill="#2a5e82"/><polygon points="60,276 68,260 76,276" fill="#f0faff"/>
        <polygon points="84,334 100,296 116,334" fill="#1b3f59"/><polygon points="89,314 100,286 111,314" fill="#265475"/><polygon points="94,298 100,286 106,298" fill="#f0faff"/>
        <polygon points="268,364 290,312 312,364" fill="#1a3e57"/><polygon points="274,336 290,298 306,336" fill="#265373"/><polygon points="282,315 290,298 298,315" fill="#f0faff"/>
        <polygon points="392,268 410,226 428,268" fill="#224c6b"/><polygon points="398,246 410,216 422,246" fill="#2d6185"/><polygon points="404,230 410,216 416,230" fill="#f0faff"/>
        <polygon points="842,390 866,334 890,390" fill="#193b54"/><polygon points="849,362 866,320 883,362" fill="#245070"/><polygon points="858,338 866,320 874,338" fill="#f0faff"/>
        <polygon points="914,412 936,360 958,412" fill="#143247"/><polygon points="921,384 936,346 951,384" fill="#204763"/><polygon points="928,362 936,346 944,362" fill="#f0faff"/>
      </g>
      <!-- Softly Drifting Snowflakes -->
      <g class="map-snow" fill="#ffffff" opacity="0.72">
        <circle cx="118" cy="112" r="2.4"/><circle cx="242" cy="84" r="2.1"/><circle cx="386" cy="146" r="2.6"/><circle cx="518" cy="122" r="2.3"/><circle cx="674" cy="94" r="2.2"/><circle cx="812" cy="138" r="2.5"/><circle cx="446" cy="336" r="2.2"/><circle cx="764" cy="310" r="2.4"/>
      </g>
    </svg>`;
  }

  if (seasonId === 3) {
    // LAVA SEASON: Glowing calderas with rising smoke plumes, rugged basalt terraces, branching lava river & glowing cracks, rising embers
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="s3sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#14060a"/>
          <stop offset="46%" stop-color="#521811"/>
          <stop offset="100%" stop-color="#2b1210"/>
        </linearGradient>
        <radialGradient id="s3glow" cx="89%" cy="20%" r="38%"><stop offset="0%" stop-color="#ff942e" stop-opacity="0.54"/><stop offset="100%" stop-color="#ff4514" stop-opacity="0"/></radialGradient>
        <radialGradient id="s3glow2" cx="53%" cy="18%" r="28%"><stop offset="0%" stop-color="#ff621c" stop-opacity="0.38"/><stop offset="100%" stop-color="#ff4514" stop-opacity="0"/></radialGradient>
        <linearGradient id="s3haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff6d24" stop-opacity="0"/><stop offset="100%" stop-color="#ff5a1a" stop-opacity="0.22"/></linearGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#s3sky)"/>
      <rect width="1000" height="460" fill="url(#s3glow)"/>
      <rect width="1000" height="460" fill="url(#s3glow2)"/>
      <!-- Rising Volcanic Plumes -->
      <g class="map-drift" fill="#2c1619" opacity="0.62">
        <ellipse cx="136" cy="52" rx="74" ry="18"/><ellipse cx="164" cy="36" rx="48" ry="14"/>
        <ellipse cx="532" cy="40" rx="88" ry="20"/><ellipse cx="568" cy="24" rx="56" ry="14"/>
        <ellipse cx="905" cy="30" rx="96" ry="22"/><ellipse cx="868" cy="16" rx="58" ry="14"/>
      </g>
      <!-- Layered Volcanic Caldera Silhouettes with Molten Rims & Rim Lighting -->
      <path d="M-30 232 L104 82 L156 82 L282 232 Z" fill="#2b1618"/>
      <path d="M106 82 Q130 94 154 82 L145 106 Q130 116 115 106 Z" fill="#ff7021" opacity="0.9"/>
      <path d="M126 106 Q134 148 118 192" fill="none" stroke="#ff7a24" stroke-width="4" opacity="0.65"/>
      <path d="M336 238 L500 66 L558 66 L716 238 Z" fill="#231113"/>
      <path d="M502 66 Q529 80 556 66 L546 98 Q530 112 514 98 Z" fill="#ff8429" opacity="0.92"/>
      <path d="M524 98 Q542 146 530 198" fill="none" stroke="#ff962e" stroke-width="5" opacity="0.72"/>
      <path d="M722 240 L880 50 L944 50 L1060 240 Z" fill="#1f0f12"/>
      <path d="M882 50 Q912 66 942 50 L932 90 Q912 106 892 90 Z" fill="#ffa133" opacity="0.94"/>
      <path d="M904 90 Q886 144 908 196" fill="none" stroke="#ffae38" stroke-width="5" opacity="0.72"/>
      <rect x="0" y="140" width="1000" height="82" fill="url(#s3haze)"/>
      <!-- Craggy Stepped Basalt Ridges -->
      <path d="M0 176Q250 156 500 186Q760 218 1000 166V460H0Z" fill="#3a2220"/>
      <path d="M0 284Q260 250 530 294Q790 330 1000 264V460H0Z" fill="#2b1817"/>
      <path d="M0 378Q280 348 560 392Q820 418 1000 364V460H0Z" fill="#1f1111"/>
      <!-- Glowing Branching Magma River beneath Lv 25-26 Basalt Bridge (x~580, y~236) -->
      <path d="M540 174Q586 236 574 316Q560 390 618 460" fill="none" stroke="#ff4a14" stroke-width="32" stroke-linecap="round" opacity="0.86"/>
      <path d="M540 174Q586 236 574 316Q560 390 618 460" fill="none" stroke="#ffd24c" stroke-width="10" stroke-linecap="round" opacity="0.94"/>
      <path d="M578 308Q642 332 706 376" fill="none" stroke="#ff5e1a" stroke-width="10" stroke-linecap="round" opacity="0.65"/>
      <path d="M578 308Q642 332 706 376" fill="none" stroke="#ffc947" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
      <!-- Glowing Magma Ground Fissures -->
      <path d="M156 388Q240 356 318 392" fill="none" stroke="#ff6c21" stroke-width="5.5" stroke-linecap="round" opacity="0.62"/>
      <path d="M168 386Q240 360 304 388" fill="none" stroke="#ffd24c" stroke-width="1.8" stroke-linecap="round" opacity="0.72"/>
      <path d="M708 268Q766 286 828 264" fill="none" stroke="#ff6c21" stroke-width="5.5" stroke-linecap="round" opacity="0.62"/>
      <!-- Solid Obsidian Spires & Ruined Volcanic Gate -->
      <g fill="#1a0f11">
        <polygon points="178,256 198,192 218,256"/><polygon points="208,256 224,212 240,256"/>
        <path d="M620 248 V200 Q646 182 672 200 V248 H658 V206 Q646 196 634 206 V248 Z"/>
        <polygon points="826,416 846,356 866,416"/><polygon points="856,416 870,376 884,416"/>
      </g>
      <!-- Rising Glowing Embers -->
      <g class="map-ember" fill="#ffcc4d" opacity="0.86">
        <circle cx="144" cy="116" r="2.6"/><circle cx="312" cy="168" r="2.2"/><circle cx="536" cy="98" r="3"/><circle cx="888" cy="112" r="2.8"/><circle cx="586" cy="294" r="3"/><circle cx="660" cy="340" r="2.4"/><circle cx="774" cy="212" r="2.5"/>
      </g>
    </svg>`;
  }

  if (seasonId === 4) {
    // MOONLIT SEASON: Crescent silver moon, horizon mist, glowing starlight, bioluminescent lake & giant glowing mushrooms
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="s4sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#070e21"/><stop offset="48%" stop-color="#162b54"/><stop offset="100%" stop-color="#11313d"/></linearGradient>
        <radialGradient id="s4moon" cx="82.6%" cy="16%" r="24%"><stop offset="0%" stop-color="#8cf8ec" stop-opacity="0.34"/><stop offset="100%" stop-color="#8cf8ec" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#s4sky)"/>
      <rect width="1000" height="460" fill="url(#s4moon)"/>
      <circle cx="826" cy="74" r="40" fill="#e8f9ff"/><circle cx="844" cy="64" r="35" fill="#132548"/>
      <g class="map-mote" fill="#dffaff" opacity="0.78"><circle cx="140" cy="48" r="2.1"/><circle cx="310" cy="72" r="1.9"/><circle cx="490" cy="42" r="2.3"/><circle cx="645" cy="84" r="1.8"/><circle cx="236" cy="116" r="1.7"/></g>
      <path d="M-20 212 L140 104 L300 212 Z" fill="#142947" opacity="0.82"/>
      <path d="M560 212 L730 96 L900 212 Z" fill="#142947" opacity="0.82"/>
      <path d="M0 178Q250 142 510 176Q770 212 1000 166V460H0Z" fill="#173445"/>
      <path d="M0 288Q270 252 540 296Q790 332 1000 276V460H0Z" fill="#112936"/>
      <ellipse cx="520" cy="272" rx="146" ry="62" fill="#2792a6" opacity="0.58"/>
      <ellipse cx="520" cy="272" rx="112" ry="40" fill="#70f2ea" opacity="0.3"/>
      <g opacity="0.9">
        <ellipse cx="128" cy="316" rx="34" ry="15" fill="#46e3d4"/><rect x="122" y="324" width="12" height="28" fill="#3a3b63"/>
        <ellipse cx="380" cy="196" rx="28" ry="12" fill="#b882ff"/><rect x="375" y="202" width="10" height="24" fill="#3a3b63"/>
        <ellipse cx="776" cy="364" rx="32" ry="14" fill="#46e3d4"/><rect x="770" y="372" width="12" height="28" fill="#3a3b63"/>
      </g>
    </svg>`;
  }

  if (seasonId === 5) {
    // SHADOW SEASON: Gothic abyssal cliffs, crimson-violet eclipse glow, violet void chasm aligned cleanly under Lv 46-47 bridge
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="s5sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0d0618"/><stop offset="50%" stop-color="#31144a"/><stop offset="100%" stop-color="#180f24"/></linearGradient>
        <radialGradient id="s5glow" cx="50%" cy="21%" r="28%"><stop offset="0%" stop-color="#ff52a8" stop-opacity="0.3"/><stop offset="100%" stop-color="#9b3de0" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#s5sky)"/>
      <rect width="1000" height="460" fill="url(#s5glow)"/>
      <circle cx="500" cy="92" r="44" fill="#180924" stroke="#ff66b8" stroke-width="2.5" opacity="0.88"/>
      <polygon points="-20,236 104,58 228,236" fill="#1b102b"/>
      <polygon points="240,232 390,48 540,232" fill="#231338"/>
      <polygon points="600,236 770,52 940,236" fill="#1b102b"/>
      <path d="M0 184Q260 156 520 192Q770 226 1000 174V460H0Z" fill="#251738"/>
      <path d="M0 296Q270 264 530 304Q780 338 1000 282V460H0Z" fill="#1b112b"/>
      <path d="M620 182Q648 278 680 360Q704 414 720 460" fill="none" stroke="#9b3de0" stroke-width="28" opacity="0.56"/>
      <path d="M620 182Q648 278 680 360Q704 414 720 460" fill="none" stroke="#ff64b8" stroke-width="6" opacity="0.8"/>
      <g fill="#d47dff" opacity="0.74">
        <polygon points="154,234 166,180 178,234"/><polygon points="484,218 496,164 508,218"/><polygon points="828,232 840,176 852,232"/>
      </g>
      <g class="map-ember" fill="#f08aff" opacity="0.7"><circle cx="290" cy="144" r="2.2"/><circle cx="654" cy="240" r="2.6"/><circle cx="710" cy="340" r="2.2"/></g>
    </svg>`;
  }

  // SEASON 1 (FOREST KINGDOM): Sunbeams piercing misty distant peaks, royal Cat Castle, mossy woodland ruins,
  // winding sunlit river beneath Lv 5-6 wooden bridge (x~525), rich multi-layered oak/pine canopy & golden sun motes
  return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="s1sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2c63a3"/>
        <stop offset="38%" stop-color="#84c1e3"/>
        <stop offset="56%" stop-color="#f5e3be"/>
        <stop offset="100%" stop-color="#2e5929"/>
      </linearGradient>
      <radialGradient id="s1sun" cx="86%" cy="15%" r="28%">
        <stop offset="0%" stop-color="#fff9db" stop-opacity="0.96"/>
        <stop offset="45%" stop-color="#ffe08c" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#ffe08c" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="s1beam" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff3bf" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#fff3bf" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="s1mist" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f5ecd4" stop-opacity="0"/>
        <stop offset="55%" stop-color="#e3f0df" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#5d964b" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="s1hill1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#619c4d"/><stop offset="100%" stop-color="#437538"/></linearGradient>
      <linearGradient id="s1hill2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#487d3c"/><stop offset="100%" stop-color="#2f5929"/></linearGradient>
      <linearGradient id="s1hill3" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#33612c"/><stop offset="100%" stop-color="#22441f"/></linearGradient>
    </defs>
    <rect width="1000" height="460" fill="url(#s1sky)"/>
    <rect width="1000" height="460" fill="url(#s1sun)"/>
    <circle cx="860" cy="68" r="25" fill="#fff8d6"/>
    <!-- Soft Drifting Clouds -->
    <g class="map-drift" fill="#fffaf0" opacity="0.82">
      <ellipse cx="180" cy="62" rx="46" ry="14"/><ellipse cx="152" cy="68" rx="28" ry="11"/><ellipse cx="212" cy="68" rx="30" ry="10"/>
      <ellipse cx="536" cy="52" rx="54" ry="15"/><ellipse cx="500" cy="58" rx="32" ry="11"/><ellipse cx="574" cy="58" rx="34" ry="11"/>
    </g>
    <!-- Far Blue-Haze Mountain Silhouettes -->
    <path d="M-30 206 L120 98 L270 206 Z" fill="#5b849b" opacity="0.74"/>
    <path d="M180 210 L360 84 L540 210 Z" fill="#4f788f" opacity="0.7"/>
    <path d="M460 210 L660 80 L860 210 Z" fill="#5b849b" opacity="0.74"/>
    <path d="M730 210 L910 92 L1060 210 Z" fill="#4d738a" opacity="0.78"/>
    <!-- Volumetric Warm Sunbeams Slanting Over the Valley -->
    <polygon points="844,72 600,320 676,340 878,86" fill="url(#s1beam)"/>
    <polygon points="824,84 420,286 488,308 852,96" fill="url(#s1beam)" opacity="0.65"/>
    <!-- Valley Horizon Mist -->
    <rect x="0" y="138" width="1000" height="68" fill="url(#s1mist)"/>
    <!-- Rolling Sunlit Meadow Hills (3 Depth Tiers) -->
    <path d="M0 166Q220 120 440 164Q700 120 1000 158V460H0Z" fill="url(#s1hill1)"/>
    <path d="M0 248Q260 208 520 246Q780 282 1000 228V460H0Z" fill="url(#s1hill2)"/>
    <path d="M0 338Q260 298 520 344Q780 382 1000 326V460H0Z" fill="url(#s1hill3)"/>
    <!-- Winding Shimmering Woodland River beneath Lv 5-6 Wooden Bridge (x~525, y~294) -->
    <path d="M492 162Q532 232 518 312Q504 388 548 460H604Q564 388 576 312Q590 236 546 162Z" fill="#248d9e" opacity="0.86"/>
    <path d="M518 168Q554 234 542 314Q532 388 572 460" fill="none" stroke="#a6f9fc" stroke-width="3.6" opacity="0.58"/>
    <path d="M532 224Q548 258 538 292" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="10 8" opacity="0.48"/>
    <!-- Royal Cat Castle Landmark on Left Ridge -->
    <g transform="translate(22,144)" opacity="0.96">
      <rect x="18" y="34" width="52" height="36" fill="#e3d6c1" stroke="#5c4d3c" stroke-width="1.8"/>
      <polygon points="14,34 44,10 74,34" fill="#2d527a"/>
      <polygon points="24,22 30,6 38,20" fill="#2d527a"/><polygon points="64,22 58,6 50,20" fill="#2d527a"/>
      <rect x="4" y="42" width="16" height="28" fill="#d4c5ae"/><polygon points="2,42 12,24 22,42" fill="#2d527a"/>
      <rect x="68" y="42" width="16" height="28" fill="#d4c5ae"/><polygon points="66,42 76,24 86,42" fill="#2d527a"/>
      <path d="M36 70V54Q44 46 52 54V70Z" fill="#5c361a"/>
    </g>
    <!-- Mossy Ancient Forest Ruin Arch Landmark near Upper Midground -->
    <g transform="translate(384,136)" opacity="0.86">
      <path d="M0 44 V14 Q20 0 40 14 V44 H30 V18 Q20 10 10 18 V44 Z" fill="#8b968c" stroke="#3c4a3d" stroke-width="1.4"/>
      <path d="M4 16Q18 6 36 16" fill="none" stroke="#4d8f3f" stroke-width="3.2" stroke-linecap="round"/>
    </g>
    <!-- Rich Multi-Layer Oak & Pine Canopy Groves (Midground + Foreground Framing) -->
    <g>
      <circle cx="146" cy="216" r="19" fill="#235426"/><circle cx="164" cy="210" r="14" fill="#327333"/><circle cx="132" cy="222" r="13" fill="#1b451e"/>
      <circle cx="332" cy="184" r="21" fill="#235426"/><circle cx="352" cy="178" r="16" fill="#367a36"/><circle cx="316" cy="190" r="14" fill="#1b451e"/>
      <circle cx="718" cy="186" r="20" fill="#235426"/><circle cx="738" cy="180" r="15" fill="#327333"/><circle cx="702" cy="192" r="14" fill="#1b451e"/>
      <polygon points="596,204 612,164 628,204" fill="#1f4c23"/><polygon points="600,182 612,150 624,182" fill="#2c6930"/>
      <polygon points="814,202 830,162 846,202" fill="#1f4c23"/><polygon points="818,180 830,148 842,180" fill="#2c6930"/>
      <polygon points="622,360 638,318 654,360" fill="#1a3f1e"/><polygon points="626,338 638,304 650,338" fill="#255729"/>
      <polygon points="902,362 918,318 934,362" fill="#1a3f1e"/><polygon points="906,338 918,304 930,338" fill="#255729"/>
      <circle cx="52" cy="404" r="26" fill="#183b1c"/><circle cx="82" cy="414" r="20" fill="#225026"/>
      <circle cx="946" cy="408" r="28" fill="#183b1c"/><circle cx="914" cy="418" r="20" fill="#225026"/>
    </g>
    <!-- Softly Floating Golden Woodland Sun Motes -->
    <g class="map-mote" fill="#fff4bd" opacity="0.72">
      <circle cx="242" cy="244" r="2.2"/><circle cx="430" cy="212" r="2.5"/><circle cx="678" cy="256" r="2.3"/><circle cx="788" cy="238" r="2.1"/><circle cx="348" cy="348" r="2.2"/>
    </g>
  </svg>`;
}
