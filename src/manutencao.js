// Manutenção automática semanal: tarefa agendada do Windows que abre o XPC Booster escondido com --manutencao.
const { rodar } = require('./powershell');

const NOME = 'XPC Booster - Manutenção semanal';
// Na limpeza automática não entram Lixeira, lista de recentes nem cache de miniaturas/sombreadores (a pessoa pode querer).
const LIMPEZA_AUTO = ['temp_usuario', 'temp_windows', 'navegadores', 'atualizacoes', 'otimizacao_entrega', 'erros', 'logs', 'apps', 'dns'];

const PS_LIGAR = String.raw`
$acao = New-ScheduledTaskAction -Execute $Entrada.exe -Argument '--manutencao'
$gat = New-ScheduledTaskTrigger -Weekly -DaysOfWeek $Entrada.dia -At $Entrada.hora
$cfg = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2)
$quem = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Highest
Register-ScheduledTask -TaskName $Entrada.nome -Action $acao -Trigger $gat -Settings $cfg -Principal $quem -Description 'Limpeza e check-up automáticos do XPC Booster (Xerife Tech).' -Force | Out-Null
Fim @{ ok = [bool](Get-ScheduledTask -TaskName $Entrada.nome -ErrorAction SilentlyContinue) }
`;
const PS_DESLIGAR = String.raw`
Unregister-ScheduledTask -TaskName $Entrada.nome -Confirm:$false -ErrorAction SilentlyContinue
Fim @{ ok = $true }
`;
const PS_ESTADO = String.raw`
$t = Get-ScheduledTask -TaskName $Entrada.nome -ErrorAction SilentlyContinue
$i = if ($t) { Get-ScheduledTaskInfo -TaskName $Entrada.nome -ErrorAction SilentlyContinue } else { $null }
Fim @{ ligada = [bool]$t; proxima = if ($i -and $i.NextRunTime) { $i.NextRunTime.ToString('dd/MM/yyyy HH:mm') } else { '' }; exe = if ($t) { [string]$t.Actions[0].Execute } else { '' } }
`;

async function ligar(exe, dia = 'Sunday', hora = '12:00') {
  const r = await rodar(PS_LIGAR, { entrada: { exe, dia, hora, nome: NOME }, tempoMax: 60000 });
  return { ok: !!(r.ok && r.resultado.ok), erro: r.erros };
}
async function desligar() {
  const r = await rodar(PS_DESLIGAR, { entrada: { nome: NOME }, tempoMax: 60000 });
  return { ok: r.ok };
}
async function estado() {
  const r = await rodar(PS_ESTADO, { entrada: { nome: NOME }, tempoMax: 60000 });
  return r.ok ? r.resultado : { ligada: false };
}

module.exports = { ligar, desligar, estado, LIMPEZA_AUTO, NOME, PS_LIGAR, PS_DESLIGAR, PS_ESTADO };
