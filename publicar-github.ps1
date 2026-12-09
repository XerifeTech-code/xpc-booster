# Publica o XPC Booster no GitHub: código + README e, na página de Releases, o instalador e a versão portátil
# com NOMES FIXOS (XPC-Booster-Instalador.exe / XPC-Booster-Portatil.exe). Assim o link
#   https://github.com/<conta>/xpc-booster/releases/latest/download/XPC-Booster-Instalador.exe
# sempre aponta para a versão mais nova (usado nos botões do site).
# Uso: rode build.bat antes e depois:  .\publicar-github.ps1
param([string]$Repo = "xpc-booster")
$ErrorActionPreference = "Continue"   # o gh escreve avisos no stderr; o PowerShell 5.1 trataria como erro
Set-Location $PSScriptRoot

$Versao = (Get-Content package.json -Raw -Encoding UTF8 | ConvertFrom-Json).version
$inst = "dist\XPC-Booster-$Versao-instalador.exe"
$port = "dist\XPC-Booster-$Versao-portatil.exe"
if (-not (Test-Path $inst) -or -not (Test-Path $port)) { "Faltam os .exe da versão $Versao em dist\ (rode build.bat)"; exit 1 }

gh auth status | Out-Null
$login = gh api user --jq .login
$id = gh api user --jq .id
"Conta: $login  |  versão $Versao"

if (-not (Test-Path ".git")) { git init -b main | Out-Null }
git config user.name "Xerife Tech"
git config user.email "$id+$login@users.noreply.github.com"   # e-mail privado do GitHub
git add -A
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) { git commit -q -m "XPC Booster $Versao" -m "Otimizador para Windows 10 e 11: check-up de saúde, otimizações reversíveis, limpeza, drivers, overclock de tela, jogos e pós-formatação." }

$existe = gh repo view "$login/$Repo" --json name 2>$null
if (-not $existe) {
    gh repo create "$login/$Repo" --public --source . --remote origin --description "Otimize o Windows 10 e 11 com 1 clique e desfaça quando quiser: check-up de saúde, limpeza, drivers, overclock de tela, Turbo de jogo e pós-formatação. Grátis e em português. Criado por Xerife Tech." --homepage "https://www.youtube.com/@xerifetech"
} elseif (-not (git remote 2>$null | Select-String origin)) {
    git remote add origin "https://github.com/$login/$Repo.git"
}
git push -u origin main

gh repo edit "$login/$Repo" --add-topic windows --add-topic optimizer --add-topic windows-11 --add-topic electron --add-topic gaming --add-topic cleaner --add-topic drivers --add-topic pt-br

# cópias com nome fixo para a Release
$tmp = Join-Path $env:TEMP "xpc-release"
New-Item -ItemType Directory -Force $tmp | Out-Null
Copy-Item $inst (Join-Path $tmp "XPC-Booster-Instalador.exe") -Force
Copy-Item $port (Join-Path $tmp "XPC-Booster-Portatil.exe") -Force
$a1 = Join-Path $tmp "XPC-Booster-Instalador.exe"; $a2 = Join-Path $tmp "XPC-Booster-Portatil.exe"
# SHA-256 publicado junto: o comando 'iex(irm xerifetech.com/xpc)' confere o arquivo antes de abrir
$s1 = "$a1.sha256"; $s2 = "$a2.sha256"
[IO.File]::WriteAllText($s1, ((Get-FileHash $a1 -Algorithm SHA256).Hash + "  XPC-Booster-Instalador.exe`n"))
[IO.File]::WriteAllText($s2, ((Get-FileHash $a2 -Algorithm SHA256).Hash + "  XPC-Booster-Portatil.exe`n"))

$notas = @"
## XPC Booster $Versao

**Downloads:**
- **XPC-Booster-Instalador.exe:** instala com atalho na área de trabalho e no menu Iniciar.
- **XPC-Booster-Portatil.exe:** roda sem instalar (bom para pendrive).

Os dois pedem permissão de administrador ao abrir. Windows 10 e 11 (64 bits).

**Novo na 1.6.0:** botão "Fechar anúncio": quem quiser pode apoiar o XPC Booster com um Pix de R$ 5 e os anúncios somem daquele computador. Não é versão paga: o programa continua completo e grátis para todos.

**Desde a 1.5.0:** atualização automática (o programa avisa e se atualiza sozinho).

**Destaques:** check-up de saúde com nota e botão Ignorar, 56 otimizações reversíveis, limpeza da placa de vídeo (NVIDIA/AMD/Intel), overclock de tela com volta automática, Turbo de jogo, detector de jogos, teste de DNS, teste de velocidade antes e depois, pós-formatação com 41 programas e manutenção automática semanal.

Se o Windows mostrar "O Windows protegeu o computador", clique em **Mais informações › Executar assim mesmo** (o programa não tem assinatura digital paga).

Criado por **Xerife Tech** · https://www.youtube.com/@xerifetech
"@
$tag = "v$Versao"
gh release view $tag --repo "$login/$Repo" 2>$null | Out-Null
if ($LASTEXITCODE -eq 0) { gh release upload $tag $a1 $a2 $s1 $s2 --repo "$login/$Repo" --clobber }
else { $nf = Join-Path $tmp "notas.md"; [IO.File]::WriteAllText($nf, $notas, (New-Object Text.UTF8Encoding $false)); gh release create $tag $a1 $a2 $s1 $s2 --repo "$login/$Repo" --title "XPC Booster $Versao" --notes-file $nf --latest }
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue

"PRONTO: https://github.com/$login/$Repo"
"RELEASE: https://github.com/$login/$Repo/releases/tag/$tag"
"LINK1: https://github.com/$login/$Repo/releases/latest/download/XPC-Booster-Instalador.exe"
"LINK2: https://github.com/$login/$Repo/releases/latest/download/XPC-Booster-Portatil.exe"
