import mesh from './face.json';
import { Brush, type Glass } from './gl';
import { chance, smooth } from './maths';

/**
 * The 468 points that face tracking looks for, as a mask. The mesh is the one inside the face model
 * that the extension uses.
 */

const loop = (text: string) => new Set(text.split(' ').map(Number));
/** The points around the openings. The mesh is closed there, so the triangles between them go. */
const MOUTH = loop('78 191 80 81 82 13 312 311 310 415 308 95 88 178 87 14 317 402 318 324');
const RIGHT = loop('33 246 161 160 159 158 157 173 133 155 154 153 145 144 163 7');
const LEFT = loop('263 466 388 387 386 385 384 398 362 382 381 380 374 373 390 249');
const LOWER_LIP = loop(
  '95 88 178 87 14 317 402 318 324 146 91 181 84 17 314 405 321 375 96 89 179 86 15 316 403 319 325 77 90 180 85 16 315 404 320 307',
);
const UPPER_LIP = loop(
  '191 80 81 82 13 312 311 310 415 185 40 39 37 0 267 269 270 409 183 42 41 38 12 268 271 272 407 184 74 73 72 11 302 303 304 408',
);

/** The middle of the mouth and of the left eye, in the units of the mesh. */
export const MOUTH_AT = { x: 0, y: -4.25, z: 4.4 };
export const EYE_AT = { x: 3.16, y: 2.64, z: 2.5 };

type Point = [number, number, number];
type Triangle = [number, number, number];

const point = (i: number) => mesh.points.slice(i * 3, i * 3 + 3) as Point;
const corners = ([a, b, c]: Triangle) => [point(a), point(b), point(c)] as const;

/** How far a point goes down with the jaw. */
function jaw(i: number): number {
  const [x, y] = point(i);
  if (UPPER_LIP.has(i)) return 0;
  if (LOWER_LIP.has(i)) return 1 - 0.55 * smooth(Math.min(1, Math.abs(x) / 2.6)) ** 2;
  if (MOUTH.has(i) || y > -3.4) return y > -3.4 ? 0 : 0.42;
  const below = Math.min(1, (-3.4 - y) / 1.8);
  return smooth(below) * (1 - 0.45 * Math.min(1, Math.abs(x) / 6));
}

const triangles: Triangle[] = [];
for (let i = 0; i < mesh.triangles.length; i += 3) {
  const three = mesh.triangles.slice(i, i + 3) as Triangle;
  if (![MOUTH, RIGHT, LEFT].some((hole) => three.every((corner) => hole.has(corner))))
    triangles.push(three);
}

/** Random spots on the mask, spread evenly. */
export function surface(count: number): Point[] {
  const sizes = triangles.map((three) => {
    const [a, b, c] = corners(three);
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
  });
  const total = sizes.reduce((sum, size) => sum + size, 0);
  let passed = 0;
  let i = 0;
  return Array.from({ length: count }, (_, n) => {
    while (i < sizes.length - 1 && passed + sizes[i]! < ((n + 0.5) / count) * total)
      passed += sizes[i++]!;
    const [a, b, c] = corners(triangles[i]!);
    let [u, v] = [chance(n * 1.7), chance(n * 2.3 + 9)];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const spot = (k: 0 | 1 | 2) => a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * v;
    return [spot(0), spot(1), spot(2)];
  });
}

export interface MaskPose {
  x: number;
  y: number;
  /** Pixels for each unit of the mesh. The face is about 16 by 18 units. */
  scale: number;
  yaw: number;
  /** Negative tips the head back. */
  pitch: number;
  roll: number;
  /** 0 is shut, 1 is wide open. */
  mouth: number;
  /** How far the eyes are open, 1 at rest. */
  eyes: number;
}

const VERTEX = `
in vec3 at, bary, middle; in vec2 extra;
uniform vec2 uView; uniform vec3 uAt, uTurn; uniform vec2 uOpen; uniform float uBreak;
out vec3 vAt, vBary; out float vKeep;
mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 shape(vec3 p,float jaw){
  p.y-=uOpen.x*jaw*3.2; p.z-=uOpen.x*jaw*1.1; p.x*=1.-uOpen.x*jaw*.12;
  for(float s=-1.;s<2.;s+=2.){
    vec2 q=p.xy-vec2(s*${EYE_AT.x},${EYE_AT.y});
    p.y+=q.y*(uOpen.y*2.1-1.)*exp(-dot(q*vec2(.55,1.),q*vec2(.55,1.))*.75);
  }
  return p;
}
void main(){
  vec3 p=shape(at,extra.x);
  // Each triangle can fly off on its own.
  float t=clamp(uBreak*1.6-extra.y*.6,0.,1.); vKeep=1.-t;
  vec3 m=shape(middle,extra.x);
  p=m+(p-m)*(1.-t);
  p.xy=spin(uTurn.z)*p.xy; p.yz=spin(uTurn.y)*p.yz; p.zx=spin(uTurn.x)*p.zx;
  p+=vec3((extra.y-.5)*30.,sin(extra.y*91.)*14.+t*9.,12.*t)*t*t;
  vAt=p; vBary=bary;
  float w=1.-p.z/46.;
  vec2 s=(uAt.xy+vec2(p.x,-p.y)*uAt.z/w)/uView*2.-1.;
  gl_Position=vec4(vec2(s.x,-s.y)*w,-p.z/60.*w,w);
}`;

const FRAGMENT = `
in vec3 vAt, vBary; in float vKeep;
uniform float uWire, uCut, uScale; uniform vec2 uView; uniform vec3 uLight; out vec4 colour;
void main(){
  if(uView.y-gl_FragCoord.y/uScale<uCut)discard;
  vec3 n=normalize(cross(dFdx(vAt),dFdy(vAt)));
  bool back=n.z<0.; if(back)n=-n;
  float key=max(0.,dot(n,normalize(uLight)));
  float fill=max(0.,dot(n,normalize(vec3(.9,-.2,.35))));
  vec3 h=normalize(normalize(uLight)+vec3(0,0,1));
  float gloss=pow(max(0.,dot(n,h)),26.);
  vec3 c=mix(vec3(.13,.12,.12),vec3(.93,.915,.905),pow(key,.85));
  c+=vec3(.88,.024,0)*pow(fill,2.2)*(1.-key)*1.1;
  c+=gloss*.55;
  if(back)c=vec3(.09,.075,.075);
  vec3 d=fwidth(vBary), l=smoothstep(d*.4,d*1.5,vBary);
  float line=1.-min(l.x,min(l.y,l.z));
  c=mix(c,vec3(.88,.024,0),line*uWire);
  colour=vec4(c,1);
}`;

export class Mask {
  private readonly brush: Brush;

  constructor(private readonly glass: Glass) {
    const points: number[] = [];
    triangles.forEach((three, i) => {
      const [a, b, c] = corners(three);
      const middle = ([0, 1, 2] as const).map((k) => (a[k] + b[k] + c[k]) / 3);
      three.forEach((corner, k) => {
        points.push(...point(corner), +(k === 0), +(k === 1), +(k === 2));
        points.push(...middle, jaw(corner), chance(i));
      });
    });
    this.brush = new Brush(glass, VERTEX, FRAGMENT, {
      points: new Float32Array(points),
      attributes: [
        { name: 'at', size: 3 },
        { name: 'bary', size: 3 },
        { name: 'middle', size: 3 },
        { name: 'extra', size: 2 },
      ],
    });
  }

  /**
   * `wire` shows the lines between the points, `broken` lets the triangles fly off, and nothing is
   * drawn above `cut`.
   */
  draw(pose: MaskPose, { wire = 0, broken = 0, cut = -1 } = {}): void {
    const { gl } = this.glass;
    this.brush.use({
      uAt: [pose.x, pose.y, pose.scale],
      uTurn: [pose.yaw, pose.pitch, pose.roll],
      uOpen: [pose.mouth, pose.eyes],
      uWire: wire,
      uBreak: broken,
      uCut: cut,
      uLight: [-0.45, 0.65, 0.75],
    });
    gl.enable(gl.DEPTH_TEST);
    this.brush.draw();
    gl.disable(gl.DEPTH_TEST);
  }
}

/** Where a point of the mask ends up on the screen, and how large things are there. */
export function project(pose: MaskPose, at: { x: number; y: number; z: number }) {
  const spin = (a: number, b: number, angle: number) =>
    [a * Math.cos(angle) - b * Math.sin(angle), a * Math.sin(angle) + b * Math.cos(angle)] as const;
  let { x, y, z } = at;
  [x, y] = spin(x, y, pose.roll);
  [y, z] = spin(y, z, pose.pitch);
  [z, x] = spin(z, x, pose.yaw);
  const scale = pose.scale / (1 - z / 46);
  return { x: pose.x + x * scale, y: pose.y - y * scale, scale };
}
