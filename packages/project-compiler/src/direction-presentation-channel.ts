export function defaultDirectionPresentationChannel(command: string, parameters: Readonly<Record<string, unknown>>): string {
  if (command === "show") return `show.${String(parameters.slot ?? parameters.character ?? parameters.asset ?? "invalid")}`;
  if (command === "camera" && parameters.action === "effect") return `stage.effect.${String(parameters.effectLayer)}`;
  if (command === "textbox" && parameters.action === "motion") return "textbox.motion";
  if (command === "audio") return `audio.${String(parameters.bus ?? "sfx")}`;
  return command;
}
