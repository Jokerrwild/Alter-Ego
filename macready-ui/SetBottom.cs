using System;
using System.Runtime.InteropServices;

class SetBottom {
    [DllImport("user32.dll")]
    static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

    static readonly IntPtr HWND_BOTTOM = new IntPtr(1);
    const uint SWP_NOMOVE = 0x0002;
    const uint SWP_NOSIZE = 0x0001;
    const uint SWP_NOACTIVATE = 0x0010;
    const uint FLAGS = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE;

    static void Main(string[] args) {
        if (args.Length < 1) {
            Console.WriteLine("Usage: SetBottom.exe <HWND>");
            return;
        }

        try {
            long hwndVal = Convert.ToInt64(args[0]);
            IntPtr hwnd = new IntPtr(hwndVal);
            SetWindowPos(hwnd, HWND_BOTTOM, 0, 0, 0, 0, FLAGS);
        } catch (Exception e) {
            Console.WriteLine("Error: " + e.Message);
        }
    }
}
