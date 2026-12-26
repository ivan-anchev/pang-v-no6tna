"""Fetches the scans and models that the square is built from into a folder outside the repo. All of them are CC0."""
import concurrent.futures
import io
import json
import pathlib
import sys
import urllib.request
import zipfile

AGENT = {"User-Agent": "asset-fetch/1.0"}

# Scans from polyhaven.com, by name.
POLY_HAVEN_TEXTURES = [
    "granular_concrete", "rough_concrete", "concrete_wall_007", "concrete_wall_008", "concrete_wall_009", "grey_plaster", "plastered_wall",
    "asphalt_04", "concrete_pavement", "clay_roof_tiles_02", "bark_brown_02", "leafy_grass", "exterior_wall_cladding",
]
POLY_HAVEN_MODELS = ["grass_medium_01", "dandelion_01"]
# Scans from ambientcg.com, by name.
AMBIENT_CG = ["Granite002B", "Granite005B", "Travertine009", "LeafSet009"]
# The people's skin and hair and what they wear, from makehumancommunity.org. `SOURCES.md` says which of it is used and who made it.
WARDROBES = ["makehuman_system_assets/makehuman_system_assets_cc0.zip", "shirts02/shirts02_ccby.zip", "pants02/pants02_ccby.zip", "hats03/hats03_cc-by.zip"]
SIZE = "2k"
MAPS = {"Diffuse": "colour", "nor_gl": "normal", "Rough": "rough", "Displacement": "height", "AO": "ao"}


def get(url: str) -> bytes:
    return urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=120).read()


def keep(path: pathlib.Path, url: str) -> None:
    if path.exists():
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(get(url))


def poly_haven_texture(folder: pathlib.Path, name: str) -> None:
    files = json.loads(get(f"https://api.polyhaven.com/files/{name}"))
    for theirs, ours in MAPS.items():
        if theirs in files:
            keep(folder / name / f"{ours}.jpg", files[theirs][SIZE]["jpg"]["url"])


def poly_haven_model(folder: pathlib.Path, name: str) -> None:
    blend = json.loads(get(f"https://api.polyhaven.com/files/{name}"))["blend"][SIZE]["blend"]
    keep(folder / name / f"{name}.blend", blend["url"])
    for path, file in blend["include"].items():
        keep(folder / name / path, file["url"])


def ambient_cg(folder: pathlib.Path, name: str) -> None:
    into = folder / name
    if into.exists():
        return
    into.mkdir(parents=True)
    theirs = {"_Color.jpg": "colour", "_NormalGL.jpg": "normal", "_Roughness.jpg": "rough", "_Displacement.jpg": "height", "_Opacity.jpg": "opacity"}
    with zipfile.ZipFile(io.BytesIO(get(f"https://ambientcg.com/get?file={name}_2K-JPG.zip"))) as archive:
        for member in archive.namelist():
            for end, ours in theirs.items():
                if member.endswith(end):
                    (into / f"{ours}.jpg").write_bytes(archive.read(member))


def make_human(folder: pathlib.Path, name: str) -> None:
    keep(folder / pathlib.Path(name).name, f"https://files.makehumancommunity.org/asset_packs/{name}")


def main(folder: pathlib.Path) -> None:
    jobs = [(make_human, n) for n in WARDROBES] + [(poly_haven_texture, n) for n in POLY_HAVEN_TEXTURES] + [(poly_haven_model, n) for n in POLY_HAVEN_MODELS] + [(ambient_cg, n) for n in AMBIENT_CG]
    with concurrent.futures.ThreadPoolExecutor(8) as pool:
        waiting = {pool.submit(job, folder, name): name for job, name in jobs}
        for done in concurrent.futures.as_completed(waiting):
            done.result()
            print(waiting[done])


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]))
