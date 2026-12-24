// He is draped in the poses he moves through, which are Xiao Pang's until his own moves are made.
import { BASE_DRAPE, JACKET_DRAPES, TROUSER_DRAPES, during } from '../../xiao-pang/motion/drape-poses';

export { BASE_DRAPE };

/** A shirt hangs looser over his thighs than a jacket does, so it has to have been draped over them on his way down as well. */
export const TOP_DRAPES = {
  ...JACKET_DRAPES,
  comingDown: [during({ legs: 'leap', legsTime: 0.6 })],
};

export const LEG_DRAPES = TROUSER_DRAPES;
