// Đứng tên ffmpeg.exe: đổi libx264 (không có trong bản LGPL) sang bộ mã hoá H.264 của Windows.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text;

class Shim {
  static string Quote(string a) {
    if (a.Length > 0 && a.IndexOfAny(new[] { ' ', '\t', '"' }) < 0) return a;
    var s = new StringBuilder("\""); int slashes = 0;
    foreach (var c in a) {
      if (c == '\\') { slashes++; continue; }
      if (c == '"') s.Append('\\', slashes * 2 + 1); else s.Append('\\', slashes);
      slashes = 0; s.Append(c);
    }
    s.Append('\\', slashes * 2); s.Append('"');
    return s.ToString();
  }

  static int Main(string[] args) {
    var x264 = Array.IndexOf(args, "libx264") >= 0;
    var list = new List<string>();
    for (var i = 0; i < args.Length; i++) {
      if (!x264) { list.Add(Quote(args[i])); continue; }
      if (args[i] == "libx264") list.Add("h264_mf");
      else if (args[i] == "-preset" || args[i] == "-tune") i++;
      else if (args[i] == "-crf") {
        var crf = int.Parse(args[++i]);
        list.Add("-b:v"); list.Add(crf <= 17 ? "14M" : crf <= 20 ? "10M" : "6M");
      } else list.Add(Quote(args[i]));
    }
    var real = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "ffmpeg-lgpl.exe");
    var p = Process.Start(new ProcessStartInfo(real, string.Join(" ", list.ToArray())) { UseShellExecute = false });
    p.WaitForExit();
    return p.ExitCode;
  }
}
