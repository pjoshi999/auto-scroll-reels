import { createEyes, type EyesPose } from '@auto-scroll-reels/ui/eyes';
import { calm, createPicture } from './gl';

/** Two stone eyes at the edge of the water. Units are the width of one eye. */
const FRAGMENT = `
uniform vec2 uSize;uniform float uScale,uTime,uGaze,uShut;
vec4 eye(vec2 p,vec2 c,float R,float side){
  vec2 d=(p-c)/R;float r=length(d);float cover=smoothstep(1.,1.-1.6/(R*uScale),r);
  if(cover<=0.)return vec4(0.);
  vec3 n=vec3(d.x,-d.y,sqrt(max(0.,1.-r*r)));
  vec3 L=normalize(vec3(-.45,.75,.55)),V=vec3(0.,0.,1.);
  vec3 g=normalize(vec3(.30-side*.05,-uGaze*.62,1.));
  float a=acos(clamp(dot(n,g),-1.,1.));
  float light=.30+.78*max(0.,dot(n,L));
  vec3 ball=vec3(.93,.915,.905)*light;
  ball=mix(ball,vec3(.70,.10,.07),.55*pow(1.-n.z,2.2)*smoothstep(-.2,.8,n.x));
  vec3 u=n-g*dot(n,g);float turn=atan(u.y,u.x);
  float fibre=.75+.5*noise(vec2(turn*7.,a*5.));
  vec3 iris=mix(vec3(.30,.27,.265),vec3(.11,.10,.10),smoothstep(.48,.74,a))*fibre*(.6+.6*light);
  ball=mix(iris,ball,smoothstep(.735,.76,a));
  ball=mix(ball,vec3(.86,.06,.02)*(.5+.6*light),smoothstep(.030,.012,abs(a-.745)));
  ball=mix(vec3(.025),ball,smoothstep(.50,.525,a));
  ball+=vec3(.55,.05,.03)*smoothstep(.45,.0,length(n-normalize(vec3(.62,-.42,.66))))*.35;
  vec3 h=normalize(L+V);
  ball+=smoothstep(.978,.985,dot(n,normalize(vec3(-.02,.30,.95))))*.95;
  ball+=smoothstep(.996,.998,dot(n,normalize(vec3(.42,-.16,.9))))*.5;
  ball+=pow(max(0.,dot(n,h)),60.)*.25;
  // Lids of rough stone close over the ball
  float lat=atan(n.y,max(.001,n.z));
  float top=mix(.66-uGaze*.42,-.12,uShut),low=mix(-.92-uGaze*.18,-.14,uShut);
  vec2 s=vec2(n.x*2.6+side*7.,lat*2.2);
  float e=.02;float b=fbm(s*2.2);
  vec3 bump=normalize(n+.75*vec3(b-fbm(s*2.2+vec2(e*6.,0.)),b-fbm(s*2.2+vec2(0.,e*6.)),0.)*2.2);
  float rough=.6+.9*fbm(s*5.);
  vec3 stone=vec3(.165,.155,.155)*(.35+1.5*max(0.,dot(bump,L)))*rough;
  stone+=vec3(.95,.10,.05)*pow(max(0.,dot(bump,normalize(vec3(.85,-.25,.35)))),3.)*.95*rough;
  stone+=vec3(.8)*pow(max(0.,dot(bump,h)),22.)*.16;
  float open=smoothstep(0.,.02,top-lat)*smoothstep(0.,.02,lat-low);
  ball*=1.-.55*smoothstep(.30,0.,top-lat);
  stone+=vec3(.9,.86,.84)*smoothstep(.035,0.,abs(lat-top-.02))*.22;
  vec3 col=mix(stone,ball,open);
  col*=.45+.55*smoothstep(-1.02,-.55,-d.y);
  return vec4(col*cover,cover);
}
vec4 pair(vec2 p,float floor_){
  float R=uSize.x*.232;
  vec4 a=eye(p,vec2(uSize.x*.262,floor_-R*.95),R,0.);
  vec4 b=eye(p,vec2(uSize.x*.722,floor_-R*.95),R,1.);
  return a+b*(1.-a.a);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y*uScale-gl_FragCoord.y)/uScale;
  float F=uSize.y*.60;vec4 c;
  if(p.y<F)c=pair(p,F);
  else{
    float D=p.y-F,k=D/(uSize.y-F);
    float n=noise(vec2(p.x/70.,D/5.-uTime*.9))-.5,o=noise(vec2(p.x/22.,D/2.6+uTime*1.2))-.5;
    c=pair(vec2(p.x+(n*22.+o*9.)*(.2+k),F-D*1.05-(n+o)*9.*k),F)*vec4(.62,.55,.55,.9)*(1.-k*.92);
    c*=.85;
  }
  gl_FragColor=c;
}`;

export interface Orbs {
  set(pose: EyesPose): void;
  /** Stops the water under them. */
  hold(still: boolean): void;
}

/** The hero's eyes. Falls back to the drawn ones where WebGL is missing. */
export function createOrbs(slot: HTMLElement): Orbs {
  const picture = createPicture(FRAGMENT, true);
  if (!picture) {
    const drawn = createEyes('#8f8b8a');
    slot.append(drawn.element);
    return { set: drawn.set, hold() {} };
  }
  slot.append(picture.canvas);
  const goal: EyesPose = { gaze: 0, closed: 0 };
  const now: EyesPose = { gaze: 0, closed: 0 };
  let slow = false;
  let held = false;
  let visible = true;
  let waiting = 0;
  let last = 0;

  const paint = () => {
    picture.set('uGaze', now.gaze);
    picture.set('uShut', now.closed);
    picture.set('uTime', calm.matches ? 2 : performance.now() / 1000);
    picture.draw();
  };
  const size = () => {
    if (!slot.clientWidth) return;
    picture.resize(slot.clientWidth, slot.clientHeight, slow ? 1 : Math.min(2, devicePixelRatio));
    paint();
  };
  const still = () =>
    Math.abs(goal.gaze - now.gaze) < 0.004 && Math.abs(goal.closed - now.closed) < 0.004;
  const tick = (time: number) => {
    waiting = 0;
    // Resting eyes only need the water under them to move.
    if (time - last > (still() ? 40 : 15)) {
      const step = calm.matches ? 1 : 1 - Math.exp(-Math.min(60, time - last) / 55);
      last = time;
      now.gaze += (goal.gaze - now.gaze) * step;
      now.closed += (goal.closed - now.closed) * Math.min(1, step * 1.7);
      paint();
    }
    if (!still() || !(slow || held || calm.matches)) go();
  };
  const go = () => {
    if (!waiting && visible && !document.hidden) waiting = requestAnimationFrame(tick);
  };

  size();
  slow = Math.min(picture.measure(), picture.measure()) > 9;
  if (slow) size();
  new ResizeObserver(size).observe(slot);
  new IntersectionObserver(([entry]) => {
    visible = entry!.isIntersecting;
    if (visible) go();
  }).observe(slot);
  document.addEventListener('visibilitychange', go);
  go();

  return {
    set(pose) {
      goal.gaze = Math.max(-1, Math.min(1, pose.gaze));
      goal.closed = pose.closed;
      go();
    },
    hold(water) {
      held = water;
      go();
    },
  };
}
