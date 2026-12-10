# Mundo Divertido — Design System & Referência de UI/UX (Multi-Dispositivo)

Este documento define o sistema de design, os tokens visuais, o comportamento responsivo e as regras de engenharia para o PWA offline-first **Mundo Divertido**, projetado para rodar perfeitamente em **qualquer tamanho de tela e orientação** (celulares em modo retrato ou paisagem, tablets e computadores/desktops).

Os arquivos HTML e PNG presentes na pasta `design_reference/` servem como referência visual fiel de identidade, paleta, tipografia e estilo dos componentes. **Os tamanhos fixos presentes nesses HTMLs de referência (como `1024px` ou grids fixos de 4 colunas) devem ser adaptados para layout fluido e responsivo conforme as regras abaixo.**

---

## 1. Estratégia Multi-Dispositivo & Breakpoints

O aplicativo deve se adaptar automaticamente sem quebrar layout, sem cortar elementos e sem gerar scroll acidental durante o jogo:

| Faixa / Dispositivo | Breakpoint Tailwind | Comportamento Esperado |
| :--- | :--- | :--- |
| **Celular (Retrato)** | Padrão (`< 640px`) | Interface compacta, grids empilhados no Painel dos Pais, botões táteis proporcionais e respeito às áreas seguras (`safe-area-inset`). |
| **Celular (Paisagem / Altura Baixa)** | `landscape` / `max-h-[520px]` | Header reduzido, paddings enxutos e cards dimensionados com `min-h-0 flex-1` para caber 100% na viewport sem barra de rolagem. |
| **Tablet (Retrato e Paisagem)** | `md:` (`768px`) / `lg:` (`1024px`) | Proporção clássica dos mockups de referência, alvos de toque grandes e respiro generoso. |
| **PC / Monitor Widescreen** | `xl:` (`1280px`) / `2xl:` (`1536px`) | Container centralizado (`max-w-[1280px]` no Painel e `max-w-[1120px]` nos jogos) para evitar cards esticados, com suporte completo a mouse (`hover`, `cursor-pointer`, `cursor-grab`). |

**Regras Globais de Viewport:**
- **Modo Criança:** Container raiz com `h-dvh w-full overflow-hidden flex flex-col` e suporte a `env(safe-area-inset-*)` para celulares com notch ou barra de gestos. Nenhum elemento de jogo pode vazar da tela.
- **Modo Pais:** Container raiz com `min-h-dvh w-full overflow-y-auto` para navegação confortável com rolagem vertical em qualquer dispositivo.
- **PWA Manifest:** Configurar `"display": "standalone"` e `"orientation": "any"` (nunca travar em paisagem).

---

## 2. Arquitetura Visual (Dual-Mode UI)

O aplicativo possui duas atmosferas visuais distintas que não devem se misturar:

1. **Modo Criança (Hub Inicial, Motor 1, Motor 2, Recompensa)**
   - **Estética:** Brinquedo físico tátil ("toy-like"), cores vibrantes, cantos arredondados (`rounded-md` no mobile até `rounded-xl` no tablet/PC) e profundidade 3D usando borda inferior grossa (`border-b-[5px] sm:border-b-[8px] lg:border-b-[10px]`) que afunda no clique/toque (`active:translate-y-1 active:border-b-2`).
   - **Zero barreira de leitura:** Telas de jogo não dependem de texto; a interação é guiada por imagem, cor, animação e voz.
   - **Alvos de toque acessíveis:** Mínimo de `48px × 48px` em telas pequenas de celular, escalando para `64px–80px` em tablets e desktops.

2. **Modo Pais (Painel Administrativo)**
   - **Estética:** Dashboard limpo, neutro e direto, fundo `#F8F9FA`, cards brancos com borda sutil `#DFE2EA` e sombra leve (`shadow-sm`).
   - **Tipografia funcional:** Uso predominante de `Nunito` e `tabular-nums` em métricas, durações e porcentagens.
   - **Proteção:** Acesso a partir do Hub Inicial protegido por portão parental (ex.: segurar o botão por 3 segundos ou desafio simples), funcionando tanto com toque quanto com clique do mouse.

---

## 3. Design Tokens (Tailwind Config)

Configurar localmente no projeto (zero dependência de CDN em produção):

### 3.1 Paleta de Cores

| Categoria | Token | Hex | Uso Principal |
| :--- | :--- | :--- | :--- |
| **Lúdicas + Sombra 3D** | `sun-yellow` / `-shadow` | `#FFD43B` / `#E6B400` | Estrelas preenchidas, botão de alto-falante, destaque festivo |
| | `bright-blue` / `-shadow` | `#339AF0` / `#1971C2` | Gradiente da festa, barra "Em descoberta" |
| | `joy-green` / `-shadow` | `#51CF66` / `#2F9E44` | Feedback de acerto, encaixe concluído, botão "Jogar de Novo" |
| | `coral-orange` / `-shadow` | `#FF7B54` / `#D9480F` | Confetes, bolhas, acentos lúdicos |
| | `party-purple` / `-shadow` | `#9775FA` / `#6741D9` | Ícone de nota musical, fundo da tela de festa |
| **Fundos** | `sky-top` -> `cream-bottom` | `#E8F6FF` -> `#FFFDF5` | Gradiente vertical padrão do Modo Criança |
| | `admin-bg` | `#F8F9FA` | Fundo do Painel dos Pais |
| **Semânticas** | `primary` / `on-primary` | `#0062A1` / `#FFFFFF` | Botões primários do Painel dos Pais, aba ativa, ícone home |
| | `primary-container` / `on-` | `#D1E4FF` / `#001D35` | Hover suave, botões secundários ("Prévia", "Ouvir"), badges |
| | `secondary` / `secondary-container` | `#2F9E44` / `#D3F9D8` | Status "Dominado", "Ativo no Hub", card encaixado |
| | `tertiary` / `tertiary-container` | `#D9480F` / `#FFE8CC` | Ícones de destaque ("Família e Casa", "Festas Musicais") |
| **Superfícies & Bordas** | `surface` / `on-surface` | `#FFFFFF` / `#181C21` | Cards, pills, texto principal |
| | `surface-variant` / `on-` | `#EEF1F8` / `#43474D` | Texto secundário, subtítulos |
| | `surface-container-low` / `container` | `#F8F9FA` / `#F1F3F5` | Subcards, trilho de barra de progresso, container das abas |
| | `outline` / `outline-variant` | `#C3C6CE` / `#DFE2EA` | Estrelas vazias, bordas de cards e separadores |
| **Feedback** | `success` / `warning` / `error` | `#2F9E44` / `#E67700` / `#DE3730` | Estados do sistema |

### 3.2 Tipografia Fluida

- **Display / Títulos Lúdicos (`font-display`, `font-headline`, `font-title`, `font-label`):** `Fredoka` (pesos `500`, `600`, `700`) — empacotada localmente (`.woff2`).
- **Corpo & Painel dos Pais (`font-body`):** `Nunito` (pesos `600`, `700`, `800`) — empacotada localmente (`.woff2`).
- **Ícones:** `Material Symbols Outlined` (preferir `FILL: 1` no Modo Criança) — empacotados localmente (fonte ou SVGs) para uso 100% offline.

**Escala Responsiva (usar `clamp()` ou classes responsivas Tailwind):**
- `display-lg`: `clamp(1.5rem, 3.5vw, 2.75rem)` (`24px` no celular -> `44px` no tablet/PC), peso `700`.
- `headline-lg`: `clamp(1.5rem, 3vw, 2.25rem)` (`24px` -> `36px`), peso `700`.
- `headline-md`: `clamp(1.25rem, 2.2vw, 1.75rem)` (`20px` -> `28px`), peso `600`.
- `title-lg`: `clamp(1.125rem, 2vw, 1.5rem)` (`18px` -> `24px`), peso `600`.
- `title-md`: `18px / 24px`, peso `700`.
- `body-lg`: `16px / 24px`, peso `600`.
- `body-md`: `14px / 20px`, peso `600`.
- `label-lg`: `clamp(0.95rem, 1.5vw, 1.125rem)`, peso `600`.
- `label-md`: `13px / 18px`, peso `700`.

### 3.3 Raios, Sombras e Animações

- **Border Radius:** `sm: 12px`, `DEFAULT: 18px`, `md: 24px`, `lg: 28px`, `xl: 36px`, `full: 9999px`.
- **Sombras Táteis:**
  - Card de jogo (`.toy-card`): `0 10px 24px rgba(24, 28, 33, 0.08)` + borda inferior 3D (`border-2 border-outline-variant border-b-[6px] sm:border-b-[10px]`).
  - Peça arrastável (`.draggable-piece`): `0 14px 28px rgba(24, 28, 33, 0.14)`, `cursor-grab active:cursor-grabbing`.
- **Transições:**
  - `state-change`: `120ms cubic-bezier(0.34, 1.56, 0.64, 1)` (efeito mola).
  - `surface-enter`: `280ms cubic-bezier(0.2, 0, 0, 1)`.
- **Animações CSS:**
  - `.speaker-pulse`: pulso suave (`scale(1)` -> `scale(1.06)`, `2.2s infinite`) no botão de áudio.
  - `.dancer-a` / `.dancer-b`: balanço e pulo alternados na tela de recompensa.
  - `.bubble`: flutuação suave com estouro ao toque/clique (`opacity: 0; scale(1.4)`).

---

## 4. Especificação das Telas (Com Adaptação Responsiva)

### 4.1 Header Compartilhado de Jogo (Motor 1 e Motor 2)
- `shrink-0 w-full flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-8 py-2 sm:py-4`.
- **Esquerda (Home):** Botão circular branco (`w-12 h-12 sm:w-14 sm:h-14 lg:w-16 lg:h-16`) com ícone `home` em `primary` e borda inferior tátil.
- **Centro (Pílula de Progresso):** Container branco `rounded-full` com **5 estrelas** (`text-2xl sm:text-4xl lg:text-5xl`: preenchidas em `sun-yellow`, vazias em `outline`) + ícone circular `party-purple` com `music_note`. Em telas muito estreitas (`< 380px`), reduzir o `gap` interno da pílula para nunca quebrar linha.
- **Direita (Ouvir de Novo):** Botão circular `sun-yellow` (`.speaker-pulse`, `w-14 h-14 sm:w-16 sm:h-16 lg:w-20 lg:h-20`) com ícone `volume_up`.

### 4.2 Motor 1 — "Cadê o X?" (`2._motor_1_cad_o_x.html`)
- **Fundo:** Gradiente vertical `from-sky-top to-cream-bottom`.
- **Área Central:** `flex-1 min-h-0 w-full max-w-[1040px] mx-auto p-3 sm:p-6 flex items-center justify-center`.
- **Grid Responsivo (sempre cabendo em `100%` da altura restante via `h-full` + `min-h-0`):**
  - **Modo 4 cards:** `grid-cols-2 grid-rows-2` em todos os dispositivos (`gap-3 sm:gap-5 lg:gap-7`).
  - **Modo 6 cards:**
    - Telas em Retrato (`portrait`, ex.: celular/tablet em pé): `grid-cols-2 grid-rows-3`.
    - Telas em Paisagem ou Desktop (`landscape` / `md:`): `grid-cols-3 grid-rows-2`.
- **Cards:** `.toy-card` flexível com `w-full h-full min-h-0 p-2 sm:p-4 lg:p-6 flex items-center justify-center`. A imagem interna deve usar `max-h-full max-w-full object-contain` para nunca estourar a altura do card em telas baixas.
- **Interação:** Toca o comando de voz ao iniciar a rodada. Acerto: feedback verde alegre + soma estrela; erro: leve tremor (shake) sem punição e registra estatística de reforço.

### 4.3 Motor 2 — "Encaixe na Sombra" (`3._motor_2_encaixe_na_sombra.html`)
- **Fundo:** Gradiente vertical `from-sky-top to-cream-bottom`.
- **Área Central:** `flex-1 min-h-0 w-full max-w-[1080px] mx-auto px-3 sm:px-6 pb-3 sm:pb-6 flex flex-col justify-evenly gap-3 sm:gap-6`.
- **Estrutura de 2 Faixas (3 alvos + 3 peças):**
  - **Telas Paisagem, Tablet e PC (`md:` ou `landscape`):** Duas linhas horizontais (`grid-cols-3 gap-3 sm:gap-6`), faixa superior com as 3 sombras e faixa inferior com as 3 peças arrastáveis, ambas respeitando `flex-1 min-h-0` para nunca cortar em telas de celular deitado ou notebooks `768p`.
  - **Celular Retrato (`< 640px` em `portrait`):** Manter 2 blocos verticais bem espaçados (`grid-cols-3 gap-2` em cima e embaixo) com cards quadrados/fluidos (`aspect-square max-h-full`), garantindo distância confortável para o arraste com o dedo.
- **Estados:**
  - Sombra pendente: silhueta escura + borda tracejada.
  - Sombra encaixada: `bg-secondary-container`, `border-joy-green`, badge `check` verde e imagem colorida.
  - Slot vazio de peça já encaixada: manter o espaço tracejado discreto (`opacity-45`) para não deslocar as demais peças.
- **Regra Multi-Input (Touch + Mouse):** Implementar drag-and-drop exclusivamente com **Pointer Events** (`pointerdown`, `pointermove`, `pointerup`, `setPointerCapture` e `touch-action: none`). Funciona perfeitamente com dedo no celular/tablet e com mouse no PC. Aplicar raio magnético generoso (snap automático ao soltar próximo à sombra correta) e retorno suave ao soltar no lugar errado.

### 4.4 Recompensa — "Hora da Música!" (`4._recompensa_hora_da_m_sica.html`)
- **Fundo:** Gradiente festivo diagonal `from-party-purple via-bright-blue to-sun-yellow` + confetes em plano de fundo (`pointer-events-none`).
- **Topo:** 5 estrelas preenchidas + pílula branca `5 ESTRELAS! HORA DA MÚSICA!` com fonte fluida (quebra elegante em 2 linhas no celular se necessário).
- **Palco Central:** `flex-1 min-h-0 w-full max-w-[920px]` contendo o palco translúcido (`bg-surface/90 rounded-lg sm:rounded-xl`) com 3 itens/personagens dançando (`.dancer-a` / `.dancer-b`) escalando com `max-h-full object-contain`.
- **Bolhas Interativas:** Posicionadas em coordenadas percentuais (`%`) relativas à viewport para funcionarem em qualquer proporção de tela sem sobrepor o botão principal.
- **Rodapé:** Botão tátil verde (`joy-green`, `rounded-full`, texto `JOGAR DE NOVO!`) sempre visível e com `shrink-0`.
- **Áudio:** Reproduz faixa da Playlist da Festa a partir do `startTime` (em segundos) configurado pelos pais, respeitando a duração definida (`15s`–`60s`).

### 4.5 Painel dos Pais — Navegação e Layout (`5._painel_dos_pais.html` / `5b`)
- **Container:** `max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 bg-admin-bg`.
- **Top Bar Responsiva:**
  - Mobile (`< lg`): empilha verticalmente (`flex-col gap-3`); primeira linha com `← Voltar pro Jogo` + título `Painel dos Pais`, segunda linha com as 3 abas em container pílula com scroll horizontal suave (`overflow-x-auto no-scrollbar`) ou wrap limpo.
  - Desktop (`lg:`): layout horizontal único (`flex-row items-center justify-between`).
  - **Abas:** `Como Ele Está Indo`, `Meus Packs (Fotos e Voz)`, `Playlist da Festa & Ajustes`.

### 4.6 Painel dos Pais — Aba 1: "Como Ele Está Indo"
- **Linha de KPIs:** `grid-cols-1 sm:grid-cols-3 gap-4` (Dias Jogados 7d, Festas Musicais, Taxa Média de Acerto).
- **Seção Analítica:** `grid-cols-1 lg:grid-cols-12 gap-5`:
  - **Domínio por Tema (`lg:col-span-8`):** Barras de progresso por tema com porcentagem (`tabular-nums`) e badge de status automático (`>= 85%` Dominado, `65–84%` Evoluindo bem, `< 65%` Em descoberta).
  - **Top 3 para Reforçar (`lg:col-span-4`):** Lista dos 3 itens com menor taxa de acerto recente.
- **Atalho / Aba 3 — Playlist da Festa & Ajustes:**
  - Header com botão `+ Adicionar MP3` (full-width no mobile, auto no desktop).
  - Lista de faixas: em mobile, empilha nome da música em cima e controles (`Iniciar em (seg)` + botão `Prévia` + remover) embaixo para não espremer os inputs; em `sm:`+, linha única horizontal.
  - Ajustes rápidos: slider `Duração da Festa` (`15s`–`60s`) e seletor de `Dificuldade` (`4 cards` | `6 cards`).

### 4.7 Painel dos Pais — Aba 2: "Meus Packs (Fotos e Voz)" (`5b`)
- **Banner Superior:** `flex-col sm:flex-row sm:items-center justify-between gap-4` com explicação curta + botão `+ Novo Pack Personalizado`.
- **Seção de Packs Personalizados (ex.: "Família e Casa"):**
  - Cabeçalho com nome do pack, contagem de itens e badge/toggle `Ativo no Hub`.
  - **Grid Responsivo:** `grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4` listando os cards com foto real, nome, duração do áudio (`tabular-nums`), botões `Ouvir` e `Regravar` (`MediaRecorder API`), mais o card tracejado `+ Adicionar Foto e Voz`.
- **Seção de Packs Padrão do App:**
  - **Grid Responsivo:** `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4` (Animais, Veículos, Formas e Cores, Letras e Números) com miniatura, contagem de itens e switch/checkbox `Visível no Hub`.

---

## 5. Regras Obrigatórias de Engenharia (PWA Multi-Dispositivo)

1. **Zero Trava de Dimensão Fixa:** Remover qualquer `min-h-[1024px]`, `max-h-[1024px]` ou `data-stitch-vh` dos arquivos HTML de referência. Toda tela deve responder fluidamente de `320px` (celular compacto) até `2560px+` (desktop).
2. **100% Offline-First (PWA):**
   - Configurar `manifest.json` (`display: standalone`, `orientation: any`, ícones `192x192` e `512x512`) e Service Worker (`vite-plugin-pwa`) com precache completo de código, fontes locais, ícones e assets padrão.
   - Zero chamadas a CDNs externas em produção (`cdn.tailwindcss.com`, Google Fonts remoto, URLs `lh3.googleusercontent.com`).
3. **Armazenamento Local (IndexedDB):**
   - Salvar no `IndexedDB` (ex.: Dexie.js ou wrapper leve): fotos personalizadas (redimensionadas/comprimidas via Canvas antes de gravar para economizar espaço em celulares/tablets), gravações de voz (`Blob` no formato suportado pelo navegador), MP3s da Playlist da Festa, configurações e histórico de desempenho.
4. **Áudio Confiável em Android, iOS e PC:**
   - Centralizar reprodução em um `AudioManager` único que destrava o contexto de áudio na primeira interação, interrompe o áudio anterior ao disparar um novo (evita vozes encavaladas se a criança tocar rápido) e oferece fallback com Web Speech API (`pt-BR`) caso um item ainda não possua gravação de voz.
5. **Acessibilidade e Ergonomia de Toque/Mouse:**
   - Aplicar `select-none` e `-webkit-tap-highlight-color: transparent` no Modo Criança para evitar seleção acidental de texto ou menus de contexto ao segurar o dedo nas imagens.
   - Garantir navegação confortável com mouse no PC (`hover:` sutil e `cursor-pointer`) sem depender de hover para revelar informações essenciais.
