import { LexerError } from "../src/diagnostic";
import { tokenize } from "../src/lexer";
import { SourceFile } from "../src/source";
import { TokenKind } from "../src/token";

function assertEqual<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(
      `Expected ${JSON.stringify(expected)}, ` +
        `received ${JSON.stringify(actual)}`,
    );
  }
}

function scan(text: string) {
  return tokenize(new SourceFile("test.py", text));
}

function assertKinds(
  text: string,
  expected: TokenKind[],
): void {
  const actual = scan(text).map((token) => token.kind);

  assertEqual(
    JSON.stringify(actual),
    JSON.stringify(expected),
  );
}

// 赋值与算术。
assertKinds("answer = 1 + 23", [
  TokenKind.Name,
  TokenKind.Equal,
  TokenKind.Integer,
  TokenKind.Plus,
  TokenKind.Integer,
  TokenKind.EOF,
]);

// 所有单字符符号，以及一元负号。
assertKinds("(-2 + 3) * 4 / 5", [
  TokenKind.LeftParen,
  TokenKind.Minus,
  TokenKind.Integer,
  TokenKind.Plus,
  TokenKind.Integer,
  TokenKind.RightParen,
  TokenKind.Star,
  TokenKind.Integer,
  TokenKind.Slash,
  TokenKind.Integer,
  TokenKind.EOF,
]);

// 标识符采用最长匹配。
const nameTokens = scan("_value123");
assertEqual(nameTokens[0]!.kind, TokenKind.Name);
assertEqual(nameTokens[0]!.lexeme, "_value123");

// 注释保留后面的换行。
assertKinds("x = 1 # comment\r\ny = 2", [
  TokenKind.Name,
  TokenKind.Equal,
  TokenKind.Integer,
  TokenKind.Newline,
  TokenKind.Name,
  TokenKind.Equal,
  TokenKind.Integer,
  TokenKind.EOF,
]);

// 三种物理换行均只生成一个 Token。
const newlines = scan("\r\n\r\n\n\r");

assertEqual(newlines.length, 5);
assertEqual(newlines[0]!.lexeme, "\r\n");
assertEqual(newlines[1]!.lexeme, "\r\n");
assertEqual(newlines[2]!.lexeme, "\n");
assertEqual(newlines[3]!.lexeme, "\r");
assertEqual(newlines[4]!.kind, TokenKind.EOF);

// 源码范围准确。
const tokens = scan("answer = 42");

assertEqual(tokens[2]!.lexeme, "42");
assertEqual(tokens[2]!.span.start, 9);
assertEqual(tokens[2]!.span.end, 11);

// EOF 是文件末尾的空范围。
const eof = tokens[tokens.length - 1]!;

assertEqual(eof.kind, TokenKind.EOF);
assertEqual(eof.lexeme, "");
assertEqual(eof.span.start, 11);
assertEqual(eof.span.end, 11);

// 空文件，以及末尾没有换行的注释。
assertKinds("", [TokenKind.EOF]);
assertKinds(" \t# comment", [TokenKind.EOF]);

// 大整数保留原始文本，没有发生精度损失。
const integer = scan("9007199254740993")[0]!;

assertEqual(integer.lexeme, "9007199254740993");

// 不支持的字符产生带范围的词法错误。
let caught: unknown;

try {
  scan("x = 😀");
} catch (error) {
  caught = error;
}

if (!(caught instanceof LexerError)) {
  throw new Error("Expected a LexerError");
}

assertEqual(caught.span.text, "😀");
assertEqual(caught.span.start, 4);
assertEqual(caught.span.end, 6);
assertEqual(caught.span.startPosition.column, 5);