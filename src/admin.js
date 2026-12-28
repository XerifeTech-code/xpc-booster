// O programa está como administrador? E reabrir pedindo a permissão.
// A resposta vem direto do Windows (não depende do WMI nem da leitura das informações do PC).
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const MARCA = '--elevado';   // já tentou reabrir uma vez: não tentar de novo sozinho (evita ficar em círculo)
const SYS = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');

/** Nível do processo pela saída do "whoami /groups": true, false ou null (não deu para saber) */
function lerNivel(texto) {
  const m = /S-1-16-(\d+)/.exec(String(texto || ''));
  return m ? Number(m[1]) >= 12288 : null;
}
function peloWhoami() {
  const r = spawnSync(path.join(SYS, 'whoami.exe'), ['/groups', '/fo', 'csv', '/nh'], { windowsHide: true, encoding: 'latin1', timeout: 8000 });
  return r.error ? null : lerNivel(r.stdout);
}
/** Só administrador consegue abrir o disco direto (abre para leitura e fecha, não lê nada) */
function peloDisco() {
  try { fs.closeSync(fs.openSync('\\\\.\\PhysicalDrive0', 'r')); return true; }
  catch (e) { return e.code === 'EPERM' || e.code === 'EACCES' ? false : null; }
}
function decidir(formas) {
  for (const f of formas) { let v = null; try { v = f(); } catch (_) {} if (v !== null) return v; }
  return true;   // sem resposta não é "não": o programa já abre pedindo administrador, então não trava os botões
}
let guardado = null;
function ehAdmin() { if (guardado === null) guardado = decidir([peloWhoami, peloDisco]); return guardado; }

/** Abre o programa de novo com o aviso do Windows. true = a pessoa clicou em Sim */
function reabrir(exe) {
  const ps = `try { Start-Process -FilePath '${exe.replace(/'/g, "''")}' -ArgumentList '${MARCA}' -Verb RunAs -ErrorAction Stop; exit 0 } catch { exit 1 }`;
  const env = { ...process.env };
  // __COMPAT_LAYER=RunAsInvoker faz o Windows ignorar o pedido de administrador; as PORTABLE_* são da cópia que vai fechar
  for (const k of Object.keys(env)) if (/^(__COMPAT_LAYER|PORTABLE_EXECUTABLE_.*)$/i.test(k)) delete env[k];
  const r = spawnSync(path.join(SYS, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { windowsHide: true, timeout: 120000, env });
  return r.status === 0;
}

module.exports = { ehAdmin, reabrir, lerNivel, decidir, MARCA };
