function Read-LocalizationPool([string]$Path) {
    $stream = [IO.File]::OpenRead($Path)
    try {
        $reader = [IO.BinaryReader]::new($stream, [Text.Encoding]::ASCII, $true)
        try { $length = $reader.ReadUInt32() } finally { $reader.Dispose() }
        if ($length -lt 1 -or $length -gt 128MB) { throw 'Invalid shared patch size.' }
        $bytes = [byte[]]::new($length)
        $gzip = [IO.Compression.GZipStream]::new($stream,[IO.Compression.CompressionMode]::Decompress)
        try {
            $offset = 0
            while ($offset -lt $bytes.Length) {
                $count = $gzip.Read($bytes,$offset,$bytes.Length-$offset)
                if ($count -le 0) { throw 'Truncated shared patch data.' }
                $offset += $count
            }
            if ($gzip.ReadByte() -ne -1) { throw 'Invalid shared patch data length.' }
        } finally { $gzip.Dispose() }
        return ,$bytes
    } finally { $stream.Dispose() }
}

function Expand-PackedLocalizationArchive([string]$Archive, [string]$Destination, $Release, [string]$Recipe) {
    $maps = Split-Path -Parent $Recipe
    $original = [IO.File]::ReadAllBytes($Archive)
    $reader = [IO.BinaryReader]::new([IO.File]::OpenRead($Recipe))
    try {
        $magic = [Text.Encoding]::ASCII.GetString($reader.ReadBytes(4))
        $count = $reader.ReadUInt32()
        $expectedBytes = $reader.ReadUInt32()
        if ($magic -cne 'ALD2' -or $count -lt 1 -or $count -gt 100000 -or
            $reader.BaseStream.Length -ne 12L + 12L * $count -or
            $expectedBytes -lt 1 -or $expectedBytes -gt 128MB) { throw 'Invalid patch recipe.' }
        $pools = @{}
        $output = [IO.File]::Open($Destination,[IO.FileMode]::CreateNew)
        try {
            for ($i=0; $i -lt $count; $i++) {
                $group = $reader.ReadUInt32()
                $offset = $reader.ReadUInt32()
                $length = $reader.ReadUInt32()
                if ($group -gt 255 -or $length -lt 1 -or $output.Position + [long]$length -gt $expectedBytes) {
                    throw 'Invalid patch operation.'
                }
                $source = $original
                if ($group -ne 0) {
                    if (!$pools.ContainsKey($group)) {
                        $pools[$group] = Read-LocalizationPool (Join-Path $maps "shared-$group.dat")
                    }
                    $source = $pools[$group]
                }
                if ([long]$offset + $length -gt $source.Length) { throw 'Patch operation exceeds its source.' }
                $output.Write($source,[int]$offset,[int]$length)
            }
            if ($output.Length -ne $expectedBytes) { throw 'The reconstructed archive size is incorrect.' }
        } finally { $output.Dispose() }
    } finally { $reader.Dispose() }
    if ((Get-ArchiveHash $Destination) -cne $Release.patched) {
        throw 'The reconstructed archive did not pass its SHA-256 check.'
    }
}
