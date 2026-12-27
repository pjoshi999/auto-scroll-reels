/** Small drawn stand-ins for reels. Each fills a 270 by 480 screen. */
export interface Scene {
  caption: string;
  art: string;
}

const svg = (ground: string, inside: string) =>
  `<svg viewBox="0 0 270 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="270" height="480" fill="${ground}"/>${inside}</svg>`;

export const SCENES: Scene[] = [
  {
    caption: 'Pancake, first try',
    art: svg(
      '#d8472b',
      `<g class="flip"><ellipse cx="135" cy="232" rx="62" ry="15" fill="#b86a1c"/><ellipse cx="135" cy="226" rx="62" ry="15" fill="#f6c56f"/><rect x="124" y="216" width="22" height="13" rx="3" fill="#fff3c4"/></g>
       <path d="M58 316h154l-15 34a16 16 0 0 1-15 10H88a16 16 0 0 1-15-10z" fill="#17171c"/><rect x="208" y="314" width="78" height="15" rx="7" fill="#17171c"/>`,
    ),
  },
  {
    caption: 'He knows what he did',
    art: svg(
      '#1f7a6d',
      `<rect y="352" width="270" height="128" fill="#135248"/>
       <path d="M72 352V228l-6-44 34 22h34l34-22-6 44v124z" fill="#17171c"/><circle cx="98" cy="244" r="10" fill="#ffc933"/><circle cx="136" cy="244" r="10" fill="#ffc933"/><circle cx="101" cy="246" r="4.5" fill="#17171c"/><circle cx="139" cy="246" r="4.5" fill="#17171c"/><path d="M111 264h12l-6 7z" fill="#f29a8e"/>
       <g class="paw"><rect x="146" y="318" width="60" height="22" rx="11" fill="#17171c"/></g>
       <g class="glass"><path d="M208 296h36l-5 56h-26z" fill="#ffffff66"/><path d="M210 314h32l-3 38h-26z" fill="#a9e2f5"/></g>`,
    ),
  },
  {
    caption: 'Day 41 of no filter',
    art: svg(
      '#f6a03c',
      `<circle class="sun" cx="135" cy="230" r="66" fill="#fff0b8"/><path d="M0 296q34-18 68 0t68 0 68 0 68 0v184H0z" fill="#23508f"/><path class="wave" d="M-68 340q34-18 68 0t68 0 68 0 68 0 68 0 68 0v140H-68z" fill="#183a6b"/><path class="wave wave--back" d="M-68 394q34-18 68 0t68 0 68 0 68 0 68 0 68 0v90H-68z" fill="#102849"/>`,
    ),
  },
  {
    caption: 'Landed it after 212 tries',
    art: svg(
      '#b9d3dd',
      `<path d="M0 392h270v88H0z" fill="#6d7f88"/><path d="M178 392l92-66v66z" fill="#4c5a61"/>
       <g class="spin"><rect x="80" y="262" width="110" height="13" rx="6.5" fill="#d8472b"/><circle cx="102" cy="283" r="9" fill="#17171c"/><circle cx="168" cy="283" r="9" fill="#17171c"/></g>`,
    ),
  },
  {
    caption: 'Repotting my last plant',
    art: svg(
      '#f3e7d3',
      `<rect y="372" width="270" height="108" fill="#d9b98c"/><path d="M92 298h86l-11 82h-64z" fill="#c25b33"/><rect x="84" y="284" width="102" height="22" rx="4" fill="#a94a26"/>
       <g class="sway"><path d="M135 286V176" stroke="#2c6b3f" stroke-width="7"/><path d="M135 238q-58-4-64-54 56 2 64 54z" fill="#3b8a53"/><path d="M135 214q56-8 58-58-54 6-58 58z" fill="#2c6b3f"/><path d="M135 184q-30-26-12-66 32 26 12 66z" fill="#4da366"/></g>`,
    ),
  },
];
