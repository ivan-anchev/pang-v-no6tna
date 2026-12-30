# Online

## What a player sees

- He picks a man, and waits for somebody who picks the other one. There are no accounts, rooms or names.
- Meanwhile he can fight the computer.
- If the other man leaves, or nothing is heard of him for 8 seconds, whoever is left wins.

## How it works

Both pages play the whole match. All they send each other is what their player wants, 60 times a second.

1. Before the match, the pages measure how long a message takes there and back.
2. Each page holds its own player's orders back by 3 to 8 sixtieths of a second, so that the other's have arrived by then.
3. A sixtieth is played once both men's orders for it are there. If they are late, both pages wait.

Nothing is guessed, so nothing ever has to be taken back. The price is that small, steady delay.

`src/online/bout.ts` does this. `src/online/round-trip.ts` picks the delay.

## It has to come out the same

Browsers disagree on the last digit of a sine or a power. Within four seconds that was enough for two of them to play different matches. So:

- `src/exact` replaces those functions of `Math` with ones that only add and multiply.
- `tooling/exact-powers.ts` sends `**` through them too. It refuses `**=`, so write that out.
- The pages compare a checksum once a second. If they ever differ, the match ends with a message.

When you change the rules or a move, never let the match depend on:

- how many pictures are drawn a second
- anything that is only shown, such as cloth
- `Math.random`

`pnpm test:online` checks it: 312 matches between pretend pages over bad lines, in about half an hour on 4 cores.

## The server

`worker/` is one Cloudflare Worker with one Durable Object, set up in `wrangler.jsonc`.

- It pairs whoever waits, passes messages on, and keeps nothing.
- It hangs up on anybody who sends too much.
- A page from an older build is told to load again.

## Try it here

```sh
pnpm online     # http://localhost:8787
```

Open it in two windows and pick a different man in each. It works without the heads.

## Put it online

It needs a Cloudflare account, the [baked clothes](workshop.md#baking-the-clothes) and [both heads](heads.md).

1. Run `pnpm wrangler login`, and allow it in the browser that opens.
2. Run `pnpm put-online`. The first time, it asks for a name for your `workers.dev` address. Take one that says nothing about anybody.
3. It prints the address. Send that to whoever is to play.

After a change, run `pnpm put-online` again. `pnpm wrangler delete` takes it all down.

### What goes up

`tooling/lay-out-online.ts` copies the built page to `dist-online/` and prints every file with its size. It stops at:

- any kind of file it doesn't know, or one over 25 MiB
- source maps, and notes a camera left in a picture
- paths or the user name of the computer it was built on
- a missing head

The heads go up with it. Search engines are asked to stay away.

### What it costs

Cloudflare's free plan covers about 16,000 seconds of online matches a day. After that, only the computer can be played until midnight UTC.
