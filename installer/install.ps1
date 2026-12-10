# Frame Time — Simple GUI Installer for Adobe After Effects (CEP)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

[System.Windows.Forms.Application]::EnableVisualStyles()

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sourceRoot = Split-Path -Parent $scriptDir
$cepDest = Join-Path $env:APPDATA "Adobe\CEP\extensions\frame-time"

function Get-VersionInfo([string]$folder) {
    $vFile = Join-Path $folder "version.json"
    if (Test-Path $vFile) {
        try {
            return (Get-Content -Raw $vFile -Encoding UTF8 | ConvertFrom-Json)
        } catch {}
    }
    return $null
}

function Compare-Semver([string]$a, [string]$b) {
    $pa = ($a -replace '^[vV]', '').Split('.')
    $pb = ($b -replace '^[vV]', '').Split('.')
    for ($i = 0; $i -lt 3; $i++) {
        $na = if ($i -lt $pa.Length -and $pa[$i] -match '^\d+$') { [int]$pa[$i] } else { 0 }
        $nb = if ($i -lt $pb.Length -and $pb[$i] -match '^\d+$') { [int]$pb[$i] } else { 0 }
        if ($na -gt $nb) { return 1 }
        if ($na -lt $nb) { return -1 }
    }
    return 0
}

function Find-AfterEffectsInstall {
    $candidates = @()

    # 1. Check Registry: HKLM:\SOFTWARE\Adobe\After Effects\*
    try {
        $aeRegRoot = "HKLM:\SOFTWARE\Adobe\After Effects"
        if (Test-Path $aeRegRoot) {
            Get-ChildItem $aeRegRoot -ErrorAction SilentlyContinue | Sort-Object Name -Descending | ForEach-Object {
                $p = (Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue).InstallPath
                if ($p -and (Test-Path $p)) { $candidates += $p.TrimEnd('\') }
            }
        }
    } catch {}

    # 2. Check App Paths for AfterFX.exe
    try {
        $apProps = Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\AfterFX.exe" -ErrorAction SilentlyContinue
        if ($apProps) {
            if ($apProps.'(default)' -and (Test-Path $apProps.'(default)')) {
                $candidates += (Split-Path -Parent $apProps.'(default)').TrimEnd('\')
            }
            if ($apProps.Path) {
                $apDir = $apProps.Path.TrimEnd('\', ';')
                if (Test-Path $apDir) { $candidates += $apDir }
            }
        }
    } catch {}

    # 3. Scan common folders across fixed drives
    try {
        Get-PSDrive -PSProvider FileSystem | Where-Object { $_.Root -match '^[A-Z]:\\$' } | ForEach-Object {
            $drive = $_.Root
            $roots = @(
                (Join-Path $drive "Program Files\Adobe"),
                (Join-Path $drive "Adobe"),
                $drive
            )
            foreach ($r in $roots) {
                if (Test-Path $r) {
                    Get-ChildItem $r -Directory -Filter "*After Effects*" -ErrorAction SilentlyContinue |
                        Sort-Object Name -Descending |
                        ForEach-Object {
                            $sf = Join-Path $_.FullName "Support Files\AfterFX.exe"
                            $direct = Join-Path $_.FullName "AfterFX.exe"
                            if (Test-Path $sf) { $candidates += (Join-Path $_.FullName "Support Files") }
                            elseif (Test-Path $direct) { $candidates += $_.FullName }
                        }
                }
            }
        }
    } catch {}

    $unique = @($candidates | Where-Object { Test-AEFolder $_ } | Select-Object -Unique)
    if ($unique.Count -gt 0) {
        return [string]$unique[0]
    }
    return ""
}

function Test-AEFolder([string]$path) {
    if (-not $path -or -not (Test-Path $path)) { return $false }
    if (Test-Path (Join-Path $path "AfterFX.exe")) { return $true }
    if (Test-Path (Join-Path $path "Support Files\AfterFX.exe")) { return $true }
    return $false
}

# Build WinForms Window
$form = New-Object System.Windows.Forms.Form
$form.Text = "Frame Time — After Effects Installer"
$form.Size = New-Object System.Drawing.Size(540, 425)
$form.StartPosition = "CenterScreen"
$form.FormBorderStyle = "FixedDialog"
$form.MaximizeBox = $false
$form.BackColor = [System.Drawing.Color]::FromArgb(30, 30, 34)
$form.ForeColor = [System.Drawing.Color]::FromArgb(241, 245, 249)
$form.Font = New-Object System.Drawing.Font("Segoe UI", 9.5)

$titleLbl = New-Object System.Windows.Forms.Label
$titleLbl.Text = "Frame Time — After Effects Extension Setup"
$titleLbl.Font = New-Object System.Drawing.Font("Segoe UI", 12, [System.Drawing.FontStyle]::Bold)
$titleLbl.Location = New-Object System.Drawing.Point(20, 18)
$titleLbl.Size = New-Object System.Drawing.Size(490, 28)
$form.Controls.Add($titleLbl)

$subLbl = New-Object System.Windows.Forms.Label
$subLbl.Text = "Installs the Frame Time panel into Adobe CEP and configures After Effects to load it."
$subLbl.ForeColor = [System.Drawing.Color]::FromArgb(156, 163, 175)
$subLbl.Location = New-Object System.Drawing.Point(20, 48)
$subLbl.Size = New-Object System.Drawing.Size(490, 22)
$form.Controls.Add($subLbl)

$aeLabel = New-Object System.Windows.Forms.Label
$aeLabel.Text = "After Effects Location:"
$aeLabel.Location = New-Object System.Drawing.Point(20, 86)
$aeLabel.Size = New-Object System.Drawing.Size(200, 20)
$form.Controls.Add($aeLabel)

$aeStatusLbl = New-Object System.Windows.Forms.Label
$aeStatusLbl.Location = New-Object System.Drawing.Point(20, 108)
$aeStatusLbl.Size = New-Object System.Drawing.Size(490, 20)
$form.Controls.Add($aeStatusLbl)

$aeBox = New-Object System.Windows.Forms.TextBox
$aeBox.Location = New-Object System.Drawing.Point(20, 132)
$aeBox.Size = New-Object System.Drawing.Size(395, 26)
$aeBox.BackColor = [System.Drawing.Color]::FromArgb(20, 20, 23)
$aeBox.ForeColor = [System.Drawing.Color]::FromArgb(241, 245, 249)
$aeBox.BorderStyle = "FixedSingle"
$form.Controls.Add($aeBox)

$browseBtn = New-Object System.Windows.Forms.Button
$browseBtn.Text = "Browse..."
$browseBtn.Location = New-Object System.Drawing.Point(424, 131)
$browseBtn.Size = New-Object System.Drawing.Size(86, 27)
$browseBtn.FlatStyle = "Flat"
$browseBtn.BackColor = [System.Drawing.Color]::FromArgb(50, 50, 56)
$browseBtn.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(75, 75, 82)
$form.Controls.Add($browseBtn)

$destLbl = New-Object System.Windows.Forms.Label
$destLbl.Text = "Extension Install Path:`r`n$cepDest"
$destLbl.ForeColor = [System.Drawing.Color]::FromArgb(156, 163, 175)
$destLbl.Location = New-Object System.Drawing.Point(20, 174)
$destLbl.Size = New-Object System.Drawing.Size(490, 38)
$form.Controls.Add($destLbl)

$debugChk = New-Object System.Windows.Forms.CheckBox
$debugChk.Text = "Enable Adobe CEP PlayerDebugMode (required for local extensions)"
$debugChk.Checked = $true
$debugChk.Location = New-Object System.Drawing.Point(20, 224)
$debugChk.Size = New-Object System.Drawing.Size(490, 24)
$form.Controls.Add($debugChk)

$verLbl = New-Object System.Windows.Forms.Label
$verLbl.Text = "Checking version..."
$verLbl.ForeColor = [System.Drawing.Color]::FromArgb(156, 163, 175)
$verLbl.Location = New-Object System.Drawing.Point(20, 254)
$verLbl.Size = New-Object System.Drawing.Size(490, 22)
$form.Controls.Add($verLbl)

$progressLbl = New-Object System.Windows.Forms.Label
$progressLbl.Text = ""
$progressLbl.ForeColor = [System.Drawing.Color]::FromArgb(34, 197, 94)
$progressLbl.Location = New-Object System.Drawing.Point(20, 282)
$progressLbl.Size = New-Object System.Drawing.Size(490, 24)
$form.Controls.Add($progressLbl)

$installBtn = New-Object System.Windows.Forms.Button
$installBtn.Text = "Install Frame Time"
$installBtn.Location = New-Object System.Drawing.Point(20, 322)
$installBtn.Size = New-Object System.Drawing.Size(165, 36)
$installBtn.FlatStyle = "Flat"
$installBtn.BackColor = [System.Drawing.Color]::FromArgb(45, 140, 235)
$installBtn.ForeColor = [System.Drawing.Color]::White
$installBtn.FlatAppearance.BorderSize = 0
$installBtn.Font = New-Object System.Drawing.Font("Segoe UI", 9.5, [System.Drawing.FontStyle]::Bold)
$form.Controls.Add($installBtn)

$checkUpdateBtn = New-Object System.Windows.Forms.Button
$checkUpdateBtn.Text = "Check Update"
$checkUpdateBtn.Location = New-Object System.Drawing.Point(195, 322)
$checkUpdateBtn.Size = New-Object System.Drawing.Size(110, 36)
$checkUpdateBtn.FlatStyle = "Flat"
$checkUpdateBtn.BackColor = [System.Drawing.Color]::FromArgb(50, 50, 56)
$checkUpdateBtn.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(75, 75, 82)
$form.Controls.Add($checkUpdateBtn)

$uninstallBtn = New-Object System.Windows.Forms.Button
$uninstallBtn.Text = "Uninstall"
$uninstallBtn.Location = New-Object System.Drawing.Point(315, 322)
$uninstallBtn.Size = New-Object System.Drawing.Size(95, 36)
$uninstallBtn.FlatStyle = "Flat"
$uninstallBtn.BackColor = [System.Drawing.Color]::FromArgb(50, 50, 56)
$uninstallBtn.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(75, 75, 82)
$form.Controls.Add($uninstallBtn)

$closeBtn = New-Object System.Windows.Forms.Button
$closeBtn.Text = "Close"
$closeBtn.Location = New-Object System.Drawing.Point(420, 322)
$closeBtn.Size = New-Object System.Drawing.Size(90, 36)
$closeBtn.FlatStyle = "Flat"
$closeBtn.BackColor = [System.Drawing.Color]::FromArgb(50, 50, 56)
$closeBtn.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(75, 75, 82)
$form.Controls.Add($closeBtn)

function Refresh-VersionStatus {
    $pkgInfo = Get-VersionInfo $sourceRoot
    $pkgVer = if ($pkgInfo -and $pkgInfo.version) { $pkgInfo.version } else { "1.0.0" }
    $instInfo = Get-VersionInfo $cepDest

    if ($instInfo -and $instInfo.version) {
        $cmp = Compare-Semver $pkgVer $instInfo.version
        if ($cmp -gt 0) {
            $verLbl.Text = "Installed: v$($instInfo.version)  |  New Package: v$pkgVer (Upgrade Ready)"
            $verLbl.ForeColor = [System.Drawing.Color]::FromArgb(34, 197, 94)
            $installBtn.Text = "Update to v$pkgVer"
        } elseif ($cmp -eq 0) {
            $verLbl.Text = "Installed: v$($instInfo.version)  |  Package: v$pkgVer (Up to date)"
            $verLbl.ForeColor = [System.Drawing.Color]::FromArgb(156, 163, 175)
            $installBtn.Text = "Reinstall / Repair"
        } else {
            $verLbl.Text = "Installed: v$($instInfo.version)  |  Package: v$pkgVer"
            $verLbl.ForeColor = [System.Drawing.Color]::FromArgb(245, 158, 11)
            $installBtn.Text = "Install v$pkgVer"
        }
    } else {
        $verLbl.Text = "Not installed yet  |  Package: v$pkgVer"
        $verLbl.ForeColor = [System.Drawing.Color]::FromArgb(156, 163, 175)
        $installBtn.Text = "Install v$pkgVer"
    }
}

Refresh-VersionStatus

# Initial Auto-Detection
$detected = Find-AfterEffectsInstall
if ($detected) {
    $aeBox.Text = $detected
    $aeStatusLbl.Text = "Auto-detected After Effects installation."
    $aeStatusLbl.ForeColor = [System.Drawing.Color]::FromArgb(34, 197, 94)
} else {
    $aeStatusLbl.Text = "Could not auto-detect After Effects. Click Browse to select its folder."
    $aeStatusLbl.ForeColor = [System.Drawing.Color]::FromArgb(245, 158, 11)
}

$aeBox.Add_TextChanged({
    if (Test-AEFolder $aeBox.Text) {
        $aeStatusLbl.Text = "Valid After Effects folder selected (AfterFX.exe found)."
        $aeStatusLbl.ForeColor = [System.Drawing.Color]::FromArgb(34, 197, 94)
    } else {
        $aeStatusLbl.Text = "AfterFX.exe not found in this path (CEP still installs to AppData)."
        $aeStatusLbl.ForeColor = [System.Drawing.Color]::FromArgb(245, 158, 11)
    }
})

$browseBtn.Add_Click({
    $dlg = New-Object System.Windows.Forms.FolderBrowserDialog
    $dlg.Description = "Select your Adobe After Effects installation folder (e.g. Support Files)"
    if ($aeBox.Text -and (Test-Path $aeBox.Text)) {
        $dlg.SelectedPath = $aeBox.Text
    }
    if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
        $aeBox.Text = $dlg.SelectedPath
    }
})

$installBtn.Add_Click({
    try {
        if (-not (Test-AEFolder $aeBox.Text)) {
            $res = [System.Windows.Forms.MessageBox]::Show(
                "AfterFX.exe was not found in:`r`n$($aeBox.Text)`r`n`r`nInstall the CEP extension anyway?",
                "After Effects Path",
                [System.Windows.Forms.MessageBoxButtons]::YesNo,
                [System.Windows.Forms.MessageBoxIcon]::Warning
            )
            if ($res -ne [System.Windows.Forms.DialogResult]::Yes) { return }
        }

        if (Test-Path $cepDest) {
            Remove-Item -Path $cepDest -Recurse -Force
        }
        New-Item -ItemType Directory -Path $cepDest -Force | Out-Null

        $itemsToCopy = @("CSXS", "css", "js", "jsx", "index.html", "version.json", "README.md")
        foreach ($item in $itemsToCopy) {
            $src = Join-Path $sourceRoot $item
            if (Test-Path $src) {
                Copy-Item -Path $src -Destination (Join-Path $cepDest $item) -Recurse -Force
            }
        }

        if ($debugChk.Checked) {
            foreach ($v in 9..15) {
                $regPath = "HKCU:\Software\Adobe\CSXS.$v"
                if (-not (Test-Path $regPath)) {
                    New-Item -Path $regPath -Force | Out-Null
                }
                New-ItemProperty -Path $regPath -Name "PlayerDebugMode" -Value "1" -PropertyType String -Force | Out-Null
            }
        }

        $progressLbl.Text = "Installed! Restart After Effects -> Window -> Extensions -> Frame Time"
        $progressLbl.ForeColor = [System.Drawing.Color]::FromArgb(34, 197, 94)
        Refresh-VersionStatus

        [System.Windows.Forms.MessageBox]::Show(
            "Frame Time has been installed/updated successfully!`r`n(Your saved time logs in AppData\Frame_Time were preserved.)`r`n`r`n1. Restart Adobe After Effects.`r`n2. Open: Window -> Extensions -> Frame Time",
            "Frame Time Installed",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Information
        ) | Out-Null
    } catch {
        $progressLbl.Text = "Install failed: $($_.Exception.Message)"
        $progressLbl.ForeColor = [System.Drawing.Color]::FromArgb(239, 68, 68)
        [System.Windows.Forms.MessageBox]::Show(
            "Installation error:`r`n$($_.Exception.Message)",
            "Install Error",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Error
        ) | Out-Null
    }
})

$checkUpdateBtn.Add_Click({
    $pkgInfo = Get-VersionInfo $sourceRoot
    $instInfo = Get-VersionInfo $cepDest
    $curVer = if ($instInfo -and $instInfo.version) { $instInfo.version } elseif ($pkgInfo -and $pkgInfo.version) { $pkgInfo.version } else { "1.0.0" }
    $feedUrl = if ($pkgInfo -and $pkgInfo.updateUrl) { $pkgInfo.updateUrl } else { "" }

    if (-not $feedUrl) {
        Refresh-VersionStatus
        $progressLbl.Text = "Local version v$curVer. Replace folder & click Update when a new build arrives."
        $progressLbl.ForeColor = [System.Drawing.Color]::FromArgb(156, 163, 175)
        return
    }

    try {
        $progressLbl.Text = "Checking $feedUrl ..."
        $progressLbl.ForeColor = [System.Drawing.Color]::FromArgb(156, 163, 175)
        $remote = Invoke-RestMethod -Uri $feedUrl -TimeoutSec 8 -ErrorAction Stop
        $remoteVer = [string]$remote.version
        if ((Compare-Semver $remoteVer $curVer) -gt 0) {
            $progressLbl.Text = "Update available: v$remoteVer!"
            $progressLbl.ForeColor = [System.Drawing.Color]::FromArgb(34, 197, 94)
            $openUrl = if ($remote.downloadUrl) { $remote.downloadUrl } else { $remote.zipUrl }
            $msg = "A new version (v$remoteVer) is available! (Current: v$curVer)`r`n$($remote.releaseNotes)"
            if ($openUrl) {
                $ans = [System.Windows.Forms.MessageBox]::Show(
                    "$msg`r`n`r`nOpen download page now?",
                    "Update Available",
                    [System.Windows.Forms.MessageBoxButtons]::YesNo,
                    [System.Windows.Forms.MessageBoxIcon]::Information
                )
                if ($ans -eq [System.Windows.Forms.DialogResult]::Yes) {
                    Start-Process $openUrl
                }
            } else {
                [System.Windows.Forms.MessageBox]::Show($msg, "Update Available", [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Information) | Out-Null
            }
        } else {
            $progressLbl.Text = "You already have the latest version (v$curVer)."
            $progressLbl.ForeColor = [System.Drawing.Color]::FromArgb(34, 197, 94)
        }
    } catch {
        $progressLbl.Text = "Update check failed: $($_.Exception.Message)"
        $progressLbl.ForeColor = [System.Drawing.Color]::FromArgb(245, 158, 11)
    }
})

$uninstallBtn.Add_Click({
    try {
        if (Test-Path $cepDest) {
            Remove-Item -Path $cepDest -Recurse -Force
            Refresh-VersionStatus
            $progressLbl.Text = "Frame Time uninstalled from CEP extensions."
            $progressLbl.ForeColor = [System.Drawing.Color]::FromArgb(245, 158, 11)
            [System.Windows.Forms.MessageBox]::Show(
                "Frame Time extension was removed.`r`n(Your saved time logs in AppData\Frame_Time were kept safe.)",
                "Uninstalled",
                [System.Windows.Forms.MessageBoxButtons]::OK,
                [System.Windows.Forms.MessageBoxIcon]::Information
            ) | Out-Null
        } else {
            $progressLbl.Text = "Frame Time is not currently installed."
            $progressLbl.ForeColor = [System.Drawing.Color]::FromArgb(156, 163, 175)
        }
    } catch {
        $progressLbl.Text = "Uninstall failed: $($_.Exception.Message)"
        $progressLbl.ForeColor = [System.Drawing.Color]::FromArgb(239, 68, 68)
    }
})

$closeBtn.Add_Click({ $form.Close() })

[void]$form.ShowDialog()
