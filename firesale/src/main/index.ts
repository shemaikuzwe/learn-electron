import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  MenuItemConstructorOptions,
  shell,
} from "electron";
import { join } from "path";
import fs from "node:fs";
import { basename } from "node:path";

type MarkdownFile = {
  content?: string;
  filePath?: string;
};
let currentFile: MarkdownFile = {
  content: "",
};

const getCurrentFile = async (browserWindow: BrowserWindow) => {
  if (currentFile.filePath) return currentFile.filePath;
  if (!browserWindow) return;
  return showSaveDialog(browserWindow);
};
const setCurrentFile = (
  browserWindow: BrowserWindow,
  filePath: string,
  content: string,
) => {
  currentFile.filePath = filePath;
  currentFile.content = content;
  browserWindow.setTitle(`${basename(filePath)} - ${app.name}`);
  browserWindow.setRepresentedFilename(filePath);
};

const hasChanges = (content: string) => {
  return currentFile.content !== content;
};
const createWindow = () => {
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: join(__dirname, "preload.js"),
    },
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }
  mainWindow.on("ready-to-show", () => {
    // mainWindow.show();
  });

  mainWindow.webContents.openDevTools({
    mode: "detach",
  });
  return mainWindow;
};

app.on("ready", createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
// TODO revert
ipcMain.on("show-in-folder", async () => {
  if (currentFile.filePath) {
    shell.showItemInFolder(currentFile.filePath);
  }
});
ipcMain.on("open-in-default-app", async () => {
  if (currentFile.filePath) {
    shell.openPath(currentFile.filePath);
  }
});
ipcMain.handle("has-changes", async (event, content: string) => {
  const changed = hasChanges(content);
  const browserWindow = BrowserWindow.fromWebContents(event.sender);
  browserWindow?.setDocumentEdited(changed);
  return changed;
});

ipcMain.on("show-open-dialog", (e) => {
  const browserWindow = BrowserWindow.fromWebContents(e.sender);
  if (!browserWindow) return;
  showOpenDialog(browserWindow);
});

ipcMain.on("show-export-html-dialog", async (event, html: string) => {
  const browserWindow = BrowserWindow.fromWebContents(event.sender);
  if (!browserWindow) return;
  showExportHtmlDialog(browserWindow, html);
});
ipcMain.on("save-file", async (e, content: string) => {
  const browserWindow = BrowserWindow.fromWebContents(e.sender);
  if (!browserWindow) return;
  await saveFile(browserWindow, content);
});

const showSaveDialog = async (browserWindow: BrowserWindow) => {
  const result = await dialog.showSaveDialog(browserWindow, {
    title: "Save Markdown",
    filters: [{ name: "Markdown", extensions: ["md"] }],
  });
  if (result.canceled) return;
  const { filePath } = result;
  if (!filePath) return;
  return filePath;
};
const saveFile = async (browserWindow: BrowserWindow, content: string) => {
  const filePath = await getCurrentFile(browserWindow);
  if (!filePath) return;
  fs.writeFileSync(filePath, content, { encoding: "utf-8" });
  setCurrentFile(browserWindow, filePath, content);
};
const showExportHtmlDialog = async (window: BrowserWindow, html: string) => {
  const result = await dialog.showSaveDialog(window, {
    title: "Export HTML",
    filters: [{ name: "HTML File", extensions: ["html"] }],
  });
  if (result.canceled) return;
  const { filePath } = result;
  if (!filePath) return;
  exportHtml(filePath, html);
};
const showOpenDialog = async (window: BrowserWindow) => {
  const result = await dialog.showOpenDialog(window, {
    properties: ["openFile"],
    filters: [{ extensions: ["md"], name: "markdown" }],
  });
  if (result.canceled) return;
  const filePath = result.filePaths[0];
  const contents = fs.readFileSync(filePath, "utf-8");
  setCurrentFile(window, filePath, contents);
  window.webContents.send("open-file", contents, filePath);
};

function exportHtml(filePath: string, html: string) {
  fs.writeFileSync(filePath, html, { encoding: "utf-8" });
}

const template: MenuItemConstructorOptions[] = [
  {
    label: "File",
    submenu: [
      {
        label: "Open",
        click: () => {
          let browserWindow = BrowserWindow.getFocusedWindow();
          if (!browserWindow) browserWindow = createWindow();
          showOpenDialog(browserWindow);
        },
        accelerator: "CmdOrCtrl+O",
      },
    ],
  },
  {
    label: "Edit",
    role: "editMenu",
  },
  {
   label:"Help",
   submenu:[
    {
      label:"About",
      role:"about"
    },
   ]
    
  },
  {
    label: "Quit",
    role: "quit",
  },
];

const menu = Menu.buildFromTemplate(template);
if (process.platform === "darwin") {
  template.unshift({
    label: app.name,
    role: "appMenu",
  });
}
Menu.setApplicationMenu(menu);
