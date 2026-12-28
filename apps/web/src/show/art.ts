/** Twelve drawn stand-ins for reels, each 270 by 480. */

const icons = `<g transform="translate(236 300)" fill="#fff"><path d="M0 9.500-8 1.600a5 5 0 0 1 7-7l1 1 1-1a5 5 0 0 1 7 7z"/><path d="M-8 44a8 8 0 1 1 3.500 6.500L-8.500 52z"/><path d="M-9 82 9 75 3 92-1 85z"/></g><g transform="translate(20 436)"><circle cx="9" cy="6" r="9" fill="#fff"/><rect x="26" y="-1" width="66" height="6" rx="3" fill="#fff"/><rect x="26" y="10" width="104" height="5" rx="2.500" fill="#fff" opacity=".7"/></g>`;

const drawing = (ground: string, inside: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 270 480"><rect width="270" height="480" fill="${ground}"/>${inside}<linearGradient id="s" x2="0" y2="1"><stop offset=".72" stop-opacity="0"/><stop offset="1" stop-opacity=".5"/></linearGradient><rect width="270" height="480" fill="url(#s)"/>${icons}</svg>`;

export const REELS: string[] = [
  // Sunset at sea
  drawing(
    '#3b3536',
    `<circle cx="135" cy="200" r="78" fill="#ecdcd7"/><path d="M0 250q34-18 68 0t68 0 68 0 68 0v230H0z" fill="#c91408"/><path d="M-20 306q34-18 68 0t68 0 68 0 68 0 68 0v174H-20z" fill="#8e120d"/><path d="M-40 366q34-18 68 0t68 0 68 0 68 0 68 0v114H-40z" fill="#4c0d0b"/>`,
  ),
  // A pancake in the air
  drawing(
    '#e10600',
    `<g transform="rotate(-16 128 150)"><ellipse cx="128" cy="160" rx="82" ry="22" fill="#7d4a3c"/><ellipse cx="128" cy="150" rx="82" ry="22" fill="#ecd9cd"/><rect x="112" y="136" width="30" height="17" rx="4" fill="#fff"/></g><path d="M34 300h176l-18 46a20 20 0 0 1-18 12H70a20 20 0 0 1-18-12z" fill="#1b1919"/><rect x="204" y="298" width="110" height="19" rx="9" fill="#1b1919"/><path d="M60 270q10-16 0-32M122 262q10-16 0-32M182 270q10-16 0-32" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/>`,
  ),
  // A cat and a glass near the edge
  drawing(
    '#d6d4d3',
    `<rect y="330" width="270" height="150" fill="#8f8b8a"/><path d="M34 330V176l-9-58 47 30h48l47-30-9 58v154z" fill="#2a2a2a"/><circle cx="72" cy="200" r="15" fill="#fff"/><circle cx="122" cy="200" r="15" fill="#fff"/><circle cx="78" cy="203" r="7" fill="#1b1919"/><circle cx="128" cy="203" r="7" fill="#1b1919"/><path d="M90 230h15l-7.500 9z" fill="#e8b7ae"/><rect x="130" y="286" width="72" height="28" rx="14" fill="#2a2a2a"/><path d="M200 252h48l-7 78h-34z" fill="#ffffffaa"/><path d="M203 282h42l-4 48h-34z" fill="#e10600"/>`,
  ),
  // A skateboard trick over the steps
  drawing(
    '#ecdcd7',
    `<path d="M0 372h90v36h60v36h60v36H0z" fill="#2a2a2a"/><circle cx="206" cy="96" r="44" fill="#e10600"/><g transform="rotate(-24 132 236)"><path d="M40 226q-14-2-20-16 16 8 34 8h156q18 0 34-8-6 14-20 16z" fill="#1b1919"/><circle cx="76" cy="244" r="13" fill="#e10600"/><circle cx="192" cy="244" r="13" fill="#e10600"/><path d="M92 214v-34h34l22 20v14zM150 214v-34h30l22 20v14z" fill="#fff" stroke="#1b1919" stroke-width="7" stroke-linejoin="round"/></g>`,
  ),
  // The last house plant
  drawing(
    '#c91408',
    `<path d="M84 322h102l-14 98H98z" fill="#ecdcd7"/><rect x="74" y="300" width="122" height="28" rx="5" fill="#fff"/><path d="M135 300V120" stroke="#1b1919" stroke-width="9"/><path d="M135 240q-80-6-90-80 78 4 90 80z" fill="#2a2a2a"/><path d="M135 200q78-12 82-86-76 8-82 86z" fill="#1b1919"/><path d="M135 150q-44-38-18-98 46 38 18 98z" fill="#3a3637"/>`,
  ),
  // A long shot
  drawing(
    '#b9b5b4',
    `<path d="M196 0h16v170h-16z" fill="#2a2a2a"/><rect x="142" y="50" width="106" height="76" rx="6" fill="#fff" stroke="#2a2a2a" stroke-width="8"/><rect x="160" y="122" width="70" height="10" fill="#e10600"/><path d="M164 132l8 50h46l8-50M180 132l4 50M210 132l-4 50" stroke="#fff" stroke-width="4" fill="none"/><path d="M44 340Q74 190 150 150" stroke="#2a2a2a" stroke-width="5" stroke-dasharray="3 15" stroke-linecap="round" fill="none"/><circle cx="88" cy="282" r="58" fill="#e10600"/><path d="M30 282h116M88 224v116M50 240q30 42 0 86M126 240q-30 42 0 86" stroke="#1b1919" stroke-width="6" fill="none"/>`,
  ),
  // A mirror ball
  drawing(
    '#1b1919',
    `<path d="M135 190 0 60v70zM135 190 270 40v60zM135 190 0 330v80zM135 190l135 170v70z" fill="#e10600" opacity=".75"/><path d="M135 0v110" stroke="#8f8b8a" stroke-width="5"/><circle cx="135" cy="196" r="86" fill="#d6d4d3"/><path d="M49 196h172M58 156h154M58 236h154M84 126h102M84 266h102M135 110v172M100 116q-34 80 0 160M170 116q34 80 0 160M74 136q-24 60 0 120M196 136q24 60 0 120" stroke="#3a3637" stroke-width="4" fill="none"/><path d="M100 156h35v40h-41zM135 196h41l-6 40h-35z" fill="#fff"/>`,
  ),
  // Ramen
  drawing(
    '#ecdcd7',
    `<path d="M26 262h218q-4 96-74 116h-70q-70-20-74-116z" fill="#e10600"/><ellipse cx="135" cy="262" rx="109" ry="30" fill="#1b1919"/><ellipse cx="135" cy="262" rx="98" ry="24" fill="#e8b7ae"/><path d="M60 262q20-14 40 0t40 0 40 0 34 0M66 272q20-12 40 0t40 0 40 0" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/><ellipse cx="176" cy="254" rx="26" ry="15" fill="#fff"/><ellipse cx="176" cy="253" rx="12" ry="8" fill="#e10600"/><path d="M84 254 40 70M104 252 78 62" stroke="#1b1919" stroke-width="9" stroke-linecap="round"/>`,
  ),
  // Tail lights at night
  drawing(
    '#2a2a2a',
    `<path d="M0 230h270v250H0z" fill="#1b1919"/><path d="M128 230h14l24 250h-62z" fill="#d6d4d3" opacity=".9"/><circle cx="60" cy="100" r="30" fill="#ecdcd7"/><path d="M58 296q8-62 30-70h94q22 8 30 70l10 14v66H48v-66z" fill="#d6d4d3"/><path d="M76 290q6-42 18-48h82q12 6 18 48z" fill="#1b1919"/><rect x="54" y="314" width="50" height="18" rx="9" fill="#e10600"/><rect x="166" y="314" width="50" height="18" rx="9" fill="#e10600"/><rect x="60" y="372" width="30" height="26" rx="6" fill="#000"/><rect x="180" y="372" width="30" height="26" rx="6" fill="#000"/>`,
  ),
  // A dog in sunglasses
  drawing(
    '#e10600',
    `<path d="M52 480q-6-120 28-150h110q34 30 28 150z" fill="#1b1919"/><path d="M62 140q-46 6-44 96 34 4 54-30zM208 140q46 6 44 96-34 4-54-30z" fill="#1b1919"/><path d="M135 110q84 0 80 106-2 104-80 116-78-12-80-116-4-106 80-106z" fill="#2a2a2a"/><path d="M52 188h166v14q0 40-38 40-32 0-38-34h-14q-6 34-38 34-38 0-38-40z" fill="#fff"/><path d="M64 198h54q-2 34-26 34-28 0-28-34zM152 198h54q0 34-28 34-24 0-26-34z" fill="#1b1919"/><ellipse cx="135" cy="268" rx="20" ry="14" fill="#fff"/><path d="M122 300h26v18a13 13 0 0 1-26 0z" fill="#ecdcd7"/>`,
  ),
  // A tent under the mountains
  drawing(
    '#d6d4d3',
    `<circle cx="196" cy="94" r="36" fill="#fff"/><path d="M0 300 86 130l54 100 40-60 90 150v160H0z" fill="#8f8b8a"/><path d="M86 130l26 48-26 18-24-16z" fill="#fff"/><path d="M0 360q80-60 150-20t120-10v150H0z" fill="#3a3637"/><path d="M62 400 134 264l72 136z" fill="#e10600"/><path d="M134 264l26 136h-52z" fill="#1b1919"/>`,
  ),
  // A record going round
  drawing(
    '#a7a3a2',
    `<circle cx="120" cy="230" r="124" fill="#1b1919"/><g fill="none" stroke="#3a3637" stroke-width="4"><circle cx="120" cy="230" r="106"/><circle cx="120" cy="230" r="88"/><circle cx="120" cy="230" r="70"/></g><path d="M120 230 60 122a124 124 0 0 1 50-15z" fill="#fff" opacity=".16"/><circle cx="120" cy="230" r="44" fill="#e10600"/><circle cx="120" cy="230" r="8" fill="#ecdcd7"/><path d="M244 60v110l-62 74" stroke="#fff" stroke-width="12" fill="none" stroke-linejoin="round"/><circle cx="244" cy="60" r="20" fill="#2a2a2a"/><rect x="164" y="236" width="34" height="18" rx="4" fill="#2a2a2a" transform="rotate(-50 181 245)"/>`,
  ),
];

/** Draws one of them on a canvas. */
export async function paintReel(context: CanvasRenderingContext2D, i: number): Promise<void> {
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(REELS[i]!)}`;
  await image.decode();
  context.drawImage(image, 0, 0, context.canvas.width, context.canvas.height);
}
