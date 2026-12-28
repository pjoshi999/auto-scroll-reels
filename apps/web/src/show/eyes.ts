import { Brush, canvas2d, type Glass, NOISE, Picture, quad, type Rgb } from './gl';
import { FACE } from './type';

/** One eye. Sizes in pixels, turns from -1 to 1. */
export interface EyePose {
  x: number;
  y: number;
  /** Half the width and half the height of its opening, with the lids around it. */
  rx: number;
  ry: number;
  /** Where it looks. Left and up are -1. */
  gx: number;
  gy: number;
  /** 0 open, 1 shut. */
  lid: number;
  /** How wide the pupil is, 1 at rest. */
  pupil: number;
  skin: Rgb;
  /** How thick the skin around the opening is, as a share of the smaller radius. */
  ring: number;
  iris: Rgb;
}

/** The iris and pupil, as angles seen from the middle of the ball. */
const IRIS = 0.62;
const PUPIL = 0.27;
/** The size of the ball behind the opening. */
const BALL = 1.08;
/** How far the ball turns, in radians. */
const TURN = 0.62;
const FLOATS = 16;

const VERTEX = `
in vec2 at; in vec4 iBox, iPose, iSkin, iIris;
uniform vec2 uView;
out vec2 vPx; flat out vec4 vPose, vSkin, vIris; flat out vec2 vR;
void main(){
  vR=iBox.zw; vPose=iPose; vSkin=iSkin; vIris=iIris;
  vPx=at*2.*(vR+2.);
  vec2 p=(iBox.xy+vPx)/uView*2.-1.;
  gl_Position=vec4(p.x,-p.y,0,1);
}`;

const FRAGMENT = `
in vec2 vPx; flat in vec4 vPose, vSkin, vIris; flat in vec2 vR;
uniform float uScale, uTime, uShine, uIris; uniform sampler2D uWords;
out vec4 colour;
${NOISE}
// Between a circle and a box, like the letters next to it.
float edge(vec2 p,vec2 r){
  vec2 q=pow(abs(p)/r,vec2(3.6)); float f=pow(q.x+q.y,1./3.6);
  float l=length(p); return l<1.?-min(r.x,r.y):(f-1.)*l/f;
}
float cover(float d){return clamp(.5-d*uScale,0.,1.);}
void main(){
  float whole=cover(edge(vPx,vR));
  if(whole<=0.)discard;
  vec2 r=vR*(1.-vSkin.w);
  float inside=edge(vPx,r);
  float R=max(r.x,r.y)*${BALL};
  vec2 q=vPx/R; float z=sqrt(max(0.,1.-dot(q,q)));
  vec3 n=vec3(q,z);
  float yaw=vPose.x*${TURN}, pitch=vPose.y*${TURN};
  vec3 f=vec3(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
  vec3 side=normalize(cross(vec3(0,1,0),f)), up=cross(f,side);
  float a=acos(clamp(dot(n,f),-1.,1.));
  float turn=atan(dot(n,up),dot(n,side));
  float pupil=${(PUPIL / IRIS).toFixed(4)}*uIris*vPose.w;
  float px=1./(R*uScale);

  // The white
  float light=.5+.5*dot(n,normalize(vec3(-.45,-.75,.6)));
  vec3 c=mix(vec3(.60,.56,.56),vec3(1.),smoothstep(.0,.75,light));
  c=mix(c,c*vec3(1.,.84,.82),smoothstep(.8,1.5,a));

  // The iris. From close by, its fibres turn out to be words.
  float ring=(a-pupil)/(uIris-pupil);
  if(a<uIris+.03){
    float grain=noise(vec2(turn*26.,a*7.+3.))*.6+noise(vec2(turn*60.,a*12.))*.4;
    vec3 iris=vIris.rgb*mix(.5,1.25,grain);
    iris=mix(iris*1.35+.05,iris*.55,smoothstep(.1,1.,ring));
    float rows=8., k=floor(ring*rows), high=1.-fract(ring*rows);
    float mid=pupil+(k+.5)/rows*(uIris-pupil), tall=(uIris-pupil)/rows;
    float copies=max(1.,floor(6.2832*sin(mid)/(16.*tall)+.5));
    float slide=uTime*(mod(k,2.)*2.-1.)*(.012+.004*k);
    float lod=log2(128./(tall*R*uScale));
    float word=textureLod(uWords,vec2((turn/6.2832)*copies+slide,(mod(k,4.)+clamp(high,.02,.98))/4.),max(0.,lod)).a;
    float close=smoothstep(4.5,1.5,lod);
    iris=mix(iris,mix(vIris.rgb*.34,vec3(1.,.93,.9),word),mix(.12,1.,close)*vIris.w);
    iris*=1.-.75*smoothstep(.86,1.,ring);
    c=mix(c,iris,smoothstep(uIris+px+.006,uIris-px-.006,a));
    c=mix(c,vec3(.075,.068,.068),smoothstep(pupil+px+.004,pupil-px-.004,a));
  }
  // Rounds off towards the edge, darker under the upper lid.
  c*=mix(.42,1.,smoothstep(0.,.55,z));
  c*=mix(1.,.5+.5*smoothstep(0.,.34*r.y,-inside+vPx.y*.35+r.y*.1),.85);
  // A window and a lamp
  vec2 w=q-f.xy*.72+vec2(.19,.21); w=mat2(.97,-.24,.24,.97)*w; w.y-=w.x*w.x*.9;
  float pane=length(max(abs(w)-vec2(.085,.10),0.))-.03;
  float shine=smoothstep(.006+px,-.006-px,pane)*(1.-.85*smoothstep(.013+px,.009-px,abs(w.x)))*.96;
  shine+=smoothstep(.055+px,.035-px,length(q-f.xy*.72-vec2(.20,.21)))*.5;
  c=mix(c,vec3(1.),shine*uShine);

  // Lids
  float bend=1.-q.x*q.x*.9;
  float top=mix(-1.25,.20,vPose.z)*r.y+(vPose.z-.5)*.16*r.y*bend;
  float low=mix(1.25,.22,smoothstep(.2,1.,vPose.z))*r.y+.10*r.y*bend*vPose.z;
  float open=min(cover(top-vPx.y),cover(vPx.y-low))*cover(inside);
  vec3 skin=vSkin.rgb;
  float crease=smoothstep(2.6,.6,abs(vPx.y-top)/max(1.,r.y*.012))*smoothstep(.75,1.,vPose.z)*cover(inside);
  skin=mix(skin,mix(vec3(1.),vec3(0.),step(.5,dot(skin,vec3(.33)))),crease*.55);
  float roll=smoothstep(.5,0.,(top-vPx.y)/r.y)*step(vPx.y,top)*step(.05,vPose.z)*cover(inside);
  skin+=roll*.07;
  colour=vec4(mix(skin,c,open)*whole,whole);
}`;

/** The rows of words an iris is made of. */
function words(glass: Glass): Picture {
  const context = canvas2d(2048, 512);
  context.font = `900 118px ${FACE}`;
  context.textBaseline = 'alphabetic';
  context.fillStyle = '#fff';
  ['NEXT', 'LOOK UP', 'NO HANDS', 'BACK'].forEach((text, i) => {
    const one = context.measureText(`${text}   `).width;
    const copies = Math.round(2048 / one);
    for (let j = 0; j < copies; j++) {
      context.save();
      context.translate((j * 2048) / copies, i * 128 + 104);
      context.scale(2048 / copies / one, 1);
      context.fillText(text, 0, 0);
      context.restore();
    }
  });
  const picture = new Picture(glass, 2048, 512);
  picture.put(context.canvas);
  picture.finish();
  return picture;
}

/** Draws any number of eyes at once. */
export class Eyes {
  private readonly brush: Brush;
  private readonly words: Picture;
  private readonly data = new Float32Array(FLOATS * 400);

  constructor(glass: Glass) {
    this.brush = new Brush(
      glass,
      VERTEX,
      FRAGMENT,
      { points: quad(), attributes: [{ name: 'at', size: 2 }] },
      ['iBox', 'iPose', 'iSkin', 'iIris'].map((name) => ({ name, size: 4 })),
    );
    this.words = words(glass);
  }

  /** `words` is how much of an iris is text, `shine` how bright the reflections are, `iris` its size. */
  draw(eyes: readonly EyePose[], time: number, { words = 1, shine = 1, iris = 1 } = {}): void {
    eyes.forEach((eye, i) => {
      this.data.set(
        [
          eye.x,
          eye.y,
          eye.rx,
          eye.ry,
          eye.gx,
          eye.gy,
          eye.lid,
          eye.pupil,
          ...eye.skin,
          eye.ring,
          ...eye.iris,
          words,
        ],
        i * FLOATS,
      );
    });
    this.brush.use({ uTime: time, uShine: shine, uIris: IRIS * iris });
    this.words.bind();
    this.brush.draw(this.data, eyes.length);
  }
}

/** Where the pupil of an eye is on the screen, and its radius. */
export function pupilOf(eye: EyePose): { x: number; y: number; radius: number } {
  const ball = Math.max(eye.rx, eye.ry) * (1 - eye.ring) * BALL;
  const yaw = eye.gx * TURN;
  const pitch = eye.gy * TURN;
  return {
    x: eye.x + Math.sin(yaw) * Math.cos(pitch) * ball,
    y: eye.y + Math.sin(pitch) * ball,
    radius: ball * Math.sin(Math.min(1.5, PUPIL * eye.pupil)),
  };
}
