import big from '../reels/film.mp4';
import sheet from '../reels/film.webp';
import small from '../reels/film-small.mp4';
import { type Glass, texture } from './gl';

/** How the reels lie in the film: next to each other, this many in a row. */
export const COLUMNS = 10;

/** One film with every reel in it. A picture of its first moment stands in until it plays. */
export class Film {
  private readonly video = document.createElement('video');
  private readonly texture: WebGLTexture;
  private playing = false;
  /** Whether the film has moved on since it was last drawn. */
  private fresh = false;

  constructor(private readonly glass: Glass) {
    const { gl } = glass;
    this.texture = texture(gl, gl.TEXTURE_2D);
    // As dark as the place the reels are in, until the picture is there.
    const dark = new Uint8Array([27, 25, 25, 255]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, dark);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  /** Is done, and hands back the picture, as soon as there is something to see. */
  async load(): Promise<HTMLImageElement> {
    const picture = new Image();
    picture.src = sheet;
    await picture.decode();
    this.put(picture);
    return picture;
  }

  /** Plays the film only while somebody can see it. The first time, it is fetched too. */
  play(on: boolean): void {
    if (on === this.playing) return;
    this.playing = on;
    const { video } = this;
    if (!on) video.pause();
    // A phone that saves power refuses, and keeps the picture.
    else if (video.src || this.fetch()) video.play().catch(() => {});
  }

  bind(): void {
    const { gl } = this.glass;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    if (this.fresh) this.put(this.video);
    this.fresh = false;
  }

  /** Says no where the film would cost too much or could not be played. */
  private fetch(): boolean {
    const { video } = this;
    const { connection } = navigator as { connection?: { saveData?: boolean } };
    if (connection?.saveData || !video.canPlayType('video/mp4; codecs="avc1.640032"')) return false;
    Object.assign(video, { muted: true, loop: true, playsInline: true });
    video.src = matchMedia('(width < 900px)').matches ? small : big;
    const next = () => {
      this.fresh = true;
      video.requestVideoFrameCallback(next);
    };
    video.requestVideoFrameCallback(next);
    return true;
  }

  private put(source: TexImageSource): void {
    const { gl } = this.glass;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
}
