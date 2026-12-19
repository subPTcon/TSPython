/**
 * Python 整数运行时对象
 * 
 * 使用 bigint 保存整数值，避免精度丢失
 */
export interface PyInt {
    readonly kind: "int";
    readonly value: bigint;
}

/**
 * Python 运行时值
 * 
 * 当前仅支持整数类型
 */
export type PyValue = PyInt;

/**
 * 创建 Python 整数对象
 */
export function createInt(value: bigint): PyInt {
    return {
        kind: "int",
        value
    }
}