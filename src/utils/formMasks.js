export function somenteDigitos(valor) {
  return valor.replace(/\D/g, '');
}

export function mascararTelefone(valor) {
  const digitos = somenteDigitos(valor).slice(0, 11);

  if (digitos.length <= 2) {
    return digitos ? `(${digitos}` : '';
  }

  const ddd = digitos.slice(0, 2);
  const numero = digitos.slice(2);

  if (digitos.length <= 10) {
    if (numero.length <= 4) return `(${ddd}) ${numero}`;
    return `(${ddd}) ${numero.slice(0, 4)}-${numero.slice(4)}`;
  }

  if (numero.length <= 5) return `(${ddd}) ${numero}`;
  return `(${ddd}) ${numero.slice(0, 5)}-${numero.slice(5)}`;
}

export function mascararCPF(valor) {
  const digitos = somenteDigitos(valor).slice(0, 11);

  if (digitos.length > 9) {
    return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
  }
  if (digitos.length > 6) {
    return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6)}`;
  }
  if (digitos.length > 3) {
    return `${digitos.slice(0, 3)}.${digitos.slice(3)}`;
  }

  return digitos;
}

export function validarEmail(valor) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);
}
