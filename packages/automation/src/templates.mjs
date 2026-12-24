/** Reading, approving and writing a site's templates.json without reformatting it. */

/**
 * The file's hand-kept layout: everything at the top as plain JSON, one
 * template per line, so an edit here shows as one changed line.
 */
export function serializeTemplates(doc) {
  const head = Object.fromEntries(Object.entries(doc).filter(([key]) => key !== 'templates'));
  const top = JSON.stringify(head, null, 2).replace(/\n}$/, '');
  const line = (template) =>
    `      { ${Object.entries(template).map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(', ')} }`;
  const types = Object.entries(doc.templates).map(([type, list]) =>
    `    ${JSON.stringify(type)}: [\n${list.map(line).join(',\n')}\n    ]`);
  return `${top},\n  "templates": {\n${types.join(',\n')}\n  }\n}\n`;
}

/** Approves or unapproves templates by id. Returns the ids that changed. */
export function setApproved(doc, ids, { approved = true, date = new Date().toISOString().slice(0, 10) } = {}) {
  const all = Object.values(doc.templates).flat();
  const unknown = ids.filter((id) => !all.some((template) => template.id === id));
  if (unknown.length) throw new Error(`No template with id ${unknown.join(', ')}`);
  const changed = [];
  for (const [type, list] of Object.entries(doc.templates)) {
    doc.templates[type] = list.map((template) => {
      if (!ids.includes(template.id) || (template.approved === true) === approved) return template;
      changed.push(template.id);
      const { id, approved: _was, approvedOn: _on, ...rest } = template;
      return approved ? { id, approved: true, approvedOn: date, ...rest } : { id, approved: false, ...rest };
    });
  }
  return changed;
}

/** What is wrong with a site's wording, as a list of plain sentences. */
export function templateProblems(doc) {
  const problems = [];
  for (const template of Object.values(doc.templates).flat()) {
    if (template.text.includes('\u2014')) problems.push(`${template.id}: uses an em dash`);
    if (/#\p{L}/u.test(template.text)) problems.push(`${template.id}: writes a hashtag (the engine adds one where it helps)`);
    if (template.approved === true && !/^\d{4}-\d{2}-\d{2}$/.test(template.approvedOn ?? '')) {
      problems.push(`${template.id}: approved without a date`);
    }
  }
  return problems;
}
