// Credits (assets/LICENSES.md): the works by others the game uses, by part. The soldier figure and the unit data come
// from data/art/credits.json, the camouflage prints from data/art/patterns.json; prints that are our own work, or whose
// source is unknown (to be replaced before release, LICENSES.md), are left out. Names and licences are shown as written.

const PARTS = ['figure', 'pattern', 'data'];

/** { credits: data/art/credits.json, patterns: patterns.json `patterns` } → { intro, parts: [{ head, lines: [{ title, by, licence, source, changed }] }] } */
export function creditsModel({ credits, patterns }, t) {
  const prints = Object.values(patterns).filter(p => !p.source.startsWith('own work') && !p.licence.startsWith('unknown'))
    .map(p => ({ part: 'pattern', title: p.name, author: p.author, source: p.source.split(' ')[0], licence: p.licence, changes: p.changes }));
  const works = [...credits.works, ...prints];
  return {
    intro: t('credits.intro'),
    parts: PARTS.map(part => ({ head: t(`credits.part.${part}`), lines: works.filter(w => w.part === part)
      .map(w => ({ title: w.title, by: w.author, licence: t('credits.licence', { licence: w.licence }), source: w.source, changed: w.changes ? t('credits.changed') : null })) }))
      .filter(p => p.lines.length),
  };
}
