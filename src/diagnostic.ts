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

/**
 * 表达式求值过程中产生的错误
 */
export class EvaluationError extends Error {
    constructor(
        message: string,
        public readonly span: Span
    ) {
        super(message);
        this.name = "EvaluationError";
    }
}