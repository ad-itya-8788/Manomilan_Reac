<?php

use App\Http\Controllers\Api\Auth\LoginController;
use App\Http\Controllers\Api\Auth\RegisterController;
use App\Http\Controllers\Candidate\DashboardController;
use App\Http\Controllers\Candidate\InterestController;
use App\Http\Controllers\Candidate\MatchController;
use App\Http\Controllers\Candidate\NotificationController;
use App\Http\Controllers\Candidate\PreferenceController;
use App\Http\Controllers\Candidate\ProfileController;
use App\Http\Controllers\Mobile\ToolsController;
use App\Http\Middleware\MobileCandidate;
use App\Http\Middleware\MobileRegistration;
use Illuminate\Support\Facades\Route;

Route::prefix('v1/mobile')->group(function () {
    Route::get('capabilities', [ToolsController::class, 'capabilities']);
    Route::post('login', [LoginController::class, 'login'])->middleware('throttle:5,1');
    Route::post('register', [RegisterController::class, 'register'])->middleware(['website.availability', 'throttle:5,1', MobileRegistration::class]);
    Route::middleware(['auth.api-token', MobileCandidate::class, 'throttle:120,1'])->group(function () {
        Route::get('dashboard', [DashboardController::class, 'index']);
        Route::get('profile', [ProfileController::class, 'show']);
        Route::post('profile', [ProfileController::class, 'store']);
        Route::put('profile', [ProfileController::class, 'update']);
        Route::post('profile/photo', [ProfileController::class, 'uploadPhoto']);
        Route::delete('profile/photo', [ProfileController::class, 'deletePhoto']);
        Route::post('profile/additional-photos', [ProfileController::class, 'uploadAdditionalPhotos']);
        Route::delete('profile/additional-photos/{index}', [ProfileController::class, 'deleteAdditionalPhoto'])->whereNumber('index');
        Route::get('preferences', [PreferenceController::class, 'show']);
        Route::put('preferences', [PreferenceController::class, 'update']);
        Route::get('matches', [MatchController::class, 'index']);
        Route::get('matches/{id}', [MatchController::class, 'show'])->whereNumber('id');
        Route::get('interests/sent', [InterestController::class, 'sent']);
        Route::get('interests/received', [InterestController::class, 'received']);
        Route::get('interests/unread-count', [InterestController::class, 'unreadCount']);
        Route::post('interests', [InterestController::class, 'store'])->middleware('throttle:20,1');
        Route::post('interests/{id}/respond', [InterestController::class, 'respond'])->whereNumber('id');
        Route::delete('interests/{id}', [ToolsController::class, 'withdraw'])->whereNumber('id');
        Route::get('notifications', [NotificationController::class, 'index']);
        Route::get('notifications/unread-count', [NotificationController::class, 'unreadCount']);
        Route::post('notifications/read-all', [NotificationController::class, 'markAllRead']);
        Route::post('notifications/{id}/read', [NotificationController::class, 'markRead'])->whereNumber('id');
        Route::get('shortlists', [ToolsController::class, 'shortlists']);
        Route::put('shortlists/{id}', [ToolsController::class, 'saveShortlist'])->whereNumber('id');
        Route::delete('shortlists/{id}', [ToolsController::class, 'removeShortlist'])->whereNumber('id');
        Route::get('saved-searches', [ToolsController::class, 'searches']);
        Route::post('saved-searches', [ToolsController::class, 'saveSearch']);
        Route::delete('saved-searches/{id}', [ToolsController::class, 'deleteSearch'])->whereNumber('id');
        Route::post('safety-requests', [ToolsController::class, 'safety'])->middleware('throttle:5,1');
    });
});
