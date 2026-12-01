# Refinamento visual do sistema Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refinar a identidade vinho/creme/terracota existente elevando o contraste das bordas de controle e o tamanho do texto de apoio, em todo o sistema, sem mudar telas, textos ou comportamentos.

**Architecture:** Toda a mudança parte dos tokens em `src/theme/index.ts` e chega às telas pelos componentes compartilhados que já os consomem. Dois valores fixos (`fontSize: 13` na barra de abas e em `inicio.tsx`) são alinhados à nova escala; nenhum componente recebe cor local nova.

**Tech Stack:** React Native 0.88 / Expo SDK 58 / TypeScript 6 / Vitest 5.

**Spec:** `docs/superpowers/specs/2026-11-26-refinamento-visual-sistema-design.md`

## Global Constraints

- Refinar a identidade atual; **não** redesenhar. Manter vinho `#6B2148`, creme `#FFFCF8`, terracota `#C96F56`, ícones, textos e fluxos exatamente como estão.
- Sem tema escuro, nova fonte, nova dependência ou `DESIGN.md`.
- Alvos de toque continuam com `minTouchTarget = 48`; `allowFontScaling` e `maxFontSizeMultiplier={1.6}` continuam valendo.
- `colors.border` (`#E6DCD7`) é apenas divisor/decoração; nunca delimita controle interativo.
- Mensagens em português; nenhuma alteração em OTP, Supabase, migrations ou regras de negócio.
- Testes e typecheck obrigatórios: `npm test` (55 testes existentes + os novos) e `npm run typecheck`.
- Sem push, PR, merge, deploy ou escrita remota. A verificação visual final é feita pelo responsável no aparelho via QR do Expo Go; não há emulador/adb neste ambiente.
- Commits locais usam somente os caminhos explícitos de cada tarefa (há mudanças não commitadas de outras tarefas no diretório).

## Review Focus

- **Campo de texto ou chip sobre branco/`surfaceAlt`:** o usuário com baixa visão precisa distinguir a borda do controle. Pinado em Task 1 Step 1 (`contraste(borderStrong, surface) >= 4,5` e `contraste(borderStrong, surfaceAlt) >= 3`).
- **Botão secundário e badge `primary` sobre `primarySoft`:** a borda precisa aparecer sem virar um risco escuro agressivo. Pinado em Task 1 Step 1 (`contraste(primaryBorder, primarySoft) >= 3` e valor exato `#A9708F`).
- **Texto de apoio dentro de cards `surfaceAlt`:** precisa continuar legível quando o `caption` sobe para 14 px. Pinado em Task 1 Step 1 (`contraste(textMuted, surfaceAlt) >= 4,5`).
- **Valores antigos escondidos em arquivos de tela/componente:** uma borda ou fonte fora do token volta a causar inconsistência. Pinado em Task 2 Step 1 (guarda varre os arquivos e proíbe `#B9A49D`, `#D9A9C1` e `fontSize: 13`).
- **Texto maior em chips, badges e cards de lista:** pode quebrar linha ou cortar em telas estreitas. Sem teste automatizado confiável; verificado pelo responsável no aparelho, registrado em Task 2 Step 6.

---

### Task 1: Tokens de cor e escala tipográfica

**Files:**
- Modify: `src/theme/index.ts:3-35, 65-74`
- Test: `src/theme/index.test.ts` (criar)

**Interfaces:**
- Consumes: nada (tarefa fundacional).
- Produces: `colors.borderStrong = '#8A6F66'`, `colors.primaryBorder = '#A9708F'`, `colors.border = '#E6DCD7'` (inalterado), `typography.caption = { fontSize: 14, lineHeight: 20, ... }`, `typography.label = { fontSize: 15, lineHeight: 21, ... }`. Todos os componentes e telas consomem esses valores diretamente.

- [ ] **Step 1: Escrever o teste que falha**

Criar `src/theme/index.test.ts` com `describe`/`it` do Vitest e um helper local `contraste(hexA, hexB): number` que converte cada canal sRGB para luminância (`c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4`, pesos `0.2126 / 0.7152 / 0.0722`) e devolve `(max + 0.05) / (min + 0.05)` com arredondamento de 2 casas.

Escrever estes casos, todos com nomes em português:

```ts
expect(colors.borderStrong).toBe('#8A6F66');
expect(contraste(colors.borderStrong, colors.surface)).toBeGreaterThanOrEqual(4.5);
expect(contraste(colors.borderStrong, colors.surfaceAlt)).toBeGreaterThanOrEqual(3);

expect(colors.primaryBorder).toBe('#A9708F');
expect(contraste(colors.primaryBorder, colors.primarySoft)).toBeGreaterThanOrEqual(3);

expect(colors.border).toBe('#E6DCD7');
expect(contraste(colors.border, colors.surface)).toBeLessThan(2);

expect(typography.caption.fontSize).toBe(14);
expect(typography.caption.lineHeight).toBe(20);
expect(typography.label.fontSize).toBe(15);
expect(typography.label.lineHeight).toBe(21);

expect(typography.body.fontSize).toBe(16);
expect(typography.button.fontSize).toBe(16);
expect(colors.primary).toBe('#6B2148');
expect(colors.bg).toBe('#FFFCF8');
expect(colors.accent).toBe('#C96F56');
expect(contraste(colors.text, colors.bg)).toBeGreaterThanOrEqual(4.5);
expect(contraste(colors.textMuted, colors.surfaceAlt)).toBeGreaterThanOrEqual(4.5);
expect(minTouchTarget).toBe(48);
```

- [ ] **Step 2: Rodar o teste e confirmar a falha**

Run: `npx vitest run src/theme/index.test.ts`
Expected: FAIL — `borderStrong` recebido `#B9A49D`, `primaryBorder` recebido `#D9A9C1`, `caption.fontSize` recebido `13`, `label.fontSize` recebido `14`.

- [ ] **Step 3: Alterar os tokens em `src/theme/index.ts`**

Aplicar exatamente: `borderStrong: '#8A6F66'`, `primaryBorder: '#A9708F'`, `caption: { fontSize: 14, lineHeight: 20, fontWeight: '400', color: colors.textMuted }`, `label: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: colors.text }`. Não tocar em nenhuma outra linha do arquivo.

- [ ] **Step 4: Rodar o teste e confirmar a passagem**

Run: `npx vitest run src/theme/index.test.ts`
Expected: PASS (todos os casos do arquivo).

- [ ] **Step 5: Commit**

```bash
git add src/theme/index.ts src/theme/index.test.ts
git commit -m "refine(ui): strengthen control borders and support text scale"
```

---

### Task 2: Alinhar os dois valores fixos restantes

**Files:**
- Modify: `app/(app)/(tabs)/_layout.tsx:27`
- Modify: `app/(app)/(tabs)/inicio.tsx:403`
- Test: `src/theme/consistencia.test.ts` (criar)

**Interfaces:**
- Consumes: `typography.caption.fontSize = 14` da Task 1 (o rótulo da barra de abas segue a mesma base; a cor continua vinda de `colors` em ambos os arquivos).
- Produces: nenhuma API nova. Apenas a remoção dos dois `fontSize: 13` embutidos.

- [ ] **Step 1: Escrever o teste de guarda que falha**

Criar `src/theme/consistencia.test.ts` usando `readFileSync` de `node:fs` e `path.resolve(process.cwd(), ...)`. Escrever dois casos:

```ts
it('não deixa cores de borda antigas fora dos tokens', () => {
  const arquivos = [
    'src/components/TextField.tsx',
    'src/components/Chip.tsx',
    'src/components/Button.tsx',
    'src/components/Badge.tsx',
    'src/components/Card.tsx',
    'src/components/Stars.tsx',
  ];
  for (const arquivo of arquivos) {
    const fonte = readFileSync(path.resolve(process.cwd(), arquivo), 'utf8');
    expect(fonte, arquivo).not.toContain('#B9A49D');
    expect(fonte, arquivo).not.toContain('#D9A9C1');
  }
});

it('usa 14 px como base do texto de apoio nas abas e na busca', () => {
  const abas = readFileSync(path.resolve(process.cwd(), 'app/(app)/(tabs)/_layout.tsx'), 'utf8');
  const inicio = readFileSync(path.resolve(process.cwd(), 'app/(app)/(tabs)/inicio.tsx'), 'utf8');
  expect(abas).toContain('fontSize: 14');
  expect(abas).not.toContain('fontSize: 13');
  expect(inicio).not.toContain('fontSize: 13');
});
```

- [ ] **Step 2: Rodar o teste e confirmar a falha**

Run: `npx vitest run src/theme/consistencia.test.ts`
Expected: FAIL — `_layout.tsx` e `inicio.tsx` ainda contêm `fontSize: 13`.

- [ ] **Step 3: Ajustar os dois valores fixos**

Em `app/(app)/(tabs)/_layout.tsx`, trocar `tabBarLabelStyle: { fontSize: 13, fontWeight: '700' }` por `tabBarLabelStyle: { fontSize: 14, fontWeight: '700' }`.
Em `app/(app)/(tabs)/inicio.tsx`, trocar `nomeComparar: { fontSize: 13, ... }` por `nomeComparar: { fontSize: 14, ... }`, mantendo `fontWeight` e `color` originais.

- [ ] **Step 4: Rodar o teste de guarda e confirmar a passagem**

Run: `npx vitest run src/theme/consistencia.test.ts`
Expected: PASS (2 casos).

- [ ] **Step 5: Rodar a suíte completa e o typecheck**

Run: `npm test && npm run typecheck`
Expected: `vitest run` com todos os arquivos PASS e `tsc --noEmit` sem saída de erro.

- [ ] **Step 6: Registrar a verificação visual pendente no aparelho**

Sem editar código: pedir ao responsável para recarregar o app no Expo Go via QR e conferir (a) leitura das legendas, (b) borda visível em campo, chip e botão secundário, (c) chips/badges/cards sem cortes em tela estreita. Anotar o retorno antes de considerar a tarefa concluída aos olhos do usuário.

- [ ] **Step 7: Commit**

```bash
git add "app/(app)/(tabs)/_layout.tsx" "app/(app)/(tabs)/inicio.tsx" src/theme/consistencia.test.ts
git commit -m "refine(ui): align hardcoded text sizes with support scale"
```
