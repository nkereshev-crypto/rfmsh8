$root = $PSScriptRoot
$rootFull = [System.IO.Path]::GetFullPath($root) + [System.IO.Path]::DirectorySeparatorChar
$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, 8081)
$listener.Start()
Write-Host "Serving $root on port 8081 (all interfaces)"

$mime = @{
  ".html" = "text/html; charset=utf-8"; ".js" = "application/javascript; charset=utf-8"; ".css" = "text/css";
  ".json" = "application/json"; ".png" = "image/png"; ".ico" = "image/x-icon"; ".svg" = "image/svg+xml";
}

function Read-HttpRequestLine($stream) {
  $lineBytes = New-Object System.Collections.Generic.List[byte]
  $prev = -1
  while ($true) {
    $b = $stream.ReadByte()
    if ($b -eq -1) { break }
    if ($prev -eq 13 -and $b -eq 10) { break }
    if ($b -ne 13) { $lineBytes.Add([byte]$b) }
    $prev = $b
  }
  return [System.Text.Encoding]::ASCII.GetString($lineBytes.ToArray())
}

while ($true) {
  try {
    $client = $listener.AcceptTcpClient()
  } catch { continue }

  try {
    $stream = $client.GetStream()
    $stream.ReadTimeout = 3000
    $requestLine = Read-HttpRequestLine $stream
    do { $h = Read-HttpRequestLine $stream } while ($h -ne "" -and $h -ne $null)

    $parts = $requestLine -split " "
    $path = if ($parts.Length -ge 2) { $parts[1] } else { "/" }
    $path = $path.Split("?")[0]
    $path = [System.Uri]::UnescapeDataString($path)
    if ($path -eq "/") { $path = "/index.html" }
    $filePath = Join-Path $root ($path.TrimStart("/"))
    $filePathFull = [System.IO.Path]::GetFullPath($filePath)
    $isInsideRoot = $filePathFull.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)

    if ($isInsideRoot -and (Test-Path $filePathFull -PathType Leaf)) {
      $filePath = $filePathFull
      $ext = [System.IO.Path]::GetExtension($filePath)
      $contentType = $mime[$ext]
      if (-not $contentType) { $contentType = "application/octet-stream" }
      $bytes = [System.IO.File]::ReadAllBytes($filePath)
      $header = "HTTP/1.1 200 OK`r`nContent-Type: $contentType`r`nContent-Length: $($bytes.Length)`r`nConnection: close`r`n`r`n"
      $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
      $stream.Write($headerBytes, 0, $headerBytes.Length)
      $stream.Write($bytes, 0, $bytes.Length)
    } else {
      $body = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
      $header = "HTTP/1.1 404 Not Found`r`nContent-Type: text/plain`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
      $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
      $stream.Write($headerBytes, 0, $headerBytes.Length)
      $stream.Write($body, 0, $body.Length)
    }
    $stream.Flush()
  } catch {
    Write-Host "Request error: $_"
  } finally {
    $client.Close()
  }
}
