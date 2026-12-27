import * as exact from './maths';

/** From here on every sine and power on this page is worked out alike in every browser, those of three.js too. This has to be the first thing the page loads, as some are worked out while the rest loads. */
Object.assign(Math, exact);
