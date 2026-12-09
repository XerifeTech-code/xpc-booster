# XPC Booster — abrir com 1 comando (Xerife Tech)
#
#   iex(irm xerifetech.com/xpc)          (ou: irm xerifetech.com/xpc | iex)
#
# Baixa a versão portátil MAIS NOVA do GitHub oficial, confere o SHA-256 publicado na release
# e abre o programa (o Windows pede permissão de administrador). Na segunda vez reaproveita o
# arquivo já baixado se ele ainda for a versão mais nova.
# Opções (variáveis antes do comando):  $env:XPC_INSTALAR=1  (baixa o instalador)  ·  $env:XPC_SIMULAR=1  (só mostra o que faria)
& {
$Instalar = [bool]$env:XPC_INSTALAR
$Simular = [bool]$env:XPC_SIMULAR

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Repo = 'XerifeTech-code/xpc-booster'
$Nome = if ($Instalar) { 'XPC-Booster-Instalador.exe' } else { 'XPC-Booster-Portatil.exe' }
$Base = "https://github.com/$Repo/releases/latest/download"
$Pasta = Join-Path $env:LOCALAPPDATA 'XPC Booster\download'
$Arq = Join-Path $Pasta $Nome

function Linha($t, $c = 'Gray') { Write-Host $t -ForegroundColor $c }
Write-Host ''
Linha '  ██╗  ██╗██████╗  ██████╗   ' Cyan
Linha '  ╚██╗██╔╝██╔══██╗██╔════╝   XPC Booster' Cyan
Linha '   ╚███╔╝ ██████╔╝██║        Otimize o PC com 1 clique' Cyan
Linha '   ██╔██╗ ██╔═══╝ ██║        e desfaça quando quiser' Cyan
Linha '  ██╔╝ ██╗██║     ╚██████╗   ' Cyan
Linha '  ╚═╝  ╚═╝╚═╝      ╚═════╝   por Xerife Tech · youtube.com/@xerifetech' Cyan
Write-Host ''

try {
    if ([Environment]::OSVersion.Version.Major -lt 10 -or -not [Environment]::Is64BitOperatingSystem) {
        Linha '  O XPC Booster funciona no Windows 10 e 11 de 64 bits.' Yellow; return
    }

    # Versão mais nova e o hash oficial (arquivo .sha256 publicado junto na release)
    Linha '  Procurando a versão mais nova...'
    $rel = Invoke-RestMethod "https://api.github.com/repos/$Repo/releases/latest" -Headers @{ 'User-Agent' = 'XPC-Booster-1comando' }
    $versao = $rel.tag_name
    $hashEsperado = $null
    $ativoHash = $rel.assets | Where-Object { $_.name -eq "$Nome.sha256" } | Select-Object -First 1
    if ($ativoHash) { $hashEsperado = ((Invoke-RestMethod $ativoHash.browser_download_url -Headers @{ 'User-Agent' = 'XPC-Booster-1comando' }) -split '\s+')[0].Trim().ToUpper() }
    $ativo = $rel.assets | Where-Object { $_.name -eq $Nome } | Select-Object -First 1
    if (-not $ativo) { throw "a versão $versao não tem o arquivo $Nome" }
    Linha ("  Versão {0}  ·  {1:N0} MB" -f $versao, ($ativo.size / 1MB)) Green

    if ($Simular) { Linha "  [simulação] baixaria $($ativo.browser_download_url) para $Arq" Yellow; Linha "  [simulação] SHA-256 esperado: $hashEsperado" Yellow; return }

    New-Item -ItemType Directory -Force $Pasta | Out-Null
    $precisa = $true
    if ((Test-Path $Arq) -and $hashEsperado) {
        $precisa = ((Get-FileHash $Arq -Algorithm SHA256).Hash -ne $hashEsperado)
        if (-not $precisa) { Linha '  Já está baixado e atualizado.' Green }
    }
    if ($precisa) {
        Linha '  Baixando (só na primeira vez ou quando sai versão nova)...'
        $tmp = "$Arq.baixando"
        try { Start-BitsTransfer -Source $ativo.browser_download_url -Destination $tmp -DisplayName 'XPC Booster' -Description "Baixando $versao" -ErrorAction Stop }
        catch { (New-Object Net.WebClient).DownloadFile($ativo.browser_download_url, $tmp) }
        if ($hashEsperado) {
            $h = (Get-FileHash $tmp -Algorithm SHA256).Hash
            if ($h -ne $hashEsperado) { Remove-Item $tmp -Force; throw 'o arquivo baixado não confere com o oficial (SHA-256 diferente). Nada foi aberto.' }
            Linha '  Arquivo conferido com o SHA-256 oficial.' Green
        }
        Move-Item $tmp $Arq -Force
    }

    Linha '  Abrindo o XPC Booster... (clique em "Sim" no aviso do Windows)' Cyan
    try { Start-Process -FilePath $Arq -Verb RunAs -ErrorAction Stop }
    catch { Linha '  O Windows não deu permissão de administrador (clicou em Não?). Rode o comando de novo e clique em Sim.' Yellow; return }
    Write-Host ''
} catch {
    Linha "  Não deu certo: $($_.Exception.Message)" Red
    Linha "  Baixe direto em: https://github.com/$Repo/releases/latest" Yellow
}
}
