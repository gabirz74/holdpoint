# Captura el escritorio real de Windows y busca los píxeles de un color.
param([string]$Out, [int]$R, [int]$G, [int]$B)
# Sin esto Windows daría coordenadas escaladas en lugar de píxeles reales.
Add-Type -Namespace Win -Name Dpi -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();'
[void][Win.Dpi]::SetProcessDPIAware()
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Text;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class Desk {
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point p);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  public static string Under(int x, int y) {
    var s = new StringBuilder(256);
    GetWindowText(GetAncestor(WindowFromPoint(new Point(x, y)), 2), s, 256);
    return s.ToString();
  }
  public static string Style(string title) {
    var h = FindWindow(null, title);
    if (h == IntPtr.Zero) return "none";
    var e = GetWindowLong(h, -20);
    return ((e & 8) != 0 ? "topmost " : "") + ((e & 0x20) != 0 ? "clickthrough " : "") + ((e & 0x08000000) != 0 ? "noactivate " : "") + ((e & 0x80) != 0 ? "toolwindow " : "") + (IsWindowVisible(h) ? "visible" : "hidden");
  }
  public static int[] Find(Bitmap bmp, int r, int g, int b) {
    var d = bmp.LockBits(new Rectangle(0, 0, bmp.Width, bmp.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    var px = new byte[d.Stride * d.Height];
    Marshal.Copy(d.Scan0, px, 0, px.Length);
    bmp.UnlockBits(d);
    int x0 = int.MaxValue, y0 = int.MaxValue, x1 = -1, y1 = -1, n = 0;
    for (int y = 0; y < d.Height; y++) for (int x = 0; x < d.Width; x++) {
      int i = y * d.Stride + x * 4;
      if (px[i] != b || px[i + 1] != g || px[i + 2] != r) continue;
      n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return new int[] { n, x0, y0, x1, y1 };
  }
}
'@
$s = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$bmp = New-Object System.Drawing.Bitmap $s.Width, $s.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g2 = [System.Drawing.Graphics]::FromImage($bmp)
$g2.CopyFromScreen(0, 0, 0, 0, $bmp.Size)
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$f = [Desk]::Find($bmp, $R, $G, $B)
@{ width = $s.Width; height = $s.Height; count = $f[0]; left = $f[1]; top = $f[2]; right = $f[3]; bottom = $f[4]
   under = [Desk]::Under([int]($s.Width / 2), [int]($s.Height / 2)); style = [Desk]::Style('Holdpoint (mira)') } | ConvertTo-Json -Compress
