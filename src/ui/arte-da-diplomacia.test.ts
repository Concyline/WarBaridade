import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { VILAO_IDS } from "../core/viloes";
import { BOTOES, CHEFES, humorDoChefe, LUGARES, VILAS, type Humor } from "./ArteDaDiplomacia";

const HUMORES: readonly Humor[] = ["contente", "serio", "fala", "bravo"];
const arquivo = (url: string) => `img/diplomacia/${url.split("/").at(-1)}`;
const doCss = [...readFileSync("src/ui/diplomacia.css", "utf8").matchAll(/img\/diplomacia\/([\w-]+\.webp)/g)].map((m) => `img/diplomacia/${m[1]}`);
const todas = [
  ...VILAO_IDS.flatMap((v) => [...HUMORES.map((h) => CHEFES[v][h]), LUGARES[v], VILAS[v]]), ...Object.values(BOTOES),
].map(arquivo);

describe("artes da diplomacia", () => {
  test("todo chefe tem os quatro humores, o lugar e a vila, e todo arquivo existe", () => {
    for (const f of [...todas, ...doCss]) expect([f, existsSync(f)]).toEqual([f, true]);
    expect(new Set(todas).size).toBe(4 * 6 + 7);
    for (const v of VILAO_IDS) for (const h of HUMORES) expect(CHEFES[v][h]).toEndWith(`/${v}-${h}.webp`);
  });
  test("a pasta não tem arte sobrando e nenhuma pesa demais", () => {
    expect(readdirSync("img/diplomacia").map((f) => `img/diplomacia/${f}`).sort()).toEqual([...new Set([...todas, ...doCss])].sort());
    for (const f of todas) expect([f, statSync(f).size < 200_000]).toEqual([f, true]);
  });
  test("a cara do chefe segue a relação, e proposta na mesa vem primeiro", () => {
    expect((["alianca", "amizade", "neutro", "hostil", "guerra"] as const).map((r) => humorDoChefe(r, false))).toEqual(["contente", "contente", "serio", "serio", "bravo"]);
    expect(humorDoChefe("guerra", true)).toBe("fala");
  });
});
