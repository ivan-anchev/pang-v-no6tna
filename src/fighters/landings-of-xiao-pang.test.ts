// @module-tag slow
import { describe } from 'vitest';
import { everyBlowOf } from './landings';
import { MEN } from './matches';

describe('what Xiao Pang lands with, in the pictures of a match', () => everyBlowOf(MEN['Xiao Pang']));
