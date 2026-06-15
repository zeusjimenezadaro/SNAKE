const QuetzalValidaciones = (() => {
  const nombreRegex = /^[\p{L}0-9 ]{2,18}$/u;

  // Valida nombres de jugador sin simbolos raros ni textos vacios.
  function nombreValido(nombre) {
    return nombreRegex.test(nombre.trim()) && !/\s{2,}/.test(nombre.trim());
  }

  // En modo 2 jugadores evita guardar dos personas con el mismo nombre.
  function nombresDistintos(nombreUno, nombreDos) {
    return nombreUno.trim().toLowerCase() !== nombreDos.trim().toLowerCase();
  }

  // Escapa datos antes de pintarlos con innerHTML.
  function escapeHtml(valor) {
    const reemplazos = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return String(valor).replace(/[&<>"']/g, (caracter) => reemplazos[caracter]);
  }

  return {
    nombreValido,
    nombresDistintos,
    escapeHtml
  };
})();
