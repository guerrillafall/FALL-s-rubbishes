using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace SimLifeLauncher
{
    static class Program
    {
        private const int PreferredPort = 19582;

        [STAThread]
        static void Main()
        {
            byte[] htmlBytes = ReadResource("simlife.html");
            byte[] iconBytes = ReadResource("icon.png");
            if (htmlBytes == null || htmlBytes.Length == 0)
            {
                MessageBox.Show("内置游戏资源缺失，请重新打包。", "模拟人生？！", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return;
            }

            string dataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "SimLifeGame"
            );
            Directory.CreateDirectory(dataDir);
            string profileDir = Path.Combine(dataDir, "Profile");
            Directory.CreateDirectory(profileDir);

            bool createdNew;
            using (Mutex mutex = new Mutex(true, "Local\\SimLifeGame_Hoshino_SingleServer", out createdNew))
            {
                if (!createdNew)
                {
                    // 已有实例在运行：直接唤起窗口连到现有本地服务
                    LaunchWindow("http://127.0.0.1:" + PreferredPort + "/", profileDir, false);
                    return;
                }

                TcpListener listener = StartListener(PreferredPort);
                int port = ((IPEndPoint)listener.LocalEndpoint).Port;
                string url = "http://127.0.0.1:" + port + "/";

                volatileBool running = new volatileBool { Value = true };
                ManualResetEvent ready = new ManualResetEvent(false);
                Thread serverThread = new Thread(() =>
                {
                    ready.Set();
                    ServeLoop(listener, htmlBytes, iconBytes, running);
                })
                {
                    IsBackground = true
                };
                serverThread.Start();
                ready.WaitOne(1000);

                bool launchedApp = LaunchWindow(url, profileDir, true);
                if (!launchedApp)
                {
                    // 极少数未安装 Edge/Chrome 的系统：释放单文件 HTML 并交由默认浏览器打开
                    string fallbackHtml = Path.Combine(dataDir, "index.html");
                    File.WriteAllBytes(fallbackHtml, htmlBytes);
                    Process.Start(new ProcessStartInfo(fallbackHtml) { UseShellExecute = true });
                    Thread.Sleep(2500);
                }

                running.Value = false;
                try { listener.Stop(); } catch { }
            }
        }

        private class volatileBool { public volatile bool Value; }

        private static byte[] ReadResource(string name)
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            using (Stream s = asm.GetManifestResourceStream(name))
            {
                if (s == null) return null;
                using (MemoryStream ms = new MemoryStream())
                {
                    s.CopyTo(ms);
                    return ms.ToArray();
                }
            }
        }

        private static TcpListener StartListener(int preferredPort)
        {
            try
            {
                TcpListener primary = new TcpListener(IPAddress.Loopback, preferredPort);
                primary.Start();
                return primary;
            }
            catch
            {
                TcpListener fallback = new TcpListener(IPAddress.Loopback, 0);
                fallback.Start();
                return fallback;
            }
        }

        private static void ServeLoop(TcpListener listener, byte[] htmlBytes, byte[] iconBytes, volatileBool running)
        {
            while (running.Value)
            {
                TcpClient client = null;
                try
                {
                    client = listener.AcceptTcpClient();
                }
                catch
                {
                    break;
                }
                ThreadPool.QueueUserWorkItem(_ => HandleClient(client, htmlBytes, iconBytes));
            }
        }

        private static void HandleClient(TcpClient client, byte[] htmlBytes, byte[] iconBytes)
        {
            using (client)
            {
                try
                {
                    client.ReceiveTimeout = 3000;
                    client.SendTimeout = 5000;
                    using (NetworkStream ns = client.GetStream())
                    {
                        byte[] buf = new byte[2048];
                        int read = ns.Read(buf, 0, buf.Length);
                        if (read <= 0) return;
                        string req = Encoding.ASCII.GetString(buf, 0, read);
                        string path = "/";
                        int sp1 = req.IndexOf(' ');
                        if (sp1 > 0)
                        {
                            int sp2 = req.IndexOf(' ', sp1 + 1);
                            if (sp2 > sp1) path = req.Substring(sp1 + 1, sp2 - sp1 - 1);
                        }

                        byte[] body;
                        string contentType;
                        if ((path.StartsWith("/icon.png") || path.StartsWith("/favicon.ico")) && iconBytes != null)
                        {
                            body = iconBytes;
                            contentType = "image/png";
                        }
                        else
                        {
                            body = htmlBytes;
                            contentType = "text/html; charset=utf-8";
                        }

                        string header =
                            "HTTP/1.1 200 OK\r\n" +
                            "Content-Type: " + contentType + "\r\n" +
                            "Content-Length: " + body.Length + "\r\n" +
                            "Cache-Control: no-store\r\n" +
                            "Connection: close\r\n\r\n";
                        byte[] headerBytes = Encoding.ASCII.GetBytes(header);
                        ns.Write(headerBytes, 0, headerBytes.Length);
                        ns.Write(body, 0, body.Length);
                        ns.Flush();
                    }
                }
                catch { }
            }
        }

        private static string FindAppBrowser()
        {
            string[] candidates = new[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google\\Chrome\\Application\\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Google\\Chrome\\Application\\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Google\\Chrome\\Application\\chrome.exe")
            };
            foreach (string c in candidates)
            {
                if (!string.IsNullOrEmpty(c) && File.Exists(c)) return c;
            }
            return null;
        }

        private static bool LaunchWindow(string url, string profileDir, bool waitForExit)
        {
            string browser = FindAppBrowser();
            if (browser == null) return false;
            try
            {
                string args =
                    "--app=\"" + url + "\" " +
                    "--user-data-dir=\"" + profileDir + "\" " +
                    "--window-size=920,840 " +
                    "--no-proxy-server " +
                    "--no-first-run " +
                    "--no-default-browser-check";
                ProcessStartInfo psi = new ProcessStartInfo(browser, args)
                {
                    UseShellExecute = false
                };
                using (Process proc = Process.Start(psi))
                {
                    if (proc == null) return false;
                    if (waitForExit) proc.WaitForExit();
                    return true;
                }
            }
            catch
            {
                return false;
            }
        }
    }
}
