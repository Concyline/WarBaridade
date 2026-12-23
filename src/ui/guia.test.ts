import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ensureWorld } from "../core/ai";
import { BALANCE } from "../core/balance";
import { AJUDANTE_IDS, BUILDING_IDS, createInitialGameState, SPECIES_IDS } from "../core/game";
import { habilidadesDe } from "../core/habilidades";
import { HEROIS } from "../core/herois";
import { classeDoCorpo, SERVO_IDS, SERVOS, VILAO_IDS, VILOES } from "../core/viloes";
import { TEM_CENA } from "./CenaDaHabilidade";
import { freguesesDe, Guia, heroiQueApanha, PAGINAS, procurar, VERBETES, type PaginaDoGuia } from "./Guia";

const TODOS = [...SPECIES_IDS, ...VILAO_IDS, ...SERVO_IDS];
const fichas = TODOS.flatMap((id) => habilidadesDe(id));
const game = ensureWorld({ ...createInitialGameState(new Date("2026-12-22T12:00:00Z")), villageName: "Vila Mel" }, { seed: 7 });
const pagina = (p: PaginaDoGuia, parte?: string) => renderToStaticMarkup(createElement(Guia, { game, inicio: { pagina: p, parte }, onFechar() {} }));

describe("habilidades", () => {
  test("herói tem três, vilão tem três e servo tem uma, todas com imagem, descrição e história", () => {
    for (const id of SPECIES_IDS) expect(habilidadesDe(id).map((h) => h.sai)).toEqual(["grito", "sozinha", "sozinha"]);
    for (const id of VILAO_IDS) expect(habilidadesDe(id).map((h) => h.sai)).toEqual(["aviso", "sempre", "sozinha"]);
    for (const id of SERVO_IDS) expect(habilidadesDe(id).map((h) => h.sai)).toEqual(["sempre"]);
    expect(new Set(fichas.map((h) => h.id)).size).toBe(fichas.length);
    for (const h of fichas) {
      expect([h.id, TEM_CENA(h.id)]).toEqual([h.id, true]);
      expect(h.nome.length * h.faz.length * h.lore.length).toBeGreaterThan(0);
      expect(h.faz.endsWith(".")).toBe(false);
    }
  });
});

describe("guia", () => {
  test("todo verbete leva a um pedaço que existe na página", () => {
    const viva = new Map<string, string>();
    for (const v of VERBETES) {
      const chave = `${v.pagina}|${v.parte ?? ""}`;
      if (!viva.has(chave)) viva.set(chave, pagina(v.pagina, v.parte));
      const html = viva.get(chave)!;
      if (v.pagina === "herois" || VILAO_IDS.some((id) => id === v.parte)) expect(html).toContain(v.titulo.replace(/^Classe | \(.*\)$/g, ""));
      else if (v.parte) expect([v.titulo, html.includes(`id="guia-${v.parte}"`)]).toEqual([v.titulo, true]);
    }
  });
  test("fala de todo mundo: heróis, vilões, servos, ajudantes, prédios e habilidades", () => {
    for (const id of BUILDING_IDS) expect(pagina("vila")).toContain(`guia-${id}`);
    for (const id of AJUDANTE_IDS) expect(pagina("ajudantes")).toContain(`guia-${id}`);
    const deTodos = [...SPECIES_IDS.map((id) => pagina("herois", id)), ...VILAO_IDS.map((id) => pagina("viloes", id))].join("");
    for (const h of fichas) expect(deTodos).toContain(h.nome);
  });
  test("freguês é sempre herói contra vilão ou servo, igual à conta da luta", () => {
    const html = pagina("vantagens");
    for (const id of SPECIES_IDS) {
      expect(freguesesDe(id).length).toBeGreaterThan(0);
      for (const c of freguesesDe(id)) expect(BALANCE.especies[id].fregues).toBe(classeDoCorpo(c));
      // a linha do herói cita os inimigos dele, e nenhum outro herói
      expect(html).toContain(`${HEROIS[id].nome} tem vantagem contra <strong>${VILAO_IDS.some((v) => v === freguesesDe(id)[0]) ? VILOES[freguesesDe(id)[0] as (typeof VILAO_IDS)[number]].bicho.toLowerCase() : SERVOS[freguesesDe(id)[0] as (typeof SERVO_IDS)[number]].nome.toLowerCase()}`);
      expect(pagina("herois", id)).not.toMatch(/tem vantagem contra (galinha|ovelha|coruja|javali|lobo|urso)/);
    }
    for (const c of [...VILAO_IDS, ...SERVO_IDS]) expect(BALANCE.especies[classeDoCorpo(c)].fregues).toBe(heroiQueApanha(c));
    expect(html).not.toMatch(/contra <strong>(galinha|ovelha|coruja|javali|lobo|urso)/);
  });
  test("a busca ignora acento e maiúscula e traz o nome primeiro", () => {
    expect(procurar("LAZINHA")[0]).toMatchObject({ titulo: "Lãzinha", pagina: "herois", parte: "ovelha" });
    expect(procurar("mel").length).toBeGreaterThan(1);
    expect(procurar("  ")).toEqual([]);
    expect(procurar("submarino")).toEqual([]);
  });
  test("não conta o poder secreto, e o crédito das regras está na página de créditos", () => {
    const tudo = (Object.keys(PAGINAS) as PaginaDoGuia[]).filter((p) => p !== "creditos").map((p) => pagina(p)).join("");
    expect(tudo).not.toMatch(/poder secreto|poder do bando/i);
    expect(pagina("creditos")).toContain("System Reference Document 5.1");
    expect(pagina("creditos")).toContain("https://creativecommons.org/licenses/by/4.0/legalcode");
  });
});

test("nenhuma tela usa os nomes dos jogos que inspiraram as regras", () => {
  for (const pasta of ["src/ui", "src/core", "src/canvas"]) {
    for (const nome of readdirSync(pasta).filter((n) => /\.tsx?$/.test(n) && !n.includes(".test."))) {
      expect([nome, /dungeons\s*(&|and)|baldur/i.test(readFileSync(`${pasta}/${nome}`, "utf8"))]).toEqual([nome, false]);
    }
  }
});
