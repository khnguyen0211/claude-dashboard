// Draws a picture that is still on its way (plan 20): the sea alone as soon as its small shader is ready, then the island coming into it.
import { Layer, Program, type Uniforms } from '../../scene/gl-parts.ts';
import type { Size } from '../../scene/shader-canvas.ts';
import { APPROACH_SHADER, SEA_SHADER } from './approach-shaders.ts';
import { placeInFrame, type WatchMoment } from './watch-uniforms.ts';

/** Texture units after those of the stage: its water and one picture at rest for each frame. */
const [SEA_UNIT, WHOLE_UNIT] = [6, 7];
const [LAMP, ROOF, SHORE] = [[0, 5.18, 0] as const, [0, 6.115, 0] as const, [0, 0, 2.1] as const];

export interface Coming {
  /** 0 = the sea alone, 1 = the whole picture in full light. */
  readonly come: number;
  /** It begins in the dark (the opening), not in its own light. */
  readonly dim: boolean;
}

export class ApproachPainter {
  readonly #sea: Program;
  readonly #lay: Program;
  readonly #seaOnly: Layer;
  readonly #whole: Layer;

  constructor(gl: WebGLRenderingContext) {
    this.#sea = new Program(gl, SEA_SHADER);
    this.#lay = new Program(gl, APPROACH_SHADER);
    this.#seaOnly = new Layer(gl, SEA_UNIT);
    this.#whole = new Layer(gl, WHOLE_UNIT);
  }

  /** `isReady`: how a program is waited for (watch-parts.ts). */
  async ready(isReady: (program: Program) => Promise<void>): Promise<void> {
    await Promise.all([isReady(this.#sea), isReady(this.#lay)]);
    this.#lay.reads('uSeaOnly', SEA_UNIT);
    this.#lay.reads('uWhole', WHOLE_UNIT);
  }

  /** Both pictures, kept on the graphics card; `island`: the shader with the island, once it is ready. */
  prepare(size: Size, uniforms: Uniforms, island: Program | null): void {
    this.#seaOnly.into(size, () => this.#sea.draw(uniforms));
    if (island) this.#whole.into(size, () => island.draw(uniforms));
  }

  /** Lays them on the canvas. */
  lay(size: Size, moment: WatchMoment, { come, dim }: Coming): void {
    const [[, roof], [, shore]] = [placeInFrame(moment, ROOF), placeInFrame(moment, SHORE)];
    this.#lay.draw({
      uRes: size,
      uCome: come,
      uDim: dim ? 1 : 0,
      uDay: moment.theme === 'dark' ? 0 : 1,
      uLampAt: placeInFrame(moment, LAMP),
      uTall: roof - shore,
    });
  }
}
