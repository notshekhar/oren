/** `bun scripts/capture/readme.ts <out.webp> [frame…]`: the film `bun run capture film-app` took, as one picture that moves. GitHub plays no video that lies in a repository. The frames named are left out, and the one before each stays longer. */
import { join } from "node:path";
import { $ } from "bun";

const [out, ...leftOut] = process.argv.slice(2);
if (!out) throw new Error("Say where to write it: bun scripts/capture/readme.ts <out.webp>");
const FOLDER = "/private/tmp/oren-shots/film-app/film";
/** Of 100. */
const QUALITY = 78;
/** The end stays, to be read before it begins again. */
const LAST_MS = 3_000;

const film = (await Bun.file(join(FOLDER, "film.json")).json()) as { shots: number[] };
const shots = film.shots.map((at, index) => ({ at, index })).filter(({ index }) => !leftOut.includes(String(index)));
const lengthOf = (place: number): number => (place + 1 < shots.length ? shots[place + 1]!.at - shots[place]!.at : LAST_MS);
const frames = shots.flatMap(({ index }, place) => ["-d", String(lengthOf(place)), "-lossy", "-q", String(QUALITY), "-m", "4", join(FOLDER, `${String(index).padStart(3, "0")}.webp`)]);
await $`img2webp -loop 0 -kmin 30 -kmax 60 ${frames} -o ${out}`;
console.log(`${out}: ${Math.round((shots.at(-1)!.at + LAST_MS) / 1000)} s, ${(Bun.file(out).size / 1e6).toFixed(1)} MB`);
