/**
 * SourcePosition 表示源代码中的一个具体位置
 */
export interface SourcePosition {
    readonly offset: number;    // 字符串中的位置，从0开始
    readonly line: number;      // 行号，从1开始
    readonly column: number;    // 列号，从1开始
}

/**
 * 表示一个完整的源代码文件
 */
export class SourceFile {
    /**
     * lineStarts 数组保存每一行在源代码中的起始偏移量
     * 
     * 
     * lineStarts = [0, 4, 8]
     * 
     * lineStarts[0] = 0 表示第1行从 offset 0 开始
     * lineStarts[1] = 4 表示第2行从 offset 4 开始
     * lineStarts[2] = 8 表示第3行从 offset 8 开始
     */
    private readonly lineStarts: readonly number[];

    /**
     * 
     * @param name 源文件名称，例如"main.py"
     * @param text 源文件的完整文本内容
     */
    constructor(
        public readonly name: string,
        public readonly text: string
    ) {
        /**
         * 创建一个临时数组，用于收集每一行的起始偏移量
         * 
         * 第 1 行始终从 offset 0 开始
         * 因此初始化为 [0]
         * 
         * 即使源文件为空字符串，也认为它存在第 1 行
         */
        const lineStarts: number[] = [0];

        /**
         * 从头到尾遍历源代码字符串，寻找所有换行符
         * 
         * 这一过程只需要在创建 SourceFile 时执行一次
         * 
         * 时间复杂度为 O(n)，其中 n 是源代码字符串的长度
         */
        for (let offset = 0; offset < text.length; offset++) {
            const character = text[offset];

            /**
             * 不同操作系统使用的换行符可能不同：
             * 
             * Windows: \r\n (CRLF)
             * Linux: \n (LF)
             * macOS: \n (LF, 现代版本)
             * 旧版 Mac: \r (CR)
             * 
             */
            if (character === "\r") {
                if (text[offset + 1] === "\n") {
                    offset++;
                }

                /**
                 * 如果当前 \r 后面没有 \n
                 * 则将单独的 \r 视为一次换行
                 */
                lineStarts.push(offset + 1);
            } else if (character === "\n") {
                lineStarts.push(offset + 1);
            }
        }

        this.lineStarts = lineStarts;
    }

    get length(): number {
        return this.text.length;
    }

    /**
     * positionAt 将源代码中的偏移量转换为具体的位置
     * 
     * @param offset 原始偏移量
     * 
     * 返回值 SourcePosition:
     * - offset: 原始偏移量
     * - line: 从1开始的行号
     * - column: 从1开始的列号
     */
    positionAt(offset: number): SourcePosition {
        this.vaildateOffset(offset);

        /**
         * 使用二分查找寻找 offset 所在的行
         * 
         * 查找目标: 最后一个满足以下条件的行起始偏移量（找到lineStarts数组中小于等于offset的最大值的下标)
         * lineStarts[index] <= offset
         */
        let low = 0;
        let high = this.lineStarts.length;
        while (low < high) {
            const mid = low + Math.floor((high - low) / 2);
            if (this.lineStarts[mid]! <= offset) {
                low = mid + 1;
            } else {
                high = mid;
            }
        }

        const lineIndex = low - 1;
        const lineStart = this.lineStarts[lineIndex]!;
        return {
            offset,
            line: lineIndex + 1,
            column: offset - lineStart + 1
        };
    }

    /**
     * validateOffset 检查源代码偏移量是否合法
     * 
     * 合法偏移量必须满足：
     * 1.offset 是整数
     * 2.offset >= 0
     * 3.offset <= text.length
     * 
     * @param offset 
     */
    private vaildateOffset(offset: number): void {
        if (!Number.isInteger(offset) || offset < 0 || offset > this.text.length) {
            throw new RangeError(
                `Invalid source offset ${offset}; expected an integer in ` + `[0, ${this.text.length}]`
            );
        }
    }
}

/**
 * Span 表示源代码中的一段连续文本范围
 * 
 * Span由三个信息组成：
 * 1. source 该范围所属的源文件
 * 2. start 范围的起始偏移量
 * 3. end 范围的结束偏移量
 * 
 * Span 使用左闭右开区间 [start, end)
 * 
 */
export class Span {
    /**
     * 
     * @param source 所属的 SourceFile 实例
     * @param start 起始偏移量，包含该位置
     * @param end 结束偏移量，不包含该位置
     */
    constructor(
        public readonly source: SourceFile,
        public readonly start: number,
        public readonly end: number
    ) {
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > source.length) {
            throw RangeError(`Invalid source span [${start}, ${end}) for source length ${source.length}`);
        }
    }

    get text(): string {
        return this.source.text.slice(this.start, this.end);
    }

    get startPosition(): SourcePosition {
        return this.source.positionAt(this.start);
    }

    get endPosition(): SourcePosition {
        return this.source.positionAt(this.end);
    }
}