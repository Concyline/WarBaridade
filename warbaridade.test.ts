// Testes do CORE, da IA e da BATALHA do protótipo. Rode ao lado do HTML: bun test
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const html = readFileSync(join(import.meta.dir, "warbaridade.html"), "utf8");
const inicio = html.indexOf("const BALANCE = {");
const fim = html.indexOf("const svg = (vb"); // o RENDER começa aqui; antes disso é tudo puro
const nomes = "BALANCE,SPECIES_IDS,TERRITORIES,VIZINHOS,createInitialState,calcRates,advance,evoluir,podeEvoluir,treinar,setWorking,villageNameError,alvoStatus,aplicarBatalha,proporAlianca,presentear,trair,marcarAtaque,relacao,criarBatalha,passoBatalha,usarPoder,vivos,ferir,forca";
const g = new Function(html.slice(inicio, html.lastIndexOf("/*", fim)) + `;return {${nomes}}`)();
const novo = () => { const s = g.createInitialState(); s.tut = 9; return s; };
const luta = (meus: object, rivais: object, o = {}) => { const B = g.criarBatalha({ meus, rivais, rnd: () => 0.5, ...o }); for (const l of [0, 1]) for (const k in B.cd[l]) B.cd[l][k] = l ? 999 : 0; return B; };

test("tropa trabalhando aumenta a renda na hora", () => {
  const s = novo(), a = g.calcRates(s).patacas; g.setWorking(s, "galinha", 6);
  expect(g.calcRates(s).patacas).toBe(a + 12);
});
test("fome corta a produção da tropa pela metade", () => {
  const s = novo(); g.setWorking(s, "urso", 1); s.buildings.farm = 0; s.resources.comida = 0;
  const r = g.calcRates(s); expect(r.hunger).toBe(true); expect(r.patacas).toBe(2 + 3);
});
test("reserva come metade", () => {
  const s = novo(), a = g.calcRates(s).consumo; for (const i of g.SPECIES_IDS) s.troops[i].standbyMode = "reserve";
  expect(g.calcRates(s).consumo).toBeCloseTo(a / 2);
});
test("obra cobra, demora e sobe o nível; Centro do Chefe limita os outros", () => {
  const s = novo(); expect(g.evoluir(s, "farm")).toBeNull(); expect(s.buildings.farm).toBe(1);
  g.advance(s, 6); expect(s.buildings.farm).toBe(2);
  s.resources = { patacas: 1e5, madeira: 1e5, comida: 1e5 }; expect(g.podeEvoluir(s, "farm")).toContain("Centro do Chefe");
});
test("treino respeita camas e nível do Quartel", () => {
  const s = novo(); s.resources = { patacas: 1e5, madeira: 1e5, comida: 1e5 };
  expect(g.treinar(s, "urso")).toContain("Quartel"); expect(g.treinar(s, "galinha")).toBeNull();
  g.advance(s, 4); expect(s.troops.galinha.count).toBe(7);
  s.troops.galinha.count = 60; expect(g.treinar(s, "galinha")).toContain("camas");
});
test("nome da vila bloqueia palavrão, inclusive disfarçado", () => {
  expect(g.villageNameError("P0rra")).not.toBeNull(); expect(g.villageNameError("ab")).not.toBeNull();
  expect(g.villageNameError("Vila Disputa")).toBeNull();
});
test("só ataca vizinho; conquista dá saque, terra e sobreviventes", () => {
  const s = novo(); expect(g.alvoStatus(s, "rosnado")).toContain("Longe"); expect(g.alvoStatus(s, "penas")).toBeNull();
  const p = s.resources.patacas, rel = g.aplicarBatalha(s, { tipo: "ataque", terr: "penas", enviados: { galinha: 6 }, inimigos: { galinha: 5, ovelha: 3 } }, { win: true, caidosMeus: { galinha: 3 }, caidosDele: { galinha: 5 } });
  expect(s.terr.penas.dono).toBe("eu"); expect(s.resources.patacas).toBeGreaterThan(p);
  expect(rel.entraram).toEqual({ galinha: 2, ovelha: 3 }); expect(s.troops.galinha.count).toBe(6 - 1 + 2);
});
test("derrota é leve: perde poucos, dá vergonha e não mexe em prédio", () => {
  const s = novo(), b = { ...s.buildings };
  g.aplicarBatalha(s, { tipo: "ataque", terr: "penas", enviados: { galinha: 6 }, inimigos: { urso: 3 } }, { win: false, caidosMeus: { galinha: 5 }, caidosDele: {} });
  expect(s.troops.galinha.count).toBe(3); expect(s.vergonhaAte).toBe(s.clock + g.BALANCE.batalha.debuffMin); expect(s.buildings).toEqual(b);
});
test("personalidade muda a aliança; traição derruba reputação com todos e gera retaliação", () => {
  const s = novo(); s.ias.cafune.rep = s.ias.encrenca.rep = 40;
  expect(g.proporAlianca(s, "cafune").ok).toBe(true); expect(g.proporAlianca(s, "encrenca").ok).toBe(false);
  s.terr.penas.dono = "eu"; const r = s.ias.pataquinha.rep; g.trair(s, "cafune", () => 0.5);
  expect(s.ias.cafune.rep).toBe(-100); expect(s.ias.pataquinha.rep).toBeLessThan(r); expect(s.ataque.ia).toBe("cafune");
});
test("capital é segura: sem território conquistado ninguém ataca", () => {
  const s = novo(); expect(g.marcarAtaque(s, "encrenca", "agressivo", () => 0.5)).toBe(false); g.advance(s, 480); expect(s.ataque).toBeNull();
});
test("galinha: cacarejo atordoa quem está perto e atrai quem está longe", () => {
  const B = luta({ galinha: 1 }, { ovelha: 2 }); const [a, x, y] = B.un; x.u = a.u + 60; x.v = a.v; y.u = a.u + 200; y.v = a.v;
  g.usarPoder(B, 0, "galinha"); expect(x.atordoado).toBeGreaterThan(0); expect(y.alvo).toBe(a); expect(y.atrai).toBeGreaterThan(0);
});
test("ovelha: casulo bloqueia, devolve o atacante e deixa tosquiada", () => {
  const B = luta({ ovelha: 1 }, { javali: 1 }); const [o, j] = B.un; j.u = o.u + 40; j.v = o.v; const v = o.vida, u = j.u;
  g.usarPoder(B, 0, "ovelha"); g.ferir(B, j, o, 100); expect(o.vida).toBe(v); expect(j.u).toBeGreaterThan(u); expect(o.tosq).toBeGreaterThan(0);
});
test("coruja: voo revela escondidos", () => {
  const B = luta({ coruja: 1 }, { galinha: 5 }, { terreno: "floresta" }); expect(B.un.some((x: any) => x.oculto)).toBe(true);
  g.usarPoder(B, 0, "coruja"); expect(B.un.some((x: any) => x.oculto)).toBe(false);
});
test("javali: investida derruba a paliçada e termina tonto na parede", () => {
  const B = luta({ javali: 1 }, { urso: 1 }, { terreno: "forte" }); B.un[1].v = 40; g.usarPoder(B, 0, "javali");
  for (let i = 0; i < 90 && !B.un[0].tonto; i++) g.passoBatalha(B, 1 / 30); expect(B.cerca).toBe(0); expect(B.un[0].tonto).toBeGreaterThan(0);
});
test("lobo: terceiro uivo sai rouco", () => {
  const B = luta({ lobo: 1 }, { urso: 1 }), dur = []; for (let i = 0; i < 3; i++) { B.cd[0].lobo = 0; g.usarPoder(B, 0, "lobo"); dur.push(B.un[0].buff); }
  expect(dur[2]).toBeLessThan(dur[1]);
});
test("urso: mel distrai e o Abraço faz largar o pote", () => {
  const B = luta({ urso: 1 }, { galinha: 1 }); const b = B.un[0]; B.mel.push({ u: b.u + 5, v: b.v, resta: 14 }); g.passoBatalha(B, 1 / 30); expect(b.come).toBeGreaterThan(0);
  g.usarPoder(B, 0, "urso"); expect(b.come).toBe(0);
});
test("quanto mais forte, mais lento o golpe e maior a recarga", () => {
  const L = g.BALANCE.luta; expect(L.galinha.golpe).toBeLessThan(L.lobo.golpe); expect(L.lobo.golpe).toBeLessThan(L.urso.golpe); expect(L.galinha.recarga).toBeLessThan(L.urso.recarga);
});
test("toda batalha termina", () => {
  for (let i = 0; i < 6; i++) { const B = g.criarBatalha({ meus: { ovelha: 4, urso: 1 }, rivais: { ovelha: 5, urso: 1 } }); let n = 0; while (!B.fim && n++ < 4000) { g.passoBatalha(B, 1 / 30); B.ev = []; } expect(B.fim).not.toBeNull(); }
});
