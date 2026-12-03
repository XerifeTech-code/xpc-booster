// Central de drivers: procura drivers novos para o hardware deste PC e instala os escolhidos.
const { rodar } = require('./powershell');

// Algumas otimizações (de outros programas) bloqueiam drivers na busca; liberamos só durante a busca e voltamos como estava.
const LIBERAR = String.raw`
$polWU = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate'
$antesExcl = (Get-ItemProperty -LiteralPath $polWU -Name ExcludeWUDriversInQualityUpdate -ErrorAction SilentlyContinue).ExcludeWUDriversInQualityUpdate
if ($antesExcl -eq 1) { Set-ItemProperty -LiteralPath $polWU -Name ExcludeWUDriversInQualityUpdate -Value 0 -ErrorAction SilentlyContinue }
function Restaurar { if ($antesExcl -eq 1) { Set-ItemProperty -LiteralPath $polWU -Name ExcludeWUDriversInQualityUpdate -Value 1 -ErrorAction SilentlyContinue } }
function Buscar {
    $s = New-Object -ComObject Microsoft.Update.Session
    $s.ClientApplicationID = 'XPC Booster'
    $b = $s.CreateUpdateSearcher()
    $b.ServerSelection = 2
    $b.Online = $true
    return @{ sessao = $s; achados = $b.Search("IsInstalled=0 and Type='Driver' and IsHidden=0").Updates }
}
function Limpar-Titulo([string]$t) { ($t -replace '\s*-\s*Windows Update.*$', '' -replace 'Windows Update', '').Trim() }
`;

const PS_BUSCAR = LIBERAR + String.raw`
try {
    Prog 'Verificando o hardware do computador...'
    $r = Buscar
    $lista = New-Object System.Collections.ArrayList
    foreach ($u in $r.achados) {
        $data = ''
        try { if ($u.DriverVerDate) { $data = ([datetime]$u.DriverVerDate).ToString('dd/MM/yyyy') } } catch {}
        [void]$lista.Add(@{
            id = $u.Identity.UpdateID
            titulo = Limpar-Titulo $u.Title
            fabricante = [string]$u.DriverManufacturer
            classe = [string]$u.DriverClass
            modelo = [string]$u.DriverModel
            data = $data
            mb = [math]::Round([double]$u.MaxDownloadSize / 1MB, 1)
        })
    }
    Fim @{ ok = $true; drivers = @($lista) }
} catch {
    Fim @{ ok = $false; erro = $_.Exception.Message }
} finally { Restaurar }
`;

const PS_INSTALAR = LIBERAR + String.raw`
$res = New-Object System.Collections.ArrayList
$reiniciar = $false
try {
    Prog 'Preparando a instalação...'
    $r = Buscar
    $escolhidos = @($r.achados | Where-Object { $Entrada.ids -contains $_.Identity.UpdateID })
    $n = 0
    foreach ($u in $escolhidos) {
        $n++
        $nome = Limpar-Titulo $u.Title
        try {
            if (-not $u.EulaAccepted) { $u.AcceptEula() }
            $col = New-Object -ComObject Microsoft.Update.UpdateColl
            [void]$col.Add($u)
            Prog "($n/$($escolhidos.Count)) Baixando: $nome"
            $d = $r.sessao.CreateUpdateDownloader(); $d.Updates = $col; [void]$d.Download()
            Prog "($n/$($escolhidos.Count)) Instalando: $nome"
            $i = $r.sessao.CreateUpdateInstaller(); $i.Updates = $col
            $x = $i.Install()
            $ok = ($x.ResultCode -eq 2 -or $x.ResultCode -eq 3)
            if ($x.RebootRequired) { $reiniciar = $true }
            [void]$res.Add(@{ id = $u.Identity.UpdateID; titulo = $nome; ok = $ok; codigo = [int]$x.ResultCode })
        } catch {
            [void]$res.Add(@{ id = $u.Identity.UpdateID; titulo = $nome; ok = $false; erro = $_.Exception.Message })
        }
    }
    Fim @{ ok = $true; resultados = @($res); reiniciar = $reiniciar }
} catch {
    Fim @{ ok = $false; erro = $_.Exception.Message; resultados = @($res) }
} finally { Restaurar }
`;

// Mensagens de erro mostradas ao usuário não citam a origem dos drivers.
const limpo = (e) => e && String(e).replace(/windows\s*update/gi, 'servidor de drivers').replace(/\s+/g, ' ').slice(0, 300);

async function buscar(aoProgresso) {
  const r = await rodar(PS_BUSCAR, { aoProgresso, tempoMax: 15 * 60 * 1000 });
  if (!r.ok) return { ok: false, erro: limpo(r.erros) || 'A busca não respondeu.' };
  const d = r.resultado;
  return { ok: !!d.ok, erro: limpo(d.erro), drivers: [].concat(d.drivers || []) };
}

async function instalar(ids, aoProgresso) {
  const r = await rodar(PS_INSTALAR, { aoProgresso, entrada: { ids }, tempoMax: 90 * 60 * 1000 });
  if (!r.ok) return { ok: false, erro: limpo(r.erros) || 'A instalação não respondeu.' };
  const d = r.resultado;
  return { ok: !!d.ok, erro: limpo(d.erro), resultados: [].concat(d.resultados || []).map((x) => ({ ...x, erro: limpo(x.erro) })), reiniciar: !!d.reiniciar };
}

module.exports = { buscar, instalar, PS_BUSCAR, PS_INSTALAR };
