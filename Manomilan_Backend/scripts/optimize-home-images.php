<?php

// Create display-sized copies; originals are never modified or removed.
// Run: php scripts/optimize-home-images.php
if (! extension_loaded('gd') || ! function_exists('imagewebp')) {
    fwrite(STDERR, "PHP GD with WebP support is required.\n");
    exit(1);
}

$root = dirname(__DIR__);
$output = $root.'/public/website/optimized';
if (! is_dir($output)) mkdir($output, 0755, true);
$manifest = [];
$originalBytes = 0;
$optimizedBytes = 0;
foreach (glob($root.'/public/website/*') as $source) {
    if (! is_file($source) || ! preg_match('/\.(png|jpe?g)$/i', $source)) continue;
    $info = getimagesize($source);
    if (! $info) continue;
    $name = basename($source);
    $maxWidth = str_contains($name, 'Mano_Milan') ? 900 : 720;
    $scale = min(1, $maxWidth / max($info[0], $info[1]));
    $image = imagecreatefromstring(file_get_contents($source));
    if (! $image) continue;
    $resized = imagecreatetruecolor(max(1, (int) round($info[0] * $scale)), max(1, (int) round($info[1] * $scale)));
    imagealphablending($resized, false);
    imagesavealpha($resized, true);
    imagecopyresampled($resized, $image, 0, 0, 0, 0, imagesx($resized), imagesy($resized), $info[0], $info[1]);
    $filename = pathinfo($name, PATHINFO_FILENAME).'-'.substr(hash_file('sha256', $source), 0, 10).'.webp';
    if (! imagewebp($resized, $output.'/'.$filename, 82)) throw new RuntimeException('Unable to encode '.$name);
    $manifest['/website/'.$name] = '/website/optimized/'.$filename;
    $originalBytes += filesize($source);
    $optimizedBytes += filesize($output.'/'.$filename);
    imagedestroy($image);
    imagedestroy($resized);
}
// Resolve existing reel thumbnails at build time instead of requesting known missing files.
foreach (glob($root.'/public/videos/*') ?: [] as $source) {
    if (is_file($source)) $manifest['/videos/'.basename($source)] = '/videos/'.basename($source);
}
file_put_contents($root.'/resources/data/home-images.json', json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)."\n");
printf("%d images mapped; original %.2f MB, optimized %.2f MB\n", count($manifest), $originalBytes / 1048576, $optimizedBytes / 1048576);
