"""Monta as pinturas dos vilões, dos servos e dos ajudantes para o jogo.

Uso: python montar-pintados.py <pasta com os recortes .png> [nome=arquivo ...]
Cada recorte tem fundo transparente e o bicho olhando para a esquerda, como nas pinturas originais. O jogo quer todo mundo
olhando para a direita, então a imagem sai espelhada. Grava img/pintados/<nome>.webp e src/canvas/pintados-data.ts.
Precisa de Pillow e numpy.
"""
import json
import pathlib
import sys

import numpy as np
from PIL import Image

RAIZ = pathlib.Path(__file__).resolve().parents[2]
ALTURA = 440
VILOES = ["ganso", "tatu", "urubu", "tamandua"]
SERVOS = ["marreco", "pombo", "rinoceronte", "toupeira", "morcego", "gamba", "formiga", "cupim"]
AJUDANTES = ["capivara", "castor", "esquilo", "jumento", "macaco", "preguica"]


def medir(im: Image.Image) -> dict:
    a = np.asarray(im)[:, :, 3] > 128
    h, w = a.shape
    pes = np.where(a[int(h * 0.93):].any(0))[0]
    pe = int((pes.min() + pes.max()) / 2)
    frente = np.where(a[int(h * 0.3):int(h * 0.78)].any(0))[0].max()
    topo = np.where(a[: int(h * 0.12)].any(0))[0]
    return {"w": w, "h": h, "pe": pe, "frente": round((frente - pe) / h, 3), "topo": round((topo.mean() - pe) / h, 3)}


def main() -> None:
    pasta = pathlib.Path(sys.argv[1])
    de = dict(p.split("=") for p in sys.argv[2:])
    (RAIZ / "img/pintados").mkdir(parents=True, exist_ok=True)
    medidas = {}
    for nome in VILOES + SERVOS + AJUDANTES:
        im = Image.open(pasta / f"{de.get(nome, nome)}.png").convert("RGBA").transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        im = im.resize((round(im.width * ALTURA / im.height), ALTURA), Image.Resampling.LANCZOS)
        im.save(RAIZ / f"img/pintados/{nome}.webp", quality=88, method=6)
        medidas[nome] = medir(im)
    linhas = ",\n".join(f"  {n}: {json.dumps(m).replace(chr(34), '')}" for n, m in medidas.items())
    (RAIZ / "src/canvas/pintados-data.ts").write_text(
        "/** GERADO por tools/artes/montar-pintados.py, junto com img/pintados: não edite à mão. */\n"
        "/** `pe` é o meio dos pés, em pixels. `frente` é o que o corpo avança dali, e `topo`, onde fica a cabeça, em alturas do bicho. */\n"
        "export interface MedidaDoPintado { w: number; h: number; pe: number; frente: number; topo: number }\n\n"
        f"export const MEDIDAS = {{\n{linhas},\n}} as const satisfies Record<string, MedidaDoPintado>;\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
