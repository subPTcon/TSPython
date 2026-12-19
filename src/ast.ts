import { Span } from "./source";
import { TokenKind } from "./token";

export type UnaryOperator = 
    | TokenKind.Plus
    | TokenKind.Minus;

export type BinaryOperator = 
    | TokenKind.Plus
    | TokenKind.Minus
    | TokenKind.Star
    | TokenKind.Slash;

export interface IntegerExpr {
    readonly kind: "Integer";
    readonly raw: string;
    readonly span: Span;
}

export interface NameExpr {
    readonly kind: "Name";
    readonly name: string;
    readonly span: Span;
}

export interface UnaryExpr {
    readonly kind: "Unary";
    readonly operator: UnaryOperator;
    readonly operand: Expr;
    readonly span: Span;
}

export interface BinaryExpr {
    readonly kind: "Binary";
    readonly operator: BinaryOperator;
    readonly left: Expr;
    readonly right: Expr;
    readonly span: Span;
}

export interface GroupExpr {
    readonly kind: "Group";
    readonly expression: Expr;
    readonly span: Span;
}

export type Expr = 
    | IntegerExpr
    | NameExpr
    | UnaryExpr
    | BinaryExpr
    | GroupExpr;