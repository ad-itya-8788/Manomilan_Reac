<?php

namespace App\Http\Controllers\Mobile;

use App\Services\UploadStorage;

use App\Models\User;
use App\Role;
use App\Support\AuditLogger;
use App\Support\MobilePolicy as Policy;
use App\Support\MobilePrograms;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ConfigurationController
{
    public function uploadMedia(Request $request)
    {
        $request->validate(['kind' => 'required|in:image,video,document']);
        $rules = match ($request->input('kind')) {
            'image' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'video' => ['required', 'file', 'mimes:mp4,mov,webm', 'max:30720'],
            'document' => ['required', 'file', 'mimes:pdf', 'max:10240'],
        };
        $request->validate(['file' => $rules]);
        $file = $request->file('file');
        $path = UploadStorage::store($file, 'application-media');
        abort_unless($path, 500, 'Unable to store this file. Please try again.');

        return response()->json(['data' => [
            'url' => url(Storage::disk('public')->url($path)),
            'name' => $file->getClientOriginalName(),
        ]], 201);
    }

    public function config(Request $r)
    {
        $signal = Cache::get('mobile.changed');
        $data = Policy::effective($r->user());
        // Hold a single conditional request. Wake only on an invalidation, never stream private data.
        if ($r->query('since') === $data['version']) {
            // PHP's development server cannot serve the website during a long poll.
            if (PHP_SAPI === 'cli-server') {
                return response()->json(['sync' => false], 200, ['Cache-Control' => 'private, no-store']);
            }

            $revision = DB::table('mobile_revisions')->max('id');
            $until = microtime(true) + 15;
            while (microtime(true) < $until && ! connection_aborted()) {
                usleep(450000);
                if (Cache::get('mobile.changed') !== $signal) {
                    break;
                }
            }

            $r->user()?->clearModulePermissionCache();

            // Reauthenticate on the next request, including after suspension and token expiry.
            return response()->json(['sync' => Cache::get('mobile.changed') !== $signal || $revision !== DB::table('mobile_revisions')->max('id')], 200, ['Cache-Control' => 'private, no-store']);
        }

        return response()->json(['data' => $data], 200, ['Cache-Control' => 'private, no-store']);
    }

    public function admin(Request $r)
    {
        $current = Policy::current();
        $history = DB::table('mobile_revisions')->orderByDesc('id')->limit(100)->get(['id', 'actor', 'actor_id', 'created_at']);

        $formIds = collect($current['settings']['entries'])->where('kind', 'Forms')->pluck('id');
        $submissions = DB::table('mobile_responses')->whereIn('entry', $formIds)->count();

        return response()->json(['data' => $current + ['formSubmissions' => $submissions, 'history' => $history, 'activity' => DB::table('activity_logs')->where('action', 'like', 'mobile.%')->orderByDesc('id')->limit(100)->get(['action', 'user_id', 'user_name_snapshot', 'entity_type', 'entity_id', 'created_at', 'old_values', 'new_values']), 'campaigns' => DB::table('melava_campaigns')->orderByDesc('id')->get(['id', 'title', 'registration_fee', 'status']), 'drafts' => DB::table('mobile_drafts')->where('actor_id', $r->user()->id)->latest('id')->limit(30)->get(['id', 'version', 'status', 'publish_at', 'created_at']), 'fingerprints' => collect($current['settings']['entries'])->mapWithKeys(function ($e) {
            $id = $e['id'];
            $e = MobilePrograms::publicEntry($e);

            return [$id => hash('sha256', json_encode($e))];
        }), 'roles' => Role::where('candidate_portal', true)->orWhereRaw("LOWER(name)='candidate'")->orderBy('name')->get(['id', 'name', 'candidate_portal']), 'catalog' => Policy::catalog(), 'defaults' => Policy::defaults()]]);
    }

    public function history(int $id)
    {
        $row = DB::table('mobile_revisions')->find($id);
        abort_unless($row, 404);
        $prior = DB::table('mobile_revisions')->where('id', '<', $id)->orderByDesc('id')->value('settings');

        return response()->json(['data' => ['previous' => array_replace_recursive(Policy::defaults(), json_decode($prior ?: '{}', true)), 'settings' => array_replace_recursive(Policy::defaults(), json_decode($row->settings, true))]]);
    }

    public function publish(Request $r)
    {
        $r->validate(['version' => 'required|integer', 'settings' => 'required|array:items,roles,users,theme,entries,policy', 'settings.items' => 'present|array', 'settings.roles' => 'present|array', 'settings.users' => 'present|array', 'settings.theme' => 'required|array']);
        $settings = Policy::validate($r->input('settings') + array_intersect_key(Policy::current()['settings'], array_flip(['entries', 'policy'])));
        DB::transaction(function () use ($r, $settings) {
            DB::table('mobile_revisions')->where('id', 1)->lockForUpdate()->first();
            abort_if((int) DB::table('mobile_revisions')->orderByDesc('id')->lockForUpdate()->value('id') !== $r->integer('version'), 409, 'Another admin published changes. Reload before editing.');
            $revision = DB::table('mobile_revisions')->insertGetId(['actor_id' => $r->user()->id, 'actor' => $r->user()->name, 'settings' => json_encode($settings, JSON_THROW_ON_ERROR), 'created_at' => now()]);
            app(AuditLogger::class)->log($r->user(), 'mobile.publish', 'system_configuration', 'MobileRevision', $revision, null, ['version' => $r->version], ['version' => $revision]);
        });
        DB::afterCommit(fn () => Cache::forever('mobile.changed', (string) str()->uuid()));

        return $this->admin($r);
    }

    public function draft(Request $r)
    {
        $r->validate(['version' => 'required|integer', 'settings' => 'required|array:items,roles,users,theme,entries,policy', 'publish_at' => 'nullable|date_format:Y-m-d\TH:i']);
        $at = $r->filled('publish_at') ? Carbon::parse($r->publish_at, 'Asia/Kolkata')->setTimezone(config('app.timezone')) : null;
        abort_if($at && $at->isPast(), 422, 'Choose a future time in India.');
        abort_if($r->integer('version') !== Policy::current()['version'], 409, 'Reload before scheduling.');
        $settings = Policy::validate($r->settings);
        $id = DB::table('mobile_drafts')->insertGetId(['actor_id' => $r->user()->id, 'actor' => $r->user()->name, 'version' => $r->version, 'settings' => json_encode($settings, JSON_THROW_ON_ERROR), 'status' => $at ? 'scheduled' : 'draft', 'publish_at' => $at, 'created_at' => now(), 'updated_at' => now()]);
        app(AuditLogger::class)->log($r->user(), $at ? 'mobile.schedule' : 'mobile.draft', 'system_configuration', 'MobileDraft', $id, null, [], ['base' => $r->version, 'publish_at' => $at?->toIso8601String()]);

        return $this->admin($r);
    }

    public function saved(Request $r, int $id)
    {
        $q = DB::table('mobile_drafts')->where('actor_id', $r->user()->id)->where('id', $id);
        $row = $q->first();
        abort_unless($row, 404);
        if ($r->isMethod('delete')) {
            abort_unless($q->whereIn('status', ['draft', 'scheduled'])->update(['status' => 'cancelled', 'updated_at' => now()]), 409);
            app(AuditLogger::class)->log($r->user(), 'mobile.cancel', 'system_configuration', 'MobileDraft', $id, null, ['status' => $row->status], ['status' => 'cancelled']);

            return $this->admin($r);
        }

        return ['data' => json_decode($row->settings, true)];
    }

    public function members(Request $r)
    {
        $r->validate(['q' => 'nullable|string|max:80']);
        $q = trim((string) $r->query('q'));
        $users = User::whereHas('role', fn ($b) => $b->whereRaw("LOWER(name) = 'candidate'")->orWhere('candidate_portal', true))->where(fn ($b) => $b->where('name', 'like', "%$q%")->orWhere('username', $q)->orWhere('id', (int) $q))->limit(25)->get(['id', 'name', 'status', 'role_id']);

        return response()->json(['data' => $users]);
    }

    public function preview(Request $r, User $user)
    {
        abort_unless($user->portal() === 'candidate', 404);

        return response()->json(['data' => Policy::effective($user, ['settings' => Policy::validate($r->input('settings', []))])]);
    }

    public function status(Request $r, User $user, AuditLogger $audit)
    {
        abort_unless($user->portal() === 'candidate' && ! $user->isSuperAdmin(), 403);
        $r->validate(['status' => 'required|in:active,inactive']);
        $old = $user->status;
        $user->status = $r->input('status');
        $user->save();
        $audit->log($r->user(), 'mobile.account_status', 'system_configuration', 'User', $user->id, $user->profile_id, ['status' => $old], ['status' => $user->status]);
        DB::afterCommit(fn () => Cache::forever('mobile.changed', (string) str()->uuid()));

        return response()->json(['success' => true]);
    }
}
