import { paintReel, REELS } from './art';
import { Brush, canvas2d, type Glass, Picture, quad } from './gl';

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
uniform mediump sampler2DArray uReels; uniform vec2 uView; uniform float uScale, uTime; uniform vec3 uHole;
out vec4 colour;
void main(){
  vec2 size=vec2(.5625,1), p=vAt*size;
  float d=length(max(abs(p)-size*.5+.05,0.))-.05;
  float a=clamp(.5-d/fwidth(d),0.,1.)*vLook.w;
  vec2 here=vec2(gl_FragCoord.x,uView.y*uScale-gl_FragCoord.y)/uScale;
  a*=clamp(uHole.z-distance(here,uHole.xy)+.5,0.,1.);
  if(a<=0.)discard;
  // Every picture drifts a little, so none of them looks frozen.
  float t=uTime*.35+vLook.x*2.1;
  vec2 uv=vAt/(1.07+.05*sin(t))+vec2(.02*cos(t*.8),.018*sin(t*1.1))+.5;
  vec3 c=texture(uReels,vec3(uv,vLook.x)).rgb;
  if(vLook.z>=0.){
    vec2 q=vAt+.5;
    float line=smoothstep(.976,.978,q.y)*step(.04,q.x)*step(q.x,.96)*step(q.y,.986);
    c=mix(c,mix(vec3(1)*.45,vec3(1),step(q.x,mix(.04,.96,vLook.z))),line);
  }
  // The page counts down, the graphics card up, so front and back are swapped.
  if(gl_FrontFacing)c=c*.2+.03;
  c=mix(vec3(.106,.098,.098),c,vLook.y);
  colour=vec4(c*a,a);
}`;

const FLOATS = 12;

/** Draws reels in 3D, furthest first. */
export class Reels {
  private readonly brush: Brush;
  private readonly pictures: Picture;
  private readonly data = new Float32Array(FLOATS * 200);

  constructor(private readonly glass: Glass) {
    this.brush = new Brush(
      glass,
      VERTEX,
      FRAGMENT,
      { points: quad(10), attributes: [{ name: 'at', size: 2 }] },
      ['iPos', 'iTurn', 'iLook'].map((name) => ({ name, size: 4 })),
    );
    this.pictures = new Picture(glass, 540, 960, REELS.length);
  }

  /** Paints the pictures one at a time, so the page never stops for them. */
  async load(): Promise<void> {
    const context = canvas2d(540, 960);
    for (let i = 0; i < REELS.length; i++) {
      await paintReel(context, i);
      this.pictures.put(context.canvas, i);
    }
    this.pictures.finish();
  }

  draw(plates: readonly Plate[], lens: Lens, time: number): void {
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
      uTime: time,
      uLens: [lens.x, lens.y, lens.zoom, lens.far],
      uTilt: [lens.yaw ?? 0, lens.pitch ?? 0],
      uHole: [lens.x, lens.y, Math.min(lens.radius, width + height)],
    });
    this.pictures.bind();
    this.brush.draw(this.data, plates.length);
  }
}
