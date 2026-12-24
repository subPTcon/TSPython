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


/**
 * 赋值语句
 * 
 * 例如：
 * x = 10
 * result = x + y
 */
export interface AssignStmt {
    readonly kind: "Assign";

    /**
     * 赋值目标
     * 
     * 当前仅支持简单名称赋值
     */
    readonly target: NameExpr;

    /**
     * 等号右侧的表达式
     */
    readonly value: Expr;

    /**
     * 整条赋值语句的源码范围
     */
    readonly span: Span;
}

/**
 * 表达式语句
 * 
 * 例如：
 * 1 + 2
 * x
 * x * 10
 */
export interface ExprStmt {
    readonly kind: "ExprStmt";
    readonly expression: Expr;
    readonly span: Span;
}

/**
 * 当前支持的全部语句类型
 */
export type Stmt = 
    | AssignStmt
    | ExprStmt;


/**
 * 模块节点
 * 
 * 表示整个源文件的抽象语法树
 */
export interface Module {
    readonly kind: "Module";

    /**
     * 按照源码顺序排列的语句
     */
    readonly body: readonly Stmt[];

    /**
     * 整个源文件的源码范围
     */
    readonly span: Span;
}