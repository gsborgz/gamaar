# Gamaar

**Gamaar** é um "Netflix pessoal": um catálogo e player de vídeos que roda inteiramente na sua máquina, apontando para uma pasta de vídeos que você já tem no disco. Ele não hospeda, baixa nem copia nenhum conteúdo — só organiza, cataloga e reproduz o que já existe localmente, com uma interface no estilo streaming (prateleiras por categoria, busca, "continuar assistindo", capas customizadas).

A biblioteca é 100% portátil: tudo o que o app precisa (catálogo, categorias, progresso, capas) fica dentro da própria pasta selecionada, em arquivos comuns (`catalog.json` + `images/`), então dá pra mover a pasta inteira pra outra máquina sem perder nada.

> O nome **Gamaar** é uma referência ao *Le Gamaar*, o cinema fictício de Paris administrado por Shosanna Dreyfus em *Bastardos Inglórios* (2009), de Quentin Tarantino.

## Principais funcionalidades

- **Biblioteca local** — aponta pra uma pasta com uma subpasta `videos/`; o app cria/mantém `images/` e um `catalog.json` versionado dentro dela.
- **Scanner automático** — ao abrir a biblioteca, varre `videos/` e atualiza o catálogo sozinho: adiciona vídeos novos, marca como "ausente" (sem apagar) os que sumiram do disco, e sugere reconexão quando um arquivo parece ter sido só renomeado/movido (heurística por tamanho).
- **Categorias/tags** — plana (sem hierarquia), cada vídeo pode ter múltiplas tags. Categorias favoritadas ficam fixadas como atalho no menu lateral.
- **Busca + filtro combinado** — busca por título/tag e um dropdown de categorias com seleção múltipla (interseção: o vídeo precisa ter todas as tags marcadas), sempre disponível no topo do catálogo.
- **Edição de metadados por vídeo** — título customizado (não mexe no arquivo físico) e capa própria (qualquer imagem escolhida é redimensionada/cortada automaticamente pra um tamanho padrão 2:3, mantendo as capas visualmente consistentes).
- **Continuar assistindo** — prateleira com os vídeos com progresso parcial, retomando de onde parou.
- **Player embutido de verdade** — a reprodução usa o [mpv](https://mpv.io/) como processo sidecar (não é o `<video>` do navegador), então toca praticamente qualquer contêiner/codec (`.mkv`, `.mp4`, HEVC, AV1, legendas embutidas ou `.srt`/`.ass` externas por perto do arquivo) com progresso e controles (play/pause, seek, volume, tela cheia) reais, integrados na própria janela do app.

## Stack técnica

| Camada | Tecnologia |
|---|---|
| Shell desktop | [Tauri 2](https://v2.tauri.app/) (Rust) — binário leve, sem Chromium embutido, com trilho pra build mobile (Android/iOS) no futuro |
| Frontend | React 19 + TypeScript + Vite |
| Backend/lógica de catálogo | Rust, exposto ao frontend via `#[tauri::command]` |
| Persistência | `catalog.json` (schema versionado) dentro da própria pasta da biblioteca — sem banco de dados |
| Player | [mpv](https://mpv.io/) como sidecar, controlado via IPC (named pipe + protocolo JSON do mpv), com janela nativa própria embutida atrás dos controles em React |
| Processamento de imagem | crate [`image`](https://crates.io/crates/image) (redimensionar/cortar capas) |
| Outras libs Rust | `walkdir` (scanner), `interprocess` (IPC com o mpv), `uuid`, `chrono`, plugins oficiais `tauri-plugin-dialog`/`tauri-plugin-shell`/`tauri-plugin-opener` |

## Estrutura do projeto

Organizado por contexto/feature dos dois lados — cada módulo cuida de uma responsabilidade só, sem lógica de outro contexto misturada:

```
src/                          # frontend React
├── app/                      # shell: sidebar, layout, App.tsx
├── features/
│   ├── library/               # escolher/abrir pasta da biblioteca
│   ├── catalog/                # tipos do catalog.json
│   ├── scanner/                # cliente do scan (novos/ausentes/renomeios)
│   ├── categories/             # CRUD de categorias, filtro por tag
│   ├── videos/                 # título/imagem/tags por vídeo
│   ├── player/                 # overlay de reprodução
│   └── settings/                # diálogo de configurações
└── shared/                    # PosterCard, Shelf e outros componentes genéricos

src-tauri/src/                # backend Rust
├── library/                    # bootstrap da pasta, config do app
├── catalog/                    # schema + leitura/escrita do catalog.json
├── scanner/                    # varredura de videos/, diff com o catálogo
├── categories/                 # CRUD de categoria
├── videos/                     # título, imagem (resize), categorias do vídeo
└── player/                     # sidecar mpv, IPC, janela de vídeo embutida
```

## Rodando localmente

Pré-requisitos: [Node.js](https://nodejs.org/), [Rust](https://www.rust-lang.org/tools/install) e as [ferramentas de build do Tauri](https://v2.tauri.app/start/prerequisites/) pra sua plataforma (no Windows, isso inclui as Visual Studio C++ Build Tools).

```bash
npm install
npm run tauri dev
```

## Build de produção

```bash
npm run tauri build
```

Gera um instalador standalone (`.msi`/`.exe` no Windows) em `src-tauri/target/release/bundle/` — dá pra distribuir só esse arquivo, sem precisar do repositório nem do Node/Rust instalados na máquina de quem vai usar.

## Recomendação de IDE

- [VS Code](https://code.visualstudio.com/) + [extensão Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
