import { fireEvent, screen, within } from "@testing-library/react";

function workspaceDialog() {
  if (!screen.queryByRole("dialog", { name: "编辑器设置" })) {
    fireEvent.click(screen.getByRole("button", { name: "编辑器设置" }));
  }
  const dialog = screen.getByRole("dialog", { name: "编辑器设置" });
  const workspace = within(dialog).getByRole("button", { name: "工作区" });
  if (workspace.getAttribute("aria-pressed") !== "true") fireEvent.click(workspace);
  return dialog;
}

export function inspectEditorWorkspace(check: (controls: ReturnType<typeof within>) => void) {
  const dialog = workspaceDialog();
  try { check(within(dialog)); }
  finally {
    if (dialog.isConnected) fireEvent.click(within(dialog).getByRole("button", { name: "关闭" }));
  }
}

export async function inspectEditorWorkspaceWhenReady(check: (controls: ReturnType<typeof within>) => void) {
  await screen.findByRole("button", { name: "编辑器设置" });
  inspectEditorWorkspace(check);
}

export function chooseEditorControl(role: "radio" | "tab", name: string) {
  inspectEditorWorkspace(controls => fireEvent.click(controls.getByRole(role, { name })));
}

export async function chooseEditorControlWhenReady(role: "radio" | "tab", name: string) {
  await screen.findByRole("button", { name: "编辑器设置" });
  chooseEditorControl(role, name);
}
