export const openCommand = (
  platform: NodeJS.Platform,
  file: string,
): { readonly command: string; readonly args: ReadonlyArray<string> } => {
  if (platform === "darwin") {
    return { command: "open", args: [file] };
  }
  if (platform === "win32") {
    return {
      command: "rundll32.exe",
      args: ["url.dll,FileProtocolHandler", file],
    };
  }
  return { command: "xdg-open", args: [file] };
};
