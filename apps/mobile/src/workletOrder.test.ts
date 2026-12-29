// A worklet keeps the values of what it uses from when it is made (the
// worklets Babel plugin passes them to a factory right there). So it must not
// use anything of its file that is declared after it: that is still undefined
// then, also later on the UI thread ("undefined is not a function").
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname);

const listFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? listFiles(join(dir, entry.name))
      : /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [join(dir, entry.name)]
      : [],
  );

const isWorklet = (node: ts.Node): node is ts.FunctionLikeDeclaration =>
  (ts.isArrowFunction(node) ||
    ts.isFunctionExpression(node) ||
    ts.isFunctionDeclaration(node)) &&
  !!node.body &&
  ts.isBlock(node.body) &&
  node.body.statements.some(
    (statement) =>
      ts.isExpressionStatement(statement) &&
      ts.isStringLiteral(statement.expression) &&
      statement.expression.text === "worklet",
  );

/** what each worklet of the file uses that is declared after it */
const findLateUses = (file: string) => {
  const text = readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  // the names declared by `const`/`let`/`var`, where they are declared, by scope
  const late: string[] = [];
  const visit = (node: ts.Node, scopes: Map<string, number>[]) => {
    if (ts.isBlock(node) || ts.isSourceFile(node)) {
      const scope = new Map<string, number>();
      for (const statement of node.statements) {
        if (ts.isVariableStatement(statement)) {
          for (const declaration of statement.declarationList.declarations) {
            if (ts.isIdentifier(declaration.name)) {
              scope.set(declaration.name.text, declaration.getStart());
            }
          }
        }
      }
      scopes = [...scopes, scope];
    }
    if (isWorklet(node)) {
      const start = node.getStart();
      const inner = new Set<string>();
      const check = (child: ts.Node) => {
        if (
          (ts.isVariableDeclaration(child) || ts.isParameter(child)) &&
          ts.isIdentifier(child.name)
        ) {
          inner.add(child.name.text);
        }
        if (
          ts.isIdentifier(child) &&
          !(
            ts.isPropertyAccessExpression(child.parent) &&
            child.parent.name === child
          ) &&
          !ts.isPropertyAssignment(child.parent) &&
          !inner.has(child.text)
        ) {
          for (let i = scopes.length - 1; i >= 0; i--) {
            const at = scopes[i].get(child.text);
            if (at !== undefined) {
              if (at > start) {
                late.push(
                  `${child.text} (line ${
                    source.getLineAndCharacterOfPosition(start).line + 1
                  })`,
                );
              }
              break;
            }
          }
        }
        ts.forEachChild(child, check);
      };
      ts.forEachChild(node, check);
    }
    ts.forEachChild(node, (child) => visit(child, scopes));
  };
  visit(source, []);
  return [...new Set(late)];
};

describe("worklets", () => {
  it("use only what is declared before them", () => {
    const found = Object.fromEntries(
      listFiles(SRC)
        .map((file) => [file.slice(SRC.length + 1), findLateUses(file)])
        .filter(([, late]) => late.length),
    );
    expect(found).toEqual({});
  });
});
