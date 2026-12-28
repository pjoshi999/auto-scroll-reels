import { calm, createPicture } from './gl';

/** A silver wall, a dark arch, red light and the water that reflects them. */
const FRAGMENT = `
uniform vec2 uSize;uniform float uScale,uTime,uFloor,uPanel;uniform vec3 uArch,uTint;
float threads(vec2 q){
  q+=.9*vec2(fbm(q*.8+uTime*.05),fbm(q*.8+8.-uTime*.04));
  float veil=smoothstep(.34,.78,fbm(q*1.3+uTime*.03));
  float a=1.-abs(2.*fbm(q*1.2)-1.),b=1.-abs(2.*fbm(q*2.1+5.+uTime*.05)-1.);
  return .42*veil+.55*pow(a,8.)*(.35+veil)+.6*pow(b,13.)*(.15+veil);
}
vec3 scene(vec2 p){
  float H=uFloor-uArch.z,up=uFloor-p.y;vec2 q=p/uSize;
  float lamp=smoothstep(1.05,0.,length(vec2((p.x-.2*uSize.x)/max(uSize.x,1000.)*.95,(q.y-.3)*.8)));
  vec3 c=mix(vec3(.53,.51,.51),vec3(.86,.855,.85),lamp);
  // The pale disc behind the arch
  vec2 m=vec2(uArch.y+.02*H,uFloor-.18*H);float d=length(p-m)-.46*H;
  float body=smoothstep(1.5,-1.5,d);
  vec3 moon=mix(vec3(.60,.50,.49),vec3(.90,.83,.81),smoothstep(-.1*H,.55*H,up+(p.x-m.x)*.35));
  c=mix(c,moon,body*.85);
  c+=vec3(.55,.08,.05)*exp(-abs(d)/(.05*H))*.35*smoothstep(.6*H,0.,up);
  // The red wall
  float in_=smoothstep(-1.,1.,p.x-uPanel);float t=(p.x-uPanel)/max(1.,uSize.x-uPanel);
  vec3 red=mix(vec3(.17,.035,.045),vec3(.40,.055,.065),smoothstep(0.,.5,t)*smoothstep(1.1,.5,t));
  red+=vec3(.34,.10,.10)*exp(-pow((t-.34)*4.2,2.))*smoothstep(1.05*H,.05*H,up)*.75;
  red*=mix(.72,1.1,smoothstep(1.1*H,.1*H,up));
  c=mix(c,red,in_);
  c*=1.-.28*exp(-max(0.,uPanel-p.x)/(.05*H))*(1.-in_);
  // Red light on the wall, right of the arch and along the water to the left
  vec2 k=p/H;
  float band=exp(-pow((up/H-.16-(p.x-uArch.y)/H*.75)*3.2,2.))*smoothstep(uArch.y-.1*H,uArch.y+.1*H,p.x);
  c=mix(c,c*vec3(1.,.52,.50),band*.5);
  // The folds run up to the right, like silk
  c+=vec3(.74,.24,.21)*band*(.02+.80*threads(vec2(dot(k,vec2(.80,-.60))*1.2,dot(k,vec2(.60,.80))*3.6)));
  float run=clamp((uArch.x-p.x)/(1.02*H),0.,1.),high=.40*H*pow(1.-run,1.7)+.012*H;
  float wedge=smoothstep(high,0.,up)*smoothstep(1.,.55,run)*step(p.x,uArch.x+2.);
  c=mix(c,c*vec3(1.,.55,.52),wedge*.7);
  c+=vec3(.80,.22,.19)*wedge*(.01+.95*threads(vec2(dot(k,vec2(.92,-.39))*1.3,dot(k,vec2(.39,.92))*5.2)+2.));
  // The arch
  float r=(uArch.y-uArch.x)*.5;vec2 a=vec2(p.x-(uArch.x+r),min(0.,p.y-(uArch.z+r)));
  float e=length(a)-r;
  c*=1.-.35*exp(-max(0.,e)/(.03*H));
  c=mix(c,mix(vec3(.10,.095,.095),uTint,.62),smoothstep(1.,-1.,e));
  c+=vec3(1.,.93,.9)*exp(-abs(e)/1.3)*.35;
  return c;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y*uScale-gl_FragCoord.y)/uScale;vec3 c;
  if(p.y<uFloor)c=scene(p);
  else{
    float D=p.y-uFloor,k=D/max(1.,uSize.y-uFloor);
    float s=6.+D*.10;
    float n=noise(vec2(p.x/190.,D/s*2.2-uTime*.55))-.5,o=noise(vec2(p.x/46.,D/s*4.4+uTime*.8))-.5;
    vec2 w=vec2(p.x+(n*34.+o*12.)*(.25+k),uFloor-D*1.25-(n*30.+o*10.)*(.15+k));
    c=scene(vec2(w.x,min(w.y,uFloor-1.)));
    c=mix(c,vec3(.115,.108,.108),.42+.38*k);
    c+=vec3(.75,.72,.71)*pow(max(0.,o+.5),7.)*.30*(1.-k);
    c*=.72+.28*smoothstep(0.,5.,D);
  }
  // Fine grain, so the soft light shows no bands
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;
  gl_FragColor=vec4(c,1.);
}`;

export interface Backdrop {
  /** The colour of the reel on screen, for its reflection. */
  tint(colour: string): void;
  /** Holds the picture still, so face tracking gets the whole computer. */
  hold(still: boolean): void;
}

export function createBackdrop(hero: HTMLElement, arch: HTMLElement): Backdrop {
  const picture = createPicture(FRAGMENT, false);
  if (!picture) return { tint() {}, hold() {} };
  picture.canvas.className = 'backdrop';
  // The plain wall in the styles takes over if the graphics card gives up.
  picture.canvas.addEventListener('webglcontextlost', () => picture.canvas.remove());
  hero.prepend(picture.canvas);

  let held = false;
  let slow = false;
  let visible = true;
  let waiting = 0;
  let last = 0;
  const goal = [0.7, 0.1, 0.06];
  const now = [...goal];

  const place = () => {
    const box = hero.getBoundingClientRect();
    const door = arch.getBoundingClientRect();
    if (!box.width || !door.width) return;
    // Soft light does not need every pixel.
    const scale = Math.min(devicePixelRatio, Math.sqrt(900_000 / (box.width * box.height)));
    picture.resize(box.width, box.height, scale);
    picture.set('uArch', door.left - box.left, door.right - box.left, door.top - box.top);
    picture.set('uFloor', door.bottom - box.top);
    // The wall starts left of the bar's button, or is a thin strip past the page's edge.
    const edge = hero.querySelector('.wrap')!.getBoundingClientRect().right - box.left;
    picture.set('uPanel', box.width > 1000 ? edge - 104 : edge + 10);
    paint();
  };
  const paint = () => {
    for (let i = 0; i < 3; i++)
      now[i]! += (goal[i]! - now[i]!) * (held || slow || calm.matches ? 1 : 0.12);
    picture.set('uTint', now[0]!, now[1]!, now[2]!);
    picture.set('uTime', calm.matches ? 4 : performance.now() / 1000);
    picture.draw();
  };
  const tick = (time: number) => {
    waiting = 0;
    if (time - last > 30) {
      last = time;
      paint();
    }
    go();
  };
  const go = () => {
    if (!waiting && !held && !slow && visible && !document.hidden && !calm.matches)
      waiting = requestAnimationFrame(tick);
  };

  place();
  slow = Math.min(picture.measure(), picture.measure()) > 14;
  new ResizeObserver(place).observe(hero);
  new IntersectionObserver(([entry]) => {
    visible = entry!.isIntersecting;
    go();
  }).observe(hero);
  document.addEventListener('visibilitychange', go);
  calm.addEventListener('change', () => {
    paint();
    go();
  });
  go();

  return {
    tint(colour) {
      const value = Number.parseInt(colour.slice(1), 16);
      goal.splice(0, 3, (value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
      if (!waiting) paint();
    },
    hold(still) {
      held = still;
      go();
    },
  };
}
