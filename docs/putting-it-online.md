# Putting it online

It needs a Cloudflare account. Once that is connected to this repository, every merge to `main` puts the game online by itself. Cloudflare takes the heads and the baked clothes, which aren't in the repository, from the game that is already online. If anything is wrong the build stops, and the old game stays.

The key at the end of the link, `/?k=…`, is what keeps strangers out: without it everything answers "Not found". Never write the link in this repository, a pull request, a comment or a commit message.

## Once

1. In Cloudflare, under **Workers & Pages**, select **Change** next to **Your subdomain** and enter a name that says nothing about anybody.
2. On the Mac that has [both heads](heads.md) and the [baked clothes](workshop.md#baking-the-clothes), put it online from an up-to-date `main`:
   ```sh
   git switch main && git pull && pnpm install
   pnpm wrangler login
   pnpm put-online
   ```
   It makes the key and prints the whole link to send. If it says that `tooling/private-files.json` has changed, commit that file and merge it into `main` first.
3. In Cloudflare, open the Worker `on-the-square`, then **Settings** > **Builds** > **Connect**. Give the GitHub app **Only select repositories**, and select this one.
4. Enter the values below, and leave every other field as it is.
5. Before you push anything, under **Settings** > **Build** > **Branch control**, uncheck **Enable Preview Builds**. Only `main` is built then, and Cloudflare writes no preview address on pull requests.
6. Merge something into `main`, and watch the build under **Deployments** > **View build history**.

| Field | Value |
|---|---|
| Git repository | `ivan-anchev/pang-v-no6tna` |
| Git branch | `main` |
| Build command | `pnpm build-online` |
| Deploy command | `npx wrangler deploy` |
| Build variable, name | `GAME_ADDRESS` |
| Build variable, value | the whole link from step 2, from `https://` to the end of the key |
| Build variable, type | Secret, so that no log shows it |
| Enable Preview Builds | unchecked |

## When a head or the clothes change

Cloudflare can't make either, so this goes up from the Mac:

1. `pnpm bake`, if the code asks for new clothes.
2. `pnpm put-online`. It puts the game online and writes `tooling/private-files.json` anew.
3. Commit that file with the change, and merge it into `main`.

Merged the other way round, the build stops and says which file is missing. Do the three steps, then retry it.

## The key

It stays the same from then on. It is kept in `online-key.local`, which git ignores: copy that file along if you put the game online from another folder.

If the link got out, run `pnpm change-link` from an up-to-date `main`. It puts the game online with a new key, and the old link opens nothing. Send the new link, and enter it as `GAME_ADDRESS` in Cloudflare.

## What the build does

`pnpm build-online` fetches the private files and compares each with its SHA-256 in `tooling/private-files.json`. Then it checks the types, builds, runs the tests, and lays out `dist-online/`. The deploy command puts that online.

It leaves out the tests in files marked `@module-tag slow`, because Cloudflare stops a build after 20 minutes and all of them take half an hour there. Run `pnpm test` before you merge.

## What goes up

`tooling/lay-out-online.ts` copies the built page to `dist-online/`, both heads included, and prints every file with its size. It stops at:

- any kind of file it doesn't know, or one over 25 MiB
- source maps, and notes a camera left in a picture
- paths or the user name of the computer it was built on
- a missing head

Search engines are asked to stay away. `pnpm wrangler delete` takes it all down.

## What it costs

Nothing, on Cloudflare's free plan. A day's share, until midnight UTC, is:

- **100,000 requests.** A first visit takes about 300, and coming back one or two, so about 330 new visitors. After that nobody gets in.
- **About 16,000 seconds of online matches.** After that, only the computer can be played.
