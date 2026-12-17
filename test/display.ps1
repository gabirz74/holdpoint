# Cambia la resolución y el escalado reales de la pantalla principal. Solo para pruebas.
param([int]$Width = 0, [int]$Height = 0, [int]$Scale = 0)
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class Display {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct DEVMODE {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string name; public short spec, driver, size, extra; public int fields, x, y, orient, fixedOut;
    public short color, duplex, yres, tt, collate; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string form; public short logPixels;
    public int bits, width, height, flags, freq, a, b, c, d, e, f, g, h; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplaySettings(string d, int n, ref DEVMODE m);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int ChangeDisplaySettings(ref DEVMODE m, int f);
  [DllImport("user32.dll")] static extern int GetDisplayConfigBufferSizes(uint f, out uint p, out uint m);
  [DllImport("user32.dll")] static extern int QueryDisplayConfig(uint f, ref uint p, byte[] pa, ref uint m, byte[] ma, IntPtr t);
  [DllImport("user32.dll")] static extern int DisplayConfigGetDeviceInfo(int[] p);
  [DllImport("user32.dll")] static extern int DisplayConfigSetDeviceInfo(int[] p);
  static readonly int[] Steps = { 100, 125, 150, 175, 200, 225, 250, 300, 350, 400, 450, 500 };
  public static string Modes() {
    var m = new DEVMODE(); m.size = (short)Marshal.SizeOf(typeof(DEVMODE)); var s = "";
    for (int i = 0; EnumDisplaySettings(null, i, ref m); i++) { var t = m.width + "x" + m.height; if (!s.Contains(t)) s += t + " "; }
    return s;
  }
  public static int Resize(int w, int h) {
    var m = new DEVMODE(); m.size = (short)Marshal.SizeOf(typeof(DEVMODE));
    EnumDisplaySettings(null, -1, ref m);
    m.width = w; m.height = h; m.fields = 0x80000 | 0x100000;
    return ChangeDisplaySettings(ref m, 0);
  }
  // Cabecera: tipo, tamaño, adaptador (2 enteros) y origen. El tipo -3 lee el escalado y el -4 lo cambia.
  static int[] Head(int type, int ints) {
    uint p, m; GetDisplayConfigBufferSizes(2, out p, out m);
    var pa = new byte[p * 72]; var ma = new byte[m * 64];
    QueryDisplayConfig(2, ref p, pa, ref m, ma, IntPtr.Zero);
    var r = new int[ints]; r[0] = type; r[1] = ints * 4;
    r[2] = BitConverter.ToInt32(pa, 0); r[3] = BitConverter.ToInt32(pa, 4); r[4] = BitConverter.ToInt32(pa, 8);
    return r;
  }
  public static int Scale(int want) {
    var g = Head(-3, 8);
    if (DisplayConfigGetDeviceInfo(g) != 0) return -1;
    int rec = Math.Abs(g[5]);
    if (want > 0) {
      var s = Head(-4, 6); s[5] = Array.IndexOf(Steps, want) - rec;
      if (DisplayConfigSetDeviceInfo(s) != 0) return -2;
      System.Threading.Thread.Sleep(1500);
      g = Head(-3, 8); DisplayConfigGetDeviceInfo(g); rec = Math.Abs(g[5]);
    }
    return Steps[rec + g[6]];
  }
}
'@
$resize = if ($Width) { [Display]::Resize($Width, $Height) } else { 0 }
if ($Width) { Start-Sleep -Milliseconds 1500 }
@{ resize = $resize; scale = [Display]::Scale($Scale); modes = [Display]::Modes() } | ConvertTo-Json -Compress
