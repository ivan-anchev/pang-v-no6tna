# Putting it online

Every merge to `main` puts the game online by itself, once Cloudflare is connected to this repository. Cloudflare takes the heads and the baked clothes, which aren't in the repository, from the game that is already online. If anything is wrong the build stops, and the old game stays.

The key at the end of the link, `/?k=…`, is what keeps strangers out: without it everything answers "Not found". Never write the link in this repository, a pull request, a comment or a commit message.

## Once

1. In Cloudflare, under **Workers & Pages**, select **Change** next to **Your subdomain** and enter a name that says nothing about anybody.
2. On the Mac that has both heads and the clothes, put it online from an up-to-date `main`:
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

`pnpm online` runs the game on this computer only, at `http://localhost:8787/?k=here`.

## What the build does

`pnpm build-online` fetches the private files and compares each with its SHA-256 in `tooling/private-files.json`. Then it checks the types, builds, runs the tests, and lays out `dist-online/`. The deploy command puts that online.

It leaves out the tests in files marked `@module-tag slow`, because Cloudflare stops a build after 20 minutes and all of them take half an hour there. Run `pnpm test` before you merge.
