// Cohesive stylized storybook-fantasy SVG illustrations (zero AI-generated images!)
// Restored original handcrafted vector art with upgraded overflowing Royal Treasure Chest (`def_gold`)
// and wide panoramic biome map backdrops for the 5-Season Expedition Map.

import { getSkillIconUrl, hasStage10SkillIcon } from '../game/config/skillIconRegistry.js';
import { getCatPortraitUrl } from '../game/config/characterPortraitRegistry.js';

const cache = new Map();

function wrapSvg(bgDefs, body, w = 200, h = 140) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs>
      ${bgDefs}
      <radialGradient id="vignette" cx="50%" cy="45%" r="68%">
        <stop offset="56%" stop-color="#000" stop-opacity="0"/>
        <stop offset="100%" stop-color="#090605" stop-opacity="0.54"/>
      </radialGradient>
    </defs>
    ${body}
    <rect width="${w}" height="${h}" fill="url(#vignette)"/>
  </svg>`;
}

const ART_DEFS = {
  cat_archer: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="35%" r="70%"><stop offset="0%" stop-color="#4e7d47"/><stop offset="100%" stop-color="#1b3022"/></radialGradient>
     <linearGradient id="fur" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f7b259"/><stop offset="100%" stop-color="#c96e24"/></linearGradient>
     <linearGradient id="hood" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3ca15c"/><stop offset="100%" stop-color="#1a4f30"/></linearGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="150" cy="36" r="24" fill="#ffe49e" opacity="0.18"/>
     <path d="M0 112H200V140H0Z" fill="#595248"/>
     <path d="M12 102H44V114H12ZM78 102H122V114H78ZM156 102H188V114H156Z" fill="#70685c"/>
     <path d="M58 140L72 86H126L142 140Z" fill="url(#hood)"/>
     <path d="M122 52L136 44L142 92L126 96Z" fill="#6b3d1e"/>
     <path d="M128 36L134 52M135 38L138 52" stroke="#ffd86b" stroke-width="3" stroke-linecap="round"/>
     <path d="M72 56L66 24L92 42Z" fill="url(#fur)" stroke="#7a3e12" stroke-width="2"/>
     <path d="M73 50L70 31L86 43Z" fill="#f7a8b8"/>
     <path d="M128 56L134 24L108 42Z" fill="url(#fur)" stroke="#7a3e12" stroke-width="2"/>
     <path d="M127 50L130 31L114 43Z" fill="#f7a8b8"/>
     <ellipse cx="100" cy="66" rx="34" ry="30" fill="url(#fur)" stroke="#7a3e12" stroke-width="2"/>
     <path d="M92 38L96 50M100 36V51M108 38L104 50" stroke="#9e4d12" stroke-width="3" stroke-linecap="round"/>
     <path d="M68 48C82 22 118 22 132 48C116 39 84 39 68 48Z" fill="url(#hood)"/>
     <path d="M120 34C132 16 146 14 150 22C140 28 130 34 120 34Z" fill="#ffd45c" stroke="#996412" stroke-width="1.5"/>
     <ellipse cx="90" cy="77" rx="11" ry="8" fill="#fff5e6"/>
     <ellipse cx="110" cy="77" rx="11" ry="8" fill="#fff5e6"/>
     <circle cx="86" cy="64" r="8" fill="#1a1412"/><circle cx="86" cy="64" r="5.5" fill="#4cd964"/><ellipse cx="86" cy="64" rx="2.2" ry="5" fill="#141010"/><circle cx="84" cy="61" r="2.2" fill="#fff"/>
     <circle cx="114" cy="64" r="8" fill="#1a1412"/><circle cx="114" cy="64" r="5.5" fill="#4cd964"/><ellipse cx="114" cy="64" rx="2.2" ry="5" fill="#141010"/><circle cx="112" cy="61" r="2.2" fill="#fff"/>
     <path d="M95 72H105L100 77Z" fill="#f2859b"/>
     <path d="M74 75L58 72M74 79L58 81M126 75L142 72M126 79L142 81" stroke="#5c2e0e" stroke-width="1.6"/>
     <path d="M40 32C62 56 62 92 40 116" fill="none" stroke="#8f5729" stroke-width="6" stroke-linecap="round"/>
     <line x1="40" y1="34" x2="40" y2="114" stroke="#f5e6c8" stroke-width="1.6"/>
     <line x1="28" y1="74" x2="80" y2="74" stroke="#ffe478" stroke-width="4" stroke-linecap="round"/>
     <polygon points="20,74 34,67 34,81" fill="#fff4bd"/>`
  ),

  cat_knight: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#5c3138"/><stop offset="100%" stop-color="#211417"/></radialGradient>
     <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f5f8fc"/><stop offset="55%" stop-color="#b8c4d4"/><stop offset="100%" stop-color="#647285"/></linearGradient>
     <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffe78a"/><stop offset="100%" stop-color="#c9861e"/></linearGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M46 140L64 78H136L154 140Z" fill="#a82030"/>
     <path d="M98 10C122 8 134 22 126 38H96Z" fill="#d92b3f" stroke="#6b111c" stroke-width="1.5"/>
     <path d="M68 92H132L140 140H60Z" fill="url(#steel)" stroke="#4c5766" stroke-width="2"/>
     <path d="M100 96V134M82 112H118" stroke="url(#gold)" stroke-width="4"/>
     <path d="M72 56L66 24L92 42Z" fill="#f0f4f8" stroke="#647285" stroke-width="2"/>
     <path d="M128 56L134 24L108 42Z" fill="#f0f4f8" stroke="#647285" stroke-width="2"/>
     <ellipse cx="100" cy="68" rx="33" ry="29" fill="#f7f9fc" stroke="#647285" stroke-width="2"/>
     <path d="M67 54C74 28 126 28 133 54C118 48 82 48 67 54Z" fill="url(#steel)" stroke="#4c5766" stroke-width="2"/>
     <rect x="97" y="32" width="6" height="22" rx="2" fill="url(#gold)"/>
     <circle cx="87" cy="66" r="7.5" fill="#18151c"/><circle cx="87" cy="66" r="5" fill="#46a0ff"/><circle cx="85" cy="63" r="2" fill="#fff"/>
     <circle cx="113" cy="66" r="7.5" fill="#18151c"/><circle cx="113" cy="66" r="5" fill="#46a0ff"/><circle cx="111" cy="63" r="2" fill="#fff"/>
     <path d="M96 74H104L100 79Z" fill="#f292a4"/>
     <path d="M36 74L68 82V112C68 126 52 136 52 136C52 136 36 126 36 112Z" fill="url(#steel)" stroke="url(#gold)" stroke-width="3.5"/>
     <circle cx="52" cy="106" r="7" fill="url(#gold)"/>
     <polygon points="156,18 164,34 162,102 150,102 148,34" fill="url(#steel)" stroke="#4c5766" stroke-width="1.5"/>
     <rect x="140" y="98" width="32" height="7" rx="3" fill="url(#gold)"/>
     <rect x="152" y="105" width="8" height="20" rx="2" fill="#6b3d1e"/>`
  ),

  cat_mage: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#3c2b73"/><stop offset="100%" stop-color="#14112b"/></radialGradient>
     <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#9cfaff"/><stop offset="50%" stop-color="#48b8ff" stop-opacity="0.5"/><stop offset="100%" stop-color="#48b8ff" stop-opacity="0"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="154" cy="48" r="34" fill="url(#glow)"/>
     <circle cx="38" cy="30" r="2" fill="#fff2a6"/><circle cx="54" cy="20" r="1.5" fill="#8ef2ff"/><circle cx="176" cy="22" r="2" fill="#fff2a6"/>
     <path d="M56 140L72 88H128L144 140Z" fill="#2d2966" stroke="#e6b347" stroke-width="2"/>
     <ellipse cx="96" cy="74" rx="31" ry="27" fill="#2f3142" stroke="#181924" stroke-width="2"/>
     <ellipse cx="96" cy="85" rx="16" ry="11" fill="#f5f0e8"/>
     <ellipse cx="96" cy="54" rx="46" ry="11" fill="#242054" stroke="#e6b347" stroke-width="2"/>
     <path d="M62 52L94 8L128 52Z" fill="#2d2966" stroke="#e6b347" stroke-width="2"/>
     <path d="M74 44L96 47L118 44" fill="none" stroke="#ffd45c" stroke-width="4"/>
     <circle cx="84" cy="72" r="7" fill="#121018"/><circle cx="84" cy="72" r="5" fill="#ffd24c"/><circle cx="82" cy="70" r="2" fill="#fff"/>
     <circle cx="108" cy="72" r="7" fill="#121018"/><circle cx="108" cy="72" r="5" fill="#ffd24c"/><circle cx="106" cy="70" r="2" fill="#fff"/>
     <path d="M92 80H100L96 84Z" fill="#f28fa3"/>
     <line x1="154" y1="54" x2="146" y2="140" stroke="#7a4c28" stroke-width="6" stroke-linecap="round"/>
     <ellipse cx="154" cy="46" rx="22" ry="9" fill="none" stroke="#9df4ff" stroke-width="2.5" transform="rotate(-24 154 46)"/>
     <ellipse cx="154" cy="46" rx="22" ry="9" fill="none" stroke="#d994ff" stroke-width="2" transform="rotate(32 154 46)"/>
     <polygon points="154,28 160,42 172,46 160,50 154,64 148,50 136,46 148,42" fill="#e6ffff"/>`
  ),

  cat_cannon: () => wrapSvg(
    `<radialGradient id="bg" cx="45%" cy="40%" r="72%"><stop offset="0%" stop-color="#704a2b"/><stop offset="100%" stop-color="#241812"/></radialGradient>
     <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffe18c"/><stop offset="100%" stop-color="#b87822"/></linearGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M22 66L108 54L114 96L26 98Z" fill="#323742" stroke="#181b21" stroke-width="2"/>
     <ellipse cx="24" cy="82" rx="10" ry="18" fill="#1a1d24" stroke="url(#brass)" stroke-width="4"/>
     <rect x="74" y="56" width="12" height="42" fill="url(#brass)" rx="3"/>
     <circle cx="68" cy="108" r="22" fill="#6b4122" stroke="#3d2210" stroke-width="4"/>
     <circle cx="68" cy="108" r="7" fill="url(#brass)"/>
     <circle cx="18" cy="82" r="14" fill="#ff9436" opacity="0.75"/>
     <circle cx="18" cy="82" r="7" fill="#fff2b2"/>
     <path d="M114 140L122 86H170L178 140Z" fill="#6e3f22"/>
     <path d="M124 48L120 22L140 38Z" fill="#e0ba8d" stroke="#6e4422" stroke-width="2"/>
     <path d="M168 48L174 22L152 38Z" fill="#7a4d2c" stroke="#4a2c16" stroke-width="2"/>
     <ellipse cx="146" cy="64" rx="28" ry="25" fill="#e6c398" stroke="#6e4422" stroke-width="2"/>
     <circle cx="135" cy="48" r="10" fill="#5cc8ff" stroke="url(#brass)" stroke-width="4"/>
     <circle cx="157" cy="48" r="10" fill="#5cc8ff" stroke="url(#brass)" stroke-width="4"/>
     <circle cx="136" cy="67" r="6" fill="#181412"/><circle cx="136" cy="67" r="3.8" fill="#e87a30"/><circle cx="135" cy="65" r="1.6" fill="#fff"/>
     <circle cx="156" cy="67" r="6" fill="#181412"/><circle cx="156" cy="67" r="3.8" fill="#e87a30"/><circle cx="155" cy="65" r="1.6" fill="#fff"/>
     <path d="M142 74H150L146 78Z" fill="#f28a9b"/>`
  ),

  arrow_multi: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#355943"/><stop offset="100%" stop-color="#14241c"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <g stroke-linecap="round">
       <line x1="28" y1="114" x2="156" y2="28" stroke="#ffe57f" stroke-width="5"/>
       <polygon points="170,18 144,24 156,40" fill="#fff5bf"/>
       <line x1="24" y1="76" x2="164" y2="68" stroke="#ffd24c" stroke-width="6"/>
       <polygon points="182,67 154,56 156,78" fill="#fff5bf"/>
       <line x1="34" y1="40" x2="154" y2="114" stroke="#ffba42" stroke-width="5"/>
       <polygon points="170,122 154,100 144,116" fill="#ffe699"/>
     </g>
     <path d="M36 96C80 90 120 74 150 48" fill="none" stroke="#fff4b8" stroke-width="2" opacity="0.55"/>`
  ),

  arrow_speed: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#2c5364"/><stop offset="100%" stop-color="#12212b"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M74 20C114 48 114 94 74 122" fill="none" stroke="#c98542" stroke-width="9" stroke-linecap="round"/>
     <line x1="74" y1="22" x2="46" y2="71" stroke="#f6ebd4" stroke-width="2"/>
     <line x1="74" y1="120" x2="46" y2="71" stroke="#f6ebd4" stroke-width="2"/>
     <line x1="46" y1="71" x2="164" y2="71" stroke="#ffe478" stroke-width="6" stroke-linecap="round"/>
     <polygon points="182,71 154,58 154,84" fill="#fff7cc"/>
     <path d="M18 48H92M12 94H86" stroke="#7ef2ff" stroke-width="3" stroke-linecap="round" opacity="0.7"/>`
  ),

  arrow_crit: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="70%"><stop offset="0%" stop-color="#6b341e"/><stop offset="100%" stop-color="#21120e"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="112" cy="70" r="42" fill="none" stroke="#ffcf54" stroke-width="4" opacity="0.45"/>
     <circle cx="112" cy="70" r="24" fill="none" stroke="#ff9d3b" stroke-width="4" opacity="0.75"/>
     <circle cx="112" cy="70" r="9" fill="#ff5436"/>
     <line x1="22" y1="116" x2="108" y2="72" stroke="#fff2b8" stroke-width="6" stroke-linecap="round"/>
     <polygon points="122,65 98,66 106,82" fill="#ffe66d"/>
     <polygon points="112,34 116,56 138,48 122,68 144,82 118,80 112,104 104,82 82,86 100,68 88,46 106,56" fill="#fff3b0" opacity="0.35"/>`
  ),

  arrow_pierce: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="70%"><stop offset="0%" stop-color="#3a4c66"/><stop offset="100%" stop-color="#141a24"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M90 28L122 38V68L92 64Z" fill="#7d8da3" stroke="#d7e4f5" stroke-width="2"/>
     <path d="M94 82L122 86V102L96 118Z" fill="#63738a" stroke="#d7e4f5" stroke-width="2"/>
     <line x1="18" y1="74" x2="162" y2="74" stroke="#e8f5ff" stroke-width="7" stroke-linecap="round"/>
     <polygon points="186,74 148,58 156,74 148,90" fill="#82f2ff" stroke="#ffffff" stroke-width="2"/>
     <circle cx="106" cy="74" r="12" fill="#9ef6ff" opacity="0.55"/>`
  ),

  arrow_homing: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="70%"><stop offset="0%" stop-color="#2c4e59"/><stop offset="100%" stop-color="#121f29"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M22 110C48 40 96 114 148 44" fill="none" stroke="#76f5ff" stroke-width="10" stroke-linecap="round" opacity="0.32"/>
     <path d="M22 110C48 40 96 114 148 44" fill="none" stroke="#c7fcff" stroke-width="4" stroke-linecap="round"/>
     <polygon points="166,24 134,38 152,56" fill="#ffffff"/>
     <circle cx="164" cy="26" r="14" fill="none" stroke="#76f5ff" stroke-width="2.5" stroke-dasharray="6 4"/>`
  ),

  arrow_ricochet: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="70%"><stop offset="0%" stop-color="#4e2e6e"/><stop offset="100%" stop-color="#1b1229"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <polyline points="20,108 74,38 124,102 168,36" fill="none" stroke="#e09eff" stroke-width="8" stroke-linejoin="round" opacity="0.38"/>
     <polyline points="20,108 74,38 124,102 168,36" fill="none" stroke="#f7e0ff" stroke-width="3.5" stroke-linejoin="round"/>
     <circle cx="74" cy="38" r="11" fill="#ffbe54"/><circle cx="124" cy="102" r="11" fill="#ffbe54"/>
     <polygon points="178,22 154,36 172,48" fill="#ffffff"/>`
  ),

  magic_fire: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="55%" r="72%"><stop offset="0%" stop-color="#8c2d19"/><stop offset="100%" stop-color="#240e0a"/></radialGradient>
     <linearGradient id="fl" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#ff3b14"/><stop offset="55%" stop-color="#ff9924"/><stop offset="100%" stop-color="#fff4a8"/></linearGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M100 18C130 50 144 76 132 104C122 124 78 124 68 104C56 76 70 50 100 18Z" fill="url(#fl)"/>
     <path d="M100 48C116 68 122 86 114 102C108 112 92 112 86 102C78 86 84 68 100 48Z" fill="#fff3b5"/>
     <line x1="34" y1="112" x2="156" y2="32" stroke="#ffe484" stroke-width="6" stroke-linecap="round"/>
     <polygon points="172,22 144,28 156,44" fill="#fff7cf"/>
     <circle cx="52" cy="48" r="4" fill="#ffbe4f"/><circle cx="152" cy="96" r="5" fill="#ff842b"/>`
  ),

  magic_lightning: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#1e4d78"/><stop offset="100%" stop-color="#0d182b"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="100" cy="70" r="46" fill="#5ce8ff" opacity="0.22"/>
     <polygon points="118,12 64,74 96,74 78,128 140,62 104,62" fill="#8ef6ff" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
     <polyline points="24,52 56,64 42,84 72,78" fill="none" stroke="#8ef6ff" stroke-width="3"/>
     <polyline points="176,88 144,74 158,54 128,62" fill="none" stroke="#8ef6ff" stroke-width="3"/>`
  ),

  magic_ice: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#236480"/><stop offset="100%" stop-color="#0f2533"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <g stroke="#a8f7ff" stroke-width="5" stroke-linecap="round">
       <line x1="100" y1="18" x2="100" y2="122"/>
       <line x1="54" y1="44" x2="146" y2="96"/>
       <line x1="146" y1="44" x2="54" y2="96"/>
     </g>
     <polygon points="100,36 128,53 128,87 100,104 72,87 72,53" fill="#63dcff" opacity="0.55" stroke="#ffffff" stroke-width="2.5"/>
     <polygon points="100,52 114,70 100,88 86,70" fill="#ffffff"/>`
  ),

  magic_explode: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#7a2c1c"/><stop offset="100%" stop-color="#21100d"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <polygon points="100,14 116,46 154,28 136,62 178,76 138,90 152,124 114,104 100,132 86,104 48,124 62,90 22,76 64,62 46,28 84,46" fill="#ff6e24"/>
     <polygon points="100,34 112,56 138,50 124,72 146,84 118,90 100,112 82,90 54,84 76,72 62,50 88,56" fill="#ffd95c"/>
     <circle cx="100" cy="72" r="18" fill="#fff7d6"/>`
  ),

  def_wall: () => wrapSvg(
    `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3c5e85"/><stop offset="100%" stop-color="#26303d"/></linearGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <rect x="22" y="62" width="156" height="78" fill="#bfb5a3" stroke="#635b4e" stroke-width="2"/>
     <path d="M22 44H56V64H22ZM82 44H118V64H82ZM144 44H178V64H144Z" fill="#d9cfbe" stroke="#635b4e" stroke-width="2"/>
     <polygon points="84,44 90,26 98,44" fill="#d9cfbe"/><polygon points="116,44 110,26 102,44" fill="#d9cfbe"/>
     <circle cx="100" cy="96" r="18" fill="#e6b347" stroke="#855b14" stroke-width="3"/>
     <path d="M22 86H178M22 112H178M60 62V86M140 62V86M100 112V140" stroke="#7d7466" stroke-width="2"/>`
  ),

  def_repair: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="45%" r="72%"><stop offset="0%" stop-color="#2f664b"/><stop offset="100%" stop-color="#14291f"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="100" cy="70" r="42" fill="#5ce896" opacity="0.22"/>
     <rect x="88" y="34" width="24" height="72" rx="5" fill="#6bf2a0"/>
     <rect x="64" y="58" width="72" height="24" rx="5" fill="#6bf2a0"/>
     <path d="M46 104L74 76" stroke="#c98842" stroke-width="8" stroke-linecap="round"/>
     <rect x="66" y="58" width="26" height="14" rx="3" fill="#d0dae6" transform="rotate(-45 78 66)"/>`
  ),

  def_thorns: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#693b28"/><stop offset="100%" stop-color="#241510"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M52 24H148V122H52Z" fill="#704628" stroke="#3b2212" stroke-width="3"/>
     <rect x="52" y="54" width="96" height="10" fill="#3b414d"/>
     <rect x="52" y="92" width="96" height="10" fill="#3b414d"/>
     <polygon points="74,40 84,66 64,66" fill="#e6edf5"/><polygon points="100,32 112,66 88,66" fill="#fff2b8"/><polygon points="126,40 136,66 116,66" fill="#e6edf5"/>
     <polygon points="74,78 84,104 64,104" fill="#e6edf5"/><polygon points="100,72 112,104 88,104" fill="#fff2b8"/><polygon points="126,78 136,104 116,104" fill="#e6edf5"/>`
  ),

  // Upgraded Royal Treasure Chest overflowing with gold coins, gems, crown & golden light rays!
  def_gold: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="42%" r="72%"><stop offset="0%" stop-color="#8c5a14"/><stop offset="55%" stop-color="#45270b"/><stop offset="100%" stop-color="#1b0f06"/></radialGradient>
     <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff6bd"/><stop offset="50%" stop-color="#f7c43e"/><stop offset="100%" stop-color="#b56e0e"/></linearGradient>
     <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8a4c22"/><stop offset="100%" stop-color="#4d260d"/></linearGradient>
     <radialGradient id="rays" cx="50%" cy="62%" r="55%"><stop offset="0%" stop-color="#fff6bd" stop-opacity="0.72"/><stop offset="100%" stop-color="#ffb824" stop-opacity="0"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <!-- Warm golden treasure radiance bursting upward -->
     <polygon points="100,66 36,6 76,4" fill="#ffe88c" opacity="0.2"/>
     <polygon points="100,66 90,2 112,2" fill="#fff3b0" opacity="0.28"/>
     <polygon points="100,66 126,4 166,6" fill="#ffe88c" opacity="0.2"/>
     <circle cx="100" cy="64" r="56" fill="url(#rays)"/>
     <!-- Open arched chest lid angled back -->
     <path d="M40 56C44 20 156 20 160 56L150 66H50Z" fill="#5e2e10" stroke="url(#gold)" stroke-width="4" stroke-linejoin="round"/>
     <path d="M58 56C61 32 139 32 142 56Z" fill="#2e1506"/>
     <!-- Mound of overflowing gold coins, crown & sparkling gems -->
     <ellipse cx="100" cy="68" rx="48" ry="18" fill="url(#gold)" stroke="#8c4e08" stroke-width="1.5"/>
     <circle cx="68" cy="62" r="9" fill="url(#gold)" stroke="#8c4e08" stroke-width="1.4"/>
     <circle cx="84" cy="56" r="10" fill="url(#gold)" stroke="#8c4e08" stroke-width="1.4"/>
     <circle cx="100" cy="52" r="11" fill="url(#gold)" stroke="#8c4e08" stroke-width="1.4"/>
     <circle cx="117" cy="56" r="10" fill="url(#gold)" stroke="#8c4e08" stroke-width="1.4"/>
     <circle cx="132" cy="62" r="9" fill="url(#gold)" stroke="#8c4e08" stroke-width="1.4"/>
     <!-- Ruby, Sapphire & Emerald gems nestled in the gold -->
     <polygon points="82,48 89,58 82,66 75,58" fill="#ff3b5c" stroke="#ffd4dc" stroke-width="1.2"/>
     <polygon points="118,48 125,58 118,66 111,58" fill="#3de085" stroke="#d4ffe8" stroke-width="1.2"/>
     <polygon points="100,36 108,48 100,58 92,48" fill="#4cc2ff" stroke="#e0f7ff" stroke-width="1.4"/>
     <!-- Chest lower wooden box with heavy gold trim bands & keyhole clasp -->
     <rect x="44" y="68" width="112" height="54" rx="7" fill="url(#wood)" stroke="url(#gold)" stroke-width="4.5"/>
     <rect x="64" y="68" width="11" height="54" fill="url(#gold)"/>
     <rect x="125" y="68" width="11" height="54" fill="url(#gold)"/>
     <rect x="44" y="92" width="112" height="6" fill="#361808" opacity="0.55"/>
     <path d="M90 66H110V86L100 94L90 86Z" fill="url(#gold)" stroke="#703e06" stroke-width="2"/>
     <circle cx="100" cy="77" r="3.5" fill="#2e1506"/>
     <rect x="98.5" y="79" width="3" height="7" rx="1" fill="#2e1506"/>
     <!-- Spilled gold coins on ground -->
     <ellipse cx="32" cy="118" rx="11" ry="5" fill="url(#gold)" stroke="#8c4e08" stroke-width="1.4"/>
     <ellipse cx="46" cy="124" rx="10" ry="4.5" fill="url(#gold)" stroke="#8c4e08" stroke-width="1.4"/>
     <ellipse cx="164" cy="120" rx="11" ry="5" fill="url(#gold)" stroke="#8c4e08" stroke-width="1.4"/>
     <!-- Crisp golden star glints -->
     <path d="M56 32L58 38L64 40L58 42L56 48L54 42L48 40L54 38Z" fill="#fff7cc"/>
     <path d="M148 28L150 33L155 35L150 37L148 42L146 37L141 35L146 33Z" fill="#fff7cc"/>`
  ),

  trap_spikes: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="60%" r="72%"><stop offset="0%" stop-color="#4c6b3d"/><stop offset="100%" stop-color="#1b2918"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <ellipse cx="100" cy="102" rx="68" ry="22" fill="#3a404a" stroke="#1e2229" stroke-width="3"/>
     <polygon points="56,100 68,46 80,100" fill="#d8e3f0" stroke="#5c6878" stroke-width="2"/>
     <polygon points="88,104 100,26 112,104" fill="#ffffff" stroke="#5c6878" stroke-width="2"/>
     <polygon points="120,100 132,46 144,100" fill="#d8e3f0" stroke="#5c6878" stroke-width="2"/>`
  ),

  trap_mine: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="55%" r="72%"><stop offset="0%" stop-color="#6b2e1c"/><stop offset="100%" stop-color="#1f100c"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <ellipse cx="100" cy="98" rx="62" ry="22" fill="#3b3330" stroke="#c98834" stroke-width="4"/>
     <circle cx="100" cy="72" r="34" fill="#ff6224" opacity="0.35"/>
     <polygon points="100,32 124,68 100,100 76,68" fill="#ff782b" stroke="#ffe78a" stroke-width="2.5"/>
     <polygon points="100,48 112,68 100,86 88,68" fill="#fff4bd"/>`
  ),

  trap_frost: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="55%" r="72%"><stop offset="0%" stop-color="#1c5b75"/><stop offset="100%" stop-color="#0d222e"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <polygon points="100,22 152,48 152,96 100,122 48,96 48,48" fill="none" stroke="#6beeff" stroke-width="5"/>
     <polygon points="100,38 136,56 136,88 100,106 64,88 64,56" fill="#46c8ff" opacity="0.28" stroke="#c7fcff" stroke-width="2.5"/>
     <polygon points="100,52 114,72 100,92 86,72" fill="#ffffff"/>`
  ),

  ability_meteor: () => wrapSvg(
    `<radialGradient id="bg" cx="55%" cy="45%" r="75%"><stop offset="0%" stop-color="#7a2416"/><stop offset="100%" stop-color="#1a0d12"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M18 14L118 82L84 114Z" fill="#ff6e24" opacity="0.72"/>
     <path d="M40 16L116 80L92 102Z" fill="#ffd95c" opacity="0.85"/>
     <circle cx="122" cy="88" r="32" fill="#3a2324" stroke="#ff8e38" stroke-width="5"/>
     <path d="M106 76L120 88L108 102M126 70L138 86L124 104" fill="none" stroke="#ffe680" stroke-width="4" stroke-linecap="round"/>`
  ),

  ability_roar: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#8c5f18"/><stop offset="100%" stop-color="#261708"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="100" cy="70" r="54" fill="none" stroke="#ffd86b" stroke-width="4" opacity="0.35"/>
     <circle cx="100" cy="70" r="38" fill="none" stroke="#ffd86b" stroke-width="5" opacity="0.65"/>
     <path d="M58 92L68 42L90 64L100 32L110 64L132 42L142 92Z" fill="#ffd454" stroke="#7d4c0e" stroke-width="3" stroke-linejoin="round"/>
     <rect x="58" y="96" width="84" height="12" rx="4" fill="#ffe88f" stroke="#7d4c0e" stroke-width="2.5"/>`
  ),

  // 5 Stylized Biome Illustrations for Season Maps
  level_1: () => wrapSvg(
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4e94d4"/><stop offset="65%" stop-color="#b9e2f5"/><stop offset="100%" stop-color="#609648"/></linearGradient>`,
    `<rect width="200" height="140" fill="url(#sky)"/>
     <circle cx="164" cy="28" r="14" fill="#fff2b8"/>
     <ellipse cx="42" cy="30" rx="22" ry="9" fill="#ffffff" opacity="0.82"/>
     <ellipse cx="118" cy="24" rx="18" ry="7" fill="#ffffff" opacity="0.72"/>
     <path d="M0 98Q50 78 100 94Q150 78 200 96V140H0Z" fill="#4f823d"/>
     <path d="M0 116Q100 104 200 116V140H0Z" fill="#39a3a1"/>
     <rect x="78" y="106" width="44" height="22" fill="#9c6b42" stroke="#523218" stroke-width="2"/>
     <rect x="66" y="64" width="68" height="44" fill="#dfd5c3" stroke="#665b4c" stroke-width="2"/>
     <polygon points="62,64 100,32 138,64" fill="#2e5278"/>
     <polygon points="74,50 82,30 92,48" fill="#2e5278"/><polygon points="126,50 118,30 108,48" fill="#2e5278"/>
     <rect x="44" y="72" width="22" height="36" fill="#d4cab8"/><polygon points="40,72 55,48 70,72" fill="#2e5278"/>
     <rect x="134" y="72" width="22" height="36" fill="#d4cab8"/><polygon points="130,72 145,48 160,72" fill="#2e5278"/>
     <path d="M90 108V88Q100 78 110 88V108Z" fill="#6b4122"/>`
  ),

  level_2: () => wrapSvg(
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3c6ea8"/><stop offset="65%" stop-color="#cbe7fa"/><stop offset="100%" stop-color="#96c3db"/></linearGradient>`,
    `<rect width="200" height="140" fill="url(#sky)"/>
     <polygon points="0,104 42,36 86,104" fill="#8fb3cc"/><polygon points="42,36 58,64 26,64" fill="#ffffff"/>
     <polygon points="110,104 156,28 200,104" fill="#7ba2bf"/><polygon points="156,28 174,60 138,60" fill="#ffffff"/>
     <rect x="0" y="102" width="200" height="38" fill="#d9eefc"/>
     <rect x="68" y="62" width="64" height="46" fill="#dcebf7" stroke="#5b84a6" stroke-width="2"/>
     <polygon points="64,62 100,20 136,62" fill="#46a8d6"/>
     <polygon points="52,108 60,46 68,108" fill="#7be3ff" opacity="0.88"/>
     <polygon points="132,108 140,46 148,108" fill="#7be3ff" opacity="0.88"/>
     <circle cx="32" cy="24" r="2.5" fill="#fff"/><circle cx="88" cy="18" r="2" fill="#fff"/><circle cx="122" cy="36" r="2.5" fill="#fff"/><circle cx="176" cy="22" r="2" fill="#fff"/>`
  ),

  level_3: () => wrapSvg(
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#290f16"/><stop offset="62%" stop-color="#8f2d1b"/><stop offset="100%" stop-color="#e36624"/></linearGradient>`,
    `<rect width="200" height="140" fill="url(#sky)"/>
     <polygon points="10,110 72,22 132,110" fill="#2e1d20"/>
     <path d="M62 36L72 22L82 36L76 58L68 58Z" fill="#ff7d29"/>
     <rect x="0" y="114" width="200" height="26" fill="#ff6e1f"/>
     <path d="M0 124Q50 116 100 124Q150 132 200 124" stroke="#ffe46b" stroke-width="4" fill="none"/>
     <rect x="64" y="64" width="72" height="50" fill="#3a2f33" stroke="#ff7b36" stroke-width="2"/>
     <polygon points="54,64 62,36 74,64" fill="#2b2124" stroke="#ff7b36" stroke-width="1.5"/>
     <polygon points="146,64 138,36 126,64" fill="#2b2124" stroke="#ff7b36" stroke-width="1.5"/>
     <rect x="88" y="84" width="24" height="30" fill="#ff6a1f"/>
     <circle cx="42" cy="48" r="3" fill="#ffba4d"/><circle cx="158" cy="44" r="3" fill="#ffba4d"/>`
  ),

  level_4: () => wrapSvg(
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0d1630"/><stop offset="65%" stop-color="#243c6b"/><stop offset="100%" stop-color="#1d4d52"/></linearGradient>`,
    `<rect width="200" height="140" fill="url(#sky)"/>
     <circle cx="154" cy="34" r="18" fill="#e8f6ff"/>
     <circle cx="162" cy="30" r="15" fill="#18274d"/>
     <rect x="0" y="102" width="200" height="38" fill="#1b454c"/>
     <ellipse cx="38" cy="86" rx="22" ry="12" fill="#46e3d1" opacity="0.85"/><rect x="34" y="92" width="8" height="22" fill="#4f466e"/>
     <ellipse cx="166" cy="90" rx="18" ry="10" fill="#c27dff" opacity="0.85"/><rect x="162" y="95" width="8" height="20" fill="#4f466e"/>
     <rect x="70" y="66" width="60" height="44" fill="#8298b8" stroke="#7ef6e8" stroke-width="2"/>
     <path d="M68 66Q100 28 132 66Z" fill="#2d6378" stroke="#7ef6e8" stroke-width="2"/>
     <circle cx="100" cy="46" r="8" fill="#7ef6e8" opacity="0.85"/>
     <circle cx="62" cy="42" r="2.5" fill="#ffe89c"/><circle cx="128" cy="54" r="2.5" fill="#7ef6e8"/>`
  ),

  level_5: () => wrapSvg(
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#11091c"/><stop offset="65%" stop-color="#3c1b54"/><stop offset="100%" stop-color="#6b2756"/></linearGradient>`,
    `<rect width="200" height="140" fill="url(#sky)"/>
     <rect x="0" y="106" width="200" height="34" fill="#241833"/>
     <path d="M0 118Q100 108 200 118V140H0Z" fill="#7534ba" opacity="0.72"/>
     <rect x="66" y="62" width="68" height="48" fill="#2d243b" stroke="#c67dff" stroke-width="2"/>
     <polygon points="50,110 58,34 68,110" fill="#22192e" stroke="#ff5ca2" stroke-width="1.6"/>
     <polygon points="132,110 142,34 150,110" fill="#22192e" stroke="#ff5ca2" stroke-width="1.6"/>
     <polygon points="82,62 100,18 118,62" fill="#3a1e52" stroke="#ffd46b" stroke-width="2"/>
     <polygon points="100,32 108,46 100,56 92,46" fill="#ff5ca2"/>
     <rect x="90" y="84" width="20" height="26" fill="#b84cff"/>`
  ),

  // Stage 9 Seasonal Cat Roster Portraits (Snow & Lava Unique Silhouettes)
  cat_archer_snow: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#3a7aa3"/><stop offset="100%" stop-color="#14293d"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M56 140L72 86H128L144 140Z" fill="#24567d"/><path d="M68 92Q100 104 132 92" fill="none" stroke="#eef9ff" stroke-width="10" stroke-linecap="round"/>
     <ellipse cx="100" cy="68" rx="33" ry="29" fill="#e6f0f7" stroke="#5d84a6" stroke-width="2"/>
     <path d="M68 56Q100 18 132 56" fill="#265a82" stroke="#d9f4ff" stroke-width="5"/>
     <circle cx="87" cy="66" r="7" fill="#18222e"/><circle cx="87" cy="66" r="4.6" fill="#5ce8ff"/><circle cx="85" cy="64" r="1.8" fill="#fff"/>
     <circle cx="113" cy="66" r="7" fill="#18222e"/><circle cx="113" cy="66" r="4.6" fill="#5ce8ff"/><circle cx="111" cy="64" r="1.8" fill="#fff"/>
     <path d="M96 74H104L100 78Z" fill="#f292a8"/>
     <path d="M38 28C62 56 62 92 38 118" fill="none" stroke="#8ef2ff" stroke-width="6" stroke-linecap="round"/>
     <line x1="26" y1="73" x2="78" y2="73" stroke="#d9fbff" stroke-width="4" stroke-linecap="round"/><polygon points="18,73 34,66 34,80" fill="#8ef2ff"/>`
  ),
  cat_knight_snow: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#2c6391"/><stop offset="100%" stop-color="#112238"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M56 140L72 86H128L144 140Z" fill="#2b6e9e"/>
     <path d="M74 44L60 16L84 36M126 44L140 16L116 36" fill="#9ef6ff" stroke="#245c85" stroke-width="2"/>
     <ellipse cx="100" cy="68" rx="32" ry="28" fill="#eef6fc" stroke="#5b84a6" stroke-width="2"/>
     <path d="M68 54C78 28 122 28 132 54Z" fill="#8ad8f5" stroke="#2a648f" stroke-width="2"/>
     <circle cx="87" cy="66" r="7" fill="#18222e"/><circle cx="87" cy="66" r="4.8" fill="#70f0ff"/><circle cx="85" cy="64" r="1.8" fill="#fff"/>
     <circle cx="113" cy="66" r="7" fill="#18222e"/><circle cx="113" cy="66" r="4.8" fill="#70f0ff"/><circle cx="111" cy="64" r="1.8" fill="#fff"/>
     <polygon points="52,72 70,84 70,114 52,130 34,114 34,84" fill="#8ef2ff" stroke="#ffffff" stroke-width="3"/>
     <polygon points="156,16 164,34 162,102 150,102 148,34" fill="#c7fcff" stroke="#3c8cc2" stroke-width="2"/>`
  ),
  cat_mage_snow: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#245d85"/><stop offset="100%" stop-color="#0e1e33"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M54 140L72 88H128L146 140Z" fill="#1d4269" stroke="#9ef6ff" stroke-width="2"/>
     <ellipse cx="96" cy="74" rx="31" ry="27" fill="#d9e8f5" stroke="#4d799e" stroke-width="2"/>
     <polygon points="66,54 78,24 90,46 96,12 104,46 116,24 126,54" fill="#9ef6ff" stroke="#245c85" stroke-width="2" stroke-linejoin="round"/>
     <circle cx="84" cy="72" r="7" fill="#132233"/><circle cx="84" cy="72" r="4.8" fill="#78f6ff"/>
     <circle cx="108" cy="72" r="7" fill="#132233"/><circle cx="108" cy="72" r="4.8" fill="#78f6ff"/>
     <line x1="154" y1="52" x2="148" y2="140" stroke="#9ecae6" stroke-width="6" stroke-linecap="round"/>
     <polygon points="154,22 170,46 154,70 138,46" fill="#c7fcff" stroke="#5cc4f0" stroke-width="2.5"/>`
  ),
  cat_cannon_snow: () => wrapSvg(
    `<radialGradient id="bg" cx="45%" cy="40%" r="72%"><stop offset="0%" stop-color="#366b8c"/><stop offset="100%" stop-color="#132638"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <polygon points="22,64 110,54 114,96 26,98" fill="#5da8d4" stroke="#d9fbff" stroke-width="2.5"/>
     <ellipse cx="24" cy="81" rx="10" ry="18" fill="#1a3b57" stroke="#9ef6ff" stroke-width="3.5"/>
     <circle cx="68" cy="108" r="22" fill="#2d4b66" stroke="#9ef6ff" stroke-width="3.5"/>
     <ellipse cx="146" cy="64" rx="28" ry="25" fill="#d4e4f0" stroke="#4d7599" stroke-width="2"/>
     <circle cx="135" cy="48" r="9" fill="#7ef2ff" stroke="#eef9ff" stroke-width="3.5"/><circle cx="157" cy="48" r="9" fill="#7ef2ff" stroke="#eef9ff" stroke-width="3.5"/>
     <circle cx="136" cy="67" r="5.5" fill="#162433"/><circle cx="156" cy="67" r="5.5" fill="#162433"/>`
  ),
  cat_archer_lava: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#7a2a19"/><stop offset="100%" stop-color="#210d0c"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M56 140L72 86H128L144 140Z" fill="#3b1b18" stroke="#ff7d29" stroke-width="2"/>
     <ellipse cx="100" cy="68" rx="33" ry="29" fill="#e07434" stroke="#5c1d12" stroke-width="2"/>
     <path d="M68 50L58 24L84 42H116L142 24L132 50Z" fill="#2b181a" stroke="#ff8224" stroke-width="2"/>
     <circle cx="87" cy="66" r="7" fill="#1a0d0c"/><circle cx="87" cy="66" r="4.8" fill="#ffd24c"/>
     <circle cx="113" cy="66" r="7" fill="#1a0d0c"/><circle cx="113" cy="66" r="4.8" fill="#ffd24c"/>
     <path d="M38 28C62 56 62 92 38 118" fill="none" stroke="#ff7324" stroke-width="6" stroke-linecap="round"/>
     <line x1="24" y1="73" x2="78" y2="73" stroke="#ffbe4a" stroke-width="4.5" stroke-linecap="round"/><polygon points="16,73 34,64 34,82" fill="#ff541c"/>`
  ),
  cat_knight_lava: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#872617"/><stop offset="100%" stop-color="#210c0c"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M54 140L70 86H130L146 140Z" fill="#2e1d1e" stroke="#ff6e24" stroke-width="2"/>
     <path d="M74 44L56 14L86 36M126 44L144 14L114 36" fill="#ff7b29" stroke="#2b120e" stroke-width="2"/>
     <ellipse cx="100" cy="68" rx="32" ry="28" fill="#4f3b3c" stroke="#241516" stroke-width="2"/>
     <path d="M68 54C78 28 122 28 132 54Z" fill="#291c1e" stroke="#ff8a2b" stroke-width="2"/>
     <circle cx="87" cy="66" r="7" fill="#180c0c"/><circle cx="87" cy="66" r="4.8" fill="#ff9d2b"/>
     <circle cx="113" cy="66" r="7" fill="#180c0c"/><circle cx="113" cy="66" r="4.8" fill="#ff9d2b"/>
     <path d="M148 22C176 28 178 66 150 74L146 116" fill="#ff6a1f" stroke="#ffd24c" stroke-width="3"/>`
  ),
  cat_mage_lava: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#852614"/><stop offset="100%" stop-color="#1f0a0a"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M54 140L72 88H128L146 140Z" fill="#6b1a14" stroke="#ffb842" stroke-width="2"/>
     <ellipse cx="96" cy="74" rx="31" ry="27" fill="#332528" stroke="#181012" stroke-width="2"/>
     <path d="M66 54L78 20L94 42L100 10L108 42L122 22L126 54Z" fill="#ff661c" stroke="#ffd86b" stroke-width="2"/>
     <circle cx="84" cy="72" r="7" fill="#140909"/><circle cx="84" cy="72" r="4.8" fill="#ffcf42"/>
     <circle cx="108" cy="72" r="7" fill="#140909"/><circle cx="108" cy="72" r="4.8" fill="#ffcf42"/>
     <line x1="154" y1="54" x2="146" y2="140" stroke="#3d221c" stroke-width="6" stroke-linecap="round"/>
     <circle cx="154" cy="44" r="18" fill="#ff641c" stroke="#ffe478" stroke-width="3"/><circle cx="154" cy="44" r="9" fill="#fff4b8"/>`
  ),
  cat_cannon_lava: () => wrapSvg(
    `<radialGradient id="bg" cx="45%" cy="40%" r="72%"><stop offset="0%" stop-color="#7a2814"/><stop offset="100%" stop-color="#1f0b0a"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <polygon points="20,64 112,52 114,98 24,100" fill="#2b1e20" stroke="#ff7324" stroke-width="3"/>
     <ellipse cx="24" cy="82" rx="10" ry="18" fill="#ff5a1c" stroke="#ffd24c" stroke-width="3.5"/>
     <circle cx="68" cy="108" r="22" fill="#38221e" stroke="#ff8a2b" stroke-width="3.5"/>
     <ellipse cx="146" cy="64" rx="28" ry="25" fill="#824c36" stroke="#361c14" stroke-width="2"/>
     <circle cx="135" cy="48" r="9" fill="#ff7d24" stroke="#ffd24c" stroke-width="3.5"/><circle cx="157" cy="48" r="9" fill="#ff7d24" stroke="#ffd24c" stroke-width="3.5"/>
     <circle cx="136" cy="67" r="5.5" fill="#1a0c0a"/><circle cx="156" cy="67" r="5.5" fill="#1a0c0a"/>`
  ),

  // Stage 9 Expanded Skill Icons (Archer, Knight, Mage, Cannon, Cross-Cat, Season Exclusives)
  skill_rain_volley: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#6b4b1a"/><stop offset="100%" stop-color="#1f150a"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <g stroke="#ffe478" stroke-width="4.5" stroke-linecap="round">
       <line x1="48" y1="18" x2="72" y2="96"/><line x1="88" y1="12" x2="108" y2="108"/>
       <line x1="128" y1="16" x2="146" y2="98"/><line x1="156" y1="30" x2="170" y2="102"/>
     </g>
     <ellipse cx="110" cy="112" rx="68" ry="16" fill="none" stroke="#ffcf54" stroke-width="3.5" opacity="0.72"/>`
  ),
  skill_shield_bash: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#3a5980"/><stop offset="100%" stop-color="#141e2b"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="100" cy="70" r="54" fill="none" stroke="#ffd454" stroke-width="4" stroke-dasharray="10 8" opacity="0.65"/>
     <path d="M64 26L100 16L136 26V76C136 104 100 124 100 124C100 124 64 104 64 76Z" fill="#b8c9de" stroke="#f5c65b" stroke-width="5"/>
     <polygon points="100,40 110,64 130,68 110,74 100,98 90,74 70,68 90,64" fill="#ffe678"/>`
  ),
  skill_whirlwind: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#693424"/><stop offset="100%" stop-color="#21120e"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M44 74A56 36 0 1 1 156 74" fill="none" stroke="#ffe478" stroke-width="9" stroke-linecap="round"/>
     <path d="M156 66A56 36 0 1 1 44 66" fill="none" stroke="#ff9438" stroke-width="6" stroke-linecap="round"/>
     <polygon points="100,24 108,70 100,116 92,70" fill="#eef6ff" stroke="#526073" stroke-width="2"/>`
  ),
  skill_guardian_aura: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#2d6654"/><stop offset="100%" stop-color="#11241e"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="100" cy="70" r="52" fill="#5ce8a8" opacity="0.16"/>
     <circle cx="100" cy="70" r="46" fill="none" stroke="#ffd86b" stroke-width="4"/>
     <path d="M74 42L100 32L126 42V76C126 96 100 110 100 110C100 110 74 96 74 76Z" fill="#327a5e" stroke="#ffe484" stroke-width="3.5"/>
     <path d="M100 50V92M82 70H118" stroke="#fff2b8" stroke-width="6" stroke-linecap="round"/>`
  ),
  skill_frost_nova: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#1e6b8a"/><stop offset="100%" stop-color="#0d2233"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="100" cy="70" r="52" fill="none" stroke="#8ef4ff" stroke-width="5" opacity="0.5"/>
     <circle cx="100" cy="70" r="34" fill="#5cd8ff" opacity="0.28" stroke="#d9fcff" stroke-width="3"/>
     <polygon points="100,16 112,56 156,70 112,84 100,124 88,84 44,70 88,56" fill="#d9fcff"/>`
  ),
  skill_mana_overload: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#3c2980"/><stop offset="100%" stop-color="#130e2b"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <ellipse cx="100" cy="70" rx="58" ry="22" fill="none" stroke="#7ef6ff" stroke-width="4" transform="rotate(-24 100 70)"/>
     <ellipse cx="100" cy="70" rx="58" ry="22" fill="none" stroke="#d482ff" stroke-width="4" transform="rotate(24 100 70)"/>
     <circle cx="100" cy="70" r="22" fill="#9ef8ff" stroke="#ffffff" stroke-width="3"/>`
  ),
  skill_cluster_bomb: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#78311a"/><stop offset="100%" stop-color="#21110d"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="100" cy="54" r="24" fill="#2c303b" stroke="#ff9d3b" stroke-width="3.5"/>
     <circle cx="56" cy="98" r="16" fill="#2c303b" stroke="#ff7324" stroke-width="3"/>
     <circle cx="100" cy="108" r="16" fill="#2c303b" stroke="#ff7324" stroke-width="3"/>
     <circle cx="144" cy="98" r="16" fill="#2c303b" stroke="#ff7324" stroke-width="3"/>
     <circle cx="100" cy="24" r="9" fill="#ffe66b"/>`
  ),
  skill_armor_breaker: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#5c3b28"/><stop offset="100%" stop-color="#1c1512"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M58 26L94 20L88 64L96 118L58 92Z" fill="#8b9ab0" stroke="#e2ecf7" stroke-width="2.5"/>
     <path d="M142 26L106 20L114 64L104 118L142 92Z" fill="#6f7e94" stroke="#e2ecf7" stroke-width="2.5"/>
     <polyline points="100,16 92,52 108,74 96,124" fill="none" stroke="#ff8224" stroke-width="5" stroke-linecap="round"/>`
  ),
  skill_shockwave: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="60%" r="72%"><stop offset="0%" stop-color="#694324"/><stop offset="100%" stop-color="#1f140d"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <ellipse cx="100" cy="92" rx="74" ry="24" fill="none" stroke="#ffb84c" stroke-width="5"/>
     <ellipse cx="100" cy="92" rx="48" ry="15" fill="none" stroke="#ffe478" stroke-width="4.5"/>
     <circle cx="100" cy="76" r="20" fill="#323742" stroke="#ffd24c" stroke-width="3.5"/>`
  ),
  skill_formation: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#315e46"/><stop offset="100%" stop-color="#14241c"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <polygon points="100,24 152,110 48,110" fill="none" stroke="#ffd454" stroke-width="4" stroke-dasharray="8 6"/>
     <circle cx="100" cy="30" r="15" fill="#e6b347" stroke="#1e1714" stroke-width="2.5"/>
     <circle cx="52" cy="104" r="15" fill="#4da6ed" stroke="#1e1714" stroke-width="2.5"/>
     <circle cx="148" cy="104" r="15" fill="#5ce896" stroke="#1e1714" stroke-width="2.5"/>`
  ),
  skill_arcane_infusion: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#274e78"/><stop offset="100%" stop-color="#101a2e"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <line x1="24" y1="108" x2="156" y2="34" stroke="#8ef6ff" stroke-width="8" stroke-linecap="round"/>
     <polygon points="178,22 142,26 156,48" fill="#ffffff"/>
     <ellipse cx="96" cy="68" rx="46" ry="18" fill="none" stroke="#ffd86b" stroke-width="3" transform="rotate(-30 96 68)"/>`
  ),
  skill_elemental_ammo: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#5e2a4a"/><stop offset="100%" stop-color="#1b1024"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="100" cy="70" r="34" fill="#2b2d38" stroke="#ffd24c" stroke-width="4"/>
     <circle cx="62" cy="46" r="14" fill="#ff6a24"/><circle cx="138" cy="46" r="14" fill="#6beeff"/><circle cx="100" cy="112" r="14" fill="#ffe66b"/>`
  ),
  skill_mana_resonance: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#4e2678"/><stop offset="100%" stop-color="#160c29"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="100" cy="70" r="50" fill="none" stroke="#d482ff" stroke-width="3" opacity="0.55"/>
     <circle cx="100" cy="70" r="32" fill="none" stroke="#7ef6ff" stroke-width="4"/>
     <polygon points="100,44 114,70 100,96 86,70" fill="#ffffff"/>`
  ),
  skill_forest_thorns: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#2b6b33"/><stop offset="100%" stop-color="#102614"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M26 112Q72 34 108 74Q142 110 176 28" fill="none" stroke="#58d464" stroke-width="8" stroke-linecap="round"/>
     <polygon points="64,60 76,42 82,66" fill="#a8ff78"/><polygon points="122,82 140,66 134,94" fill="#a8ff78"/>`
  ),
  skill_glacier_blizzard: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="40%" r="72%"><stop offset="0%" stop-color="#28749e"/><stop offset="100%" stop-color="#0e2236"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <polygon points="48,22 66,82 36,70" fill="#a8f7ff"/><polygon points="104,14 126,96 90,82" fill="#ffffff"/>
     <polygon points="154,28 170,92 140,80" fill="#7eeeff"/>`
  ),
  skill_magma_fissure: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="60%" r="72%"><stop offset="0%" stop-color="#872814"/><stop offset="100%" stop-color="#1f0c0a"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <ellipse cx="100" cy="96" rx="72" ry="24" fill="#ff5a1c" stroke="#ffd24c" stroke-width="3.5"/>
     <path d="M62 88L92 54L114 82L136 46L146 92" fill="#ffaa2b"/>`
  ),
  skill_lunar_eclipse: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#1e3c73"/><stop offset="100%" stop-color="#0c152e"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M124 24A48 48 0 1 0 124 116A36 36 0 1 1 124 24Z" fill="#9ef8ff" stroke="#ffffff" stroke-width="2.5"/>`
  ),
  skill_void_rift: () => wrapSvg(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#4e1e75"/><stop offset="100%" stop-color="#12091f"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <ellipse cx="100" cy="70" rx="52" ry="34" fill="#170826" stroke="#e07dff" stroke-width="5"/>
     <ellipse cx="100" cy="70" rx="28" ry="18" fill="none" stroke="#ff5ca2" stroke-width="3.5"/>`
  ),
};

const ALIASES = {
  season_1_forest: 'level_1',
  season_2_frozen: 'level_2',
  season_3_volcanic: 'level_3',
  season_4_moonlit: 'level_4',
  season_5_shadow: 'level_5',
};

const SEASONAL_CAT_ART_MAP = {
  cat_archer: ['archer', 1],
  cat_knight: ['knight', 1],
  cat_mage: ['mage', 1],
  cat_cannon: ['cannon', 1],
  cat_archer_snow: ['archer', 2],
  cat_knight_snow: ['knight', 2],
  cat_mage_snow: ['mage', 2],
  cat_cannon_snow: ['cannon', 2],
  cat_archer_lava: ['archer', 3],
  cat_knight_lava: ['knight', 3],
  cat_mage_lava: ['mage', 3],
  cat_cannon_lava: ['cannon', 3],
  cat_archer_moon: ['archer', 4],
  cat_knight_moon: ['knight', 4],
  cat_mage_moon: ['mage', 4],
  cat_cannon_moon: ['cannon', 4],
  cat_archer_shadow: ['archer', 5],
  cat_knight_shadow: ['knight', 5],
  cat_mage_shadow: ['mage', 5],
  cat_cannon_shadow: ['cannon', 5],
};

export function getCardArtUrl(artKey) {
  if (SEASONAL_CAT_ART_MAP[artKey]) {
    const [cid, sid] = SEASONAL_CAT_ART_MAP[artKey];
    return getCatPortraitUrl(cid, sid);
  }
  const resolved = ALIASES[artKey] || artKey;
  if (hasStage10SkillIcon(resolved)) {
    return getSkillIconUrl(resolved);
  }
  const key = ART_DEFS[resolved] ? resolved : 'arrow_multi';
  if (cache.has(key)) return cache.get(key);
  const svg = ART_DEFS[key]();
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(key, url);
  return url;
}
