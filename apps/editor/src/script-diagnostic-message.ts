const scriptDiagnosticMessages: Readonly<Partial<Record<string, string>>> = {
  MALFORMED_DIRECTIVE: "指令格式不正确。请检查 @ 后面的命令名称和参数。",
  UNRECOGNIZED_SYNTAX: "无法识别这行语法，原文已保留。",
  UNSUPPORTED_EXECUTABLE_NODE: "这条语句无法运行，请检查这一行的脚本语法。",
  UNREACHABLE_SCENE: "从故事入口无法到达这个场景。请检查是否缺少指向它的分支或跳转。",
  UNREACHABLE_STATEMENT: "这个步骤无法执行。请检查前面的跳转、分支或结局。",
};

export function describeScriptDiagnostic({ code, message }: { code: string; message: string }): string {
  return scriptDiagnosticMessages[code] ?? message;
}
