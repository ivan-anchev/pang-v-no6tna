import { Timer, Vector3 } from 'three';
import { AT_REST, FLOOR_LIMIT, HANDS, LEGS, createXiaoPang, type Fighter, type Moment } from './character';
import { StageCamera, VIEWS, type View } from './stage/cameras';
import { createHud, explainNoPicture, type Hud } from './stage/hud';
import { Picture } from './stage/picture';
import { CannotDraw, createRenderer } from './stage/renderer';
import { createStage } from './stage/stage';

const MAX_PIXEL_RATIO = 2;
/** Longest step the animation takes after a stall, so a hidden tab never skips through a punch. */
const LONGEST_FRAME = 0.1;

async function start(): Promise<void> {
  const renderer = await createRenderer();
  document.body.prepend(renderer.domElement);
  const stage = createStage(renderer, FLOOR_LIMIT);
  const view = new StageCamera(renderer.domElement);
  const hud = createHud();
  const picture = new Picture(renderer, stage.scene, view.camera);

  const fitToWindow = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(innerWidth, innerHeight);
    picture.resize();
    view.resize(innerWidth, innerHeight, hud.coveredHeight());
  };
  fitToWindow();
  addEventListener('resize', fitToWindow);

  hud.showLoading('Dressing him…');
  const fighter = await createXiaoPang(renderer);
  // He faces along the stage, so his way forward is the camera's right.
  fighter.object.rotation.y = Math.PI / 2;
  stage.scene.add(fighter.object);

  if (!fighter.hasHead) hud.explainMissingHead();
  connectControls(hud, fighter, view);
  let still = applyAddress(fighter, view, hud, picture);
  addEventListener('hashchange', () => (still = applyAddress(fighter, view, hud, picture)));
  hud.showLoading('Setting up the light…');
  view.update();
  fighter.update(0);
  // With all his detail out, so the first look close up doesn't wait for its shaders.
  fighter.seenFrom(0);
  await picture.prepare(view.distance);
  const timer = new Timer();
  timer.connect(document);
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const elapsed = Math.min(timer.getDelta(), LONGEST_FRAME);
    if (!still) fighter.update(elapsed);
    view.follow(fighter.place, fighter.rise, elapsed);
    stage.follow(fighter.place);
    hud.showDoing(fighter.doing);
    view.update();
    fighter.seenFrom(view.distance);
    picture.take(view.distance);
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
 * `#view=face` opens on another camera, and `#still=crouch:0.4+heavy:0.33` holds him that far into each.
 * `#from=1,1.6,1&at=0,1.6,0` puts the camera anywhere else, `#sunglasses=off` takes them off, and `#bounce=off` stops surfaces lighting each other. Returns whether the figure is held still.
 */
function applyAddress(fighter: Fighter, view: StageCamera, hud: Hud, picture: Picture): boolean {
  const query = new URLSearchParams(location.hash.slice(1));
  const requested = VIEWS.find((name) => name === query.get('view')) ?? ('side' satisfies View);
  view.show(requested);
  hud.showView(requested);
  const [from, at] = [query.get('from'), query.get('at')];
  if (from && at) view.look(parsePoint(from), parsePoint(at));

  wearSunglasses(hud, fighter, query.get('sunglasses') !== 'off');
  picture.bounce = query.get('bounce') !== 'off';

  const still = query.get('still');
  if (still === null) return false;
  fighter.seek(parseMoment(still));
  return true;
}

/** Reads `legs:seconds`, `hands:seconds` or both, joined by a plus. */
function parseMoment(text: string): Moment {
  return text.split(/[+ ]/).reduce<Moment>((moment, part) => {
    const [name, time] = part.split(':');
    const legs = LEGS.find((known) => known === name);
    const hands = HANDS.find((known) => known === name);
    if (legs) return { ...moment, legs, legsTime: Number(time ?? 0) };
    return hands ? { ...moment, hands, handsTime: Number(time ?? 0) } : moment;
  }, AT_REST);
}

function parsePoint(text: string): Vector3 {
  const [x = 0, y = 0, z = 0] = text.split(',').map(Number);
  return new Vector3(x, y, z);
}

start().catch((error: unknown) => {
  explainNoPicture(error instanceof CannotDraw ? error.message : 'Something went wrong while he was getting ready. The browser console says what.');
  throw error;
});
