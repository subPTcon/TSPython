import type { Expr } from "../src/ast";
import { ParserError } from "../src/diagnostic";
import { parseExpression } from "../src/parser";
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
): void {
  try {
    parse(text);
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
