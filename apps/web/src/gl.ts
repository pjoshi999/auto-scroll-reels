const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

/** Value noise shared by both pictures. */
export const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .55*noise(p)+.3*noise(p*2.1+3.7)+.15*noise(p*4.3+9.1);}
`;

export interface Picture {
  readonly canvas: HTMLCanvasElement;
  /** Draws once and says how many milliseconds it really took. */
  measure(): number;
  draw(): void;
  resize(width: number, height: number, scale: number): void;
  set(name: string, ...values: number[]): void;
}

/** One fragment shader over the whole canvas, or null where WebGL is missing. */
export function createPicture(fragment: string, alpha: boolean): Picture | null {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha, antialias: false, powerPreference: 'low-power' });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, `precision highp float;${NOISE}${fragment}`],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0);
  const at = new Map<string, WebGLUniformLocation | null>();
  const draw = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  return {
    canvas,
    draw,
    measure() {
      const start = performance.now();
      draw();
      // Reading a pixel back waits for the drawing to finish.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      return performance.now() - start;
    },
    resize(width, height, scale) {
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      this.set('uSize', width, height);
      this.set('uScale', canvas.width / width);
    },
    set(name, ...values) {
      if (!at.has(name)) at.set(name, gl.getUniformLocation(program, name));
      const place = at.get(name) ?? null;
      if (values.length === 1) gl.uniform1f(place, values[0]!);
      else if (values.length === 2) gl.uniform2f(place, values[0]!, values[1]!);
      else gl.uniform3f(place, values[0]!, values[1]!, values[2]!);
    },
  };
}

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
