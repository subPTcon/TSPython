import type {
    BinaryExpr,
    Expr,
    UnaryExpr,
    NameExpr
} from "./ast";

import { EvaluationError } from "./diagnostic";
import { Environment } from "./environment";
import { TokenKind } from "./token";
import { createInt } from "./value";
import type { PyValue } from "./value";

/**
 * 表达式求值器
 * 
 * 通过递归遍历抽象语法树
 * 将表达式转换为运行时值
 */
export class Evaluator {

    constructor(
        private readonly environment: Environment = new Environment()
    ) {}

    /**
     * 求值器的公开入口
     * 
     * @param expression 需要求值的表达式
     * @returns 表达式对应的运行时值
     */
    evaluate(expression: Expr): PyValue {
        switch (expression.kind) {
            case "Integer":
                return createInt(BigInt(expression.raw));
            
            case "Name":
                return this.evaluateName(expression);

            case "Group":
                return this.evaluate(expression.expression);

            
            case "Unary":
                return this.evaluateUnary(expression);

            case "Binary":
                return this.evaluateBinary(expression);

            default:
                return assertNever(expression);
        }
    }

    /**
     * 求值名称表达式
     * 
     * 从当前运行时环境中查找名称对应的对象
     */
    private evaluateName(expression: NameExpr): PyValue {
        const value = this.environment.get(expression.name);

        if (value === undefined) {
            throw new EvaluationError(
                `name '${expression.name}' is not defined`,
                expression.span
            );
        }

        return value;
    }

    /**
     * 求值一元表达式
     * 
     * 例如:
     * +1
     * -2
     * -（1 + 2）
     */
    private evaluateUnary(expression: UnaryExpr): PyValue {
        const operand = this.evaluate(expression.operand);

        switch (expression.operator) {
            case TokenKind.Plus:
                return createInt(operand.value);

            case TokenKind.Minus:
                return createInt(-operand.value);

            default:
                return assertNever(expression.operator);
        }
    }

    /**
     * 求值二元表达式
     * 
     * 按照从左到右的顺序对操作数求值
     */
    private evaluateBinary(expression: BinaryExpr): PyValue {
        const left = this.evaluate(expression.left);
        const right = this.evaluate(expression.right);

        switch (expression.operator) {
            case TokenKind.Plus:
                return createInt(left.value + right.value);

            case TokenKind.Minus:
                return createInt(left.value - right.value);

            case TokenKind.Star:
                return createInt(left.value * right.value);

            case TokenKind.Slash:
                throw new EvaluationError(
                    "True division is not supported yet",
                    expression.span
                );
            
            default:
                return assertNever(expression.operator);
        }
    }
}

/**
 * 穷尽性检查
 * @param value 
 */
function assertNever(value: never): never {
    throw new Error(
        `Unexpected value: ${String(value)}`
    );
}

/**
 * 便携求值入口
 * 
 * 如果未提供环境，则2使用一个新的空环境
 */
export function evaluateExpression(
    expression: Expr,
    environment?: Environment
): PyValue {
    return new Evaluator(environment).evaluate(expression);
}