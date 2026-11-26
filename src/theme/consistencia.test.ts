import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('consistência do sistema visual', () => {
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
});
