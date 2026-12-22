import type { PyValue } from "./value";

/**
 * 运行时环境
 * 
 * 保存名称与运行时对象之间的绑定关系
 */
export class Environment {
    /**
     * 当前环境中的名称绑定表
     * 
     * key: 变量名称
     * value: Python运行时对象
     */
    private readonly bindings = new Map<string, PyValue>();

    /**
     * 将名称绑定到指定的运行时对象
     * 
     * 如果名称已经存在，则更新原有绑定
     * 
     * @param name 变量名称
     * @param value 运行时对象
     */
    set(name: string, value: PyValue): void {
        this.bindings.set(name, value);
    }

    /**
     * 查找名称对应的运行时对象
     * 
     * 如果名称不存在，则返回undefined
     * 
     * @param name 变量名称
     */
    get(name: string): PyValue | undefined {
        return this.bindings.get(name);
    }


    /**
     * 判断当前环境中是否存在指定名称
     */
    has(name: string): boolean {
        return this.bindings.has(name);
    }
}