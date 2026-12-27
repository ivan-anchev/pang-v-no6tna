/** How much has been asked for by now, and how much of that is here, in bytes. */
export const downloads = { wanted: 0, here: 0 };

/** What a file is taken to be as long as its server hasn't said how large it is, in bytes: about what those of the stage are. They may have to queue for that. */
const LIKELY = 1e6;

/** Fetches a file, and counts what comes of it on the way in. */
export async function download(address: string): Promise<Response> {
  downloads.wanted += LIKELY;
  const answer = await fetch(address).finally(() => (downloads.wanted -= LIKELY));
  const size = Number(answer.headers.get('Content-Length'));
  // Of a packed one it says how large it is packed, but it comes in unpacked.
  if (!answer.ok || !answer.body || !size || answer.headers.has('Content-Encoding')) return answer;
  downloads.wanted += size;
  return new Response(answer.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(piece, out) {
      downloads.here += piece.byteLength;
      out.enqueue(piece);
    },
  })), answer);
}

/** The same for one that has to be there. */
export async function downloadBytes(address: string): Promise<Uint8Array<ArrayBuffer>> {
  const answer = await download(address);
  if (!answer.ok) throw new Error(`${answer.status} from ${address}`);
  return new Uint8Array(await answer.arrayBuffer());
}
