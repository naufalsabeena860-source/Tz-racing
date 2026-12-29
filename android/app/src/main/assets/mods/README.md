# Car mods (drop-in cars)

TZ Racing can load **extra cars** from this folder. A mod car appears in the dealership like a built-in car:
it has a price and stats, can be bought, painted and raced, and it always wears the **TZ RACING** number plate.

> Only use 3D models you made yourself or that are licensed for this use (your own Blender work, or CC0 / CC-BY models from
> sites such as Sketchfab, Kenney, Quaternius or Poly Pizza). The game does **not** ship any copyrighted car models, and it
> cannot download models for you.

## 1. Convert a model (`.glb`) into a mod

```bash
python3 tools/glb_to_mod.py my_car.glb --id mycar --name "My Car" --price 60000 --top 260 --length 4.6 \
        --stats 8,8,7,7 --drive rwd --cls "Sport Coupe"
```

This writes `mods/cars/mycar.js` **and adds it to `mods/manifest.js`** automatically. Options (run with `-h` for all):

| option | meaning |
|---|---|
| `--id` | short lowercase id (letters / digits / `_`) – required |
| `--name`, `--cls` | name and class shown in the dealership |
| `--price` | price in game cash |
| `--top` | top speed in km/h |
| `--stats a,b,c,d` | speed, acceleration, handling, braking (1–10) |
| `--drive rwd\|fwd\|awd` | drive-train |
| `--off 0-1` | off-road ability |
| `--length`, `--scale` | the model is scaled to this length in metres (or an explicit scale) |
| `--forward +z\|-z\|+x\|-x` | which way the model faces |
| `--paint "Mat1,Mat2"` | materials that take the paint colour chosen in the garage |

How the model is read: wheels are found by node / material name (`wheel`, `tyre`, `rim` …) and replaced by the game's own animated
wheels; materials named `paint/body`, `glass/window`, `headlight`, `taillight`, `chrome/trim`, `interior/seat` get the matching
look; everything else keeps its base colour. Textures and Draco/meshopt-compressed files are not supported
(export the `.glb` without compression).

## 2. The manifest

`mods/manifest.js` lists the files that are loaded at start-up:

```js
window.TZ_MOD_MANIFEST = [
  'cars/mycar.js',
];
```

A broken mod never stops the game – it is skipped and a warning is written to the browser console.

## 3. Android

`python3 tools/sync_android.py` copies the `mods/` folder into the APK together with the game, so run it (or let the GitHub
workflow run it) and rebuild the APK after adding cars.

## Try it

`python3 tools/make_test_glb.py` creates a small test `.glb`; convert it with the command above to check that the pipeline works.
