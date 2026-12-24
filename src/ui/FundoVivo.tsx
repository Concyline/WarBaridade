import keyArt from "../../img/key-art-sem-logo.jpg";

/**
 * Fundo do menu, do login e da escolha do nome.
 * TEMPORÁRIO (investigação de crash): a cena animada em Canvas derrubava a aba
 * do navegador ~30-45s após abrir estas telas (dumps repetidos no Crashpad,
 * inclusive com GPU desativada). Até achar o vazamento na cena, o fundo fica
 * estático — a aldeia animada continua na tela do jogo (AldeiaViva).
 */
export function FundoVivo() {
  return (
    <div className="fundo-vivo" aria-hidden="true">
      <img
        className="fundo-img"
        src={keyArt}
        alt=""
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
      />
    </div>
  );
}
