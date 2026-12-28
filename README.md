<p align="center">
  <img src="docs/imagens/logo.png" width="128" alt="Logo do XPC Booster">
</p>

<h1 align="center">XPC Booster</h1>

<p align="center">
  <b>Otimize o PC com 1 clique e desfaça quando quiser.</b><br>
  Check-up de saúde, 78 otimizações explicadas, monitor ao vivo, FPS na tela, limpeza, drivers, consertos rápidos e muito mais, em português, inglês e espanhol.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/vers%C3%A3o-1.7.1-22E1FF?style=for-the-badge" alt="Versão 1.7.1">
  <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-2B2B2B?style=for-the-badge&logo=windows" alt="Windows 10 e 11">
  <img src="https://img.shields.io/badge/idiomas-pt%20%7C%20en%20%7C%20es-3DFF9A?style=for-the-badge" alt="Português, inglês e espanhol">
  <img src="https://img.shields.io/badge/pre%C3%A7o-gr%C3%A1tis-FFD34D?style=for-the-badge" alt="Grátis">
</p>

<p align="center">
  <a href="../../releases/latest/download/XPC-Booster-Instalador.exe"><b>⬇ Baixar o instalador</b></a> &nbsp;·&nbsp;
  <a href="../../releases/latest/download/XPC-Booster-Portatil.exe"><b>⬇ Baixar a versão portátil</b></a> &nbsp;·&nbsp;
  <a href="https://www.youtube.com/@xerifetech">▶ Canal Xerife Tech</a>
</p>

![Tela inicial do XPC Booster com a nota de saúde do PC e os botões Otimizar agora, Limpeza rápida e Procurar drivers](docs/imagens/01-inicio-saude.png)

---

## Sumário
- [O que é](#o-que-é)
- [Abrir com 1 comando](#abrir-com-1-comando)
- [Download e instalação](#download-e-instalação)
- [Novidades da 1.7.0](#novidades-da-170)
- [Recursos](#recursos)
- [Tour com imagens](#tour-com-imagens)
- [Como funciona por dentro](#como-funciona-por-dentro)
- [Compilar a partir do código](#compilar-a-partir-do-código)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Segurança e privacidade](#segurança-e-privacidade)
- [Licença e créditos](#licença-e-créditos)

---

## O que é

O **XPC Booster** é um otimizador para Windows 10 e 11 feito pela **Xerife Tech**. Cada ajuste tem nome e explicação em português simples, e a regra de ouro é: **antes de mexer em qualquer coisa, o programa guarda como estava**. Um clique em "Desfazer" volta exatamente ao original.

Ele se adapta ao computador: descobre se o Windows está em SSD ou HD, se é notebook ou desktop, qual a placa de vídeo e a marca do aparelho, e só mostra o que serve para aquela máquina.

## Abrir com 1 comando

Em qualquer PC com Windows 10 ou 11: abra o **PowerShell** (botão direito no Iniciar › Terminal) e cole:

```powershell
iex(irm xerifetech.com/xpc)
```

(Sem a barra reta `|`, que é difícil de achar em muitos teclados. Quem preferir, o formato `irm xerifetech.com/xpc | iex` faz a mesma coisa.)

O comando baixa a versão portátil **mais nova** daqui do GitHub, confere o arquivo com o **SHA-256 oficial** publicado na release e abre o XPC Booster (clique em **Sim** no aviso do Windows). Na próxima vez ele reaproveita o arquivo se ainda for a versão mais nova. Nada fica instalado.

Se o site estiver fora do ar, use o endereço direto do GitHub:

```powershell
iex(irm https://raw.githubusercontent.com/XerifeTech-code/xpc-booster/main/xpc.ps1)
```

Quer baixar o instalador em vez do portátil? Rode antes `$env:XPC_INSTALAR=1`.
O código do comando está em [xpc.ps1](xpc.ps1): leia antes de rodar, se preferir.

## Download e instalação

| Arquivo | Para quem |
|---|---|
| [**XPC-Booster-Instalador.exe**](../../releases/latest/download/XPC-Booster-Instalador.exe) | Instala com atalho na área de trabalho e no menu Iniciar |
| [**XPC-Booster-Portatil.exe**](../../releases/latest/download/XPC-Booster-Portatil.exe) | Roda sem instalar (bom para pendrive) |

1. Baixe um dos arquivos acima (ou veja todas as versões em [Releases](../../releases)).
2. Abra e clique em **Sim** quando o Windows pedir permissão de administrador.
3. Se aparecer "O Windows protegeu o computador", clique em **Mais informações › Executar assim mesmo** (o programa não tem assinatura digital paga).

## Novidades da 1.7.0

> **1.7.1:** corrige o aviso de administrador, que podia continuar aparecendo com o programa já aberto como administrador. Se ele abrir sem a permissão, agora pede ao Windows sozinho.

- **Monitor ao vivo:** processador, memória, placa de vídeo, disco, internet e temperaturas em tempo real.
- **"Por que meu PC está lento?":** acha o culpado e já oferece a correção.
- **Turbo automático:** liga quando o jogo abre e desliga quando ele fecha.
- **FPS na tela** (Ctrl + Shift + F10), com média, quedas e comparação antes e depois por jogo.
- **Teste de conexão para jogos** (ping, oscilação e perda) e **ajustes sugeridos por jogo**.
- **Mapa do disco** e **mover jogos e pastas** para outro disco sem reinstalar.
- **Tradutor de tela azul**, **proteções do computador** (inicialização segura, TPM, BitLocker) e **programas suspeitos**.
- **Consertos rápidos:** som, impressora, Bluetooth, Microsoft Store e atualizações do Windows.
- **Histórico** com data e botão para voltar cada item.
- **Guardar e reinstalar os drivers**, **exportar e importar as configurações** e **voltar para a versão anterior**.
- **Perfis novos** (PC fraco, Trabalho e Notebook na bateria), tema claro, cores, letras maiores, **inglês e espanhol**.
- **Ícone perto do relógio** e avisos de disco cheio ou com sinais de falha.

## Recursos

- **Check-up de saúde** com nota de 0 a 100: discos (SMART), espaço, memória, bateria, temperatura, drivers com erro, travamentos, antivírus, firewall e atualizações. Itens podem ser ignorados.
- **78 otimizações** nos perfis Recomendado, Gamer, PC fraco, Trabalho, Notebook na bateria e Máximo, com cópia de segurança e ponto de restauração, incluindo opcionais avançados para deixar o Windows mais leve (menos processos svchost, memória, timer de jogos, VBS, NVMe nativo e mais).
- **Aba Placa de vídeo:** debloat e ajustes para AMD, NVIDIA e Intel (telemetria, apps extras, overlay, ULPS, MPO), limpar cache de sombreadores e reiniciar o driver de vídeo.
- **Limpeza do sistema** (16 categorias, com Discord, Steam, Epic, Adobe e editores) e **arquivos grandes, duplicados e downloads velhos**, sempre para a Lixeira.
- **Central de Drivers** com busca e instalação.
- **Tela:** overclock de Hz com teste que volta sozinho em 15 s, "achar o máximo sozinho" e ajuste de cor.
- **Jogos:** Turbo de jogo, detector de jogos (Steam, Epic, GOG, Xbox, Riot, EA, Ubisoft, Battle.net) e teste de DNS.
- **Velocidade:** teste antes e depois com ganho em % e relatório do PC.
- **Programas:** pós-formatação (41 programas via winget, kits prontos), atualizar e desinstalar com caça às sobras.
- **Inicialização, apps pré-instalados, ferramentas de reparo** e **manutenção automática semanal**.
- **Atualização automática:** ao abrir, o programa confere a última versão aqui do GitHub, baixa, confere o SHA-256 e se atualiza sozinho (instalador ou portátil).

## Tour com imagens

| | |
|---|---|
| ![Otimizações com perfis](docs/imagens/02-otimizacoes.png) | ![Limpeza do sistema](docs/imagens/03-limpeza.png) |
| ![Overclock de tela](docs/imagens/04-tela-hz.png) | ![Teste de Hz que volta sozinho](docs/imagens/05-teste-hz.png) |
| ![Turbo de jogo](docs/imagens/06-turbo.png) | ![Teste de velocidade antes e depois](docs/imagens/07-velocidade.png) |
| ![Pós-formatação](docs/imagens/08-pos-formatacao.png) | ![Central de Drivers](docs/imagens/09-drivers.png) |
| ![Monitor ao vivo](docs/imagens/10-monitor.png) | ![Diagnóstico: por que meu PC está lento](docs/imagens/11-diagnostico.png) |
| ![Mapa do disco](docs/imagens/12-mapa-do-disco.png) | ![FPS na tela com comparação por jogo](docs/imagens/13-fps.png) |
| ![Consertos rápidos](docs/imagens/14-consertos.png) | ![Histórico com desfazer por item](docs/imagens/15-historico.png) |
| ![Tradutor de tela azul](docs/imagens/17-tela-azul.png) | ![Teste de conexão para jogos](docs/imagens/18-conexao.png) |
| ![Ajustes: idioma, tema e cores](docs/imagens/16-ajustes.png) | |

> As imagens usam um computador e dados de exemplo.

## Como funciona por dentro

1. **Check-up:** lê processador, placa de vídeo, discos, tipo de PC e versão do Windows.
2. **Filtro:** esconde o que não serve para aquela máquina.
3. **Guarda o antes:** cria ponto de restauração e salva cada valor original em `C:\ProgramData\XPC Booster\backup.json`.
4. **Aplica:** com o PowerShell do próprio Windows (registro, serviços, tarefas agendadas, energia, rede, inicialização).
5. **Desfaz igual:** "Desfazer" devolve o valor salvo, item por item.

Feito em **Electron** (interface) + **PowerShell** embutido (ações no sistema). O processo da interface roda isolado (`contextIsolation`, `sandbox`) e só conversa com o sistema por canais definidos em `preload.js`.

## Compilar a partir do código

Requisitos: Windows 10/11 e [Node.js](https://nodejs.org) 20 ou mais novo.

```bat
build.bat
```

Gera em `dist\` o instalador e a versão portátil. Para rodar sem compilar: `rodar.bat`. Testes: `npm test`.

## Estrutura do projeto

```
main.js            janela, permissões e canais (IPC)
preload.js         ponte segura entre interface e sistema
renderer/          interface (HTML, CSS, JS)
idiomas/           traduções (inglês e espanhol)
src/               lógica: catálogo, motor de otimização, limpeza, drivers, tela, jogos, saúde...
test/              testes automáticos (catálogo, motor, limpeza, EDID)
assets/            ícone
build/             gerador do ícone e limpeza do dist
docs/imagens/      imagens deste README
```

## Segurança e privacidade

- Tudo que o programa muda fica registrado e pode ser desfeito; antes de otimizar há ponto de restauração.
- Não desliga antivírus, firewall nem o controle de conta de usuário (UAC).
- Arquivos apagados pelas telas Arquivos e Programas vão para a Lixeira.
- Check-up e medições ficam só no seu computador.
- Ao fechar, abre o canal da Xerife Tech no YouTube no máximo uma vez por semana.

## Grátis, com patrocinadores

O XPC Booster **não é pago**: é completo e grátis para todos. Os anúncios são de patrocinadores e ajudam a manter o projeto. Quem quiser pode apoiar com um Pix de R$ 10: os anúncios somem e a pessoa recebe uma chave que vale em qualquer computador. Nenhuma função fica bloqueada para quem não apoia.

## Licença e créditos

Gratuito para usar e compartilhar sem modificar. Veja [LICENCA.txt](LICENCA.txt).

Criado por **Xerife Tech** · [youtube.com/@xerifetech](https://www.youtube.com/@xerifetech)
