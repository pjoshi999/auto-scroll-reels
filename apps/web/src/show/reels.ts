import { COLUMNS, Film } from './film';
import { Brush, canvas2d, type Glass, Picture, quad } from './gl';
import { COUNT, paintPost } from './post';

/** One reel in space. Pixels, with the screen at z = 0 and nearer things above it. */
export interface Plate {
  x: number;
  y: number;
  z: number;
  /** Its height. Reels are 9 by 16. */
  size: number;
  /** Turns around each axis, in radians. */
  rx: number;
  ry: number;
  rz: number;
  bend: number;
  reel: number;
  /** 0 is lost in the dark, 1 is lit. */
  light: number;
  /** How far the reel has played. Below 0 there is no bar. */
  played: number;
  alpha: number;
}

export const plate = (reel: number): Plate => ({
  x: 0,
  y: 0,
  z: 0,
  size: 1,
  rx: 0,
  ry: 0,
  rz: 0,
  bend: 0,
  reel,
  light: 1,
  played: -1,
  alpha: 1,
});

/** What the reels are seen through: a point on the screen, a zoom and a round hole. */
export interface Lens {
  x: number;
  y: number;
  zoom: number;
  /** Nothing is drawn further out than this. */
  radius: number;
  /** How far the camera is from the screen. */
  far: number;
  /** Turns the whole scene, in radians. */
  yaw?: number;
  pitch?: number;
}

const VERTEX = `
in vec2 at; in vec4 iPos, iTurn, iLook;
uniform vec2 uView; uniform vec4 uLens; uniform vec2 uTilt;
out vec2 vAt; flat out vec4 vLook; flat out float vSize;
mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  vAt=at; vLook=iLook; vSize=iPos.w;
  vec3 p=vec3(at*vec2(iPos.w*.5625,iPos.w),0);
  p.z-=iTurn.w*at.y*at.y*4.;
  p.xy=spin(iTurn.z)*p.xy;
  p.yz=spin(iTurn.x)*p.yz;
  p.zx=spin(iTurn.y)*p.zx;
  p+=iPos.xyz;
  p.yz=spin(uTilt.y)*p.yz;
  p.zx=spin(uTilt.x)*p.zx;
  float w=1.-p.z/uLens.w;
  vec2 s=(uLens.xy+p.xy*uLens.z/w)/uView*2.-1.;
  gl_Position=vec4(vec2(s.x,-s.y)*w,0,w);
}`;

const FRAGMENT = `
in vec2 vAt; flat in vec4 vLook; flat in float vSize;
uniform sampler2D uFilm; uniform mediump sampler2DArray uPosts;
uniform vec2 uView; uniform float uScale; uniform vec3 uHole;
out vec4 colour;
const vec2 GRID=vec2(${COLUMNS},${Math.ceil(COUNT / COLUMNS)});
void main(){
  vec2 size=vec2(.5625,1), p=vAt*size;
  float d=length(max(abs(p)-size*.5+.05,0.))-.05;
  float a=clamp(.5-d/fwidth(d),0.,1.)*vLook.w;
  vec2 here=vec2(gl_FragCoord.x,uView.y*uScale-gl_FragCoord.y)/uScale;
  a*=clamp(uHole.z-distance(here,uHole.xy)+.5,0.,1.);
  if(a<=0.)discard;
  vec2 q=vAt+.5;
  float row=floor((vLook.x+.5)/GRID.x);
  // A little inside its own part of the film, so nothing of the reel next to it shows.
  vec3 c=texture(uFilm,(vec2(vLook.x-row*GRID.x,row)+clamp(q,.005,.995))/GRID).rgb;
  // What lies on top only covers the lower half.
  vec4 post=texture(uPosts,vec3(q.x,q.y*2.-1.,vLook.x));
  // The page counts down, the graphics card up, so front and back are swapped.
  if(gl_FrontFacing)c*=.5;
  else c=c*(1.-post.a)+post.rgb;
  if(vLook.z>=0.){
    float line=smoothstep(.976,.978,q.y)*step(.04,q.x)*step(q.x,.96)*step(q.y,.986);
    c=mix(c,mix(vec3(1)*.45,vec3(1),step(q.x,mix(.04,.96,vLook.z))),line);
  }
  c=mix(vec3(.106,.098,.098),c,vLook.y);
  colour=vec4(c*a,a);
}`;

const FLOATS = 12;

/** Draws reels in 3D, furthest first. */
export class Reels {
  private readonly brush: Brush;
  private readonly film: Film;
  private readonly posts: Picture;
  private readonly data = new Float32Array(FLOATS * 200);

  constructor(private readonly glass: Glass) {
    this.brush = new Brush(
      glass,
      VERTEX,
      FRAGMENT,
      { points: quad(10), attributes: [{ name: 'at', size: 2 }] },
      ['iPos', 'iTurn', 'iLook'].map((name) => ({ name, size: 4 })),
    );
    this.film = new Film(glass);
    this.posts = new Picture(glass, 432, 384, COUNT);
  }

  async load(): Promise<void> {
    const picture = await this.film.load();
    const width = picture.width / COLUMNS;
    const height = picture.height / Math.ceil(COUNT / COLUMNS);
    const context = canvas2d(432, 384);
    for (let i = 0; i < COUNT; i++) {
      context.reset();
      context.setTransform(1.6, 0, 0, 1.6, 0, -384);
      const [x, y] = [(i % COLUMNS) * width, Math.floor(i / COLUMNS) * height];
      await paintPost(context, i, { picture, x, y, width, height });
      this.posts.put(context.canvas, i);
      // One at a time, so the page never stops for them.
      await new Promise(requestAnimationFrame);
    }
    this.posts.finish();
  }

  /** Lets them move, or holds them still. */
  play(on: boolean): void {
    this.film.play(on);
  }

  draw(plates: readonly Plate[], lens: Lens): void {
    const { width, height } = this.glass;
    [...plates]
      .sort((a, b) => a.z - b.z)
      .forEach((one, i) => {
        this.data.set(
          [
            one.x,
            one.y,
            one.z,
            one.size,
            one.rx,
            one.ry,
            one.rz,
            one.bend,
            one.reel,
            one.light,
            one.played,
            one.alpha,
          ],
          i * FLOATS,
        );
      });
    this.brush.use({
      uLens: [lens.x, lens.y, lens.zoom, lens.far],
      uTilt: [lens.yaw ?? 0, lens.pitch ?? 0],
      uHole: [lens.x, lens.y, Math.min(lens.radius, width + height)],
    });
    this.posts.bind(1);
    this.brush.slot('uPosts', 1);
    this.film.bind();
    this.brush.draw(this.data, plates.length);
  }
}
