"""Recorta as sprite sheets de img/bicho-*-movimentos e gera o que o jogo usa:

    img/sprites/<especie>.webp        folha compacta, fundo transparente
    src/canvas/sprites-data.ts        posição e ponto de apoio de cada quadro

Só precisa rodar de novo se a arte mudar:  python tools/recortar-sprites.py  (pip install pillow numpy scipy)

Como funciona:
1. O fundo creme é apagado a partir da borda da imagem. O traço escuro em volta do bicho segura o apagador,
   por isso a barriga clara da galinha e a lã da ovelha não somem.
2. Sombra e poeira meio transparentes são apagadas: quem desenha isso é o canvas, preso ao chão.
3. Cada pedaço solto (pena, estrela, risco) vai para o quadro do bicho mais próximo.
4. APAGAR tira o que era cenário da arte: linha do chão, castelo e lua da coruja, muro e cerca do javali.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

RAIZ = Path(__file__).resolve().parent.parent
IMG = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / "img"
ESPECIES = ["galinha", "ovelha", "coruja", "javali", "lobo", "urso"]
QUADROS = ["parado", "correndo", "golpe", "golpe2", "defesa", "poder", "tonto", "festa"]
CELULA = (336, 378)  # a folha original é uma grade de 4 x 2 em 1344 x 756
ESCALA = 1  # da arte original para a folha do jogo; menor que isso, o urso borra em tela nítida
FOLGA = 2

# Linha do pé (y na imagem original) de cada fileira.
CHAO = {
    "galinha": (342, 694), "ovelha": (344, 694), "coruja": (342, 678),
    "javali": (346, 700), "lobo": (352, 714), "urso": (340, 706),
}
# Linhas finas de chão desenhadas na arte: (y, meia altura da faixa).
LINHAS = {"coruja": [(334, 3), (670, 3)], "urso": [(335, 3), (702, 3)]}
# Polígonos apagados, por espécie: cenário que não pode andar junto com o bicho.
APAGAR = {
    "coruja": [[(400, 652), (500, 652), (520, 625), (580, 588), (700, 588), (700, 712), (400, 712)]],
    "javali": [
        [(866, 438), (1000, 438), (1000, 684), (947, 684), (938, 673), (938, 650), (942, 636), (938, 620), (943, 606),
         (940, 594), (934, 574), (926, 578), (920, 572), (923, 560), (917, 545), (916, 528), (928, 526), (918, 516),
         (906, 510), (896, 505), (891, 497), (885, 496), (885, 490), (879, 478), (881, 470), (875, 465), (866, 455)],
        [(905, 652), (911, 676), (896, 677)],
        [(590, 426), (712, 426), (712, 712), (592, 712), (592, 655), (612, 640), (612, 596), (640, 560), (640, 530), (610, 505)],
    ],
}

# Polígonos que são corpo com certeza: riscos de movimento cortam o traço e deixariam o apagador entrar.
TAPAR = {
    "ovelha": [[(425, 622), (430, 640), (442, 655), (470, 660), (482, 667), (530, 667), (560, 655), (577, 640),
                (588, 618), (590, 590), (585, 575), (560, 545), (520, 600), (470, 612)]],
}


def transparencia(a, fundo):
    """Quanto cada pixel se afasta do creme: 0 = fundo, 1 = tinta cheia."""
    d = a - fundo
    return np.clip(np.where(d > 0, d / np.maximum(255 - fundo, 20) * 0.5, -d / fundo).max(-1), 0, 1)


def poligonos(lista, forma):
    im = Image.new("L", (forma[1], forma[0]))
    for p in lista:
        ImageDraw.Draw(im).polygon(p, fill=255)
    return np.array(im) > 0


def abrir(especie):
    for ext in ("png", "jpg"):
        p = IMG / f"bicho-{especie}-movimentos.{ext}"
        if p.exists():
            return np.array(Image.open(p).convert("RGB")).astype(np.float32)
    raise SystemExit(f"Não achei a arte de {especie} em {IMG}")


def tocando_borda(mascara):
    rot, _ = nd.label(mascara)
    b = np.unique(np.concatenate([rot[0], rot[-1], rot[:, 0], rot[:, -1]]))
    return np.isin(rot, b[b > 0])


def recortar(especie):
    a = abrir(especie)
    fundo = np.median(a[:20].reshape(-1, 3), 0)
    al = transparencia(a, fundo)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    # Perto do chão o limite é maior, para a sombra virar sombra; no lobo, por causa do luar do uivo.
    chao = np.minimum(*(np.abs(yy - y) for y in CHAO[especie])) < 26
    vazio = al < np.where(chao | (especie == "lobo"), 0.40, 0.22)

    if especie == "coruja":  # quadro do poder: céu noturno azulado vira fundo
        r, g, b = a[..., 0], a[..., 1], a[..., 2]
        noite = (xx > 336) & (xx < 690) & (yy > 385)
        vazio |= noite & (r - b < 24) & (a.mean(-1) > 105)

    if especie in LINHAS:
        cheio = ~vazio
        corpo = nd.binary_opening(cheio, np.ones((7, 3)))
        for y, h in LINHAS[especie]:
            faixa = np.abs(yy - y) <= h
            vazio |= faixa & ~nd.binary_dilation(corpo, iterations=1)

    fora = tocando_borda(vazio)
    # Vãos fechados (entre o braço e a lança, por exemplo): têm exatamente a cor do fundo.
    rot, n = nd.label((al < 0.07) & ~fora)
    vaos = np.zeros_like(fora)
    for i, sl in enumerate(nd.find_objects(rot), 1):
        m = rot[sl] == i
        if m.sum() > 60 and a[sl][m][:, 2].mean() > (226.5 if especie in ("galinha", "ovelha") else 223):
            vaos[sl] |= m
    fora |= nd.binary_propagation(vaos, mask=al < 0.16)

    macio = nd.binary_dilation(fora, iterations=2)
    alfa = np.where(macio, al, 1.0)
    alfa[macio & (alfa < 0.09)] = 0
    if especie == "coruja":
        alfa[noite & fora] = 0
    if especie in LINHAS:
        for y, h in LINHAS[especie]:
            m = (np.abs(yy - y) <= h) & fora
            alfa[m] = np.minimum(alfa[m], 0.14)
    alfa[poligonos(APAGAR.get(especie, []), alfa.shape)] = 0
    alfa[poligonos(TAPAR.get(especie, []), alfa.shape)] = 1

    # Sombra no chão, poeira e grãos de JPEG saem: o jogo desenha os dele, presos ao chão. Fica o que está colado no traço.
    solido = nd.binary_opening(alfa > 0.72, np.ones((2, 2)))
    solto = (alfa < 0.72) & ~nd.binary_dilation(solido, iterations=2)
    if especie == "lobo":  # menos o luar do uivo, que é parte da graça
        solto &= ~((yy > 378) & (xx > 365) & (xx < 690) & (yy < 690))
    alfa[solto] = 0

    # Tira o creme que estava misturado na borda, senão o bicho fica com auréola clara.
    cor = np.where(alfa[..., None] > 0, (a - fundo * (1 - alfa[..., None])) / np.maximum(alfa[..., None], 0.05), 0)
    rgba = np.dstack([np.clip(cor, 0, 255), alfa * 255]).round().astype(np.uint8)

    # Um bicho por quadro: a maior peça de cada célula é o corpo; o resto vai para o corpo mais próximo.
    rot, n = nd.label(alfa > 0.35, np.ones((3, 3)))
    caixas = nd.find_objects(rot)
    area = nd.sum(np.ones_like(rot), rot, range(1, n + 1))
    centro = nd.center_of_mass(np.ones_like(rot), rot, range(1, n + 1))
    corpos = [None] * 8
    for i in np.argsort(area)[::-1]:
        cy, cx = centro[i]
        q = int(cy // CELULA[1]) * 4 + min(3, int(cx // CELULA[0]))
        if corpos[q] is None:
            corpos[q] = i
    dono = np.zeros(n + 1, int)
    for i in range(n):
        y0, x0 = caixas[i][0], caixas[i][1]
        def longe(q):
            c = caixas[corpos[q]]
            dx = max(c[1].start - x0.stop, x0.start - c[1].stop, 0)
            dy = max(c[0].start - y0.stop, y0.start - c[0].stop, 0)
            meio = (c[1].start + c[1].stop) / 2
            return (dx * dx + dy * dy, abs(centro[i][1] - meio))
        q = corpos.index(i) if i in corpos else min(range(8), key=longe)
        if i not in corpos and area[i] < 12:
            q = -1  # sujeira do JPEG
        dono[i + 1] = q + 1

    quadros = []
    donos = np.zeros_like(rot)
    for fileira in (slice(0, CELULA[1] - 4), slice(CELULA[1] - 4, None)):
        d = dono[rot[fileira]]
        perto = nd.distance_transform_edt(d == 0, return_distances=False, return_indices=True)
        donos[fileira] = d[tuple(perto)]
    for q in range(8):
        m = (donos == q + 1) & (alfa > 0)
        ys, xs = np.where(m & (alfa > 0.1))
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        im = rgba.copy()
        im[~m] = 0
        corpo = caixas[corpos[q]]
        # Ponto de apoio: meio do corpo, na linha do chão da fileira.
        soli = np.where((dono[rot] == q + 1) & (rot == corpos[q] + 1) & (alfa > 0.9))
        px = float(np.median(soli[1]))
        py = CHAO[especie][q // 4]
        altura = py - int(soli[0].min())
        quadros.append((Image.fromarray(im[y0:y1, x0:x1], "RGBA"), px - x0, py - y0, altura))
    return quadros


def empacotar(quadros):
    pecas = []
    for im, px, py, alt in quadros:
        t = (max(1, round(im.width * ESCALA)), max(1, round(im.height * ESCALA)))
        # Reduz com o alfa pré-multiplicado, para a borda não escurecer nem clarear.
        pecas.append((im.convert("RGBa").resize(t, Image.LANCZOS).convert("RGBA"), px * ESCALA, py * ESCALA, alt * ESCALA))
    def arrumar(largura):
        x = y = linha = 0
        lugar = []
        for im, *_ in pecas:
            if x + im.width > largura:
                x, y, linha = 0, y + linha + FOLGA, 0
            lugar.append((x, y))
            x += im.width + FOLGA
            linha = max(linha, im.height)
        return largura * (y + linha), largura, y + linha, lugar

    _, largura, altura, lugar = min(arrumar(w) for w in range(800, 1300, 4))
    folha = Image.new("RGBA", (largura, altura))
    dados = {}
    for nome, (im, px, py, alt), (x, y) in zip(QUADROS, pecas, lugar):
        folha.paste(im, (x, y))
        dados[nome] = [x, y, im.width, im.height, round(px), round(py)]
    return folha, dados, round(pecas[0][3])


def processar(especie):
    return empacotar(recortar(especie))


def main():
    (RAIZ / "img/sprites").mkdir(parents=True, exist_ok=True)
    (RAIZ / "src/canvas").mkdir(parents=True, exist_ok=True)
    linhas = []
    with ProcessPoolExecutor() as fila:
        prontos = list(fila.map(processar, ESPECIES))
    for e, (folha, dados, altura) in zip(ESPECIES, prontos):
        folha.save(RAIZ / f"img/sprites/{e}.webp", quality=86, method=4)
        corpo = "".join(f"      {k}: {json.dumps(v)},\n" for k, v in dados.items())
        linhas.append(f"  {e}: {{\n    altura: {altura},\n    folha: {{ w: {folha.width}, h: {folha.height} }},\n    quadros: {{\n{corpo}    }},\n  }},\n")
        print(e, folha.size, (RAIZ / f"img/sprites/{e}.webp").stat().st_size // 1024, "KB")
    (RAIZ / "src/canvas/sprites-data.ts").write_text(
        "/** GERADO por tools/recortar-sprites.py. Para ajustes manuais, use SPRITES em sprites.ts. */\n"
        'import type { SpeciesId } from "../core/game";\n\n'
        "export type QuadroId =\n  | " + " | ".join(f'"{q}"' for q in QUADROS[:4]) + "\n  | "
        + " | ".join(f'"{q}"' for q in QUADROS[4:]) + ";\n\n"
        "/** [x, y, largura, altura, apoioX, apoioY] em pixels da folha. O apoio é o pé do bicho no chão. */\n"
        "export type Quadro = readonly [number, number, number, number, number, number];\n\n"
        "export interface FolhaDados {\n  /** Altura do bicho parado, do pé ao topo do elmo. Serve para acertar o tamanho na tela. */\n"
        "  altura: number;\n  /** Tamanho da imagem inteira. */\n  folha: { w: number; h: number };\n  quadros: Record<QuadroId, Quadro>;\n}\n\n"
        "export const SPRITES_DATA: Record<SpeciesId, FolhaDados> = {\n" + "".join(linhas) + "};\n", encoding="utf-8")


if __name__ == "__main__":
    main()
