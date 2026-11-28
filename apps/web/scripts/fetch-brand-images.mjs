#!/usr/bin/env node
/**
 * Downloads the placeholder brand photography into public/images/.
 * Run from apps/web:   node scripts/fetch-brand-images.mjs
 *
 * Existing files are kept (so your own photos are never overwritten).
 * Pass --force to re-download. Photos: Pexels License (see public/images/CREDITS.md).
 */
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const images = {
    "hero-living-room.jpg": [8082227, 2000, 1400],
    "about-living-space.jpg": [8089172, 1400, 1000],
    "location-kusa.jpg": [30255159, 1600, 900],
    "detail-kitchen.jpg": [8146212, 1400, 1000],
    "arrival-garden.jpg": [29928529, 1400, 1000],
};

const force = process.argv.includes("--force");
const dir = path.join(process.cwd(), "public", "images");
await mkdir(dir, { recursive: true });

let failures = 0;
for (const [file, [id, w, h]] of Object.entries(images)) {
    const target = path.join(dir, file);
    if (!force && (await stat(target).catch(() => null))) {
        console.log(`skip  ${file} (exists)`);
        continue;
    }
    const url = `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${w}&h=${h}`;
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error("response is not a JPEG");
        await writeFile(target, bytes);
        console.log(`saved ${file} (${Math.round(bytes.length / 1024)} KB)`);
    } catch (error) {
        failures += 1;
        console.error(`fail  ${file}: ${error instanceof Error ? error.message : error}`);
    }
}

await writeFile(
    path.join(dir, "CREDITS.md"),
    `# Image credits

Placeholder photography from Pexels (Pexels License; attribution not required).
Replace any file with the owner's own photograph using the same file name.

| File | Photographer | Source |
|---|---|---|
| hero-living-room.jpg | Max Vakhtbovych | https://www.pexels.com/photo/8082227/ |
| about-living-space.jpg | Max Vakhtbovych | https://www.pexels.com/photo/8089172/ |
| location-kusa.jpg | Vince Pictures (Mau Narok, Kenya — illustrative, not Kusa) | https://www.pexels.com/photo/30255159/ |
| detail-kitchen.jpg | Max Vakhtbovych | https://www.pexels.com/photo/8146212/ |
| arrival-garden.jpg | Denniz Futalan | https://www.pexels.com/photo/29928529/ |

Listing and room photographs come from the backend, not from this folder.
`,
);
process.exit(failures ? 1 : 0);
