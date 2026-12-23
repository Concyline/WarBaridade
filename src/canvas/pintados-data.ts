/** GERADO por tools/artes/montar-pintados.py, junto com img/pintados: não edite à mão. */
/** `pe` é o meio dos pés, em pixels. `frente` é o que o corpo avança dali, e `topo`, onde fica a cabeça, em alturas do bicho. */
export interface MedidaDoPintado { w: number; h: number; pe: number; frente: number; topo: number }

export const MEDIDAS = {
  ganso: {w: 356, h: 440, pe: 145, frente: 0.475, topo: 0.064},
  tatu: {w: 364, h: 440, pe: 198, frente: 0.373, topo: -0.188},
  urubu: {w: 393, h: 440, pe: 175, frente: 0.491, topo: 0.136},
  tamandua: {w: 428, h: 440, pe: 232, frente: 0.357, topo: 0.031},
  marreco: {w: 289, h: 440, pe: 155, frente: 0.275, topo: 0.261},
  pombo: {w: 401, h: 440, pe: 164, frente: 0.468, topo: 0.17},
  rinoceronte: {w: 429, h: 440, pe: 202, frente: 0.511, topo: 0.012},
  toupeira: {w: 398, h: 440, pe: 161, frente: 0.534, topo: -0.019},
  morcego: {w: 438, h: 440, pe: 221, frente: 0.489, topo: 0.017},
  gamba: {w: 446, h: 440, pe: 250, frente: 0.441, topo: 0.0},
  formiga: {w: 282, h: 440, pe: 141, frente: 0.314, topo: 0.269},
  cupim: {w: 470, h: 440, pe: 166, frente: 0.686, topo: 0.141},
  capivara: {w: 306, h: 440, pe: 151, frente: 0.345, topo: 0.023},
  castor: {w: 417, h: 440, pe: 202, frente: 0.461, topo: 0.044},
  esquilo: {w: 394, h: 440, pe: 255, frente: 0.311, topo: 0.03},
  jumento: {w: 332, h: 440, pe: 159, frente: 0.389, topo: 0.066},
  macaco: {w: 414, h: 440, pe: 215, frente: 0.352, topo: 0.23},
  preguica: {w: 416, h: 440, pe: 243, frente: 0.389, topo: -0.077},
} as const satisfies Record<string, MedidaDoPintado>;
