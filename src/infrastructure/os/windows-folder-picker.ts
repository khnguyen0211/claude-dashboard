// FolderPicker on Windows: the modern Explorer folder dialog (IFileOpenDialog with FOS_PICKFOLDERS, not the old
// tree of FolderBrowserDialog), shown by a short-lived Windows PowerShell. The dialog is owned by an invisible
// topmost window so it appears above the browser even though the server runs in the background.
// The start folder goes in through an environment variable, never into the script text; the chosen path comes
// back as UTF-8 on stdout (Vietnamese folder names), empty when cancelled.
import { spawn } from 'node:child_process';
import type { FolderPicker } from '../../application/ports/folder-picker.ts';

/** The owner may leave the dialog open; after this the process is closed and the pick counts as cancelled. */
const DIALOG_TIMEOUT_MS = 10 * 60_000;

const PICKER_CS = String.raw`
using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;

public static class CadFolderPicker {
  [ComImport, Guid("DC1C5A9C-E88A-4dde-A5A1-60F82A20AEF7")] class FileOpenDialogCoClass {}

  [ComImport, Guid("42f85136-db7e-439c-85f1-e4075d135fc8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IFileDialog {
    [PreserveSig] int Show(IntPtr parent);
    void SetFileTypes(uint count, IntPtr specs);
    void SetFileTypeIndex(uint index);
    void GetFileTypeIndex(out uint index);
    void Advise(IntPtr events, out uint cookie);
    void Unadvise(uint cookie);
    void SetOptions(uint options);
    void GetOptions(out uint options);
    void SetDefaultFolder(IShellItem item);
    void SetFolder(IShellItem item);
    void GetFolder(out IShellItem item);
    void GetCurrentSelection(out IShellItem item);
    void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string name);
    void GetFileName([MarshalAs(UnmanagedType.LPWStr)] out string name);
    void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string title);
    void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string label);
    void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string label);
    void GetResult(out IShellItem item);
  }

  [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IShellItem {
    void BindToHandler(IntPtr bc, ref Guid bhid, ref Guid riid, out IntPtr ppv);
    void GetParent(out IShellItem parent);
    void GetDisplayName(uint sigdn, [MarshalAs(UnmanagedType.LPWStr)] out string name);
    void GetAttributes(uint mask, out uint attributes);
    void Compare(IShellItem other, uint hint, out int order);
  }

  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
  static extern void SHCreateItemFromParsingName(string path, IntPtr bc, ref Guid riid, out IShellItem item);

  const uint FOS_PICKFOLDERS = 0x20, FOS_FORCEFILESYSTEM = 0x40, FOS_PATHMUSTEXIST = 0x800;
  const uint SIGDN_FILESYSPATH = 0x80058000;
  const int ERROR_CANCELLED = unchecked((int)0x800704C7);

  public static string Pick(string start, string title) {
    var dialog = (IFileDialog)new FileOpenDialogCoClass();
    dialog.SetOptions(FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM | FOS_PATHMUSTEXIST);
    dialog.SetTitle(title);
    if (!String.IsNullOrEmpty(start)) {
      try {
        Guid shellItem = typeof(IShellItem).GUID;
        IShellItem folder;
        SHCreateItemFromParsingName(start, IntPtr.Zero, ref shellItem, out folder);
        dialog.SetFolder(folder);
      } catch (Exception) { /* start where Explorer last was */ }
    }
    using (var owner = new Form()) {
      owner.TopMost = true;
      owner.ShowInTaskbar = false;
      owner.FormBorderStyle = FormBorderStyle.None;
      owner.Opacity = 0;
      owner.StartPosition = FormStartPosition.CenterScreen;
      owner.Size = new Size(1, 1);
      owner.Show();
      owner.Activate();
      int hr = dialog.Show(owner.Handle);
      if (hr == ERROR_CANCELLED) return "";
      Marshal.ThrowExceptionForHR(hr);
      IShellItem result;
      dialog.GetResult(out result);
      string path;
      result.GetDisplayName(SIGDN_FILESYSPATH, out path);
      return path;
    }
  }
}
`;

const SCRIPT = [
  '$ErrorActionPreference = "Stop"',
  '$ProgressPreference = "SilentlyContinue"',
  '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
  `Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition @'\n${PICKER_CS}\n'@`,
  '[Console]::Out.Write([CadFolderPicker]::Pick($env:CAD_PICK_START, $env:CAD_PICK_TITLE))',
].join('\n');

/** PowerShell writes errors to a redirected stderr as CLIXML: keep the text of the first error. */
export function readableError(stderr: string): string {
  const text = /<S S="Error">([^<]*)<\/S>/.exec(stderr)?.[1] ?? stderr;
  return (
    text
      .replace(/_x000D__x000A_/g, ' ')
      .trim()
      .split(/\r?\n/)[0] ?? ''
  );
}

/** -EncodedCommand: UTF-16LE base64, so nothing in the script is re-parsed by a shell. */
const encoded = (script: string) => Buffer.from(script, 'utf16le').toString('base64');

export const windowsFolderPicker: FolderPicker = {
  pick(start) {
    return new Promise((resolve, reject) => {
      if (process.platform !== 'win32') return reject(new Error('the folder dialog exists on Windows only'));
      const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-EncodedCommand', encoded(SCRIPT)], {
        env: { ...process.env, CAD_PICK_START: start ?? '', CAD_PICK_TITLE: 'Choose the project folder' },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
      const out: Buffer[] = [];
      const err: Buffer[] = [];
      child.stdout.on('data', (c: Buffer) => out.push(c));
      child.stderr.on('data', (c: Buffer) => err.push(c));
      const timer = setTimeout(() => child.kill(), DIALOG_TIMEOUT_MS);
      child.on('error', (e) => {
        clearTimeout(timer);
        console.warn(`[folder-picker] ${e.message}`);
        reject(e);
      });
      child.on('close', (code, signal) => {
        clearTimeout(timer);
        if (signal) return resolve(null); // timed out: same as cancelled
        if (code !== 0) {
          const message = readableError(Buffer.concat(err).toString('utf8')) || `exit ${code}`;
          console.warn(`[folder-picker] ${message}`);
          return reject(new Error(message));
        }
        const path = Buffer.concat(out).toString('utf8').trim();
        resolve(path || null);
      });
    });
  },
};
