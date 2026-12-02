import { ipcRenderer, contextBridge } from "electron";

contextBridge.exposeInMainWorld("api", {
  onFileOpen: (callback: (content: string, filePath: string) => void) => {
    ipcRenderer.on("open-file", (_, content: string, filePath: string) => {
      callback(content, filePath);
    });
  },
  showOpenDialog: () => {
    ipcRenderer.send("show-open-dialog");
  },
  showExportHtmlDialog: (html: string) => {
    ipcRenderer.send("show-export-html-dialog", html);
  },
  saveFile: (content: string) => {
    ipcRenderer.send("save-file", content);
  },
  checkForUnsavedChanges: async (content: string) => {
    const res = await ipcRenderer.invoke("has-changes", content);
    return res;
  },
  showInFolder: () => {
    ipcRenderer.send("show-in-folder");
  },
  openInDefaultApp:()=>{
    ipcRenderer.send("open-in-default-app")
  }
});
