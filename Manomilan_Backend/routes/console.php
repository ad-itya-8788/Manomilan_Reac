<?php

use App\Support\MobileCheckout;
use App\Support\MobileSchedule;
use App\Support\WebsiteSettingsService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote')->hourly();

Schedule::call(fn () => app(WebsiteSettingsService::class)->forget())
    ->everyMinute()
    ->timezone('Asia/Kolkata')
    ->name('website-availability-cache');

Schedule::call(fn () => DB::table('api_token_sessions')->where('expires_at', '<=', now())->delete())
    ->dailyAt('02:30')
    ->timezone('Asia/Kolkata')
    ->name('expired-api-token-sessions');

Schedule::call(fn () => app(MobileSchedule::class)->publish())->name('mobile-publishing')->everyMinute()->withoutOverlapping();
Schedule::call(fn () => \App\Support\MemberAlerts::deliver())->name('member-alerts')->everyMinute()->withoutOverlapping();
Schedule::call(fn () => app(MobileSchedule::class)->push())->name('mobile-push')->everyMinute()->withoutOverlapping();

Schedule::call(fn () => app(MobileCheckout::class)->reconcile())->name('mobile-checkout')->everyFiveMinutes()->withoutOverlapping();

Schedule::call(fn () => app(MobileSchedule::class)->receipts())->name('mobile-receipts')->everyFiveMinutes()->withoutOverlapping();
