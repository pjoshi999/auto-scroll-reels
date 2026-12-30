/** Small helpers over WebGL2. Sizes are CSS pixels unless a name says otherwise. */

export const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;

export type Rgb = readonly [number, number, number];

const hex = (value: string): Rgb => [
  Number.parseInt(value.slice(1, 3), 16) / 255,
  Number.parseInt(value.slice(3, 5), 16) / 255,
  Number.parseInt(value.slice(5, 7), 16) / 255,
];

export const SILVER = hex('#d6d4d3');
export const COAL = hex('#1b1919');
export const INK = hex('#2a2a2a');
export const RED = hex('#e10600');

/** The one canvas everything is drawn on. */
export class Glass {
  /** Whether anything was drawn since the last clear. */
  used = false;
  width = 1;
  height = 1;
  /** Canvas pixels per CSS pixel. */
  scale = 1;
  private limit = 2;

  private constructor(
    readonly canvas: HTMLCanvasElement,
    readonly gl: WebGL2RenderingContext,
  ) {}

  /** Null where 3D graphics are missing, or so slow that the page is better without. */
  static create(): Glass | null {
    const canvas = document.createElement('canvas');
    canvas.className = 'glass';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: true,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: true,
    });
    return gl ? new Glass(canvas, gl) : null;
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.scale = Math.min(devicePixelRatio, this.limit, Math.sqrt(3.4e6 / (width * height)));
    this.canvas.width = Math.round(width * this.scale);
    this.canvas.height = Math.round(height * this.scale);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Fewer pixels for computers that can't keep up. Says whether it changed anything. */
  ease(): boolean {
    if (this.scale <= 0.7) return false;
    this.limit = this.scale * 0.75;
    this.resize(this.width, this.height);
    return true;
  }

  clear(): void {
    this.used = false;
    this.gl.clearColor(0, 0, 0, 0);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
  }

  /** Takes the canvas away while nothing is on it, which saves the computer a full screen. */
  done(): void {
    if (this.canvas.hidden === this.used) this.canvas.hidden = !this.used;
  }
}

export interface Attribute {
  name: string;
  size: number;
}

/** A shader pair, one shape, and as many copies of it as asked for. */
export class Brush {
  private readonly program: WebGLProgram;
  private readonly array: WebGLVertexArrayObject;
  private readonly copies: WebGLBuffer;
  private readonly places = new Map<string, WebGLUniformLocation | null>();
  private readonly stride: number;

  constructor(
    private readonly glass: Glass,
    vertex: string,
    fragment: string,
    private readonly shape: { points: Float32Array; attributes: Attribute[]; mode?: number },
    perCopy: Attribute[] = [],
  ) {
    const { gl } = glass;
    this.program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
    }
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS))
      throw new Error(
        gl
          .getAttachedShaders(this.program)
          ?.map((shader) => gl.getShaderInfoLog(shader))
          .join('\n') || 'The shader did not link.',
      );
    this.array = gl.createVertexArray();
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, shape.points, gl.STATIC_DRAW);
    this.link(shape.attributes, 0);
    this.copies = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.copies);
    this.stride = this.link(perCopy, 1);
    gl.bindVertexArray(null);
  }

  private link(attributes: Attribute[], divisor: number): number {
    const { gl } = this.glass;
    const stride = attributes.reduce((sum, { size }) => sum + size, 0);
    let offset = 0;
    for (const { name, size } of attributes) {
      const place = gl.getAttribLocation(this.program, name);
      if (place >= 0) {
        gl.enableVertexAttribArray(place);
        gl.vertexAttribPointer(place, size, gl.FLOAT, false, stride * 4, offset * 4);
        gl.vertexAttribDivisor(place, divisor);
      }
      offset += size;
    }
    return stride;
  }

  use(values: Record<string, number | readonly number[]>): void {
    const { gl } = this.glass;
    gl.useProgram(this.program);
    this.set('uView', [this.glass.width, this.glass.height]);
    this.set('uScale', this.glass.scale);
    for (const [name, value] of Object.entries(values)) this.set(name, value);
  }

  set(name: string, value: number | readonly number[]): void {
    const { gl } = this.glass;
    if (!this.places.has(name)) this.places.set(name, gl.getUniformLocation(this.program, name));
    const place = this.places.get(name) ?? null;
    if (typeof value === 'number') gl.uniform1f(place, value);
    else if (value.length === 2) gl.uniform2fv(place, value as number[]);
    else if (value.length === 3) gl.uniform3fv(place, value as number[]);
    else if (value.length === 9) gl.uniformMatrix3fv(place, false, value as number[]);
    else gl.uniform4fv(place, value as number[]);
  }

  /** Says which slot a second picture is in. The first one is in slot 0. */
  slot(name: string, slot: number): void {
    const { gl } = this.glass;
    gl.uniform1i(gl.getUniformLocation(this.program, name), slot);
  }

  /** Draws the shape once, or once per copy when copies are given. */
  draw(copies?: Float32Array, count = 0): void {
    const { gl } = this.glass;
    const mode = this.shape.mode ?? gl.TRIANGLES;
    const size = this.shape.attributes.reduce((sum, { size: n }) => sum + n, 0);
    const points = this.shape.points.length / size;
    this.glass.used = true;
    gl.bindVertexArray(this.array);
    gl.enable(gl.BLEND);
    // Every shader hands over colours already multiplied by their alpha.
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (copies) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.copies);
      gl.bufferData(gl.ARRAY_BUFFER, copies.subarray(0, count * this.stride), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(mode, 0, points, count);
    } else gl.drawArrays(mode, 0, points);
    gl.bindVertexArray(null);
  }
}

/** Two triangles, or a strip of them for shapes that bend. */
export function quad(rows = 1): Float32Array {
  const points: number[] = [];
  for (let i = 0; i < rows; i++) {
    const a = i / rows - 0.5;
    const b = (i + 1) / rows - 0.5;
    points.push(-0.5, a, 0.5, a, 0.5, b, -0.5, a, 0.5, b, -0.5, b);
  }
  return new Float32Array(points);
}

/** An empty texture that stays smooth when it is drawn small or seen from the side. */
export function texture(gl: WebGL2RenderingContext, target: number): WebGLTexture {
  const made = gl.createTexture();
  gl.bindTexture(target, made);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  if (sharp) gl.texParameterf(target, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return made;
}

/** A picture, or a stack of pictures of one size. */
export class Picture {
  private readonly texture: WebGLTexture;
  private readonly target: number;

  constructor(
    private readonly glass: Glass,
    width: number,
    height: number,
    layers = 0,
  ) {
    const { gl } = glass;
    this.target = layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
    this.texture = texture(gl, this.target);
    const levels = Math.floor(Math.log2(Math.max(width, height))) + 1;
    if (layers) gl.texStorage3D(this.target, levels, gl.RGBA8, width, height, layers);
    else gl.texStorage2D(this.target, levels, gl.RGBA8, width, height);
    if (layers) gl.texParameteri(this.target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  }

  put(source: HTMLCanvasElement, layer = 0): void {
    const { gl } = this.glass;
    gl.bindTexture(this.target, this.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const { width, height } = source;
    if (this.target === gl.TEXTURE_2D_ARRAY)
      gl.texSubImage3D(
        this.target,
        0,
        0,
        0,
        layer,
        width,
        height,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source,
      );
    else gl.texSubImage2D(this.target, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  /** Makes the smaller sizes, after the last put. */
  finish(): void {
    this.glass.gl.bindTexture(this.target, this.texture);
    this.glass.gl.generateMipmap(this.target);
  }

  bind(slot = 0): void {
    this.glass.gl.activeTexture(this.glass.gl.TEXTURE0 + slot);
    this.glass.gl.bindTexture(this.target, this.texture);
  }
}

export function canvas2d(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d')!;
}
