<?php

use App\Http\Controllers\Api\Auth\LoginController;
use App\Http\Controllers\Api\Auth\RegisterController;
use App\Http\Controllers\Candidate\DashboardController;
use App\Http\Controllers\Candidate\InterestController;
use App\Http\Controllers\Candidate\MatchController;
use App\Http\Controllers\Candidate\MelavaController;
use App\Http\Controllers\Candidate\NotificationController;
use App\Http\Controllers\Candidate\PreferenceController;
use App\Http\Controllers\Candidate\ProfileController;
use App\Http\Controllers\Mobile\ConfigurationController;
use App\Http\Controllers\Mobile\ProgramController;
use App\Http\Controllers\Mobile\ToolsController;
use App\Http\Middleware\DatabaseTransaction;
use App\Http\Middleware\MobileAccess;
use App\Http\Middleware\MobileCandidate;
use App\Http\Middleware\MobileRegistration;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth.api-token', 'superadmin'])->prefix('system/application')->group(function () {
    Route::get('/', [ConfigurationController::class, 'admin']);
    Route::put('/', [ConfigurationController::class, 'publish']);
    Route::post('drafts', [ConfigurationController::class, 'draft']);
    Route::post('media', [ConfigurationController::class, 'uploadMedia'])->middleware('throttle:30,1');
    Route::match(['get', 'delete'], 'drafts/{id}', [ConfigurationController::class, 'saved'])->whereNumber('id');
    Route::get('history/{id}', [ConfigurationController::class, 'history'])->whereNumber('id');
    Route::get('forms/{id}/deletion', [ProgramController::class, 'formDeletion'])->whereUuid('id');
    Route::delete('forms/{id}', [ProgramController::class, 'formDeletion'])->whereUuid('id');
    Route::get('poll-results/{id}', [ProgramController::class, 'results'])->whereUuid('id');
    Route::delete('responses/{id}', [ProgramController::class, 'deleteResponses'])->whereUuid('id');
    Route::get('responses/{id}', [ProgramController::class, 'responses'])->whereUuid('id');
    Route::patch('responses/{id}', [ProgramController::class, 'review'])->whereNumber('id');
    Route::get('responses/{id}/{field}', [ProgramController::class, 'download']);
    Route::get('tracking', [ProgramController::class, 'tracking']);
    Route::get('members', [ConfigurationController::class, 'members']);
    Route::post('preview/{user}', [ConfigurationController::class, 'preview']);
    Route::patch('members/{user}', [ConfigurationController::class, 'status']);
});
Route::get('v1/mobile/public-config', [ConfigurationController::class, 'config'])->withoutMiddleware(DatabaseTransaction::class)->middleware('throttle:30,1');
Route::get('v1/mobile/config', [ConfigurationController::class, 'config'])->withoutMiddleware(DatabaseTransaction::class)->middleware(['auth.api-token', 'throttle:30,1']);
Route::get('candidate/access-config', [ConfigurationController::class, 'config'])->middleware(['auth.api-token', 'throttle:30,1']);
Route::put('v1/mobile/change-password', [\App\Http\Controllers\Api\Auth\ChangePasswordController::class, 'changePassword'])->middleware(['auth.api-token', MobileAccess::class, 'throttle:5,1']);

Route::prefix('v1/mobile')->group(function () {
    Route::middleware([\App\Http\Middleware\FormAudience::class, 'throttle:60,1'])->group(function () {
        Route::get('programs/forms', [ProgramController::class, 'forms']);
        Route::post('programs/{id}/submit', [ProgramController::class, 'submit'])->whereUuid('id');
    });
    Route::middleware(['auth.api-token', MobileCandidate::class, 'throttle:60,1'])->group(function () {
        Route::post('programs/{id}/checkout', [ProgramController::class, 'checkout'])->whereUuid('id')->middleware('throttle:10,1');

        Route::post('programs/{id}/read', [ProgramController::class, 'receipt'])->whereUuid('id');
        Route::match(['post', 'delete'], 'device', [ProgramController::class, 'device']);
    });
    Route::get('capabilities', [ToolsController::class, 'capabilities']);
    Route::post('login', [LoginController::class, 'login'])->middleware([MobileAccess::class, 'throttle:5,1,mobile-login:']);
    Route::post('register', [RegisterController::class, 'register'])->middleware(['website.availability', 'throttle:5,1,mobile-register:', MobileRegistration::class, MobileAccess::class]);
    Route::middleware(['auth.api-token', MobileCandidate::class, MobileAccess::class, 'throttle:120,1'])->group(function () {
        Route::get('dashboard', [DashboardController::class, 'index']);
        Route::get('profile/options', \App\Services\ProfileOptions::class);
        Route::get('profile', [ProfileController::class, 'show']);
        Route::post('profile', [ProfileController::class, 'store']);
        Route::put('profile', [ProfileController::class, 'update']);
        Route::match(['get','post','delete'], 'profile/introduction', [ProfileController::class, 'introduction']);
        Route::post('profile/photo', [ProfileController::class, 'uploadPhoto']);
        Route::delete('profile/photo', [ProfileController::class, 'deletePhoto']);
        Route::post('profile/body-photos', [ProfileController::class, 'uploadBodyPhotos']);
        Route::delete('profile/body-photos/{field}', [ProfileController::class, 'deleteBodyPhoto'])
            ->whereIn('field', ['full_body_photo', 'half_body_photo', 'selfie_photo']);
        Route::post('profile/additional-photos', [ProfileController::class, 'uploadAdditionalPhotos']);
        Route::delete('profile/additional-photos/{index}', [ProfileController::class, 'deleteAdditionalPhoto'])->whereNumber('index');
        Route::get('preferences', [PreferenceController::class, 'show']);
        Route::put('preferences', [PreferenceController::class, 'update']);
        Route::get('matches', [MatchController::class, 'index']);
        Route::get('recently-viewed', [ToolsController::class, 'recent']);
        Route::get('event-payments', [MelavaController::class, 'registrations']);
        Route::get('active-melavas', [MelavaController::class, 'active']);
        Route::put('profile/additional-photos/order', [ToolsController::class, 'reorderPhotos']);
        Route::get('matches/{id}', [MatchController::class, 'show'])->whereNumber('id');
        Route::get('interests/sent', [InterestController::class, 'sent']);
        Route::get('interests/received', [InterestController::class, 'received']);
        Route::get('interests/unread-count', [InterestController::class, 'unreadCount']);
        Route::post('interests', [InterestController::class, 'store'])->middleware('throttle:20,1');
        Route::get('interests', [ToolsController::class, 'interests']);
        Route::post('interests/{id}/respond', [InterestController::class, 'respond'])->whereNumber('id');
        Route::delete('interests/{id}', [ToolsController::class, 'withdraw'])->whereNumber('id');
        Route::delete('notifications/{id}', [NotificationController::class, 'destroy'])->whereNumber('id');
        Route::post('matches/{id}/like', [MatchController::class, 'like'])->whereNumber('id')->middleware('throttle:20,1,likes:');
        Route::delete('matches/{id}/like', [MatchController::class, 'unlike'])->whereNumber('id')->middleware('throttle:20,1,likes:');
        Route::get('notifications', [NotificationController::class, 'index']);
        Route::get('notifications/unread-count', [NotificationController::class, 'unreadCount']);
        Route::post('notifications/read-all', [NotificationController::class, 'markAllRead']);
        Route::post('notifications/{id}/read', [NotificationController::class, 'markRead'])->whereNumber('id');
        Route::get('shortlists', [MatchController::class, 'shortlists']);
        Route::put('shortlists/{id}', [MatchController::class, 'like'])->whereNumber('id');
        Route::delete('shortlists/{id}', [MatchController::class, 'unlike'])->whereNumber('id');
        Route::get('saved-searches', [ToolsController::class, 'searches']);
        Route::post('saved-searches', [ToolsController::class, 'saveSearch']);
        Route::delete('saved-searches/{id}', [ToolsController::class, 'deleteSearch'])->whereNumber('id');
        Route::post('safety-requests', [ToolsController::class, 'safety'])->middleware([MobileAccess::class, 'throttle:5,1']);
    });
});
