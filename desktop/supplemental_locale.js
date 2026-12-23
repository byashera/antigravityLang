function createSupplementalTranslator(sources, getCatalog) {
  const byFirstWord = new Map();
  const token = /\$[A-Z][A-Z0-9_]*\$/g;
  for (const source of sources) {
    const firstWord = /^[A-Za-z]+/.exec(source)?.[0];
    if (!firstWord) continue;
    const placeholders = source.match(token);
    if (!placeholders || new Set(placeholders).size !== placeholders.length) continue;
    const literals = source.split(token);
    if (!literals.at(-1) && literals[0].length < 12 && !/^(Video|Marketplace):/.test(source)) continue;
    const parts = literals.map(literal => literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const pattern = new RegExp('^' + parts.join('(.+?)') + '$');
    if (!byFirstWord.has(firstWord)) byFirstWord.set(firstWord, []);
    byFirstWord.get(firstWord).push({source, pattern, placeholders});
  }
  return text => {
    if (text.length > 500) return text;
    const firstWord = /^[A-Za-z]+/.exec(text)?.[0];
    const entries = byFirstWord.get(firstWord);
    if (!entries) return text;
    const catalog = getCatalog();
    for (const {source, pattern, placeholders} of entries) {
      const target = catalog[source];
      if (!target || target === source) continue;
      const match = pattern.exec(text);
      if (match) return target.replace(token, name => match[placeholders.indexOf(name) + 1] ?? name);
    }
    return text;
  };
}

module.exports = {createSupplementalTranslator};
