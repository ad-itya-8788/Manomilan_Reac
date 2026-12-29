const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

let failures = 0;
function scan(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) { scan(file); continue; }
    if (!file.endsWith('.tsx')) continue;
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function visit(node) {
      if (ts.isJsxElement(node)) {
        const tag = node.openingElement.tagName.getText(source);
        if (!['Text', 'Animated.Text', 'Label'].includes(tag)) {
          for (const child of node.children) {
            const rawText = ts.isJsxText(child) && child.text.trim().length > 0;
            const literalText = ts.isJsxExpression(child) && child.expression &&
              (ts.isStringLiteral(child.expression) || ts.isNoSubstitutionTemplateLiteral(child.expression) || ts.isNumericLiteral(child.expression));
            if (rawText || literalText) {
              const { line } = source.getLineAndCharacterOfPosition(child.getStart(source));
              console.error(`${file}:${line + 1}: literal text inside <${tag}>; use <Text> or <Label>.`);
              failures++;
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}
scan(path.resolve(__dirname, '../app'));
scan(path.resolve(__dirname, '../src'));
if (failures) process.exitCode = 1;
else console.log('Native JSX text check passed.');
