import { nearness, partWay, type Capsule } from '../geometry/capsule';
import type { Vec3 } from '../geometry/sdf';
import { blend, distance, subtract } from '../geometry/vec';

/** A capsule on its way from one place to another. */
export interface Moving {
  was: Capsule;
  is: Capsule;
}

/** The moment one moving capsule reaches another. */
export interface Contact {
  /** How much of the way both had gone, from 0 to 1. */
  share: number;
  /** How far one was inside the other by then, in metres: next to nothing, unless they had been touching from the start. */
  deep: number;
  /** Where on the striking one, from 0 at its `from` to 1. */
  along: number;
}

/** Nearer than this is touching, in metres. */
const TOUCHING = 0.0005;
/** More looks than any two limbs need to find each other. */
const MOST_LOOKS = 64;

/**
 * When `striking` first touches `struck`, wherever that is on their way, so that nothing slips through between two looks.
 * It goes on by as much as the air between them surely allows, and looks again.
 */
export function firstContact(striking: Moving, struck: Moving): Contact | null {
  const closing = furthestMoved(striking) + furthestMoved(struck);
  let share = 0;
  for (let look = 0; look < MOST_LOOKS; look++) {
    const { apart, along } = nearness(partWay(striking.was, striking.is, share), partWay(struck.was, struck.is, share));
    if (apart <= TOUCHING) return { share, deep: -apart, along };
    if (apart > closing * (1 - share)) return null;
    share += apart / closing;
  }
  return null;
}

/** The way a place along it went. */
export function wayOf({ was, is }: Moving, along: number): Vec3 {
  return subtract(blend(is.from, is.to, along), blend(was.from, was.to, along));
}

const furthestMoved = ({ was, is }: Moving) => Math.max(distance(was.from, is.from), distance(was.to, is.to));
