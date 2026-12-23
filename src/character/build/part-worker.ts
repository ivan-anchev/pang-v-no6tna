import { PART_BUILDERS, type PartName } from './parts';

self.onmessage = ({ data }: MessageEvent<PartName>) => {
  self.postMessage(PART_BUILDERS[data]());
};
