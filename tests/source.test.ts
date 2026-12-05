import { SourceFile, Span } from "../src/source";

function assertEqual<T>(actual: T, expected: T): void {
    if (actual !== expected) {
        throw new Error(
            `Expected ${JSON.stringify(expected)}, ` +
            `received ${JSON.stringify(actual)}`
        );
    }
}

function assertPosition(
    source: SourceFile,
    offset: number,
    line: number,
    column: number
): void {
    const position = source.positionAt(offset);

    assertEqual(position.offset, offset);
    assertEqual(position.line, line);
    assertEqual(position.column, column);
}

function assertRangeError(action: () => unknown): void {
    try {
        action();
    } catch (error) {
        if (error instanceof RangeError) {
            return;
        }

        throw error;
    }

    throw new Error("Expected a RangeError");
}

const empty = new SourceFile("empty.py", "");
assertPosition(empty, 0, 1, 1);

// 普通文本，以及文件末尾。
const singleLine = new SourceFile("single.py", "abc");
assertPosition(singleLine, 0, 1, 1);
assertPosition(singleLine, 2, 1, 3);
assertPosition(singleLine, 3, 1, 4);

// 三种换行，以及文件末尾的空行。
const mixed = new SourceFile("mixed.py", "a\r\nb\rc\n");
assertPosition(mixed, 1, 1, 2);
assertPosition(mixed, 2, 1, 3);
assertPosition(mixed, 3, 2, 1);
assertPosition(mixed, 5, 3, 1);
assertPosition(mixed, 7, 4, 1);

// UTF-16 偏移量。
const unicode = new SourceFile("unicode.py", "😀x");
assertPosition(unicode, 2, 1, 3);
assertPosition(unicode, 3, 1, 4);

// 源码范围。
const source = new SourceFile("example.py", "answer = 42");
const numberSpan = new Span(source, 9, 11);

assertEqual(numberSpan.text, "42");
assertEqual(numberSpan.startPosition.column, 10);
assertEqual(numberSpan.endPosition.column, 12);

// 文件末尾的空范围。
const eof = new Span(source, source.length, source.length);
assertEqual(eof.text, "");

// 非法输入。
assertRangeError(() => source.positionAt(-1));
assertRangeError(() => source.positionAt(source.length + 1));
assertRangeError(() => source.positionAt(0.5));
assertRangeError(() => source.positionAt(Number.NaN));

assertRangeError(() => new Span(source, 5, 4));
assertRangeError(() => new Span(source, 0, source.length + 1));
assertRangeError(() => new Span(source, 0.5, 2));