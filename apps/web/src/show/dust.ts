import { Brush, canvas2d, type Glass } from './gl';
import type { MaskPose } from './mask';
import { surface } from './mask';
import { chance } from './maths';
import { type Box, FACE } from './type';

const COUNT = 16000;

/** What the face turns into: how far the eyes look up, how the head is tilted, how shut the eyes are. */
const NUMBERS = ['0.42', '1.8°', '0.06'];

/** Where the numbers stand, one below the other, in shares of their box. */
function letters(): [number, number][] {
  const [width, height] = [600, 780];
  const context = canvas2d(width, height);
  context.font = `900 335px ${FACE}`;
  context.fontStretch = 'condensed';
  NUMBERS.forEach((text, i) => {
    // Safari does not know the stretch, so there the width does it.
    context.fillText(text, 0, 242 + i * (height / 3), width);
  });
  const { data } = context.getImageData(0, 0, width, height);
  const spots: [number, number][] = [];
  for (let i = 0; spots.length < COUNT; i++) {
    const x = Math.floor(chance(i * 1.37) * width);
    const y = Math.floor(chance(i * 2.11 + 5) * height);
    if (data[(y * width + x) * 4 + 3]! > 128) spots.push([x / width - 0.5, y / height - 0.5]);
  }
  return spots;
}

const VERTEX = `
in vec3 face; in vec2 word, luck;
uniform vec2 uView; uniform vec3 uAt, uTurn; uniform vec4 uBox, uPush; uniform float uForm, uGone, uCut, uTime, uScale;
out float vAlpha; out float vRed;
mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  vec3 p=face;
  p.xy=spin(uTurn.z)*p.xy; p.yz=spin(uTurn.y)*p.yz; p.zx=spin(uTurn.x)*p.zx;
  vec2 a=uAt.xy+vec2(p.x,-p.y)*uAt.z/(1.-p.z/46.);
  vec2 b=uBox.xy+word*uBox.zw;
  float t=clamp(uForm*1.7-luck.x*.7,0.,1.); t=t*t*(3.-2.*t);
  float g=clamp(uGone*1.8-luck.y*.8,0.,1.);
  vec2 s=mix(a,b,t);
  float fly=sin(t*3.1416);
  s+=vec2(cos(luck.x*40.+t*5.),sin(luck.y*40.+t*4.))*fly*uView.y*(.05+.16*luck.y);
  s+=vec2(sin(uTime*1.3+luck.x*30.),cos(uTime*1.1+luck.y*30.))*(.8+fly*4.);
  // It falls, and does not land.
  s+=vec2(sin(luck.x*50.)*.12*g,g*g*(.25+luck.x*.55))*uView.y;
  vec2 d=s-uPush.xy; float far=length(d)+.01;
  s+=d/far*max(0.,uPush.z*(.45+.8*luck.y)-far)*.8*uPush.w;
  vAlpha=(1.-g)*smoothstep(0.,14.,uCut-a.y); vRed=step(luck.x*.6+luck.y*.4,.26);
  gl_Position=vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,0,1);
  gl_PointSize=(2.1+luck.y*1.9)*uScale*(1.+.5*fly);
}`;

const FRAGMENT = `
in float vAlpha, vRed; out vec4 colour;
void main(){
  float a=smoothstep(.5,.3,length(gl_PointCoord-.5))*vAlpha;
  if(a<=0.)discard;
  colour=vec4(mix(vec3(.93,.915,.905),vec3(1.,.05,.02),vRed)*a,a);
}`;

/** The mask as thousands of dots, which can turn into the numbers and fall away. */
export class Dust {
  private readonly brush: Brush;

  constructor(glass: Glass) {
    const words = letters();
    const points: number[] = [];
    surface(COUNT).forEach((spot, i) => {
      points.push(...spot, ...words[i]!, chance(i + 0.5), chance(i * 3 + 0.25));
    });
    this.brush = new Brush(glass, VERTEX, FRAGMENT, {
      points: new Float32Array(points),
      attributes: [
        { name: 'face', size: 3 },
        { name: 'word', size: 2 },
        { name: 'luck', size: 2 },
      ],
      mode: glass.gl.POINTS,
    });
  }

  /** `cut` is how far down the screen the face is dust already. */
  draw(
    pose: MaskPose,
    box: Box,
    state: {
      form: number;
      gone: number;
      cut: number;
      time: number;
      x: number;
      y: number;
      near: number;
    },
  ): void {
    this.brush.use({
      uAt: [pose.x, pose.y, pose.scale],
      uTurn: [pose.yaw, pose.pitch, pose.roll],
      uBox: [box.x, box.y, box.width, box.height],
      uPush: [state.x, state.y, 110, state.near],
      uForm: state.form,
      uGone: state.gone,
      uCut: state.cut,
      uTime: state.time,
    });
    this.brush.draw();
  }
}
