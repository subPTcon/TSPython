import { Span } from "./source";

export enum TokenKind {
    Name = "Name",
    Integer = "Integer",

    Plus = "Plus",
    Minus = "Minus",
    Star = "Star",
    Slash = "Slash",
    Equal = "Equal",

    LeftParen = "LeftParen",
    RightParen = "RightParen",

    Newline = "Newline",
    EOF = "EOF"
}

export class Token {
    constructor(
        public readonly kind: TokenKind,
        public readonly span: Span
    ) {}

    get lexeme(): string {
        return this.span.text;
    }
}