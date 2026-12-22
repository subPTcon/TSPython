import { EvaluationError } from "../src/diagnostic";
import { Environment } from "../src/environment";
import {
    Evaluator,
    evaluateExpression
} from "../src/evaluator";

import { parseExpression } from "../src/parser";
import { SourceFile } from "../src/source";
import { createInt } from "../src/value";

function assertEqual<T>(actual: T, expected: T): void {
    if (actual !== expected) {
        throw new Error(
            `Expected ${String(expected)}, ` +
            `received ${String(actual)}`
        );
    }
}

/**
 * 将源码解析为表达式
 */
function parse(text: string) {
    return parseExpression(
        new SourceFile("test.py", text)
    );
}

/**
 * 在指定环境中执行表达式
 */
function evaluate(text: string, environment: Environment) {
    return evaluateExpression(parse(text), environment);
}

/**
 * 验证表达式的整数结果
 */
function assertInt(
    text: string,
    environment: Environment,
    expected: bigint
): void {
    const result = evaluate(text, environment);

    assertEqual(result.kind, "int");
    assertEqual(result.value, expected);
}

// ==========================================
// 1. 空环境
// ==========================================

const empty = new Environment();

assertEqual(empty.has("x"), false);
assertEqual(empty.get("x"), undefined);

// ==========================================
// 2. 基础名称绑定
// ==========================================

const environment = new Environment();

const x = createInt(10n);
const y = createInt(20n);

environment.set("x", x);
environment.set("y", y);

assertEqual(environment.has("x"), true);
assertEqual(environment.has("y"), true);

assertEqual(environment.get("x"), x);
assertEqual(environment.get("y"), y);

// ==========================================
// 3. 名称查找与表达式求值
// ==========================================

assertInt("x", environment, 10n);
assertInt("y", environment, 20n);

assertInt("x + y", environment, 30n);
assertInt("x - y", environment, -10n);
assertInt("x * y", environment, 200n);

assertInt("x + 2 * y", environment, 50n);
assertInt("(x + y) * 2", environment, 60n);

assertInt("-x", environment, -10n);
assertInt("--y", environment, 20n);

// ==========================================
// 4. 对象身份
// ==========================================

const result = evaluate("x", environment);

assertEqual(result, x);

// ==========================================
// 5. 名称重新绑定
// ==========================================

environment.set("x", createInt(100n));

assertInt("x", environment, 100n);
assertInt("x + y", environment, 120n);

// 原来的对象保持不变
assertEqual(x.value, 10n);

// ==========================================
// 6. 多个名称绑定同一个对象
// ==========================================

const shared = createInt(42n);

environment.set("a", shared);
environment.set("b", shared);

assertEqual(
    environment.get("a"),
    environment.get("b")
);

// 重新绑定 a
environment.set("a", createInt(99n));

assertInt("a", environment, 99n);
assertInt("b", environment, 42n);

// ==========================================
// 7. 环境隔离
// ==========================================

const environmentA = new Environment();
const environmentB = new Environment();

environmentA.set("x", createInt(10n));
environmentB.set("x", createInt(100n));

const expression = parse("x + 1");

assertEqual(
    evaluateExpression(expression, environmentA).value,
    11n
);

assertEqual(
    evaluateExpression(expression, environmentB).value,
    101n
);

// ==========================================
// 8. 同一个求值器共享环境
// ==========================================

const sharedEnvironment = new Environment();
const evaluator = new Evaluator(sharedEnvironment);

sharedEnvironment.set("count", createInt(1n));

assertEqual(
    evaluator.evaluate(parse("count")).value,
    1n
);

sharedEnvironment.set("count", createInt(50n));

assertEqual(
    evaluator.evaluate(parse("count")).value,
    50n
);

// ==========================================
// 9. 变量名称区分大小写
// ==========================================

environment.set("value", createInt(1n));
environment.set("Value", createInt(2n));

assertInt("value", environment, 1n);
assertInt("Value", environment, 2n);

// ==========================================
// 10. 零值能够正常查找
// ==========================================

environment.set("zero", createInt(0n));

assertInt("zero", environment, 0n);
assertInt("zero + 5", environment, 5n);

// ==========================================
// 11. 特殊名称
// ==========================================

assertEqual(empty.has("constructor"), false);
assertEqual(empty.has("toString"), false);
assertEqual(empty.has("__proto__"), false);

environment.set("__proto__", createInt(123n));

assertInt("__proto__", environment, 123n);

// ==========================================
// 12. 未定义名称及错误位置
// ==========================================

let caught: unknown;

try {
    evaluate("100 + unknown * 2", environment);
} catch (error) {
    caught = error;
}

if (!(caught instanceof EvaluationError)) {
    throw new Error("Expected an EvaluationError");
}

assertEqual(
    caught.message,
    "name 'unknown' is not defined"
);

assertEqual(caught.span.text, "unknown");
assertEqual(caught.span.start, 6);
assertEqual(caught.span.end, 13);
assertEqual(caught.span.startPosition.line, 1);
assertEqual(caught.span.startPosition.column, 7);