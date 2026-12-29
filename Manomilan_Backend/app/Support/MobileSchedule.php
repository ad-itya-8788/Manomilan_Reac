<?php

namespace App\Support;

use App\Http\Controllers\Mobile\ProgramController;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class MobileSchedule
{
    public function publish(): void
    {
        foreach (DB::table('mobile_drafts')->where('status', 'scheduled')->where('publish_at', '<=', now())->orderBy('publish_at')->pluck('id') as $id) {
            DB::transaction(function () use ($id) {
                $q = DB::table('mobile_drafts')->where('id', $id);
                $row = $q->lockForUpdate()->first();
                if ($row->status !== 'scheduled') {
                    return;
                }
                DB::table('mobile_revisions')->where('id', 1)->lockForUpdate()->first();
                $actor = User::find($row->actor_id);
                $state = 'conflict';
                if ($actor?->isSuperAdmin() && $actor->role?->is_active && in_array($actor->status, ['active', '1']) && DB::table('mobile_revisions')->max('id') == $row->version) {
                    try {
                        $settings = MobilePolicy::validate(json_decode($row->settings, true));
                    } catch (\Throwable $e) {
                        $q->update(['status' => 'invalid', 'updated_at' => now()]);

                        return;
                    }
                    $version = DB::table('mobile_revisions')->insertGetId(['actor_id' => $actor->id, 'actor' => $actor->name, 'settings' => json_encode($settings, JSON_THROW_ON_ERROR), 'created_at' => now()]);
                    app(AuditLogger::class)->log($actor, 'mobile.scheduled_publish', 'system_configuration', 'MobileRevision', $version, null, ['version' => $row->version], ['version' => $version, 'draft' => $id]);
                    $state = 'published';
                    ProgramController::wake();
                }
                $q->update(['status' => $state, 'updated_at' => now()]);
            });
        }
    }

    public function receipts(): void
    {
        $pending = DB::table('mobile_receipts')->whereIn('push', ['queued', 'partial'])->orderBy('id');
        foreach ($pending->lazyById(100) as $row) {
            $key = 'mobile.tickets.'.$row->user_id.'.'.$row->fingerprint;
            $ticket = Cache::get($key);
            $status = 'unknown';
            if ($ticket) {
                if (now()->timestamp - $ticket['at'] < 900) {
                    continue;
                }
                try {
                    $receipts = Http::timeout(8)->post('https://exp.host/--/api/v2/push/getReceipts', ['ids' => $ticket['ids']])->throw()->json('data');
                    if (count($receipts) < count($ticket['ids'])) {
                        continue;
                    }
                    $success = collect($receipts)->where('status', 'ok')->count();
                    $status = $success === count($ticket['ids']) && $row->push === 'queued' ? 'provider accepted' : ($success ? 'partial failure' : 'failed');
                } catch (\Throwable) {
                    continue;
                }
            }
            DB::table('mobile_receipts')->where('id', $row->id)->update(['push' => $status]);
            Cache::forget($key);
        }
    }

    public function push(): void
    {
        if (! collect(MobilePolicy::current()['settings']['entries'])->contains(fn ($e) => ($e['push'] ?? false) && $e['status'] === 'published')) {
            return;
        }
        foreach (DB::table('mobile_devices')->where('updated_at', '>', now()->subDays(30))->select('user_id')->distinct()->cursor() as $device) {
            $u = User::find($device->user_id);
            if (! $u) {
                continue;
            }
            $cfg = MobilePolicy::effective($u,null,'APP');
            if (! isset($cfg['items']['notifications.push'])) {
                continue;
            }
            foreach ($cfg['entries'] as $e) {
                if (! ($e['push'] ?? false) || $e['read']) {
                    continue;
                }
                $key = ['user_id' => $u->id, 'fingerprint' => $e['fingerprint']];
                $q = DB::table('mobile_receipts')->where($key);
                DB::table('mobile_receipts')->insertOrIgnore($key);
                if (! $q->whereNull('push')->update(['push' => 'sending'])) {
                    continue;
                }
                $messages = DB::table('mobile_devices')->where('user_id', $u->id)->where('updated_at', '>', now()->subDays(30))->limit(10)->pluck('token')->map(fn ($token) => ['to' => $token, 'title' => 'Aaryans Manomilan', 'body' => 'Open the app to read your new notification.', 'data' => ['entry' => $e['id']]]);
                try {
                    $tickets = Http::timeout(8)->post('https://exp.host/--/api/v2/push/send', $messages->all())->throw()->json('data');
                    $ids = collect($tickets)->pluck('id')->filter()->values()->all();
                    $status = 'failed';
                    if ($ids) {
                        $status = count($ids) === $messages->count() ? 'queued' : 'partial';
                        Cache::put('mobile.tickets.'.$u->id.'.'.$e['fingerprint'], ['ids' => $ids, 'at' => now()->timestamp], now()->addDay());
                    }
                } catch (\Throwable) {
                    $status = 'failed';
                }
                DB::table('mobile_receipts')->where($key)->update(['push' => $status]);
            }
        }
    }
}
