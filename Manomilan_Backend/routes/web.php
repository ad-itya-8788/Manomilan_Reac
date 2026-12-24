<?php

use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

$application = function () {
    abort_unless(is_file(public_path('build/manifest.json')), 503, 'Build the Manomilan frontend with npm run build.');

    return Inertia::render('Manomilan');
};

Route::get('/login', $application)->middleware(HandleInertiaRequests::class)->name('login');

Route::get('/{removedHelpPath}', fn () => abort(404))
    ->where('removedHelpPath', '(?:help|(?:admin|candidate)/chat)(?:/.*)?');

Route::get('/{page?}', $application)
    ->where('page', '(?!(?:api|build|storage|uploads|website|img|stories|biodata-templates)(?:/|$))[^.]*')
    ->middleware(HandleInertiaRequests::class)
    ->name('manomilan');
