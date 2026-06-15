#!/usr/bin/env python3
"""Final encoding fix - using exact Unicode codepoint patterns"""

filepath = r'c:\Users\morei\sbfestas\app.js'

with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Ordered replacements - longer patterns first to avoid partial matches

# Pattern group 1: Section headers with triple+ encoding (6-char sequences)
# ÇÃO pattern in section headers: U+00C0 U+0192 U+00E2 U+20AC U+00A1 = Ç (partial)
# Full: U+00C0 U+0192 U+00E2 U+20AC U+00A1 U+00C0 U+0192 U+00C6 = ÇÃ in headers
content = content.replace('\u00c0\u0192\u00e2\u20ac\u00a1\u00c0\u0192\u00c6\u2019O', 'ÇÃO')  # COMUNICAÇÃO etc in headers

# Pattern group 2: Section headers double patterns
content = content.replace('\u00c0\u0192\u00e2\u20ac\u0153', 'Ó')  # PRÓXIMAS
content = content.replace('\u00c0\u0192\u00e2\u20ac\u00b0', 'É')  # MÉTODOS

# Split remaining header patterns - these appear as pairs
# U+00A1 U+00C0 U+0192 U+00E2 U+20AC... = part of a Ç sequence
content = content.replace('\u00c0\u0192\u00e2\u20ac\u00a1\u00c0\u0192\u00e2\u20ac\u2022', 'ÇÕ')  # CONFIGURAÇÕES, NOTIFICAÇÕES
content = content.replace('\u00c0\u0192\u00e2\u20ac\u00a1', 'Ç')  # remaining Ç in section headers (PEÇAS, INFORMAÇÕES)

# Pattern group 3: User-visible strings with ç + À + ƒ + Â + µ + es = ções
content = content.replace('\u00e7\u00c0\u0192\u00c2\u00b5es', 'ções')  # informações, notificações, configurações, etc.

# Pattern group 4: t + À + ƒ + Â + µ + es = tões (botões)
content = content.replace('t\u00c0\u0192\u00c2\u00b5es', 'tões')

# Pattern group 5: À + ƒ + Â + µ + es = ões (generic)
content = content.replace('\u00c0\u0192\u00c2\u00b5es', 'ões')

# Pattern group 6: Ç + À + ƒ + O = ÇÃO (NAVEGAÇÃO in inline comments)
content = content.replace('\u00c7\u00c0\u0192O', 'ÇÃO')

# Pattern group 7: À + ƒ + O = ÃO (SUBMISSÃO, BOTÃO, etc.)
content = content.replace('\u00c0\u0192O', 'ÃO')

# Pattern group 8: DIN + À + ‚ + MICA = DINÂMICA
content = content.replace('\u00c0\u201a', 'Â')  # À‚ -> Â

# Pattern group 9: F + À + " + RUM = FÓRUM
content = content.replace('\u00c0\u201c', 'Ó')  # À" -> Ó

# Pattern group 10: À + ƒ + space = Á + space (INVENTÁRIO -> INVENT + Á + RIO)
content = content.replace('\u00c0\u0192 ', 'Á ')

# Pattern group 11: À + ƒ + Â + space = à + space (às)
content = content.replace('\u00c0\u0192\u00c2\u00a0', 'à')

# Pattern group 12: Line 1912 emoji pattern (warning triangle)
content = content.replace('\u00c2\u00a0\u00c0\u00af\u00c2\u00b8', '⚠️')

# Verify
remaining = content.count('\u00c0')
print(f"Remaining U+00C0 count: {remaining}")

if remaining > 0:
    for i, line in enumerate(content.split('\n'), 1):
        if '\u00c0' in line:
            pos = line.index('\u00c0')
            start = max(0, pos-5)
            end = min(len(line), pos+8)
            ctx = line[start:end]
            hex_ctx = ' '.join(f'U+{ord(c):04X}' for c in ctx)
            print(f"  Line {i}: {hex_ctx}")

with open(filepath, 'w', encoding='utf-8', newline='') as f:
    f.write(content)

print("File saved!")
