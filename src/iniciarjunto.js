// Abrir junto com o Windows, perto do relógio (tarefa agendada, porque o programa precisa de administrador).
const { rodar } = require('./powershell');
const NOME = 'XPC Booster - Perto do relógio';
const PS_LIGAR = String.raw`
$eu = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$acao = New-ScheduledTaskAction -Execute $Entrada.exe -Argument '--bandeja'
$gat = New-ScheduledTaskTrigger -AtLogOn -User $eu
$gat.Delay = 'PT40S'
$cfg = New-ScheduledTaskSettingsSet -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero)
$quem = New-ScheduledTaskPrincipal -UserId $eu -LogonType Interactive -RunLevel Highest
Register-ScheduledTask -TaskName $Entrada.nome -Action $acao -Trigger $gat -Settings $cfg -Principal $quem -Description 'Abre o XPC Booster perto do relógio (Xerife Tech).' -Force | Out-Null
Fim @{ ok = [bool](Get-ScheduledTask -TaskName $Entrada.nome -ErrorAction SilentlyContinue) }`;
async function ligar(exe) { const r = await rodar(PS_LIGAR, { entrada: { exe, nome: NOME }, tempoMax: 60000 }); return { ok: !!(r.ok && r.resultado.ok), erro: r.erros || 'Não foi possível salvar (precisa de administrador).' }; }
async function desligar() { const r = await rodar(`Unregister-ScheduledTask -TaskName $Entrada.nome -Confirm:$false -ErrorAction SilentlyContinue\nFim @{ ok = $true }`, { entrada: { nome: NOME }, tempoMax: 60000 }); return { ok: r.ok }; }
async function estado() { const r = await rodar(`Fim @{ ligado = [bool](Get-ScheduledTask -TaskName $Entrada.nome -ErrorAction SilentlyContinue) }`, { entrada: { nome: NOME }, tempoMax: 60000 }); return !!(r.ok && r.resultado.ligado); }
module.exports = { ligar, desligar, estado, NOME, PS_LIGAR };
