import { EvaluationError } from "../src/diagnostic";
import { evaluateExpression } from "../src/evaluator";
import { parseExpression } from "../src/parser";
import { SourceFile } from "../src/source";

function assertEqual<T>(actual: T, expected: T): void {
    if (actual !== expected) {
        throw new Error(
            `Expected ${String(expected)}, ` +
            `received ${String(actual)}`
        );
    }
}

/**
 * 完整执行一次表达式求值
 */
function evaluate(text: string) {
    const source = new SourceFile("test.py", text);
    const expression = parseExpression(source);

    return evaluateExpression(expression);
}

/**
 * 验证求值结果为指定整数
 */
function assertInt(text: string, expected: bigint): void {
    const result = evaluate(text);

    assertEqual(result.kind, "int");
    assertEqual(result.value, expected);
}

/**
 * 验证求值错误及源码范围
 */
function assertEvaluationError(
    text: string,
    expectedText: string
): void {
    try {
        evaluate(text);
    } catch (error) {
        if (!(error instanceof EvaluationError)) {
            throw error;
        }

        assertEqual(error.span.text, expectedText);
        return;
    }

    throw new Error("Expected an EvaluationError");
}

// 基础整数
assertInt("0", 0n);
assertInt("123", 123n);

// 基础算术
assertInt("1 + 2", 3n);
assertInt("10 - 3", 7n);
assertInt("6 * 7", 42n);

// 运算符优先级
assertInt("1 + 2 * 3", 7n);
assertInt("2 * 3 + 4", 10n);
assertInt("2 + 3 * 4 - 5", 9n);

// 左结合
assertInt("10 - 3 - 2", 5n);

// 括号
assertInt("(1 + 2) * 3", 9n);
assertInt("((1 + 2))", 3n);
assertInt("(2 + 3) * (4 + 5)", 45n);

// 一元运算
assertInt("-1", -1n);
assertInt("+1", 1n);
assertInt("--2", 2n);
assertInt("---2", -2n);
assertInt("-(1 + 2)", -3n);
assertInt("2 * -3", -6n);
assertInt("1 - -2", 3n);

// 大整数精度
assertInt(
    "9007199254740993",
    9007199254740993n
);

assertInt(
    "9007199254740993 + 1",
    9007199254740994n
);

assertInt(
    "100000000000000000000 * 100000000000000000000",
    10n ** 40n
);

// 注释与换行
assertInt("# heading\n1 + 2\n# ending", 3n);

// 尚未支持的变量查找
assertEvaluationError("x", "x");
assertEvaluationError("1 + unknown", "unknown");

// 求值顺序：首先报告左操作数的错误
assertEvaluationError("left + right", "left");

// 尚未支持的真除法
assertEvaluationError("5 / 2", "5 / 2");
assertEvaluationError("1 + 5 / 2", "5 / 2");