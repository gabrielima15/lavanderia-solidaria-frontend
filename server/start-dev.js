import { spawn } from 'node:child_process';
import process from 'node:process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const children = [];
let encerrando = false;

function encerrar(codigoSaida = 0) {
  if (encerrando) return;
  encerrando = true;
  process.exitCode = codigoSaida;

  for (const filho of children) {
    if (filho.exitCode === null) filho.kill();
  }
}

function iniciar(comando, argumentos) {
  const filho = spawn(comando, argumentos, {
    cwd: projectRoot,
    stdio: 'inherit',
  });
  children.push(filho);

  filho.once('error', (erro) => {
    console.error(`Não foi possível iniciar ${argumentos[0]}:`, erro);
    encerrar(1);
  });

  filho.once('exit', (codigo, sinal) => {
    if (!encerrando) {
      const codigoSaida = codigo ?? (sinal ? 1 : 0);
      encerrar(codigoSaida);
    }
  });

  return filho;
}

process.once('SIGINT', () => encerrar(0));
process.once('SIGTERM', () => encerrar(0));

iniciar(process.execPath, [resolve(projectRoot, 'server/authApi.js')]);
iniciar(process.execPath, [
  resolve(projectRoot, 'node_modules/vite/bin/vite.js'),
  '--port',
  '3000',
]);
