# Putting it online

Once Cloudflare is connected to this repository, every merge to `main` puts the game online by itself. If anything is wrong the build stops, and the old game stays.

## Connect it, once

Everything happens in the [Cloudflare dashboard](https://dash.cloudflare.com/?to=/:account/workers-and-pages), with a free account. The files it needs have to be on `main` first.

1. Open **Workers & Pages** and select **Create application**.
2. Select **GitHub**, and sign in there if it asks. Under **Only select repositories**, pick this one.
3. Select the repository from the list.
4. Fill in the fields below, and leave the others as they are.
5. Select **Save and Deploy**. The first build takes about ten minutes, and then the page shows the game's address.
6. Open the Worker's **Settings** > **Build** > **Branch control** and uncheck **Enable Preview Builds**, so that only `main` is built.

| Field | Value |
|---|---|
| Name | `on-the-square`, as in `wrangler.jsonc` |
| Git branch | `main` |
| Build command | `pnpm build-online` |
| Deploy command | `npx wrangler deploy` |

It needs no variables. To see a build, open the Worker's **Deployments** > **View build history**.

The address is `on-the-square.<your subdomain>.workers.dev`. To change the middle part, select **Change** next to **Your subdomain** under **Workers & Pages**.

## What the build does

`pnpm build-online` checks the types, builds, runs the tests, and lays out `dist-online/`. The deploy command puts that online.

- **Slow tests are left out:** those in files marked `@module-tag slow`. Cloudflare stops a build after 20 minutes, and all of them take half an hour there. Run `pnpm test` before you merge.
- **Clothes aren't baked:** if the code makes others than those in `baked-clothes/`, the build stops. [Bake them](workshop.md#baking-the-clothes) and commit them.

## From your own computer

```sh
pnpm wrangler login   # once
pnpm put-online
```

This puts up what is in your folder, without the tests. The next merge to `main` replaces it.

## What goes up

`tooling/lay-out-online.ts` copies the built page to `dist-online/` and prints every file with its size. It stops at:

- any kind of file it doesn't know, or one over 25 MiB
- source maps, and notes a camera left in a picture
- paths or the user name of the computer it was built on
- a missing head

Search engines are asked to stay away. `pnpm wrangler delete` takes it all down.

## What it costs

Nothing. Cloudflare's free plan covers about 16,000 seconds of online matches a day. After that, only the computer can be played until midnight UTC.
