// how high the street lies, every half metre: rays straight down onto the finished town. node bake.cjs <game folder> <out.json>   (needs the test kit yk.cjs: set YK to its path)
const fs = require('fs'), run = async (p, file) => { const N = 880, out = [];
  for (let by = 0; by < 44; by++) { out.push(...await p.evaluate(([by, N]) => { const a = __app, G = a.city.ground, P = a.player, T = a.city.tiles, R = []; const cx = 115.86, cz = -162.1, V = a.camera.position.constructor, o = new V(), d = new V(0, -1, 0), n = new V();
    const xz = (u, v) => { u += cx; v += cz; return [u * .8181497 - v * .5750053, u * .5750053 + v * .8181497]; };
    for (let bx = 0; bx < 44; bx++) { const [mx, mz] = xz(bx * 10 + 5 - 220, by * 10 + 5 - 220), h0 = G.height(mx, mz) ?? 0; T.nearAt = null; T.update(o.set(mx, h0, mz));
      for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) { const X = bx * 20 + i, Y = by * 20 + j, [x, z] = xz((X + .5) / 2 - 220, (Y + .5) / 2 - 220), h = G.height(x, z), C = []; if (h === null) { R.push([Y * N + X]); continue; }
        P.ray.set(o.set(x, h + 1.3, z), d); P.ray.far = 1.7; P.hits.length = 0; P.ray.intersectObjects(T.near, false, P.hits); for (const q of P.hits) if (q.face && Math.abs(n.copy(q.face.normal).transformDirection(q.object.matrixWorld).y) > .85) C.push(Math.round(q.point.y * 100)); R.push([Y * N + X, Math.round(h * 100), ...C]); } }
    return R; }, [by, N])); if (by % 4 === 3) console.log('row', by + 1, 'of 44'); }
  fs.writeFileSync(file, JSON.stringify(out)); };
module.exports = run; if (require.main === module) (async () => { const { open, sleep } = require(process.env.YK || '../yk.cjs'), s = await open({ dir: process.argv[2], mode: 'phone', w: 320, h: 180 }); await sleep(12000); await s.page.evaluate(() => { window.requestAnimationFrame = () => 0; }); /* nothing is drawn meanwhile */ await run(s.page, process.argv[3]); console.log(s.errors.filter(e => !/404|offline|b3dm/.test(e)).slice(0, 5)); await s.close(); })();
