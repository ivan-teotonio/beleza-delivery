# Refinamento visual do sistema — Design

**Data:** 2026-11-26
**Status:** aprovado pelo responsável em 2026-11-26
**Escopo:** pequeno (refinamento dos tokens e componentes compartilhados)
**Documentos de origem:** `PRODUCT.md`, `src/theme/index.ts`, componentes em `src/components/`

## 1. Intenção e por quê

Manter a identidade atual (vinho profundo, creme, terracota) e corrigir o que incomoda no dia a dia: **legendas pequenas, bordas de controle fracas e hierarquia visual irregular**. O público primário são pessoas com dificuldade de mobilidade e/ou baixa visão; o app precisa ser legível sem esforço e com alvos de toque confortáveis.

Não se trata de nova identidade. O `PRODUCT.md` define que a identidade no código é a autoridade vigente até nova decisão, e o responsável escolheu **refinar o que existe**, em **todo o sistema**, em vez de redesenhar ou ajustar telas isoladas.

## 2. Goals

- **G1** — Bordas de controles interativos (campo, chip, caixa de seleção, botão secundário) com contraste ≥ 3:1 contra o fundo; bordas de texto/ícone com ≥ 4,5:1.
- **G2** — Texto de apoio (`caption`) e rótulos (`label`) legíveis sem depender do escalonamento manual: 14 px e 15 px respectivamente.
- **G3** — Corrigir a causa no sistema, não o sintoma: alterar tokens/componentes compartilhados para que a mudança alcance todas as telas de uma vez.
- **G4** — Preservar nome, voz, ícones, espaçamentos e comportamentos atuais. Nenhuma tela muda de conteúdo ou fluxo.

## 3. Non-goals

- Tema escuro, nova fonte, nova paleta, novo logotipo.
- Reescrever textos, fluxos ou regras de negócio (incluindo OTP e perfis).
- Reorganizar Componentes por tela, remover cards ou mudar arquitetura de informação.
- Instalar dependências ou criar `DESIGN.md` (a identidade atual permanece a autoridade).

## 4. Anti-goals (o que tornaria a mudança um fracasso)

- Usuário com baixa visão continuar sem distinguir onde termina um campo ou começa um botão.
- A refinaria "vazar" para uma identidade diferente da que já está no `app.json`.
- Texto maior quebrar linhas em cards de lista, chips ou badges.
- Perder os alvos de toque de 48 dp ou a compatibilidade com TalkBack.

## 5. Constraints

- React Native + Expo Go (SDK 58); sem Android Studio, emulador ou `adb` neste ambiente. A verificação visual final será feita pelo responsável no aparelho, via QR.
- Escala de fonte configurável em `AccessibilityProvider` (`fontScale`) já existe e continua valendo: os novos tamanhos são a base, não o teto.
- Tokens e componentes atuais: `src/theme/index.ts`, `TextField`, `Chip`, `Button`, `Badge`, `Card`, `AppText`, `Stars`, `PageHeader`, `SectionHeader`, `ProfissionalCard`, `AgendamentoCard`, `Notice` e a barra de abas.
- Contrastes medidos hoje: texto `#211A1E` sobre `#FFFCF8` = 16,68:1; `textMuted` = 7,33:1; `primary` = 10,6:1; branco sobre `primary` = 10,85:1. Bordas: `borderStrong` `#B9A49D` = 2,37:1; `border` `#E6DCD7` = 1,35:1; `primaryBorder` `#D9A9C1` = 2,02:1 em branco e 2,69:1 em `primarySoft`.

## 6. Abordagens consideradas

| Abordagem | Como funciona | Trade-off | Veredito |
|---|---|---|---|
| **A. Refinar tokens e componentes compartilhados** | Ajustar poucos tokens e a escala tipográfica; a mudança propaga para todas as telas | Uma única fonte de verdade e risco baixo de inconsistência; exige conferir densidade nos cards após o texto maior | **Escolhida** |
| B. Ajustes tela por tela | Corrigir cada tela com valores locais | Controle fino por tela, mas o mesmo defeito volta a aparecer em telas novas e o sistema fica divergente | Rejeitada |
| C. Redesenhar a identidade | Trocar paleta, tipografia e composição, documentando em `DESIGN.md` | Resolve a insatisfação de forma radical, mas descaracteriza o produto e contradiz a escolha do responsável | Rejeitada |

## 7. Como será feito (decisões já tomadas)

### 7.1 Tokens (`src/theme/index.ts`)

- `borderStrong`: `#B9A49D` → **`#8A6F66`** (4,62:1 em branco; 4,52:1 em `#FFFCF8`; 4,21:1 em `#FAF3EF`). Usado em campo, chip, caixa de seleção e estrelas vazias.
- `primaryBorder`: `#D9A9C1` → **`#A9708F`** (3,28:1 em `primarySoft`; 3,89:1 em branco). Usado em botão secundário e badge `primary`.
- `border` (`#E6DCD7`): **mantido**, mas passa a ter papel explícito de divisor/decoração (borda de card e badge neutro). Não deve delimitar controle interativo.
- `caption`: 13/19 → **14/20**; `label`: 14/20 → **15/21**. Demais variantes (`display`, `title`, `subtitle`, `body`, `bodyStrong`, `button`) permanecem iguais.
- Paleta de marca, espaçamentos, raios, sombras e `minTouchTarget = 48` permanecem iguais.

### 7.2 Componentes e ajustes pontuais

- `Button` (secundário), `Badge` (primary/neutral), `Card` (estado desabilitado), `TextField`, `Chip` e `Stars`: continuam consumindo os tokens acima; sem novos valores locais.
- `app/(app)/(tabs)/_layout.tsx`: rótulo da barra de abas de 13 → **14 px** (mesma base do `caption`).
- `app/(app)/(tabs)/inicio.tsx`: `nomeComparar` usa `fontSize: 13` fixo → **14**, eliminando o único desvio embutido de tema.
- Nenhuma outra tela é editada diretamente.

### 7.3 Verificação

- `npm test` e `npm run typecheck` devem passar.
- O responsável recarrega o app no Expo Go (QR) e confere: leitura dos textos de apoio, distinção das bordas de campo/chip/botão secundário e ausência de cortes nos cards.
- Não há captura de tela neste ambiente; a aprovação visual final é do responsável no aparelho.

## 8. Fora de escopo nesta rodada

Tema escuro, nova fonte, novos ícones, mudança de textos, reestruturação de telas e qualquer alteração em backend, OTP ou dados.
