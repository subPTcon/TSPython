import type { Expr } from "../src/ast";
import { ParserError } from "../src/diagnostic";
import { parseExpression, parseModule } from "../src/parser";
import { SourceFile } from "../src/source";

function assertEqual<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(
      `Expected ${JSON.stringify(expected)}, ` +
        `received ${JSON.stringify(actual)}`,
    );
  }
}

function parse(text: string): Expr {
  return parseExpression(new SourceFile("test.py", text));
}

function unreachable(value: never): never {
  throw new Error(`Unexpected AST node: ${String(value)}`);
}

function shape(expression: Expr): string {
  switch (expression.kind) {
    case "Integer":
      return expression.raw;
    case "Name":
      return expression.name;
    case "Unary":
      return `${expression.operator}(${shape(expression.operand)})`;
    case "Binary":
      return (
        `${expression.operator}(` +
        `${shape(expression.left)},${shape(expression.right)})`
      );
    case "Group":
      return `Group(${shape(expression.expression)})`;
    default:
      return unreachable(expression);
  }
}

assertEqual(shape(parse("1 + 2 * 3")), "Plus(1,Star(2,3))");
assertEqual(shape(parse("(1 + 2) * 3")), "Star(Group(Plus(1,2)),3)");
assertEqual(shape(parse("10 - 3 - 2")), "Minus(Minus(10,3),2)");
assertEqual(shape(parse("8 / 4 / 2")), "Slash(Slash(8,4),2)");
assertEqual(
  shape(parse("-value * --2")),
  "Star(Minus(value),Minus(Minus(2)))",
);
assertEqual(shape(parse("# heading\n1 + 2\n# ending")), "Plus(1,2)");

const grouped = parse(" (1 + 2) ");
assertEqual(grouped.span.start, 1);
assertEqual(grouped.span.end, 8);
assertEqual(grouped.span.text, "(1 + 2)");

function assertParseError(
  text: string,
  expectedStart: number,
  expectedEnd: number,
  parseInput: (text: string) => unknown = parse,
): void {
  try {
    parseInput(text);
  } catch (error) {
    if (!(error instanceof ParserError)) throw error;
    assertEqual(error.span.start, expectedStart);
    assertEqual(error.span.end, expectedEnd);
    return;
  }
  throw new Error("Expected a ParserError");
}

assertParseError("1 +", 3, 3);
assertParseError("(1 + 2", 6, 6);
assertParseError("1 2", 2, 3);
assertParseError("", 0, 0);
assertParseError("1\n2", 2, 3);

assertEqual(shape(parse("2 * 3 + 4 / -2")), "Plus(Star(2,3),Slash(4,Minus(2)))");
assertEqual(shape(parse("-(1 + 2)")), "Minus(Group(Plus(1,2)))");
assertEqual(shape(parse("9007199254740993")), "9007199254740993");

const binary = parse("  -x * (2 + 3) # comment");
if (binary.kind !== "Binary") throw new Error("Expected a binary expression");
assertEqual(binary.span.text, "-x * (2 + 3)");
assertEqual(binary.left.span.text, "-x");
assertEqual(binary.right.span.text, "(2 + 3)");

assertParseError("answer = 42", 7, 8);
assertParseError("1 + * 2", 4, 5);
assertParseError("()", 1, 2);

function parseFile(text: string) {
  return parseModule(new SourceFile("test.py", text));
}

for (const text of ["", "\n# comment\n"]) {
  const file = parseFile(text);
  assertEqual(file.kind, "Module");
  assertEqual(file.body.length, 0);
  assertEqual(file.span.text, text);
}

// 连续换行不会生成额外的语句，最后一条语句也可以直接以 EOF 结束。
for (const newline of ["\n", "\r", "\r\n"]) {
  const text = ["x = 10", "", "y = x * 2", "y + 1", "", ""].join(newline);
  const module = parseFile(text);
  assertEqual(module.body.length, 3);
  const [first, second, third] = module.body;
  if (first?.kind !== "Assign" || second?.kind !== "Assign" || third?.kind !== "ExprStmt") {
    throw new Error("Expected two assignments followed by an expression");
  }
  assertEqual(first.target.name, "x");
  assertEqual(shape(first.value), "10");
  assertEqual(second.target.name, "y");
  assertEqual(shape(second.value), "Star(x,2)");
  assertEqual(shape(third.expression), "Plus(y,1)");
  assertEqual(module.span.text, text);
}

// 语句范围不包含行尾注释，模块范围覆盖整个文件。
const code = "# heading\r\n  x = 1 + 2 * 3 # comment\r\n\r\nx + 4";
const file = parseFile(code);
assertEqual(file.span.text, code);
assertEqual(file.body.length, 2);
const [assignment, last] = file.body;
if (assignment?.kind !== "Assign" || last?.kind !== "ExprStmt") {
  throw new Error("Expected an assignment followed by an expression");
}
assertEqual(assignment.target.span.text, "x");
assertEqual(assignment.value.span.text, "1 + 2 * 3");
assertEqual(assignment.span.text, "x = 1 + 2 * 3");
assertEqual(shape(assignment.value), "Plus(1,Star(2,3))");
assertEqual(last.span.text, "x + 4");
assertEqual(shape(last.expression), "Plus(x,4)");

assertParseError("1 = 2", 0, 1, parseFile);
assertParseError("-x = 1", 0, 2, parseFile);
assertParseError("x =\n", 3, 4, parseFile);
assertParseError("x = 1\ny =", 9, 9, parseFile);
assertParseError("x + 1 = 2", 0, 5, parseFile);
assertParseError("x =", 3, 3, parseFile);
assertParseError("x = 1 y", 6, 7, parseFile);
assertParseError("x = y = 1", 6, 7, parseFile);
