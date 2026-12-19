import { Span } from "./source";

export class LexerError extends Error {
    constructor(
        message: string,
        public readonly span: Span
    ) {
        super(message);
        this.name = "LexerError";
    }
}

export class ParserError extends Error {
    constructor(
        message: string,
        public readonly span: Span
    ) {
        super(message);
        this.name = "ParserError";
    }
}