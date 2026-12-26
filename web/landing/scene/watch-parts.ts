// The programs and textures the pictures of the landing page are drawn with (plan 17, 20), and in which order they become ready: first the sea,
// which is small, then the lighthouse, which takes the graphics card seconds.
import { Layer, Program } from '../../scene/gl-parts.ts';
import { ApproachPainter } from './approach-painter.ts';
import { LAY_SHADER, WATCH_SHADER } from './watch-shader.ts';

const WATER_UNIT = 0;

export interface WatchParts {
  readonly gl: WebGLRenderingContext;
  readonly approach: ApproachPainter;
  readonly scene: Program;
  readonly lay: Program;
  readonly water: Layer;
}

export const watchParts = (gl: WebGLRenderingContext): WatchParts => ({
  gl,
  approach: new ApproachPainter(gl),
  scene: new Program(gl, WATCH_SHADER),
  lay: new Program(gl, LAY_SHADER),
  water: new Layer(gl, WATER_UNIT),
});

const isReady = (program: Program): Promise<void> =>
  new Promise((done, refused) => program.whenReady(done, () => refused(new Error('refused by the graphics driver'))));

/** A tab opened behind another one waits until somebody looks. */
const lookedAt = (): Promise<void> =>
  new Promise((done) => (document.hidden ? document.addEventListener('visibilitychange', () => done(), { once: true }) : done()));

/** `sea`: the sea can be drawn. `lighthouse`: everything can, never before the sea, and somebody is looking. `refused`: the lighthouse never will. */
export async function whenPartsReady(
  { approach, scene, lay }: WatchParts,
  tell: { readonly sea: () => void; readonly lighthouse: () => void; readonly refused: () => void },
): Promise<void> {
  // Without the sea there is less to see while waiting, nothing more
  const sea = approach.ready(isReady).then(tell.sea, () => {});
  try {
    await Promise.all([isReady(scene), isReady(lay)]);
  } catch {
    return tell.refused();
  }
  lay.reads('uWater', WATER_UNIT);
  await sea;
  await lookedAt();
  tell.lighthouse();
}
