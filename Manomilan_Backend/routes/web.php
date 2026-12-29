<?php

use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

$application = function () {
    abort_unless(is_file(public_path('build/manifest.json')), 503, 'Build the Manomilan frontend with npm run build.');

    return Inertia::render('Manomilan');
};

Route::get('/uploads/{feature}/{name}', [\App\Services\UploadStorage::class, 'legacyFile'])
    ->where('feature', 'workshop_payments|payment_screenshots|success_stories')
    ->where('name', '[A-Za-z0-9_-]+\.[A-Za-z0-9]+');

Route::get('/login', $application)->middleware(HandleInertiaRequests::class)->name('login');

Route::get('/{page?}', $application)
    ->where('page', '(?!(?:help|(?:admin|candidate)/chat|api|build|storage|uploads|website|img|stories|biodata-templates)(?:/|$))[^.]*')
    ->middleware(HandleInertiaRequests::class)
    ->name('manomilan');
