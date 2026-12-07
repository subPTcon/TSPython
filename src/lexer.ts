import { LexerError } from "./diagnostic";
import { SourceFile, Span } from "./source";
import { Token, TokenKind } from "./token";

const SINGLE_CHARACTER_TOKEN: ReadonlyMap<string, TokenKind> = new Map([
    ["+", TokenKind.Plus],
    ["-", TokenKind.Minus],
    ["*", TokenKind.Star],
    ["/", TokenKind.Slash],
    ["=", TokenKind.Equal],
    ["(", TokenKind.LeftParen],
    [")", TokenKind.RightParen]
]);

function isDigit(character: string): boolean {
    return character >= "0" && character <= "9";
}

function isNameStart(character: string): boolean {
    return (
        character === "_" ||
        (character >= "a" && character <= "z") ||
        (character >= "A" && character <= "Z")
    );
}

function isNameContinue(character: string): boolean {
    return isNameStart(character) || isDigit(character);
}

export class Lexer {
    private offset = 0;

    constructor(private readonly source: SourceFile) {}

    nextToken(): Token {
        // 跳过空格、制表符、注释
        this.skipTrivia();

        const start = this.offset;

        if (this.isAtEnd()) {
            return this.makeToken(TokenKind.EOF, start);
        }

        const character = this.peek();

        if (isDigit(character)) {
            return this.readInteger();
        }

        if (isNameStart(character)) {
            return this.readName();
        }

        if (character === "\r" || character === "\n") {
            return this.readNewline();
        }

        const kind = SINGLE_CHARACTER_TOKEN.get(character);

        if (kind !== undefined) {
            this.offset++;
            return this.makeToken(kind, start);
        }

        // 即使尚未支持这个字符，也让错误范围覆盖完整的 Unicode 码点
        const codePoint = this.source.text.codePointAt(this.offset)!;
        this.offset += codePoint > 0xffff ? 2 : 1;

        const span = new Span(this.source, start, this.offset);

        throw new LexerError(
            `Unexpected character ${JSON.stringify(span.text)}`,
            span
        );
    }

    private readNewline(): Token {
        const start = this.offset;
        const character = this.peek();
        this.offset++;

        if (character === "\r" && this.peek() === "\n") {
            this.offset++;
        }

        return this.makeToken(TokenKind.Newline, start);
    }

    private readInteger(): Token {
        const start = this.offset;

        while (isDigit(this.peek())) {
            this.offset++;
        }

        return this.makeToken(TokenKind.Integer, start);
    }

    private readName(): Token {
        const start = this.offset;

        while (isNameContinue(this.peek())) {
            this.offset++;
        } 

        return this.makeToken(TokenKind.Name, start);
    }

    private skipTrivia(): void {
        while (!this.isAtEnd()) {
            const character = this.peek();

            if (character === " " || character === "\t") {
                this.offset++;
                continue;
            }

            if (character === "#") {
                this.skipComment();
                continue;
            }

            return;
        }
    }

    private skipComment(): void {
        while (!this.isAtEnd()) {
            const character = this.peek();

            if (character === "\r" || character === "\n") {
                return;
            }

            this.offset++;
        }
    }

    private isAtEnd(): boolean {
        return this.offset >= this.source.length;
    }

    private peek(): string {
        return this.source.text[this.offset] ?? "";
    }

    private makeToken(kind: TokenKind, start: number): Token {
        return new Token(
            kind,
            new Span(this.source, start, this.offset)
        );
    }
}

export function tokenize(source: SourceFile): Token[] {
    const lexer = new Lexer(source);
    const tokens: Token[] = [];

    while (true) {
        const token = lexer.nextToken();
        tokens.push(token);

        if (token.kind === TokenKind.EOF) {
            return tokens;
        }
    }
}