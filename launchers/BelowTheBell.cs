using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;

internal static class BelowTheBell
{
    const int Port = 5188;
    const string Host = "127.0.0.1:5188";
    const string Url = "http://" + Host + "/";
    static readonly Dictionary<string, byte[]> Files = new Dictionary<string, byte[]>();
    static readonly Dictionary<string, string> Types = new Dictionary<string, string> {
        {".html","text/html; charset=utf-8"}, {".css","text/css"}, {".js","text/javascript"},
        {".json","application/json"}, {".png","image/png"}, {".svg","image/svg+xml"},
        {".gz","application/gzip"}, {".wav","audio/wav"}, {".ttf","font/ttf"}
    };

    static void Main(string[] args)
    {
        Console.Title = "Below the Bell";
        Console.WriteLine("  BELOW THE BELL\n\n  Preparing the cisterns...");
        var server = new TcpListener(IPAddress.Loopback, Port);
        server.ExclusiveAddressUse = true;
        try { server.Start(); }
        catch (SocketException) {
            Console.WriteLine("  Port 5188 is busy. Close any other copy of the game and try again.\n  Press Enter to exit.");
            Console.ReadLine();
            return;
        }
        using (var archive = new ZipArchive(Assembly.GetExecutingAssembly().GetManifestResourceStream("game.zip")))
            foreach (var entry in archive.Entries) {
                using (var source = entry.Open())
                using (var buffer = new MemoryStream()) {
                    source.CopyTo(buffer);
                    Files["/" + entry.FullName.Replace('\\', '/')] = buffer.ToArray();
                }
            }
        Console.WriteLine("\n  Play in your browser at " + Url + "\n\n  Keep this window open while playing.\n  Close it to stop the game server.");
        if (Array.IndexOf(args, "--no-browser") < 0) {
            try { Process.Start(new ProcessStartInfo(Url) { UseShellExecute = true }); }
            catch (System.ComponentModel.Win32Exception) { Console.WriteLine("  Open the address above in your browser."); }
        }
        while (true) ThreadPool.QueueUserWorkItem(Serve, server.AcceptTcpClient());
    }

    // Serve only the embedded release files, never paths on the player's machine.
    static void Serve(object state)
    {
        using (var client = (TcpClient)state) {
            client.ReceiveTimeout = 5000;
            client.SendTimeout = 15000;
            try {
                using (var stream = client.GetStream()) {
                    var reader = new StreamReader(stream, Encoding.ASCII, false);
                    var header = new StringBuilder();
                    while (header.Length < 16384) {
                        int c = reader.Read();
                        if (c < 0) return;
                        header.Append((char)c);
                        int n = header.Length;
                        if (n >= 4 && c == '\n' && header[n-2] == '\r' && header[n-3] == '\n' && header[n-4] == '\r') break;
                    }
                    string[] lines = header.ToString().Split(new[] {"\r\n"}, StringSplitOptions.None);
                    var request = lines[0].Split(' ');
                    if (header.Length >= 16384 || request.Length != 3 || (request[0] != "GET" && request[0] != "HEAD")
                        || !Array.Exists(lines, line => line.Equals("Host: " + Host, StringComparison.OrdinalIgnoreCase))) return;
                    string path = Uri.UnescapeDataString(request[1].Split('?')[0]);
                    if (path == "/") path = "/index.html";
                    byte[] data;
                    bool found = Files.TryGetValue(path, out data);
                    if (!found) data = new byte[0];
                    string mime = "text/plain";
                    if (found && !Types.TryGetValue(Path.GetExtension(path), out mime)) mime = "text/plain";
                    var response = Encoding.ASCII.GetBytes("HTTP/1.1 " + (found ? "200 OK" : "404 Not Found") +
                        "\r\nContent-Type: " + mime + "\r\nContent-Length: " + data.Length +
                        "\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n\r\n");
                    stream.Write(response, 0, response.Length);
                    if (request[0] == "GET") stream.Write(data, 0, data.Length);
                }
            } catch (IOException) { /* Browsers cancel asset requests when a tab closes. */ }
              catch (SocketException) { }
              catch (UriFormatException) { }
        }
    }
}
