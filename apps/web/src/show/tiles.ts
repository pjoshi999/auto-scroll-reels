import { Brush, type Glass, quad, type Rgb } from './gl';

/** A flat block of colour. */
export interface Tile {
  x: number;
  y: number;
  width: number;
  height: number;
  turn: number;
  /** The radius of its corners, in pixels. */
  round: number;
  colour: Rgb;
}

const VERTEX = `
in vec2 at; in vec4 iBox; in vec2 iTurn; in vec3 iColour;
uniform vec2 uView;
out vec2 vPx; flat out vec2 vHalf; flat out float vRound; flat out vec3 vColour;
void main(){
  vHalf=iBox.zw*.5; vRound=min(iTurn.y,min(vHalf.x,vHalf.y)); vColour=iColour;
  vPx=at*(iBox.zw+2.);
  float c=cos(iTurn.x),s=sin(iTurn.x);
  vec2 p=(iBox.xy+mat2(c,s,-s,c)*vPx)/uView*2.-1.;
  gl_Position=vec4(p.x,-p.y,0,1);
}`;

const FRAGMENT = `
in vec2 vPx; flat in vec2 vHalf; flat in float vRound; flat in vec3 vColour;
uniform float uScale; out vec4 colour;
void main(){
  vec2 q=abs(vPx)-vHalf+vRound;
  float d=length(max(q,0.))+min(max(q.x,q.y),0.)-vRound;
  float a=clamp(.5-d*uScale,0.,1.);
  colour=vec4(vColour*a,a);
}`;

const FLOATS = 9;

export class Tiles {
  private readonly brush: Brush;
  private readonly data = new Float32Array(FLOATS * 600);

  constructor(glass: Glass) {
    this.brush = new Brush(
      glass,
      VERTEX,
      FRAGMENT,
      { points: quad(), attributes: [{ name: 'at', size: 2 }] },
      [
        { name: 'iBox', size: 4 },
        { name: 'iTurn', size: 2 },
        { name: 'iColour', size: 3 },
      ],
    );
  }

  draw(tiles: readonly Tile[]): void {
    if (!tiles.length) return;
    tiles.forEach((tile, i) => {
      const { x, y, width, height, turn, round, colour } = tile;
      this.data.set([x, y, width, height, turn, round, ...colour], i * FLOATS);
    });
    this.brush.use({});
    this.brush.draw(this.data, tiles.length);
  }
}
