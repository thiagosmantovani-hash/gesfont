# GESFONT

Gestão de fontes para Mac (também roda em Windows e Linux). Organiza a biblioteca por cliente, ativa e desativa fontes sem instalar nada de forma definitiva, encontra e resolve duplicadas, navega pelo Google Fonts, mostra glifos e recursos OpenType, compara fontes e testa combinações de título e texto.

**Site para baixar:** https://thiagosmantovani-hash.github.io/gesfont/

## Instalar

1. Abra a [última versão](https://github.com/thiagosmantovani-hash/gesfont/releases/latest) e baixe o `.dmg`:
   - `GESFONT-x.y.z-arm64.dmg` para Macs com chip Apple (M1 em diante);
   - `GESFONT-x.y.z.dmg` para Macs Intel.
   Precisa do macOS 12 (Monterey) ou mais novo.
2. Abra o `.dmg`. A janela mostra o GESFONT e o atalho da pasta **Aplicativos**: arraste um para o outro. Ele precisa ficar em Aplicativos para conseguir se atualizar sozinho e abrir junto com o Mac. Se você abrir o app direto do `.dmg` ou de Downloads, ele oferece **Mover para Aplicativos** e se reabre de lá.
3. Na primeira abertura, o macOS avisa que não pôde verificar o desenvolvedor, porque o app não tem certificado pago da Apple. Clique em **OK**, vá em Ajustes do Sistema > Privacidade e Segurança e clique em **Abrir mesmo assim**. Isso só acontece uma vez.

Depois disso, as versões novas chegam sozinhas (veja Atualizações automáticas).

## Rodar a partir do código

Para testar mudanças no código antes de publicar, com Node.js 22 ou mais novo:

```
npm install
npm start
```

Para gerar o `.dmg` no seu Mac sem publicar: `npm run dist:mac` (os arquivos ficam em `dist/`).

## Pasta GESFONT

Na primeira abertura o app cria a pasta `GESFONT` na sua pasta de usuário (`Macintosh HD > Usuários > seu nome > GESFONT`).

- As pastas dentro dela aparecem na barra lateral, em **Pastas**, como uma árvore. Clicar no título **Pastas** mostra tudo o que está na GESFONT.
- Crie, renomeie e apague pastas pelo app (botão + e botão direito) ou direto no Finder. Os dois lados ficam sincronizados.
- Para organizar, arraste uma família da lista para uma pasta da barra lateral, ou use o botão direito e **Mover para pasta**. Os arquivos são movidos de verdade. Fontes ativas continuam ativas e nomes de família alterados continuam valendo.
- Arquivos de fonte arrastados do Finder para uma pasta da barra lateral, ou soltos na janela com uma pasta aberta, vão para essa pasta.
- Arraste fontes para essa pasta pelo Finder e elas aparecem no app sozinhas.
- Arquivos soltos arrastados para a janela do app são copiados para lá. Se já existir um arquivo idêntico, a cópia é pulada.
- Fontes baixadas do Google Fonts ficam na subpasta `Google Fonts`.
- Pastas de fora da GESFONT (do servidor, do Dropbox) podem ser adicionadas em **Outras pastas**. Elas são lidas no lugar, sem mover nada. Arrastar uma família delas para uma pasta da GESFONT copia os arquivos.
- Para usar outra pasta principal, vá em Ajustes e clique em **Alterar…**. Os arquivos não são copiados e a pasta antiga não é apagada.

## Como a ativação funciona

- Ativar uma fonte copia o arquivo para `~/Library/Fonts`. O macOS reconhece na hora e a fonte aparece em todos os apps.
- Desativar apaga só essa cópia. O arquivo original continua na pasta dele.
- Fontes que você instalou por fora do GESFONT nunca são removidas.
- Alguns apps (Adobe, Figma desktop) só atualizam a lista de fontes depois de reabertos.

No Windows a cópia vai para a pasta de fontes do usuário e é registrada no registro do usuário. No Linux vai para `~/.local/share/fonts/gesfont`.

## O que dá para fazer

**Lista e grade.** Os botões no começo da barra alternam entre a lista (prévia com texto longo) e a grade (um glifo por família, com nome, formato e número de estilos). Na grade, o círculo mostra o estado: vazio está inativa, verde cheio está ativa, contorno verde está parcialmente ativa e tracejado está no Google Fonts sem download. Na lista, o interruptor fica verde quando a família está ativa. Clique no círculo para ativar ou desativar. O caractere da grade se troca no campo de texto.

**Duplicadas.** A aba lista os estilos que aparecem em mais de um arquivo, com versão, formato, tamanho, data e pasta, e marca os arquivos idênticos. Em cada grupo dá para manter um arquivo e mandar os outros para a Lixeira, ou usar **Resolver todas**, que mantém a versão mais nova em formato instalável. Quando os arquivos são iguais, fica o original da sua pasta e a cópia sai. A segunda aba sugere famílias com nomes quase iguais (por exemplo "Open Sans" e "OpenSans") para mesclar. Tudo vai para a Lixeira do sistema e pode ser recuperado. Fontes do sistema não são apagadas.

**Renomear e mesclar famílias.** Clique com o botão direito numa família e escolha **Renomear família** ou **Mesclar com outra família**. Os arquivos não mudam, só o agrupamento no app. Para desfazer, use **Restaurar nome original** no mesmo menu, ou **Restaurar** em Ajustes para desfazer tudo.

**Coleções por cliente.** Crie uma coleção, arraste famílias para ela na barra lateral ou use o botão +. Cada coleção tem um tom de cinza, ativa ou desativa tudo de uma vez e exporta os arquivos das fontes para uma pasta. Em Ajustes dá para exportar e importar as coleções num arquivo, para guardar uma cópia ou levar para outro Mac.

**Tags.** Pelo menu de uma família (botão direito, **Tags…**) você cria tags livres, como estilo, uso ou cliente. As tags aparecem na barra lateral e entram na busca. As tags automáticas (classificação e variável) e as do Google Fonts podem ser ocultadas em Ajustes.

**Fontes do sistema: Nativas e Verificação.** Ao abrir, o GESFONT varre todas as pastas de fontes do computador e separa o que encontrou em dois grupos:

- **Nativas** são as fontes do próprio sistema operacional (no Mac, as de `/System/Library/Fonts` e as que o macOS baixa sob demanda). Ficam sempre ativas e não podem ser movidas nem apagadas, nem pelo GESFONT. A aba Nativas mostra todas, com cadeado. Dá para ver, comparar, combinar e pôr em coleções.
- **Instaladas** são as que alguém instalou depois, por fora do GESFONT: em `~/Library/Fonts` (só o seu usuário) ou em `/Library/Fonts` (todos os usuários). Elas ficam ativas o tempo todo. A aba **Verificação** lista cada família com uma decisão: **Manter** onde está, **Mover para a GESFONT** (para a pasta "Importadas do sistema", com a opção de continuar ativa, agora controlada pelo app) ou **Apagar** (vai para a Lixeira). Nada muda até você clicar em **Aplicar decisões**. Fontes instaladas para todos os usuários pedem a senha do Mac uma vez. As que você mantém saem da lista e ficam na aba Mantidas, de onde dá para revisar de novo. Quando alguém instala uma fonte nova no sistema, o GESFONT percebe e ela aparece na Verificação.

**Combinar.** Teste título, subtítulo e texto juntos. O painel lateral tem uma seção para cada etapa do texto, que abre e fecha. Em cada uma você escreve o texto numa caixa (o modelo já vem pronto, e **Usar modelo** volta a ele) e escolhe fonte, estilo, tamanho, entrelinha, espaçamento entre caracteres e caixa (original, alta ou baixa). No texto, cada linha vira um parágrafo, e dá para mudar ou apagar o texto do botão. Em **Cores** há seis combinações prontas (Neutro, Noite, Areia, Oceano, Floresta e Vinho) e campos para fundo, título, subtítulo, texto, botão e texto do botão, pelo seletor ou pelo código hexadecimal. As cores mudam só as cores: a estrutura do layout é a mesma. Abaixo do layout, o app mostra o contraste de cada cor com o fundo e avisa quando fica ruim de ler. São cinco formatos: **Página** (livre) e quatro artes em tamanho real, **Horizontal** 1920×1080, **Vertical** 1080×1920 (stories e reels), **Retrato** 1080×1440 e **Quadrado** 1080×1080, todas com o mesmo layout da página. As artes são reduzidas para caber na tela, e a legenda embaixo mostra a escala da prévia e os tamanhos reais na arte (o dobro dos tamanhos escolhidos, como uma tela de celular em 2x). **Copiar especificação** copia fontes, tamanhos, entrelinhas, espaçamentos, caixa e cores em texto, pronto para mandar para o cliente ou para a equipe. As combinações salvas guardam tudo isso.

**Paletas.** Um gerador de paletas e um círculo cromático, ligados ao Combinar. No modo **Gerador**, a tela mostra de 2 a 10 cores lado a lado, com o código e um nome descritivo de cada uma. **Espaço** (ou o botão **Gerar**) cria uma paleta nova, com saturação calibrada a partir de paletas populares; o cadeado trava as cores que você quer manter e as novas passam a combinar com elas. Em **Harmonia** dá para escolher como as cores são geradas: automático, análogas, monocromática, complementares, complementar dividida, tríade ou quadrado. Passando o mouse numa cor aparecem as ferramentas: remover, tons (a mesma cor do escuro ao claro), arrastar para mudar de lugar, copiar o código, seletor de cor e travar. Clique no código para digitar outro. O **+** entre duas cores adiciona a cor do meio. Cmd+Z e Cmd+Shift+Z desfazem e refazem. No modo **Círculo cromático**, inspirado no círculo dos pintores (vermelho, amarelo e azul, em que o complemento do vermelho é o verde), você arrasta a matiz principal no círculo, escolhe o esquema (monocromática, análogas, complementar, complementar dividida, tríade, tétrade ou quadrado), a distância entre as matizes e o tom (vivo, pastel, escuro ou suave). Cada matiz mostra cinco tons; clique nos tons para montar a paleta e use **Levar ao gerador**. **Importar** aceita o link de uma paleta dos sites de paletas mais usados ou uma lista de códigos, e colar um link desses em qualquer lugar da tela também importa. **Exportar** copia os códigos, as variáveis CSS ou um link da paleta. Abaixo das cores, a prévia mostra a paleta aplicada às fontes do Combinar, com o contraste de cada etapa do texto. O app distribui as cores sozinho (fundo, título, subtítulo, texto, botão e texto do botão) escolhendo combinações com boa leitura; quando a paleta não tem uma cor legível para alguma etapa, ele ajusta a claridade dessa cor e marca com asterisco. Dá para escolher fundo claro ou escuro. **Usar no Combinar** leva as cores para lá. As dezesseis sugestões para começar aparecem em quadrados, quatro por fileira. As paletas salvas ficam na lista ao lado e também aparecem na seção Cores do Combinar, em **Suas paletas**, junto com **Gerar cores** e **Abrir no gerador**.

**Google Fonts, glifos e comparar** continuam como na versão anterior.

## Atualizações automáticas

A atualização automática vem ligada. O GESFONT procura versão nova nas [Releases deste repositório](https://github.com/thiagosmantovani-hash/gesfont/releases) ao abrir e a cada seis horas. Quando encontra, abre um aviso no centro do app, com as novidades, que bloqueia o uso até você escolher: **Atualizar agora** ou **Agora não** (o X e a tecla Esc também adiam). Nada é baixado sem você aceitar. Se aceitar, o aviso mostra o progresso: o app baixa, confere a integridade do arquivo (SHA-512), fecha, troca o GESFONT.app em Aplicativos pela versão nova e abre de novo. Dá para continuar usando enquanto baixa. Se adiar, fica um lembrete no rodapé da barra lateral com o botão **Atualizar**, que reabre o aviso, e o app pergunta de novo na próxima vez que abrir. Com a janela fechada (app na barra de menus), o aviso chega como notificação do macOS. Para desligar a procura automática, vá em Ajustes > Atualizações. **Verificar atualizações…**, no menu GESFONT, procura na hora mesmo com ela desligada.

O motor de atualização é o `electron-updater`, o equivalente ao Sparkle para apps Electron. O Sparkle em si é para apps nativos do macOS e não roda dentro do Electron. Como o app não tem certificado Developer ID, o macOS não deixa o atualizador padrão trocar o app, por isso o GESFONT usa um instalador próprio (`main/updater.js`) que faz a troca depois de conferir o arquivo. Se algo impedir a troca (app fora de Aplicativos, sem permissão de escrita), o aviso vira **Baixar** e abre a página da versão.

### Publicar uma versão nova

A automação `.github/workflows/release.yml` gera os instaladores num Mac do GitHub (chip Apple e Intel), confere tudo e só então publica a Release com o arquivo `latest-mac.yml`, que é o que os apps instalados consultam. São duas etapas em máquinas separadas: a montagem instala as dependências sem permissão de escrita e sem acesso a segredos, e a publicação não instala nada do npm, assina as atualizações e publica. A conferência abre cada `.dmg` e exige o atalho para Aplicativos e o layout da janela, valida a assinatura e abre o app em modo de teste (`--selftest`) para ver se a interface carrega. Se algo falhar, nada é publicado e os apps instalados não recebem a versão.

1. Faça as mudanças no código e aumente `"version"` no `package.json` (por exemplo, de 2.1.0 para 2.1.1). Os apps só atualizam para um número maior que o instalado.
2. Escreva as novidades em `build/release-notes.md`, uma por linha. Elas aparecem na página da versão e no aviso que o app mostra antes de atualizar.
3. Envie para a branch `main`. A automação percebe o número novo e começa sozinha. Se o número não mudou, ela não publica nada.
4. Em uns 10 minutos a versão aparece em Releases. Os Macs com o GESFONT recebem a atualização na próxima consulta, em até seis horas, ou na hora com **Verificar atualizações…**.

Para acompanhar ou rodar de novo à mão: aba **Actions** > **Publicar versão** > **Run workflow**.

### Assinatura das atualizações

Cada versão pode sair assinada com uma chave Ed25519. A chave privada fica só no segredo `GESFONT_UPDATE_KEY` do repositório (Settings > Secrets and variables > Actions) e é usada apenas no passo "Assinar atualizações" da publicação, que grava um `.sig` ao lado de cada `.zip`. A chave pública fica em `main/update-key.js` (`PUBLIC_KEY`). Enquanto ela estiver vazia, o app aceita versões sem assinatura; depois de preenchida, o app só instala versões assinadas e a publicação para se o segredo faltar ou não corresponder à chave do app.

Se a chave privada se perder, os apps instalados deixam de se atualizar sozinhos: gere outra, publique uma versão com a chave pública nova e instale essa versão manualmente pela página de downloads.

### Se um dia tiver o certificado da Apple

Com o Apple Developer Program (US$ 99 por ano) o app passa a abrir sem o aviso de desenvolvedor e usa o atualizador padrão. Para ativar: apague `"identity": null` do `package.json` e crie em Settings > Secrets and variables > Actions os segredos `CSC_LINK` (certificado .p12 em base64), `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` e `APPLE_TEAM_ID`, repassando-os no passo "Gerar instaladores" da automação.

## Ajustes

A engrenagem no rodapé da barra lateral abre os ajustes:

- **Pasta principal:** onde fica e como trocar.
- **Exibição das fontes:** tamanho padrão da prévia, velocidade de rolagem, agrupar ou não em famílias, restaurar nomes originais.
- **Textos de exemplo:** um por linha. A primeira linha é o texto padrão das prévias.
- **Comportamento do app:** manter na barra de menus ao fechar, iniciar com o sistema (mostra se está funcionando), iniciar oculto, mover para Aplicativos (quando o app está fora de lá) e desativar todas as fontes ao sair.
- **Aparência:** automático, claro ou escuro.
- **Coleções:** importar e exportar.
- **Tags:** ocultar tags automáticas ou do Google Fonts.
- **Atualizações:** atualizar automaticamente e verificar agora.
- **Ativação:** pasta de destino, desativar todas, ler de novo as fontes do sistema.

## Atalhos

| Atalho | Ação |
| --- | --- |
| Cmd+O | Adicionar pasta |
| Cmd+Shift+O | Importar arquivos |
| Cmd+Shift+G | Abrir a pasta GESFONT no Finder |
| Cmd+N | Nova coleção |
| Cmd+F | Buscar |
| Cmd+L e Cmd+G | Lista e grade |
| Cmd+1 a Cmd+7 | Biblioteca, Nativas, Google Fonts, Comparar, Combinar, Duplicadas, Verificação do sistema |
| Cmd+8 | Paletas |
| Espaço | Gerar uma paleta nova (na aba Paletas) |
| Cmd+ e Cmd- | Aumentar e diminuir a prévia |
| Cmd+R | Atualizar pastas |
| Cmd+, | Ajustes |
| Esc | Voltar dos detalhes |

## Abrir junto com o Mac

Com **Iniciar com o sistema** ligado, o GESFONT grava o item de início `~/Library/LaunchAgents/com.thiagomantovani.gesfont.login.plist`, que abre `/Applications/GESFONT.app` quando você entra no Mac. Ele aparece em Ajustes do Sistema > Geral > Itens de Início como GESFONT. O app confere e regrava esse item toda vez que abre, então ele continua valendo depois de cada atualização. Até a versão 2.5 o app usava o registro padrão do Electron, que dependia da assinatura do app e parava de funcionar a cada versão nova de um app sem certificado da Apple. Para funcionar, o GESFONT precisa estar em Aplicativos.

## Segurança

- A interface roda isolada (`contextIsolation`, `sandbox`, sem Node), com política de conteúdo restrita, sem navegação, sem janelas novas e sem permissões de câmera, microfone ou localização.
- Tudo que a interface pede ao sistema passa por conferência: caminhos são normalizados antes de comparar, só arquivos da biblioteca vão para a Lixeira, só pastas conhecidas abrem no Finder, nomes de pasta não podem sair da pasta GESFONT.
- A Verificação do sistema só mexe em fontes fora das pastas nativas. Quando precisa da senha de administrador, o próprio app copia a fonte para o destino e a senha serve só para apagar o original: nenhum comando de administrador mexe em pastas do usuário. Os comandos vão direto no pedido de senha, sem arquivo intermediário, e caminhos que passam por atalhos são recusados.
- As atualizações só são baixadas das Releases deste repositório e só são instaladas se o SHA-512 do arquivo bater com o publicado. Com a assinatura ligada (veja Assinatura das atualizações), também precisam de uma assinatura Ed25519 válida: quem conseguir publicar uma Release sem a chave privada não consegue entregar uma versão aos apps instalados.
- Arquivos de fonte são conferidos antes de usar: coleções TTC/OTC adulteradas são recusadas e arquivos acima de 256 MB não são lidos. A leitura acontece em processos de trabalho separados, com limite de tempo (30 segundos) e de memória: um arquivo que trave ou esgote a memória derruba só esse processo, que é recriado.
- Só a página do próprio app, na janela principal, pode fazer pedidos ao sistema. Links de licença e de designer, que vêm de dentro do arquivo da fonte, pedem confirmação antes de abrir.
- O app sai com as travas de segurança do Electron (fuses): não roda como Node, ignora `NODE_OPTIONS` e depuração por linha de comando, só carrega o código empacotado e confere a integridade dele. A criptografia de cookies fica desligada de propósito: o app não usa cookies nem login, e ligada ela fazia o macOS pedir a senha das chaves ("GESFONT Safe Storage") a cada versão nova, porque sem o certificado da Apple cada versão tem uma assinatura diferente.
- Os ganchos de teste (`GESFONT_DATA`, `GESFONT_UPDATE_*`) só valem rodando a partir do código, nunca no app instalado.

## Onde ficam os dados

A biblioteca, as coleções, as tags, as combinações e paletas salvas, os nomes de família alterados e os ajustes ficam em `~/Library/Application Support/GESFONT/gesfont.json`. As fontes ficam na pasta GESFONT e nas pastas que você adicionou.

## Estrutura do código

```
main/            processo principal (Node)
  main.js        janela, menu, pasta principal e subpastas, Lixeira, barra de menus, comunicação com a interface
  updater.js     atualizações automáticas (electron-updater e instalador próprio para Mac)
  update-key.js  chave pública e conferência da assinatura das atualizações
  launch.js      mover para Aplicativos e abrir junto com o sistema
  system.js      fontes do sistema: nativas, instaladas e as decisões da Verificação
  scanner.js     leitura das pastas e índice da biblioteca
  font-parse.js  leitura dos arquivos de fonte (fontkit)
  font-pool.js   processos de trabalho que leem as fontes, com limite de tempo e memória
  font-worker.js o processo de trabalho
  activator.js   ativação e desativação por sistema operacional
  google.js      catálogo e downloads do Google Fonts
  ttc.js         extrai faces de arquivos TTC para a prévia
  store.js       persistência em JSON
  preload.js     ponte segura entre interface e sistema
  assets/        ícone da janela e da barra de menus
renderer/        interface (HTML, CSS e JavaScript sem build)
  app.js         barra lateral, monograma, navegação, aviso de atualização
  folders.js     árvore de pastas da GESFONT, mover fontes entre pastas
  state.js       estado, ações, duplicadas, tags, nomes de família
  components.js  linha e card de família, menu de contexto, seletores
  lib/color.js   cores: OKLCH, contraste, nomes, geração de paletas e distribuição no Combinar
  views/         listas e grade, detalhes, comparar, combinar, paletas, duplicadas, verificação, ajustes
docs/                  site de download (GitHub Pages), lê a última Release pela API
build/icon.png         ícone do app
build/adhoc-sign.js    assinatura ad-hoc do app no Mac
build/sign-update.js   assina as atualizações na publicação
build/background*.png  fundo da janela do instalador (.dmg)
.github/workflows/     automação que gera e publica as versões
```
