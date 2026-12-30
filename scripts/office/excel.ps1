# Calculates every workbook in a folder with Excel, in a hidden window of its own. Never
# touches a workbook of somebody else: one that is opened meanwhile goes elsewhere, and
# if one gets in here after all, this Excel is shown and stays open.
param([string]$folder)
Add-Type -Namespace Aw -Name Window -MemberDefinition '[DllImport("user32.dll")] public static extern int GetWindowThreadProcessId(int window, out int process);'
$excel = New-Object -ComObject Excel.Application
$excel.Visible = $false
$excel.DisplayAlerts = $false
$own = 0
[void][Aw.Window]::GetWindowThreadProcessId($excel.Hwnd, [ref]$own)
Set-Content "$folder\process.txt" $own
$excel.IgnoreRemoteRequests = $true
try {
  Get-ChildItem $folder -Filter *.xlsx | ForEach-Object {
    $book = $excel.Workbooks.Open($_.FullName)
    $excel.CalculateFull()
    $book.SaveAs("$folder\out\$($_.Name)", 51)
    $book.Close($false)
  }
}
finally {
  # Excel remembers this when it closes.
  $excel.IgnoreRemoteRequests = $false
  if (@($excel.Workbooks | Where-Object { -not $_.FullName.StartsWith($folder) }).Count -gt 0) {
    $excel.DisplayAlerts = $true
    $excel.Visible = $true
    $excel.UserControl = $true
  }
  else { $excel.Quit() }
}
