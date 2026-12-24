import type {
    BinaryExpr,
    BinaryOperator,
    Expr,
    Module,
    Stmt
} from "./ast";
import { ParserError } from "./diagnostic";
import { Lexer } from "./lexer";
import { SourceFile, Span } from "./source";
import { Token, TokenKind } from "./token";

/**
 * Parser: 语法分析器
 *
 * 主要职责是将Lexer产生的Token序列转换为抽象语法树(AST)
 *
 * 语法规则：
 * expression ::= sum 表示一个完整的表达式由sum构成
 * 表达式入口：表示一个完整的表达式由sum构成
 *
 * sum        ::= product (("+" | "-") product)*
 * 加减法表达式：首先必须有一个product，随后可以跟任意数量的加减运算
 *
 * product    ::= unary (("*" | "/") unary)*
 * 乘除法表达式
 *
 * unary      ::= ("+" | "-") unary | primary
 * 一元表达式：(1)一个正号或负号，后面跟另一个unary (2)一个基本表达式primary
 *
 * primary    ::= Integer | Name | "(" expression ")"   基本表达式
 */
export class Parser {
    /**
    * 词法分析器，负责从源代码中逐个读取 Token
    */
    private readonly lexer: Lexer;

    /**
     * 当前正在等待处理的 Token
     * Parser通过检查 current.kind 决定接下来执行哪条语法规则
     */
    private current: Token;

    constructor(private readonly source: SourceFile) {
        this.lexer = new Lexer(source);

        // 读取第一个 Token，建立初始解析状态
        this.current = this.lexer.nextToken();
    }

    /**
     * 语法分析器的公开入口
     *
     * 负责解析一个完整的表达式，并确保输入中不存在多余内容
     */
    parse(): Expr {
        this.skipNewlines();
        const expression = this.parseExpression();
        this.skipNewlines();
        this.expect(TokenKind.EOF, "Expected end of input");
        return expression;
    }

    /**
     * 解析表达式
     *
     * 语法规则：
     * expression ::= sum
     *
     * 表达式解析从优先级最低的运算规则开始
     * 方法调用关系：
     * parseExpression()
     *  ↓
     * parseSum()
     *  ↓
     * parseProduct()
     *  ↓
     * parseUnary()
     *  ↓
     * parsePrimary()
     *
     * 优先级越高的表达式，会在更深层的方法中优先完成解析
     */
    private parseExpression(): Expr {
        return this.parseSum();
    }

    /**
     * 解析加减法表达式。每轮把已有的表达式作为左操作数，
     * 因此 10 - 3 - 2 会被解析为 (10 - 3) - 2。
     */
    private parseSum(): Expr {
        let expression = this.parseProduct();

        while (
            this.current.kind === TokenKind.Plus ||
            this.current.kind === TokenKind.Minus
        ) {
            const operator = this.current.kind;
            this.advance();
            const right = this.parseProduct();
            expression = this.makeBinary(expression, operator, right);
        }

        return expression;
    }

    /**
     * 解析乘法和除法表达式
     *
     * 语法规则:
     * product ::= unary (("*" | "/") unary)*
     */
    private parseProduct(): Expr {
        // 首先解析一个一元表达式作为左操作数
        let expression = this.parseUnary();

        while (
            this.current.kind === TokenKind.Star ||
            this.current.kind === TokenKind.Slash
        ) {
            const operator = this.current.kind;

            this.advance();

            // 解析右操作数
            // 一元运算符会在构造乘除表达式之前完成解析
            const right = this.parseUnary();
            expression = this.makeBinary(expression, operator, right);
        }

        return expression;
    }

    /**
     * 解析一元表达式(Unary Expression)
     *
     * 语法规则:
     * unary ::= ("+" | "-") unary | primary
     *
     * 一元运算符只需要一个操作数，例如：-1 +1 -x -(1+2)
     */
    private parseUnary(): Expr {
        // 如果当前Token是加号或减号
        // 在此语法层级中，它将被解释为一元运算符
        if (this.current.kind === TokenKind.Plus ||
            this.current.kind === TokenKind.Minus
        ) {
            // 后续构造AST时需要使用该Token的源码位置
            const token = this.current;

            // 提取运算符类型
            const operator = this.current.kind;

            // 消费一元运算符
            this.advance();

            const operand = this.parseUnary();

            return {
                kind: "Unary",
                operator,
                operand,
                span: new Span(
                    token.span.source,
                    token.span.start,
                    operand.span.end
                )
            };
        }

        // 如果没有一元运算符，继续解析基础表达式
        // parseUnary()的递归终止条件之一
        return this.parsePrimary();
    }

    /**
     * 解析基础表达式(Primary Expression)
     *
     * 语法规则：
     * Primary ::= Integer | Name | "(" expression ")"
     *
     * 支持的基础表达式：
     * 1.整数字面量，例如123
     * 2.标识符，例如x、count
     * 3.括号表达式，例如(1+2)
     */
    private parsePrimary(): Expr {
        const token = this.current;

        // 根据当前的 Token 的类型选择相应的解析规则
        switch (token.kind) {
            // 情况一：整数字面量
            case TokenKind.Integer:
                this.advance();
                return {
                    kind: "Integer",
                    raw: token.lexeme,
                    span: token.span
                };

            // 情况二：标识符
            case TokenKind.Name:
                this.advance();
                return {
                    kind: "Name",
                    name: token.lexeme,
                    span: token.span
                };
            // 情况三：括号表达式
            case TokenKind.LeftParen: {
                this.advance();
                const expression = this.parseExpression();
                const closing = this.expect(
                    TokenKind.RightParen,
                    "Expected ')' after expression"
                );
                return {
                    kind: "Group",
                    expression: expression,
                    span: new Span(
                        token.span.source,
                        token.span.start,
                        closing.span.end
                    )
                };
            }

            // 情况四：无法识别为合法的基础表达式
            default:
                throw new ParserError(
                    `Expected an expression, found ${token.kind}`,
                    token.span
                );
        }
    }

    // 二元表达式的范围从左操作数起点延伸到右操作数终点。
    private makeBinary(
        left: Expr,
        operator: BinaryOperator,
        right: Expr
    ): BinaryExpr {
        return {
            kind: "Binary",
            operator,
            left,
            right,
            span: new Span(left.span.source, left.span.start, right.span.end)
        };
    }

    /**
     * 检查并消费指定类型的 Token
     *
     * @param kind  期望遇到的 Token 类型
     * @param message Token 类型不匹配时的错误描述
     * @returns 被消费的 Token
     *
     * expect()同时承担两个职责：
     * 1.验证当前 Token 是否满足语法要求
     * 2.验证成功后推进解析位置
     *
     * 例如：
     * expect(TokenKind.RightParen, "Expected ')'")
     * 如果current是右括号，则消费该 Token
     * 如果current是其他类型，则抛出语法错误
     */
    private expect(
        kind: TokenKind,
        message: string
    ): Token {
        if (this.current.kind !== kind) {
            throw new ParserError(
                `${message}; found ${this.current.kind}`,
                this.current.span
            );
        }

        return this.advance();
    }

    private skipNewlines(): void {
        while (this.current.kind === TokenKind.Newline) {
            this.advance();
        }
    }

    private advance(): Token {
        const previous = this.current;

        if (previous.kind !== TokenKind.EOF) {
            this.current = this.lexer.nextToken();
        }

        return previous;
    }

    /**
     * 检查当前 Token 是否为指定类型
     * 
     * 该方法不会消费 Token
     * 
     * @param kind
     * @returns 
     */
    private check(kind: TokenKind): boolean {
        return this.current.kind === kind;
    }

    /**
     * 解析单条语句
     * 
     * 当前支持：
     * 1.赋值语句
     * 2.表达式语句
     */
    private parseStatement(): Stmt {
        // 首先尝试解析一个表达式
        const expression = this.parseExpression();

        // 如果后面没有等号，则构造表达式语句
        if (!this.check(TokenKind.Equal)) {
            return {
                kind: "ExprStmt",
                expression,
                span: expression.span
            }
        }

        // 当前只允许简单名称作为赋值目标
        if (expression.kind !== "Name") {
            throw new ParserError(
                "Invalid assignment target",
                expression.span
            );
        }

        // 消费等号
        this.advance();

        // 解析赋值语句右侧的表达式
        const value = this.parseExpression();

        return {
            kind: "Assign",
            target: expression,
            value,
            span: new Span(
                this.source,
                expression.span.start,
                value.span.end
            )
        };
    }

    /**
     * 解析完整模块
     * 
     * 支持多条语句、空行以及文件末尾没有换行符的情况
     */
    parseModule(): Module {
        const body: Stmt[] = [];

        // 跳过文件开头的空行
        this.skipNewlines();

        while (!this.check(TokenKind.EOF)) {
            // 解析一条完整语句
            const statement = this.parseStatement();

            body.push(statement);

            // 最后一条语句可以直接以EOF结束
            if (this.check(TokenKind.EOF)) {
                break;
            }


            this.expect(
                TokenKind.Newline,
                "Expected newline after statement"
            );

            // 跳过额外的空行
            this.skipNewlines();
        }

        this.expect(
            TokenKind.EOF,
            "Expected end of input"
        );

        return {
            kind: "Module",
            body,
            span: new Span(
                this.source,
                0,
                this.source.length
            )
        };
    }
}

export function parseExpression(source: SourceFile): Expr {
    return new Parser(source).parse();
}

/** 解析整个源文件，保留所有语句的源码顺序。 */
export function parseModule(source: SourceFile): Module {
    return new Parser(source).parseModule();
}
