/** Small drawn stand-ins for reels. Each fills a 270 by 480 screen. */
export interface Scene {
  caption: string;
  /** The colour that lights the water under it. */
  tint: string;
  art: string;
}

const svg = (ground: string, inside: string) =>
  `<svg viewBox="0 0 270 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="270" height="480" fill="${ground}"/>${inside}</svg>`;

export const SCENES: Scene[] = [
  {
    caption: 'Day 41 of no filter',
    tint: '#5c1412',
    art: svg(
      '#3b3536',
      `<circle class="sun" cx="135" cy="230" r="66" fill="#ecdcd7"/><path d="M0 296q34-18 68 0t68 0 68 0 68 0v184H0z" fill="#8e120d"/><path class="wave" d="M-68 340q34-18 68 0t68 0 68 0 68 0 68 0 68 0v140H-68z" fill="#5c0f0d"/><path class="wave wave--back" d="M-68 394q34-18 68 0t68 0 68 0 68 0 68 0 68 0v90H-68z" fill="#2a1615"/>`,
    ),
  },
  {
    caption: 'Pancake, first try',
    tint: '#c91408',
    art: svg(
      '#c91408',
      `<g class="flip"><ellipse cx="135" cy="232" rx="62" ry="15" fill="#7d5a4c"/><ellipse cx="135" cy="226" rx="62" ry="15" fill="#ecd9cd"/><rect x="124" y="216" width="22" height="13" rx="3" fill="#ffffff"/></g>
       <path d="M58 316h154l-15 34a16 16 0 0 1-15 10H88a16 16 0 0 1-15-10z" fill="#2a2a2a"/><rect x="208" y="314" width="78" height="15" rx="7" fill="#2a2a2a"/>`,
    ),
  },
  {
    caption: 'He knows what he did',
    tint: '#a9a5a4',
    art: svg(
      '#b5b1b0',
      `<rect y="352" width="270" height="128" fill="#8a8685"/>
       <path d="M72 352V228l-6-44 34 22h34l34-22-6 44v124z" fill="#2a2a2a"/><circle cx="98" cy="244" r="10" fill="#f1efee"/><circle cx="136" cy="244" r="10" fill="#f1efee"/><circle cx="101" cy="246" r="4.5" fill="#2a2a2a"/><circle cx="139" cy="246" r="4.5" fill="#2a2a2a"/><path d="M111 264h12l-6 7z" fill="#d9b5ae"/>
       <g class="paw"><rect x="146" y="318" width="60" height="22" rx="11" fill="#2a2a2a"/></g>
       <g class="glass"><path d="M208 296h36l-5 56h-26z" fill="#ffffff66"/><path d="M210 314h32l-3 38h-26z" fill="#f1efee"/></g>`,
    ),
  },
  {
    caption: 'Landed it after 212 tries',
    tint: '#c4c0be',
    art: svg(
      '#d3d0ce',
      `<path d="M0 392h270v88H0z" fill="#8f8b8a"/><path d="M178 392l92-66v66z" fill="#5f5b5b"/>
       <g class="spin"><rect x="80" y="262" width="110" height="13" rx="6.5" fill="#e10600"/><circle cx="102" cy="283" r="9" fill="#2a2a2a"/><circle cx="168" cy="283" r="9" fill="#2a2a2a"/></g>`,
    ),
  },
  {
    caption: 'Repotting my last plant',
    tint: '#cfc8c4',
    art: svg(
      '#dcd6d2',
      `<rect y="372" width="270" height="108" fill="#b3aca8"/><path d="M92 298h86l-11 82h-64z" fill="#c91408"/><rect x="84" y="284" width="102" height="22" rx="4" fill="#9c0f06"/>
       <g class="sway"><path d="M135 286V176" stroke="#2a2a2a" stroke-width="7"/><path d="M135 238q-58-4-64-54 56 2 64 54z" fill="#4a4647"/><path d="M135 214q56-8 58-58-54 6-58 58z" fill="#2a2a2a"/><path d="M135 184q-30-26-12-66 32 26 12 66z" fill="#3a3637"/></g>`,
    ),
  },
];
