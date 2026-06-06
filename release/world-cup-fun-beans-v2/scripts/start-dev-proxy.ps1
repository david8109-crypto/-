$python = "$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if (!(Test-Path $python)) {
  $python = "python"
}

& $python "scripts\dev-proxy.py" 8085
