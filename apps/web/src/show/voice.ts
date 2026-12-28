import { Brush, canvas2d, type Glass, Picture, quad, type Rgb } from './gl';
import { FACE } from './type';

const WIDTH = 2048;
const HEIGHT = 1024;

const VERTEX = `
in vec2 at; in vec4 iWave; in vec3 iColour;
uniform vec2 uView; uniform vec4 uBox;
out vec2 vAt; flat out vec4 vWave; flat out vec3 vColour;
void main(){
  vWave=iWave; vColour=iColour;
  // Taller than the word, so loud letters have room to grow.
  vAt=at*vec2(1,3);
  vec2 p=(uBox.xy+vAt*uBox.zw)/uView*2.-1.;
  gl_Position=vec4(p.x,-p.y,0,1);
}`;

const FRAGMENT = `
in vec2 vAt; flat in vec4 vWave; flat in vec3 vColour;
uniform sampler2D uWords; uniform float uTime, uBars, uScale; uniform vec4 uBox, uNear;
out vec4 colour;
float wave(float x,float t){
  float a=sin(x*9.+t*7.)*.5+sin(x*21.-t*11.)*.3+sin(x*43.+t*17.)*.35;
  return a*(.55+.45*sin(t*2.3+x*4.));
}
void main(){
  float u=vAt.x+.5, bar=floor(u*uBars), across=fract(u*uBars), mid=(bar+.5)/uBars;
  float touch=exp(-pow((mid-uNear.x)*uNear.z,2.))*uNear.w;
  float loud=vWave.y+touch*.9;
  float tall=max(.012,vWave.z*(1.+loud*wave(mid,uTime+vWave.x)+touch*.55));
  // Every bar is a slice of the letters, pulled up and down by the sound.
  // They grow up more than down, where the text stands.
  float v=(vAt.y+max(0.,tall-1.)*.25)/tall+.5;
  if(v<0.||v>1.)discard;
  float a=texture(uWords,vec2(u,v)).a;
  float px=uBars/(uBox.z*uScale);
  float gap=.5*clamp(loud*.55,0.,.42);
  a*=clamp((.5-gap-abs(across-.5))/px+.5+step(loud,.02),0.,1.);
  a*=vWave.w;
  colour=vec4(vColour*a,a);
}`;

/** How a word sounds. */
export interface Sound {
  /** Shifts the wave, for echoes. */
  shift: number;
  /** 0 is silent, 1 shouts. */
  loud: number;
  /** The height of the letters, 1 at rest. */
  tall: number;
  alpha: number;
  colour: Rgb;
}

/** Draws one word at a time as a sound wave made of its own letters. */
export class Voice {
  private readonly brush: Brush;
  private readonly words: Picture[];
  private readonly data = new Float32Array(7 * 12);

  constructor(
    private readonly glass: Glass,
    texts: string[],
  ) {
    this.brush = new Brush(
      glass,
      VERTEX,
      FRAGMENT,
      { points: quad(), attributes: [{ name: 'at', size: 2 }] },
      [
        { name: 'iWave', size: 4 },
        { name: 'iColour', size: 3 },
      ],
    );
    this.words = texts.map(() => new Picture(glass, WIDTH, HEIGHT));
    this.texts = texts;
  }

  private readonly texts: string[];

  /** Sets the words anew, as wide as the space they get. */
  fit(width: number, height: number): void {
    const context = canvas2d(WIDTH, HEIGHT);
    context.fillStyle = '#fff';
    const wanted = width / height;
    this.texts.forEach((text, i) => {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, WIDTH, HEIGHT);
      context.font = `900 400px ${FACE}`;
      const sizes = (
        [
          'ultra-condensed',
          'extra-condensed',
          'condensed',
          'semi-condensed',
          'normal',
          'semi-expanded',
          'expanded',
          'extra-expanded',
        ] as const
      ).map((stretch) => {
        context.fontStretch = stretch;
        const box = context.measureText(text);
        const left = box.actualBoundingBoxLeft;
        return { stretch, left, width: left + box.actualBoundingBoxRight };
      });
      const best = sizes.reduce((a, b) =>
        Math.abs(Math.log(b.width / 270 / wanted)) < Math.abs(Math.log(a.width / 270 / wanted))
          ? b
          : a,
      );
      context.fontStretch = best.stretch;
      context.setTransform(WIDTH / best.width, 0, 0, HEIGHT / 270, 0, 0);
      context.fillText(text, best.left, 270);
      this.words[i]!.put(context.canvas);
      this.words[i]!.finish();
    });
  }

  draw(
    word: number,
    box: { x: number; y: number; width: number; height: number },
    sounds: readonly Sound[],
    { time = 0, bars = 72, x = 0, near = 0 } = {},
  ): void {
    sounds.forEach(({ shift, loud, tall, alpha, colour }, i) => {
      this.data.set([shift, loud, tall, alpha, ...colour], i * 7);
    });
    this.brush.use({
      uTime: time,
      uBars: bars,
      uBox: [box.x, box.y, box.width, box.height],
      uNear: [(x - box.x) / box.width + 0.5, 0, 9, near],
    });
    this.words[word]!.bind();
    this.brush.draw(this.data, sounds.length);
  }

  /** The number of canvas pixels for each CSS pixel, for callers that line things up. */
  get scale(): number {
    return this.glass.scale;
  }
}
