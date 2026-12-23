import { Timer, Vector2, Vector3 } from 'three';
import { ACTIONS, createXiaoPang, hairViewport, type Fighter } from './character';
import { StageCamera, VIEWS, type View } from './stage/cameras';
import { createHud, type Hud } from './stage/hud';
import { createRenderer, createStage } from './stage/stage';

const MAX_PIXEL_RATIO = 2;
/** Longest step the animation takes after a stall, so a hidden tab never skips through a punch. */
const LONGEST_FRAME = 0.1;

async function start(): Promise<void> {
  const renderer = createRenderer();
  document.body.prepend(renderer.domElement);
  const stage = createStage(renderer);
  const view = new StageCamera(renderer.domElement);
  const hud = createHud();

  const fitToWindow = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(innerWidth, innerHeight);
    renderer.getDrawingBufferSize(hairViewport.value as Vector2);
    view.resize(innerWidth, innerHeight, hud.coveredHeight());
  };
  fitToWindow();
  addEventListener('resize', fitToWindow);

  const fighter = await createXiaoPang(hud.showProgress);
  // He faces along the stage, so his way forward is the camera's right.
  fighter.object.rotation.y = Math.PI / 2;
  stage.add(fighter.object);
  await renderer.compileAsync(stage, view.camera);

  if (!fighter.hasHead) hud.explainMissingHead();
  connectControls(hud, fighter, view);
  let still = applyAddress(fighter, view, hud);
  addEventListener('hashchange', () => (still = applyAddress(fighter, view, hud)));
  const timer = new Timer();
  timer.connect(document);
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const elapsed = Math.min(timer.getDelta(), LONGEST_FRAME);
    if (!still) fighter.update(elapsed);
    view.follow(fighter.place, elapsed);
    hud.showAction(fighter.action);
    view.update();
    renderer.render(stage, view.camera);
  });
  hud.ready();
}

function connectControls(hud: Hud, fighter: Fighter, view: StageCamera): void {
  hud.onView((name) => {
    view.show(name);
    hud.showView(name);
  });
  hud.onPress((press) => fighter.press(press));
  hud.onHold((held) => fighter.steer(held));
  hud.onSunglasses(() => wearSunglasses(hud, fighter, !fighter.wearsSunglasses));
}

function wearSunglasses(hud: Hud, fighter: Fighter, worn: boolean): void {
  fighter.wearsSunglasses = worn;
  hud.showSunglasses(worn);
}

/**
 * `#view=face` opens on another camera, and `#still=heavy:0.52` holds one moment of an action.
 * `#from=1,1.6,1&at=0,1.6,0` puts the camera anywhere else, and `#sunglasses=off` takes them off. Returns whether the figure is held still.
 */
function applyAddress(fighter: Fighter, view: StageCamera, hud: Hud): boolean {
  const query = new URLSearchParams(location.hash.slice(1));
  const requested = VIEWS.find((name) => name === query.get('view')) ?? ('side' satisfies View);
  view.show(requested);
  hud.showView(requested);
  const [from, at] = [query.get('from'), query.get('at')];
  if (from && at) view.look(parsePoint(from), parsePoint(at));

  wearSunglasses(hud, fighter, query.get('sunglasses') !== 'off');

  const [name, time] = (query.get('still') ?? '').split(':');
  const action = ACTIONS.find((known) => known === name);
  if (!action) return false;
  fighter.seek(action, Number(time ?? 0));
  return true;
}

function parsePoint(text: string): Vector3 {
  const [x = 0, y = 0, z = 0] = text.split(',').map(Number);
  return new Vector3(x, y, z);
}

void start();
