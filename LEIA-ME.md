# XPC Booster — Xerife Tech

Otimizador universal para Windows 10 e 11: otimizações reversíveis, limpeza, central de drivers, programas da inicialização, apps pré-instalados e ferramentas de reparo.

## Compilar
Rodar `build.bat`. Sai em `dist\`:
- `XPC-Booster-<versão>-instalador.exe` (instala para todos os usuários, atalho na área de trabalho)
- `XPC-Booster-<versão>-portatil.exe`

Os dois pedem administrador ao abrir (precisa para mexer no sistema).

## O que tem
- **v1.5.0**: atualizador automático pelas Releases do GitHub (aviso no topo, confere SHA-256, instalador em silêncio /S --force-run ou troca do portátil; `[obrigatória]` nas notas da release deixa sem o botão "Depois"; `XPC_FINGIR_VERSAO` para testar) e anúncio 728x90 da Adsterra no Início e na espera dos drivers, vindo de `xerifetech.com/xpc-anuncio-728` (plugin da ponte).
- **v1.4.0**: aba **Placa de vídeo** (debloat AMD/NVIDIA/Intel, cache de sombreadores, reiniciar driver) e 21 opcionais novos: svchost agrupado (0x04000000), compressão de memória, núcleo na RAM, apps em 2º plano, timer de jogos, núcleos ativos, armazenamento reservado, cache de gravação do SSD (notebook), HD sem indexação, otimização semanal de discos, atualizadores do Edge/Office, serviços extras, VBS, Spectre/Meltdown e driver NVMe nativo (experimental, bloqueado com BitLocker).
- **v1.3.0**: botão **Ignorar** em cada item do check-up (sai da nota; fica salvo e dá para voltar a contar) e **Pós-formatação**
  na tela Programas: 41 programas via winget em 8 grupos + kits básico/gamer/trabalho, mostra o que já está instalado.
- **v1.2.0**: limpeza da placa de vídeo (NVIDIA/AMD/Intel + correção MPO), tarefas de telemetria do Windows, rede para jogos,
  programas de fábrica (Lenovo/HP/Dell/Acer/ASUS), navegadores leves; tela **Jogos** (Turbo com volta ao normal, detector de jogos com
  placa de vídeo forte + prioridade alta, teste de DNS); **Velocidade** (antes x depois) e relatório HTML; **Arquivos** (grandes,
  duplicados, downloads velhos, sempre para a Lixeira); **Programas** (desinstalar com sobras, atualizar via winget);
  manutenção automática semanal (tarefa agendada, --manutencao).
- **Início com check-up de saúde** (nota 0–100): discos (SMART: saúde, desgaste, temperatura), espaço, RAM, bateria,
  temperatura, dispositivos com erro, travamentos em 30 dias, tempo ligado/reinício pendente, antivírus, firewall,
  última atualização, programas na inicialização e lixo. Cada problema tem botão "Resolver" que leva à tela certa.
  A barra de otimização reconhece ajustes que já estavam ativos no Windows ("já ativo").
- **Tela**: troca de Hz, overclock de tela por EDID_OVERRIDE (mesmo método do CRU) com teste de 15 s que volta sozinho,
  "Achar o máximo sozinho" (sobe de 5 em 5 Hz), "Remover overclock" (volta à ficha de antes do XPC, guardada em
  `C:\ProgramData\XPC Booster\tela.json`) e cor da tela (temperatura, brilho, contraste via gamma; opcional ao ligar).
- **Otimizações** (42, em 8 grupos) com perfis Recomendado / Jogos / Máximo. Cada uma guarda o valor anterior em
  `C:\ProgramData\XPC Booster\backup.json`; "Desfazer" volta exatamente ao original. Ponto de restauração antes (opcional, ligado).
  O app esconde o que não serve para o PC (ex.: SysMain só com Windows em SSD; menu clássico só no Windows 11).
- **Limpeza**: temporários, lixeira, cache de navegadores (sem senhas/logins), sobras de atualizações, otimização de entrega,
  relatórios de erro, logs, shaders, miniaturas, cache de apps, recentes e DNS. Trava de segurança: nunca apaga raiz de disco.
- **Drivers**: procura e instala drivers novos para o hardware. A origem não aparece na interface.
  Firmware/BIOS vem desmarcado com aviso de tomada.
- **Inicialização**: liga/desliga programas que abrem com o Windows (mesmo método do Gerenciador de Tarefas).
- **Apps pré-instalados**: remove apps conhecidos que vêm com o Windows (lista fixa, só os que existem no PC).
- **Ferramentas**: ponto de restauração, otimizar discos (TRIM/desfrag), reparar Windows (DISM+SFC), limpar componentes,
  consertar ícones, reparar internet, liberar RAM, Limpeza de Disco.
- **Canal**: abre youtube.com/@xerifetech no primeiro uso e depois no máximo 1 vez por semana, ao fechar o app.

## Fica de fora de propósito (universal = seguro)
Antivírus, firewall, UAC, overclock de tela, limites de processador e bloqueio de drivers: são específicos de cada máquina ou deixam o PC inseguro.

## Testes
`npm test` (catálogo, motor em chave de teste do registro, limpeza em pasta de teste).
`node test/test-real-leitura.js --drivers` (só leitura no PC real: sintaxe de todos os scripts, info, análise, drivers).
Prints das telas: `set XPC_PRINT=pasta` e `npm start` (só no modo desenvolvimento).
